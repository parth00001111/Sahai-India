import assert from "node:assert/strict";
import test from "node:test";
import prisma from "../PrismaClient.js";
import routes from "../src/routes/admin.routes.js";
import organizationRoutes from "../src/routes/org.routes.js";
import { requirePlatformAdmin } from "../src/middleware/platformAdmin.js";
import { verifyToken } from "../src/middleware/authMiddleware.js";

function mockMethod(t, target, name, implementation) {
  const original = target[name];
  const mock = t.mock.fn(implementation);
  target[name] = mock;
  t.after(() => { target[name] = original; });
  return mock;
}

function response() {
  return {
    code: 200, status(value) { this.code = value; return this; },
    json(value) { this.body = value; return this; },
  };
}

function handler(path) {
  return routes.stack.find(layer => layer.route?.path === path).route.stack.at(-1).handle;
}

test("admin directories and verification require authentication and a current platform admin role", async t => {
  assert.deepEqual(routes.stack.slice(0, 2).map(layer => layer.handle), [verifyToken, requirePlatformAdmin]);
  const verify = organizationRoutes.stack.find(layer => layer.route?.path === "/organizations/:id/verification").route;
  assert.deepEqual(verify.stack.slice(0, 2).map(layer => layer.handle), [verifyToken, requirePlatformAdmin]);
  const account = mockMethod(t, prisma.user, "findUnique", async () => ({ userType: "citizen" }));
  for (const userType of ["citizen", "org_staff", "platform_admin"]) {
    const res = response();
    await requirePlatformAdmin({ user: { userId: "test-user", userType } }, res, () => assert.fail());
    assert.equal(res.code, 403);
  }
  account.mock.mockImplementation(async () => ({ userType: "platform_admin" }));
  let allowed = false;
  await requirePlatformAdmin({ user: { userId: "admin", userType: "platform_admin" } }, response(), () => { allowed = true; });
  assert.equal(allowed, true);
});

test("directories apply search, status and paging and select only permitted account fields", async t => {
  for (const [resource, model, status, where] of [
    ["organizations", prisma.organization, "pending", { verificationStatus: "pending" }],
    ["complaints", prisma.report, "processing", { status: "processing" }],
    ["services", prisma.service, "inactive", { isActive: false }],
    ["tasks", prisma.orgTask, "completed", { status: "completed" }],
    ["users", prisma.user, "org_staff", { userType: "org_staff" }],
  ]) {
    mockMethod(t, model, "count", () => 21);
    const find = mockMethod(t, model, "findMany", () => []);
    await t.test(resource, async sub => {
      mockMethod(sub, prisma, "$transaction", async values => values);
      const res = response();
      await handler("/:resource")({ params: { resource }, query: { page: "2", status, q: "Sample" } }, res);
      const [args] = find.mock.calls[0].arguments;
      assert.equal(args.skip, 20);
      assert.deepEqual(args.where, { ...where, OR: args.where.OR });
      assert.equal(Object.values(args.where.OR[0])[0].contains, "Sample");
      assert.equal(args.select.password, undefined);
      assert.equal(res.body.data.pages, 2);
    });
  }
});

test("admin edits validate values and guard against overwriting a newer decision", async t => {
  for (const [resource, model, body, where, data] of [
    ["complaints", prisma.report, { previousStatus: "new", status: "resolved" }, { id: "record", status: "new" }, { status: "resolved" }],
    ["services", prisma.service, { isActive: false }, { id: "record", isActive: true }, { isActive: false }],
  ]) {
    const update = mockMethod(t, model, "updateMany", async () => ({ count: 1 }));
    const action = handler(`/${resource}/:id`);
    const req = { params: { id: "record" }, body };
    const res = response();
    await action(req, res);
    assert.deepEqual(update.mock.calls[0].arguments[0], { where, data });
    assert.equal(res.code, 200);
    update.mock.mockImplementation(async () => ({ count: 0 }));
    await action(req, res);
    assert.equal(res.code, 409);
    await action({ ...req, body: {} }, res);
    assert.equal(res.code, 400);
  }
});

test("organisation review records the reviewing admin and detects stale applications", async t => {
  const verify = organizationRoutes.stack.find(layer => layer.route?.path === "/organizations/:id/verification").route.stack.at(-1).handle;
  const update = mockMethod(t, prisma.organization, "update", async () => ({ verificationStatus: "verified" }));
  const req = { params: { id: "org" }, user: { userType: "platform_admin", userId: "reviewer" }, body: { previousStatus: "pending", status: "verified" } };
  const res = response();
  await verify(req, res);
  assert.deepEqual(update.mock.calls[0].arguments[0], { where: { id: "org", verificationStatus: "pending" }, data: { verificationStatus: "verified", verifiedBy: "reviewer" } });
  assert.equal(res.code, 200);
  update.mock.mockImplementation(async () => { throw Object.assign(new Error(), { code: "P2025" }); });
  await verify(req, res);
  assert.equal(res.code, 409);
});
