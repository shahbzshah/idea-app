-- CreateTable
CREATE TABLE "EngineSourceConfig" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "autoAnalyze" BOOLEAN NOT NULL DEFAULT true,
    "topN" INTEGER NOT NULL DEFAULT 3,
    "configEnc" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EngineSourceConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EngineItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "externalId" TEXT,
    "type" TEXT NOT NULL DEFAULT 'signal',
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "canonicalHash" TEXT NOT NULL,
    "summary" TEXT,
    "author" TEXT,
    "publishedAt" TIMESTAMP(3),
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tags" TEXT,
    "metrics" TEXT,
    "platformHint" TEXT,
    "signalScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'new',
    "analysis" TEXT,
    "analyzedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EngineItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EngineSourceRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "found" INTEGER NOT NULL DEFAULT 0,
    "inserted" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "analyzed" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "cursor" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "EngineSourceRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EngineSourceConfig_userId_idx" ON "EngineSourceConfig"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EngineSourceConfig_userId_sourceKey_key" ON "EngineSourceConfig"("userId", "sourceKey");

-- CreateIndex
CREATE INDEX "EngineItem_userId_publishedAt_idx" ON "EngineItem"("userId", "publishedAt");

-- CreateIndex
CREATE INDEX "EngineItem_userId_signalScore_idx" ON "EngineItem"("userId", "signalScore");

-- CreateIndex
CREATE INDEX "EngineItem_userId_sourceKey_status_idx" ON "EngineItem"("userId", "sourceKey", "status");

-- CreateIndex
CREATE UNIQUE INDEX "EngineItem_userId_canonicalHash_key" ON "EngineItem"("userId", "canonicalHash");

-- CreateIndex
CREATE INDEX "EngineSourceRun_userId_startedAt_idx" ON "EngineSourceRun"("userId", "startedAt");

-- AddForeignKey
ALTER TABLE "EngineSourceConfig" ADD CONSTRAINT "EngineSourceConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EngineItem" ADD CONSTRAINT "EngineItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EngineSourceRun" ADD CONSTRAINT "EngineSourceRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
