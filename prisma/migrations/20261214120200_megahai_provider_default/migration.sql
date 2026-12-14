-- Production catch-up for 20261214120200_megahai_provider_default.
ALTER TABLE "Project"
    ADD COLUMN IF NOT EXISTS "coverageAi" TEXT,
    ADD COLUMN IF NOT EXISTS "coverageOverrides" TEXT;

ALTER TABLE "ShareToken"
    ADD COLUMN IF NOT EXISTS "lastViewedAt" TIMESTAMP(3);
UPDATE "ShareToken"
    SET "expiresAt" = "createdAt" + INTERVAL '30 days'
    WHERE "expiresAt" IS NULL;
ALTER TABLE "ShareToken"
    ALTER COLUMN "expiresAt" SET NOT NULL;

ALTER TABLE "StitchPrompt"
    ADD COLUMN IF NOT EXISTS "generatedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "generatedBatchId" TEXT,
    ADD COLUMN IF NOT EXISTS "generatingAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "generationKey" TEXT,
    ADD COLUMN IF NOT EXISTS "stitchProjectId" TEXT;

ALTER TABLE "User"
    ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "sessionVersion" INTEGER NOT NULL DEFAULT 0;
UPDATE "User"
    SET "emailVerifiedAt" = "createdAt"
    WHERE "emailVerifiedAt" IS NULL;

CREATE TABLE IF NOT EXISTS "GitHubConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "login" TEXT NOT NULL,
    "tokenEnc" TEXT NOT NULL,
    "scopes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "GitHubConnection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GitHubConnection_userId_key"
    ON "GitHubConnection"("userId");
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'GitHubConnection_userId_fkey') THEN
        ALTER TABLE "GitHubConnection"
            ADD CONSTRAINT "GitHubConnection_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "UserAiConfig" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'megahai',
    "baseUrl" TEXT,
    "apiKeyEnc" TEXT,
    "stitchKeyEnc" TEXT,
    "model" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserAiConfig_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "UserAiConfig_userId_key"
    ON "UserAiConfig"("userId");
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserAiConfig_userId_fkey') THEN
        ALTER TABLE "UserAiConfig"
            ADD CONSTRAINT "UserAiConfig_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id")
            ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

ALTER TABLE "OpportunityAnalysis"
    ALTER COLUMN "provider" SET DEFAULT 'megahai';
ALTER TABLE "UserAiConfig"
    ALTER COLUMN "provider" SET DEFAULT 'megahai';
UPDATE "OpportunityAnalysis" SET "provider" = 'megahai' WHERE "provider" = 'nvidia';
UPDATE "UserAiConfig" SET "provider" = 'megahai' WHERE "provider" = 'nvidia';
