ALTER TABLE "reports" ADD COLUMN "targetOrgId" TEXT REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "reports_targetOrgId_idx" ON "reports"("targetOrgId");
CREATE TABLE "complaint_photos" (
  "reportId" TEXT PRIMARY KEY REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "jpeg" BYTEA NOT NULL,
  "latitude" DOUBLE PRECISION NOT NULL,
  "longitude" DOUBLE PRECISION NOT NULL
);
ALTER TABLE "complaint_photos" ENABLE ROW LEVEL SECURITY;
