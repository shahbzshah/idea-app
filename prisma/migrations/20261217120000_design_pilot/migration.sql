-- Hallmark/design pilot: stored design direction on StitchPrompt + user design
-- memory events. Additive only; legacy prompts keep null theme fields.

ALTER TABLE "StitchPrompt"
  ADD COLUMN "designThemeId" TEXT,
  ADD COLUMN "designThemeSnapshot" TEXT,
  ADD COLUMN "designDirectionReason" TEXT,
  ADD COLUMN "designDirectionSource" TEXT;

CREATE TABLE "DesignThemeEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "themeId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DesignThemeEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DesignThemeEvent_userId_themeId_createdAt_idx"
  ON "DesignThemeEvent"("userId", "themeId", "createdAt");
CREATE INDEX "DesignThemeEvent_userId_projectId_idx"
  ON "DesignThemeEvent"("userId", "projectId");
ALTER TABLE "DesignThemeEvent"
  ADD CONSTRAINT "DesignThemeEvent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
