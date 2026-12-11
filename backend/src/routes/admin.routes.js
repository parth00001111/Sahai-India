import { adminPhoto } from "../controllers/complaintEvidenceController.js";
import { Router } from "express";
import prisma from "../../PrismaClient.js";
import { verifyToken } from "../middleware/authMiddleware.js";
import { requirePlatformAdmin } from "../middleware/platformAdmin.js";

const routes = Router();
routes.use(verifyToken, requirePlatformAdmin);
routes.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

const organizationName = { select: { name: true } };
const reportStatuses = ["new", "processing", "resolved", "closed"];
const resources = {
  organizations: {
    model: prisma.organization,
    search: ["name", "registrationNumber", "pincode", "district"],
    filter: "verificationStatus", options: ["pending", "verified", "rejected"],
    select: {
      id: true, name: true, registrationNumber: true, type: true, legalStructure: true,
      yearEstablished: true, description: true, contactName: true, email: true, contactPhone: true,
      address: true, district: true, state: true, pincode: true, focusAreas: true,
      verificationStatus: true, createdAt: true, registrationCertUrl: true, panDocUrl: true,
      addressProofUrl: true, authLetterUrl: true, verifiedByUser: { select: { email: true } },
    },
  },
  complaints: {
    model: prisma.report, search: ["reference", "title", "district", "pincode"],
    filter: "status", options: reportStatuses,
    select: { id: true, proof: { select: { reportId: true } }, reference: true, title: true, rawText: true, status: true, category: true,
      routedDepartment: true, district: true, pincode: true, createdAt: true },
  },
  services: {
    model: prisma.service, search: ["name", "serviceArea"],
    filter: "isActive", options: ["active", "inactive"],
    select: { id: true, name: true, isActive: true, description: true, serviceArea: true,
      availability: true, organization: organizationName, createdAt: true },
  },
  tasks: {
    model: prisma.orgTask, search: ["title", "complaintReference", "pincode"],
    filter: "status", options: ["assigned", "in_progress", "completed"],
    select: { id: true, title: true, status: true, priority: true, organization: organizationName,
      assignedTo: { select: { email: true } }, complaintReference: true, createdAt: true },
  },
  users: {
    model: prisma.user, search: ["email"],
    filter: "userType", options: ["org_staff", "citizen", "platform_admin"],
    select: { id: true, email: true, userType: true, profile: { select: { fullName: true } }, createdAt: true },
  },
};

routes.get("/complaints/:id/proof", adminPhoto);

routes.get("/:resource", async (req, res) => {
  const { resource } = req.params;
  if (!Object.hasOwn(resources, resource)) return res.sendStatus(404);
  const { model, search, filter, options, select } = resources[resource];
  const { q = "", status = "", page = "1" } = req.query;
  if (typeof q !== "string" || q.length > 160 || (status !== "" && !options.includes(status)) ||
      typeof page !== "string" || !/^[1-9]\d{0,6}$/.test(page)) {
    return res.status(400).json({ message: "Invalid directory filter or page." });
  }
  const where = {};
  if (q.trim()) where.OR = search.map(field => ({ [field]: { contains: q.trim(), mode: "insensitive" } }));
  if (status) where[filter] = filter === "isActive" ? status === "active" : status;
  const size = 20;
  const [total, items] = await prisma.$transaction([
    model.count({ where }),
    model.findMany({ where, select, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: size, skip: (Number(page) - 1) * size }),
  ]);
  return res.json({ data: { items, total, pages: Math.ceil(total / size) } });
});

routes.patch("/complaints/:id", async (req, res) => {
  const { status, previousStatus } = req.body || {};
  if (!reportStatuses.includes(status) || !reportStatuses.includes(previousStatus)) return res.status(400).json({ message: "Choose a valid complaint status." });
  const result = await prisma.report.updateMany({ where: { id: req.params.id, status: previousStatus }, data: { status } });
  if (!result.count) return res.status(409).json({ message: "Complaint changed or unavailable. Refresh the list and try again." });
  res.json({ message: "Complaint status updated." });
});

routes.patch("/services/:id", async (req, res) => {
  const isActive = req.body?.isActive;
  if (typeof isActive !== "boolean") return res.status(400).json({ message: "Choose a valid availability." });
  const result = await prisma.service.updateMany({ where: { id: req.params.id, isActive: !isActive }, data: { isActive } });
  if (!result.count) return res.status(409).json({ message: "Service changed or unavailable. Refresh the list and try again." });
  res.json({ message: "Service availability updated." });
});

routes.use((error, _req, res, _next) => {
  console.error("Admin request failed:", error.message);
  res.status(500).json({ message: "Unable to complete the admin request. Please try again." });
});
export default routes;
