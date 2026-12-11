import { Prisma } from "@prisma/client";
import prisma from "../../PrismaClient.js";

import { inboxAccess } from "../services/departmentInbox.js";

const pageSize = 20;

async function listComplaints(req, res, inbox) {
  const page = Number(req.query.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(page * pageSize)) {
    return res.status(400).json({ message: "Invalid page" });
  }
  try {
    let orgId;
    let filter = Prisma.sql`TRUE`;
    let details = Prisma.empty;
    if (inbox) {
      const member = await prisma.orgMember.findUnique({
        where: { userId: req.user.userId },
        select: { orgId: true, organization: { select: { verificationStatus: true, type: true, focusAreas: true, pincode: true, lat: true, lng: true } } },
      });
      if (member?.organization.verificationStatus !== "verified") {
        return res.status(403).json({ message: "This inbox is available to verified organisations." });
      }
      orgId = member.orgId;
      filter = inboxAccess(orgId, member.organization);
      details = Prisma.sql`, id, title, "rawText" AS description, ("acceptedOrgId" IS NOT NULL) AS accepted`;
    }
    const rows = await prisma.$queryRaw`
      SELECT reference, "publicTitle", category, pincode, district, state, status::text,
             "routedDepartment", "createdAt" ${details}
      FROM reports WHERE ${inbox ? Prisma.sql`("publicTitle" IS NOT NULL OR "targetOrgId" IS NOT NULL)` : Prisma.sql`"publicTitle" IS NOT NULL`} AND ${filter}
      ORDER BY "createdAt" DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}`;
    const items = rows.slice(0, pageSize);
    if (inbox && items.length) {
      const workflows = await prisma.report.findMany({
        where: { id: { in: items.map(item => item.id) } },
        select: {
          id: true,
          proof: { select: { reportId: true } },
          questions: { where: { orgId }, orderBy: { createdAt: "asc" }, select: { id: true, question: true, answer: true } },
          tasks: { where: { orgId }, select: { assignedToId: true, status: true, assignedTo: { select: { email: true } } } },
        },
      });
      const byId = new Map(workflows.map(record => [record.id, record]));
      for (const item of items) Object.assign(item, byId.get(item.id));
    }
    return res.json({ data: { items, hasMore: rows.length > pageSize } });
  } catch (error) {
    console.error("Unable to list complaints:", error.message);
    return res.status(500).json({ message: "Unable to load complaints. Please try again." });
  }
}

export const publicBoard = (req, res) => listComplaints(req, res, false);
export const departmentInbox = (req, res) => listComplaints(req, res, true);
