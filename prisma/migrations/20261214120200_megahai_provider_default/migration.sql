-- AlterTable
ALTER TABLE "UserAiConfig" ALTER COLUMN "provider" SET DEFAULT 'megahai';

-- AlterTable
ALTER TABLE "OpportunityAnalysis" ALTER COLUMN "provider" SET DEFAULT 'megahai';

-- Migrate existing shared-provider rows to the MegahAI provider id
UPDATE "UserAiConfig" SET "provider" = 'megahai' WHERE "provider" = 'nvidia';
UPDATE "OpportunityAnalysis" SET "provider" = 'megahai' WHERE "provider" = 'nvidia';

