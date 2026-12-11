import { z } from "zod";
import prisma from "../../PrismaClient.js";
import { inboxAccess, matchingDepartments } from "../services/departmentInbox.js";
import { COMPLAINT_CATEGORIES } from "../validation/citizenValidation.js";

const departmentQuery = z.object({
  category: z.enum(COMPLAINT_CATEGORIES), pincode: z.string().regex(/^\d{6}$/),
  lat: z.coerce.number().min(6).max(38), lng: z.coerce.number().min(68).max(98),
});

export async function listDepartments(req, res) {
  if (req.user.userType !== "citizen") return res.status(403).json({ message: "Citizen access is required." });
  const result = departmentQuery.safeParse(req.query);
  if (!result.success) return res.status(400).json({ message: "Choose a category and verify the complaint location." });
  res.json({ data: await matchingDepartments(prisma, result.data.category, result.data) });
}

async function sendPhoto(id, res) {
  const photo = await prisma.complaintPhoto.findUnique({ where: { reportId: id }, select: { jpeg: true } });
  if (!photo) return res.sendStatus(404);
  res.set({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }).type("jpeg").send(Buffer.from(photo.jpeg));
}

export async function citizenPhoto(req, res) {
  const report = await prisma.report.findFirst({ where: { id: req.params.id, userId: req.user.userId }, select: { id: true } });
  if (!report) return res.sendStatus(404);
  return sendPhoto(report.id, res);
}

export async function departmentPhoto(req, res) {
  const member = await prisma.orgMember.findUnique({ where: { userId: req.user.userId },
    select: { orgId: true, organization: { select: { verificationStatus: true, type: true, focusAreas: true, pincode: true, lat: true, lng: true } } } });
  if (member?.organization.verificationStatus !== "verified") return res.sendStatus(403);
  const rows = await prisma.$queryRaw`SELECT id FROM reports WHERE id = ${req.params.id}
    AND ("publicTitle" IS NOT NULL OR "targetOrgId" IS NOT NULL) AND ${inboxAccess(member.orgId, member.organization)}`;
  if (!rows.length) return res.sendStatus(404);
  return sendPhoto(req.params.id, res);
}

export const adminPhoto = (req, res) => sendPhoto(req.params.id, res);
