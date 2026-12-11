import prisma from "../../PrismaClient.js";

export async function getMyInvitations(req, res) {
  if (req.user.userType !== "org_staff") return res.status(403).json({ message: "An organisation staff account is required." });
  const user = await prisma.user.findUnique({
    where: { id: req.user.userId }, select: { email: true, createdAt: true },
  });
  if (!user) return res.status(401).json({ message: "Sign in again." });
  const invitations = await prisma.orgInvitation.findMany({
    // A newly registered account needs the shared token for invitations predating that account.
    where: { email: user.email, createdAt: { gte: user.createdAt }, status: "pending", expiresAt: { gt: new Date() } },
    select: { token: true, role: true, expiresAt: true, organization: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json({ data: invitations });
}

export async function acceptTeamInvitation(tx, token, user) {
  const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
  const invite = await tx.orgInvitation.findUnique({ where: { token } });
  if (!invite || invite.status === "revoked") fail(410, "This invitation has expired or been revoked.");
  if (user.userType !== "org_staff" || invite.email !== user.email) fail(403, "Use the organisation staff account this invitation was addressed to.");
  const membership = await tx.orgMember.findUnique({ where: { userId: user.id } });
  if (membership) {
    if (invite.status === "accepted" && membership.orgId === invite.orgId) return;
    fail(409, "This account already belongs to an organisation.");
  }
  const now = new Date();
  const claimed = await tx.orgInvitation.updateMany({
    where: { id: invite.id, token, status: "pending", expiresAt: { gt: now } },
    data: { status: "accepted", acceptedAt: now },
  });
  if (!claimed.count) fail(410, "This invitation is no longer pending. Ask the organisation for a current invitation.");
  await tx.orgMember.create({ data: { orgId: invite.orgId, userId: user.id, role: invite.role } });
}

export async function acceptInvitation(req, res, next) {
  if (req.user.userType !== "org_staff") return res.status(403).json({ message: "An organisation staff account is required." });
  try {
    await prisma.$transaction(async tx => {
      const user = await tx.user.findUnique({ where: { id: req.user.userId }, select: { id: true, email: true, userType: true } });
      if (!user) throw Object.assign(new Error("Sign in again."), { statusCode: 401 });
      await acceptTeamInvitation(tx, req.params.token, user);
    });
    return res.json({ data: { accepted: true }, message: "Invitation accepted." });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ message: error.message });
    if (error.code === "P2002") return res.status(409).json({ message: "This account already belongs to an organisation." });
    return next(error);
  }
}
