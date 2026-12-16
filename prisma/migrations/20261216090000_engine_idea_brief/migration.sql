-- AlterTable
ALTER TABLE "EngineItem" ADD COLUMN     "ideaBrief" TEXT;

-- Scrapers replace the old manual-only defaults
UPDATE "EngineSourceConfig" SET "enabled" = true WHERE "sourceKey" IN ('googleplay', 'angellist', 'indiehackers');
