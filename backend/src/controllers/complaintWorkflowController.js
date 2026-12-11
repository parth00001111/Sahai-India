import { z } from "zod";
import prisma from "../../PrismaClient.js";
import { routedToOrg } from "../services/departmentInbox.js";

const message = z.string().trim().min(1).max(2000);
const questionBody = z.object({ question: message, requestId: z.uuid() });
const assignmentBody = z.object({ staffIds: z.array(z.uuid()).min(1).max(50), description: message.optional() });

function fail(status, text) {
  throw Object.assign(new Error(text), { statusCode: status });
}

function departmentAction(adminOnly, run) {
  return async (req, res, next) => {
    try {
      const data = await prisma.$transaction(async tx => {
        const member = await tx.orgMember.findUnique({
          where: { userId: req.user.userId },
          select: { orgId: true, role: true, organization: { select: {
            verificationStatus: true, type: true, focusAreas: true, pincode: true, lat: true, lng: true,
          } } },
        });
        if (member?.organization.verificationStatus !== "verified" || (adminOnly && member.role !== "admin")) {
          fail(403, adminOnly ? "A verified organisation administrator is required." : "Verified organisation membership is required.");
        }
        // Lock this report before checking ownership. Concurrent claims and assignments serialize here.
        const [report] = await tx.$queryRaw`
          SELECT * FROM reports WHERE id = ${req.params.id} AND ("publicTitle" IS NOT NULL OR "targetOrgId" IS NOT NULL)
          AND ("acceptedOrgId" = ${member.orgId} OR ${routedToOrg(member.orgId, member.organization)}) FOR UPDATE`;
        if (!report) fail(404, "Complaint not found in your department inbox.");
        if (report.acceptedOrgId && report.acceptedOrgId !== member.orgId) fail(409, "Another organisation has accepted this complaint.");
        if (["resolved", "closed"].includes(report.status)) fail(409, "This complaint is no longer open.");
        return run(tx, report, member, req);
      });
      return res.json({ data });
    } catch (error) {
      if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
      return next(error);
    }
  };
}

export const askQuestion = departmentAction(false, async (tx, report, member, req) => {
  const result = questionBody.safeParse(req.body);
  if (!result.success) fail(400, "Enter a question of up to 2,000 characters.");
  const { requestId, question } = result.data;
  await tx.complaintQuestion.createMany({ data: [{ id: requestId, reportId: report.id, orgId: member.orgId, question }], skipDuplicates: true });
  return { message: "Question sent to the citizen." };
});

export const acceptComplaint = departmentAction(true, async (tx, report, member) => {
  if (!report.acceptedOrgId) {
    await tx.report.update({ where: { id: report.id }, data: { acceptedOrgId: member.orgId, status: "processing" } });
  }
  return { message: "Your organisation has accepted this complaint." };
});

export const assignComplaint = departmentAction(true, async (tx, report, member, req) => {
  if (report.acceptedOrgId !== member.orgId) fail(409, "Accept the complaint before assigning your team.");
  const result = assignmentBody.safeParse(req.body);
  if (!result.success) fail(400, "Select between one and 50 staff members.");
  const ids = [...new Set(result.data.staffIds)];
  const count = await tx.orgMember.count({ where: { orgId: member.orgId, role: "staff", userId: { in: ids } } });
  if (count !== ids.length) fail(400, "Choose current staff members of your organisation.");
  await tx.orgTask.createMany({
    data: ids.map(assignedToId => ({
      reportId: report.id, orgId: member.orgId, assignedToId, createdById: req.user.userId,
      title: report.title || report.publicTitle, description: result.data.description || report.rawText, complaintReference: report.reference,
      complaintCategory: report.category, routedDepartment: report.routedDepartment,
      priority: report.severity === "critical" ? "urgent" : report.severity,
      area: report.postOffice || report.district || report.pincode, address: report.address || report.pincode,
      city: report.city, district: report.district, state: report.state, pincode: report.pincode,
      postOffice: report.postOffice, lat: report.lat, lng: report.lng, locationVerifiedAt: report.locationVerifiedAt,
    })),
    skipDuplicates: true,
  });
  return { message: "Assignments are available in the selected staff members’ task dashboards." };
});

export async function answerQuestion(req, res) {
  if (req.user.userType !== "citizen") return res.status(403).json({ message: "Citizen access is required." });
  const result = message.safeParse(req.body?.answer);
  if (!result.success) return res.status(400).json({ message: "Enter a reply of up to 2,000 characters." });
  const updated = await prisma.$transaction(async tx => {
    const [report] = await tx.$queryRaw`SELECT id, status::text, "acceptedOrgId" FROM reports
      WHERE id = ${req.params.id} AND "userId" = ${req.user.userId} FOR UPDATE`;
    if (!report || ["closed", "resolved"].includes(report.status)) return false;
    const { count } = await tx.complaintQuestion.updateMany({
      where: { id: req.params.questionId, reportId: report.id, answer: null, ...(report.acceptedOrgId ? { orgId: report.acceptedOrgId } : {}) },
      data: { answer: result.data, answeredAt: new Date() },
    });
    return count === 1;
  });
  if (!updated) return res.status(409).json({ message: "This question is no longer awaiting your reply." });
  res.json({ data: { answer: result.data } });
}
