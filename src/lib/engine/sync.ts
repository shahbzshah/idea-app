import { prisma } from "@/lib/db";
import { getGitHubConnection } from "@/lib/github-connection";
import { fetchSourceItems } from "./adapters.ts";
import { autoAnalyzeTopNew } from "./analyze.ts";
import { decryptEngineConfig, ensureEngineConfigs } from "./config.ts";
import { normalizeEngineItem } from "./normalize.ts";
import { computeSignalScore } from "./score.ts";
import {
  ENGINE_SOURCE_MAP,
  isEngineSourceKey,
  type EngineSourceKey,
} from "./sources.ts";

export type EngineRunSummary = {
  id: string;
  sourceKey: string;
  label: string;
  status: string;
  found: number;
  inserted: number;
  updated: number;
  analyzed: number;
  error: string | null;
};

export type EngineSyncResult = {
  ok: boolean;
  sources: EngineRunSummary[];
  analyzed: number;
};

export async function syncUserEngine(
  userId: string,
  opts: { sourceKeys?: string[]; now?: Date } = {}
): Promise<EngineSyncResult> {
  const configs = await ensureEngineConfigs(userId);
  const requested = Array.isArray(opts.sourceKeys)
    ? opts.sourceKeys.filter(isEngineSourceKey)
    : null;
  const selected = configs.filter(
    (c) =>
      c.enabled &&
      isEngineSourceKey(c.sourceKey) &&
      (!requested || requested.length === 0 || requested.includes(c.sourceKey))
  );
  const githubConn = await getGitHubConnection(userId).catch(() => null);
  const runs: EngineRunSummary[] = [];
  let totalAnalyzed = 0;

  for (const cfg of selected) {
    const sourceKey = cfg.sourceKey as EngineSourceKey;
    const meta = ENGINE_SOURCE_MAP[sourceKey];
    const now = opts.now ?? new Date();
    const run = await prisma.engineSourceRun.create({
      data: { userId, sourceKey, status: "running" },
      select: { id: true },
    });

    if (meta.kind === "manual") {
      const reason = meta.manualReason ?? "Manual-only source (no scraping).";
      await prisma.engineSourceRun.update({
        where: { id: run.id },
        data: { status: "skipped", error: reason, finishedAt: new Date() },
      });
      await prisma.engineSourceConfig.update({
        where: { id: cfg.id },
        data: { lastSyncedAt: new Date() },
      }).catch(() => {});
      runs.push({
        id: run.id,
        sourceKey,
        label: meta.label,
        status: "skipped",
        found: 0,
        inserted: 0,
        updated: 0,
        analyzed: 0,
        error: reason,
      });
      continue;
    }

    try {
      const stored = await decryptEngineConfig(cfg.configEnc);
      const fetched = await fetchSourceItems(sourceKey, {
        userId,
        token: stored.token ?? null,
        githubToken: githubConn?.token ?? stored.token ?? null,
        now,
      });

      // Normalize + dedupe within this batch.
      const batch = new Map<string, ReturnType<typeof normalizeEngineItem>>();
      for (const raw of fetched) {
        if (!raw?.title || !raw?.url) continue;
        const normalized = normalizeEngineItem({ ...raw, sourceKey });
        if (!normalized.canonicalHash || !normalized.url) continue;
        if (!batch.has(normalized.canonicalHash)) batch.set(normalized.canonicalHash, normalized);
      }
      const items = [...batch.values()].slice(0, 30);
      const hashes = items.map((i) => i.canonicalHash);
      const existing = hashes.length
        ? await prisma.engineItem.findMany({
            where: { userId, canonicalHash: { in: hashes } },
            select: { canonicalHash: true },
          })
        : [];
      const existingSet = new Set(existing.map((e) => e.canonicalHash));
      let inserted = 0;
      let updated = 0;

      for (const item of items) {
        const score = computeSignalScore(item, now.getTime());
        const values = {
          sourceKey,
          externalId: item.externalId ?? null,
          type: item.type ?? "signal",
          title: item.title,
          url: item.url,
          summary: item.summary ?? null,
          author: item.author ?? null,
          publishedAt: item.publishedAt ?? null,
          tags: JSON.stringify(item.tags ?? []),
          metrics: JSON.stringify(item.metrics ?? {}),
          platformHint: item.platformHint ?? "unknown",
          signalScore: score,
          fetchedAt: now,
        };
        await prisma.engineItem.upsert({
          where: { userId_canonicalHash: { userId, canonicalHash: item.canonicalHash } },
          create: { userId, canonicalHash: item.canonicalHash, ...values },
          update: values,
        });
        if (existingSet.has(item.canonicalHash)) updated++;
        else {
          inserted++;
          existingSet.add(item.canonicalHash);
        }
      }

      let analyzed = 0;
      if (cfg.autoAnalyze && cfg.topN > 0) {
        analyzed = await autoAnalyzeTopNew(userId, sourceKey, cfg.topN);
        totalAnalyzed += analyzed;
      }

      await prisma.engineSourceRun.update({
        where: { id: run.id },
        data: {
          status: "ok",
          found: fetched.length,
          inserted,
          updated,
          analyzed,
          finishedAt: new Date(),
        },
      });
      await prisma.engineSourceConfig
        .update({ where: { id: cfg.id }, data: { lastSyncedAt: new Date() } })
        .catch(() => {});
      runs.push({
        id: run.id,
        sourceKey,
        label: meta.label,
        status: "ok",
        found: fetched.length,
        inserted,
        updated,
        analyzed,
        error: null,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message.slice(0, 300) : "Source fetch failed.";
      await prisma.engineSourceRun.update({
        where: { id: run.id },
        data: { status: "error", error: message, finishedAt: new Date() },
      });
      await prisma.engineSourceConfig
        .update({ where: { id: cfg.id }, data: { lastSyncedAt: new Date() } })
        .catch(() => {});
      runs.push({
        id: run.id,
        sourceKey,
        label: meta.label,
        status: "error",
        found: 0,
        inserted: 0,
        updated: 0,
        analyzed: 0,
        error: message,
      });
    }
  }

  return { ok: true, sources: runs, analyzed: totalAnalyzed };
}
