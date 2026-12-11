import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import prisma from "../PrismaClient.js";
import { signin } from "../src/controllers/authController.js";
import { verifyToken } from "../src/middleware/authMiddleware.js";
import { requirePlatformAdmin } from "../src/middleware/platformAdmin.js";

function response() {
  return {
    code: 200,
    status(code) { this.code = code; return this; },
    cookie(_name, token) { this.token = token; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("temporary admin access requires normal sign-in, expires and stays on the development server", async t => {
  const env = {
    NODE_ENV: "development", npm_lifecycle_event: "dev",
    TEMP_ADMIN_USER_ID: "fixture-account", TEMP_ADMIN_EXPIRES_AT: new Date(Date.now() + 3600000).toISOString(),
    JWT_SECRET: "isolated-test-only-secret",
  };
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  const password = "example-test-password";
  const account = { id: env.TEMP_ADMIN_USER_ID, userType: "org_staff", email: "test@example.org", password: await bcrypt.hash(password, 4) };
  const original = prisma.user.findUnique;
  prisma.user.findUnique = async () => account;
  t.after(() => { prisma.user.findUnique = original; });
  const login = async (input = password) => {
    const res = response();
    await signin({ body: { email: account.email, password: input } }, res);
    return res;
  };
  assert.equal((await login("incorrect")).code, 401);
  const signed = await login();
  assert.equal(signed.body.data.userType, "platform_admin");
  const claims = jwt.verify(signed.token, env.JWT_SECRET);
  assert.equal(claims.exp, Math.floor(Date.parse(env.TEMP_ADMIN_EXPIRES_AT) / 1000));
  assert.equal(claims.userType, "org_staff");

  const req = { cookies: { token: signed.token } };
  let verified = false;
  verifyToken(req, response(), () => { verified = true; });
  assert.equal(verified, true);
  let allowed = false;
  await requirePlatformAdmin(req, response(), () => { allowed = true; });
  assert.equal(allowed, true);

  for (const [key, value] of [
    ["NODE_ENV", "production"], ["npm_lifecycle_event", "start"], ["TEMP_ADMIN_USER_ID", "another-id"],
    ["TEMP_ADMIN_EXPIRES_AT", new Date(0).toISOString()], ["TEMP_ADMIN_EXPIRES_AT", ""],
  ]) {
    process.env[key] = value;
    const denied = response();
    verifyToken(req, denied, () => assert.fail("disabled temporary session accepted"));
    assert.equal(denied.code, 401);
    assert.equal((await login()).body.data.userType, "org_staff");
    process.env[key] = env[key];
  }
});
