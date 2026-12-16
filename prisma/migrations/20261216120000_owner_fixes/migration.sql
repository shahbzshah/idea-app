-- Owner review fixes: settings/account fields, Engine health + analytics,
-- shipped status, durable Stitch generation jobs, and default-off blocked sources.

ALTER TABLE "User"
  ADD COLUMN "pendingEmail" TEXT,
  ADD COLUMN "emailChangeTokenHash" TEXT,
  ADD COLUMN "emailChangeExpiresAt" TIMESTAMP(3),
  ADD COLUMN "preferences" TEXT,
  ADD COLUMN "lastEngineAutoRunAt" TIMESTAMP(3);

ALTER TABLE "Project"
  ADD COLUMN "shippedAt" TIMESTAMP(3),
  ADD COLUMN "shippedUrl" TEXT;

CREATE TABLE "EngineSourceHealth" (
  "id" TEXT NOT NULL,
  "sourceKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'unknown',
  "httpStatus" INTEGER,
  "lastError" TEXT,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EngineSourceHealth_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EngineSourceHealth_sourceKey_key" ON "EngineSourceHealth"("sourceKey");

CREATE TABLE "AnalyticsEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "name" TEXT NOT NULL,
  "sourceKey" TEXT,
  "itemId" TEXT,
  "projectId" TEXT,
  "ideaId" TEXT,
  "props" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AnalyticsEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AnalyticsEvent_name_createdAt_idx" ON "AnalyticsEvent"("name", "createdAt");
CREATE INDEX "AnalyticsEvent_sourceKey_createdAt_idx" ON "AnalyticsEvent"("sourceKey", "createdAt");
CREATE INDEX "AnalyticsEvent_userId_createdAt_idx" ON "AnalyticsEvent"("userId", "createdAt");
ALTER TABLE "AnalyticsEvent"
  ADD CONSTRAINT "AnalyticsEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StitchGenerationJob" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "generationKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "externalProjectId" TEXT,
  "batchId" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "lastErrorCode" TEXT,
  "lastErrorMessage" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "heartbeatAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StitchGenerationJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StitchGenerationJob_projectId_generationKey_key"
  ON "StitchGenerationJob"("projectId", "generationKey");
CREATE INDEX "StitchGenerationJob_projectId_status_idx"
  ON "StitchGenerationJob"("projectId", "status");
CREATE INDEX "StitchGenerationJob_status_heartbeatAt_idx"
  ON "StitchGenerationJob"("status", "heartbeatAt");
ALTER TABLE "StitchGenerationJob"
  ADD CONSTRAINT "StitchGenerationJob_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Known-blocked scrapers start off; users can still enable them per account.
UPDATE "EngineSourceConfig"
SET "enabled" = false
WHERE "sourceKey" IN ('angellist', 'indiehackers');

-- Intake video/vision + separate Intake page were removed; drop its table.
DROP TABLE IF EXISTS "IntakeJob";
