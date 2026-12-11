// Temporary admin sessions are tied to an existing account and this development server.
export function temporaryAdminExpiry(userId) {
  if (process.env.NODE_ENV !== "development" || process.env.npm_lifecycle_event !== "dev") return 0;
  if (!userId || userId !== process.env.TEMP_ADMIN_USER_ID) return 0;
  const expiresAt = Math.floor(Date.parse(process.env.TEMP_ADMIN_EXPIRES_AT || "") / 1000);
  return expiresAt > Math.floor(Date.now() / 1000) ? expiresAt : 0;
}
