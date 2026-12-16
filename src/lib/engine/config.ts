import { prisma } from "@/lib/db";
import { decryptValue, encryptValue } from "@/lib/settings";
import {
  ENGINE_DEFAULT_TOP_N,
  ENGINE_MAX_TOP_N,
  ENGINE_SOURCES,
  ENGINE_SOURCE_MAP,
  isEngineSourceKey,
  type EngineSourceKey,
} from "./sources.ts";

export type EngineConfigRecord = {
  id: string;
  sourceKey: string;
  enabled: boolean;
  autoAnalyze: boolean;
  topN: number;
  configEnc: string | null;
  lastSyncedAt: Date | null;
};

export type DecryptedEngineConfig = {
  token?: string;
};

export async function decryptEngineConfig(
  configEnc: string | null
): Promise<DecryptedEngineConfig> {
  if (!configEnc) return {};
  try {
    const raw = await decryptValue(configEnc);
    const parsed = JSON.parse(raw) as DecryptedEngineConfig;
    return typeof parsed?.token === "string" && parsed.token.trim()
      ? { token: parsed.token.trim() }
      : {};
  } catch {
    return {};
  }
}

export async function encryptEngineConfig(
  config: DecryptedEngineConfig
): Promise<string | null> {
  if (!config.token) return null;
  return encryptValue(JSON.stringify({ token: config.token }));
}

/** Create default per-user source rows for every catalog source (idempotent). */
export async function ensureEngineConfigs(userId: string): Promise<EngineConfigRecord[]> {
  await prisma.engineSourceConfig.createMany({
    data: ENGINE_SOURCES.map((s) => ({
      userId,
      sourceKey: s.key,
      enabled: s.defaultEnabled,
      autoAnalyze: true,
      topN: ENGINE_DEFAULT_TOP_N,
    })),
    skipDuplicates: true,
  });
  return prisma.engineSourceConfig.findMany({
    where: { userId },
    orderBy: { sourceKey: "asc" },
    select: {
      id: true,
      sourceKey: true,
      enabled: true,
      autoAnalyze: true,
      topN: true,
      configEnc: true,
      lastSyncedAt: true,
    },
  });
}

export async function updateEngineConfig(
  userId: string,
  sourceKey: EngineSourceKey,
  patch: {
    enabled?: boolean;
    autoAnalyze?: boolean;
    topN?: number;
    token?: string;
    clearToken?: boolean;
  }
): Promise<EngineConfigRecord | null> {
  await ensureEngineConfigs(userId);
  const existing = await prisma.engineSourceConfig.findUnique({
    where: { userId_sourceKey: { userId, sourceKey } },
  });
  if (!existing) return null;
  const data: {
    enabled?: boolean;
    autoAnalyze?: boolean;
    topN?: number;
    configEnc?: string | null;
  } = {};
  if (typeof patch.enabled === "boolean") {
    data.enabled = patch.enabled;
  }
  if (typeof patch.autoAnalyze === "boolean") data.autoAnalyze = patch.autoAnalyze;
  if (typeof patch.topN === "number" && Number.isFinite(patch.topN)) {
    data.topN = Math.min(ENGINE_MAX_TOP_N, Math.max(1, Math.round(patch.topN)));
  }
  if (patch.clearToken) {
    data.configEnc = null;
  } else if (typeof patch.token === "string") {
    const token = patch.token.trim();
    data.configEnc = token ? await encryptEngineConfig({ token }) : null;
  }
  const updated = await prisma.engineSourceConfig.update({
    where: { id: existing.id },
    data,
    select: {
      id: true,
      sourceKey: true,
      enabled: true,
      autoAnalyze: true,
      topN: true,
      configEnc: true,
      lastSyncedAt: true,
    },
  });
  return updated;
}

export async function engineSourcesPayload(userId: string) {
  const configs = await ensureEngineConfigs(userId);
  const healthRows = await prisma.engineSourceHealth.findMany().catch(() => []);
  const healthByKey = new Map(healthRows.map((h) => [h.sourceKey, h]));
  const byKey = new Map(configs.map((c) => [c.sourceKey, c]));
  return Promise.all(
    ENGINE_SOURCES.map(async (meta) => {
      const cfg = byKey.get(meta.key);
      const health = healthByKey.get(meta.key);
      const decrypted = await decryptEngineConfig(cfg?.configEnc ?? null);
      return {
        key: meta.key,
        label: meta.label,
        kind: meta.kind,
        access: meta.access,
        description: meta.description,
        homepage: meta.homepage,
        needsToken: meta.needsToken,
        tokenLabel: meta.tokenLabel ?? null,
        defaultEnabled: meta.defaultEnabled,
        enabled: cfg?.enabled ?? false,
        autoAnalyze: cfg?.autoAnalyze ?? true,
        topN: cfg?.topN ?? ENGINE_DEFAULT_TOP_N,
        hasToken: !!decrypted.token,
        lastSyncedAt: cfg?.lastSyncedAt?.toISOString() ?? null,
        health: health
          ? {
              status: health.status,
              httpStatus: health.httpStatus,
              lastError: health.lastError,
              checkedAt: health.checkedAt.toISOString(),
            }
          : null,
      };
    })
  );
}

export { isEngineSourceKey, type EngineSourceKey };
