import { prisma } from "@/lib/db";

export type UserPreferences = {
  exportTool: string;
  engineTopics: string[];
  engineExclude: string[];
  engineAnalyzePerRun: number;
  digestOptIn: boolean;
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  exportTool: "cursor",
  engineTopics: [],
  engineExclude: [],
  engineAnalyzePerRun: 3,
  digestOptIn: false,
};

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const raw of value) {
    if (typeof raw !== "string") continue;
    const v = raw.trim().toLowerCase().slice(0, 40);
    if (!v) continue;
    seen.add(v);
    if (seen.size >= 20) break;
  }
  return [...seen];
}

export function parsePreferences(raw: string | null | undefined): UserPreferences {
  if (!raw) return { ...DEFAULT_PREFERENCES };
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
  const cap = Number(parsed.engineAnalyzePerRun);
  return {
    exportTool:
      typeof parsed.exportTool === "string" && parsed.exportTool.trim()
        ? parsed.exportTool.trim().slice(0, 32)
        : DEFAULT_PREFERENCES.exportTool,
    engineTopics: cleanList(parsed.engineTopics),
    engineExclude: cleanList(parsed.engineExclude),
    engineAnalyzePerRun: Number.isFinite(cap)
      ? Math.min(5, Math.max(0, Math.round(cap)))
      : DEFAULT_PREFERENCES.engineAnalyzePerRun,
    digestOptIn: parsed.digestOptIn === true,
  };
}

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  const row = await prisma.user
    .findUnique({ where: { id: userId }, select: { preferences: true } })
    .catch(() => null);
  return parsePreferences(row?.preferences);
}

export async function updateUserPreferences(
  userId: string,
  patch: Partial<Record<keyof UserPreferences, unknown>>
): Promise<UserPreferences> {
  const current = await getUserPreferences(userId);
  const next: UserPreferences = {
    exportTool:
      typeof patch.exportTool === "string" && patch.exportTool.trim()
        ? patch.exportTool.trim().toLowerCase().slice(0, 32)
        : current.exportTool,
    engineTopics:
      patch.engineTopics !== undefined
        ? cleanList(patch.engineTopics)
        : current.engineTopics,
    engineExclude:
      patch.engineExclude !== undefined
        ? cleanList(patch.engineExclude)
        : current.engineExclude,
    engineAnalyzePerRun:
      patch.engineAnalyzePerRun !== undefined &&
      Number.isFinite(Number(patch.engineAnalyzePerRun))
        ? Math.min(5, Math.max(0, Math.round(Number(patch.engineAnalyzePerRun))))
        : current.engineAnalyzePerRun,
    digestOptIn:
      typeof patch.digestOptIn === "boolean"
        ? patch.digestOptIn
        : current.digestOptIn,
  };
  await prisma.user.update({
    where: { id: userId },
    data: { preferences: JSON.stringify(next) },
  });
  return next;
}
