ALTER TABLE "reports" ADD COLUMN "acceptedOrgId" TEXT REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "org_tasks" ADD COLUMN "reportId" TEXT REFERENCES "reports"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "org_tasks_reportId_assignedToId_key" ON "org_tasks"("reportId", "assignedToId");

CREATE TABLE "complaint_questions" (
  "id" TEXT PRIMARY KEY,
  "reportId" TEXT NOT NULL REFERENCES "reports"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "orgId" TEXT NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "question" TEXT NOT NULL,
  "answer" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "answeredAt" TIMESTAMP(3)
);
CREATE INDEX "complaint_questions_reportId_orgId_idx" ON "complaint_questions"("reportId", "orgId");
ALTER TABLE "complaint_questions" ENABLE ROW LEVEL SECURITY;
