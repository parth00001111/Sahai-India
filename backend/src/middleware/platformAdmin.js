import { temporaryAdminExpiry } from "../services/temporaryAdmin.js";
import prisma from "../../PrismaClient.js";

export async function requirePlatformAdmin(req, res, next) {
  const denied = () => res.status(403).json({ message: "A platform administrator account is required." });
  if (req.user?.userType !== "platform_admin") return denied();
  try {
    const account = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: { userType: true },
    });
    if (!account) return denied();
    const temporary = req.user.temporaryAdmin === true && temporaryAdminExpiry(req.user.userId);
    if (account.userType !== "platform_admin" && !temporary) return denied();
    next();
  } catch (error) {
    next(error);
  }
}
