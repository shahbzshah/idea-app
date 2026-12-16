import { prisma } from "@/lib/db";
import { chatJson } from "@/lib/ai";
import { checkAiAccess } from "@/lib/ai-quota";
import { completeAiUsage, estimateTokens, logAiUsage } from "@/lib/usage";
import { ENGINE_MAX_TOP_N, type EngineAnalysis } from "./sources.ts";

function clampText(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : fallback;
}

function sanitizeAnalysis(raw: unknown): EngineAnalysis {
  const obj = (raw ?? {}) as Record<string, unknown>;
  const platformRaw = String(obj.platform ?? "web").toLowerCase();
  const platform =
    platformRaw === "mobile" || platformRaw === "both" || platformRaw === "web"
      ? (platformRaw as EngineAnalysis["platform"])
      : "web";
  const confidenceNum = Number(obj.confidence);
  const confidence = Number.isFinite(confidenceNum)
    ? Math.max(0, Math.min(100, confidenceNum <= 1 ? confidenceNum * 100 : confidenceNum))
    : 50;
  const tags = Array.isArray(obj.tags)
    ? obj.tags
        .map((t) => String(t).trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 10)
    : [];
  return {
    summary: clampText(obj.summary, 600, "Signal extracted from the engine feed."),
    problem: clampText(obj.problem, 400),
    targetUser: clampText(obj.targetUser, 240),
    idea: clampText(obj.idea, 600),
    platform,
    category: clampText(obj.category, 80, "general"),
    wedge: clampText(obj.wedge, 400),
    confidence: Math.round(confidence),
    tags,
  };
}

export async function analyzeEngineItem(
  userId: string,
  item: {
    title: string;
    url: string;
    sourceKey: string;
    summary?: string | null;
    tags?: string | null;
    platformHint?: string | null;
  }
): Promise<EngineAnalysis> {
  const messages = [
    {
      role: "system" as const,
      content:
        "You turn public tech/product signals into concrete app or web-app idea opportunities. " +
        "Return ONLY valid JSON with keys: summary (string), problem (string), targetUser (string), " +
        "idea (string), platform ('mobile'|'web'|'both'), category (string), wedge (string), " +
        "confidence (number 0-100), tags (string[]). Be specific and grounded only in the supplied signal.",
    },
    {
      role: "user" as const,
      content: JSON.stringify({
        title: item.title,
        source: item.sourceKey,
        url: item.url,
        summary: item.summary ?? "",
        tags: item.tags ?? "",
        platformHint: item.platformHint ?? "unknown",
      }),
    },
  ];
  const tokensIn = estimateTokens(JSON.stringify(messages).length);
  const usageId = await logAiUsage({ userId, kind: "engine", tokensIn });
  const raw = await chatJson<EngineAnalysis>(messages, {
    userId,
    temperature: 0.2,
    maxTokens: 700,
    timeoutMs: 45_000,
  });
  const analysis = sanitizeAnalysis(raw);
  await completeAiUsage(usageId, estimateTokens(JSON.stringify(analysis).length));
  return analysis;
}

/**
 * Auto-analyze up to `topN` new items for one source after sync. Respects the
 * same verified-email + quota gate as every other AI route; failures leave the
 * item unanalyzed for a later run.
 */
export type AutoAnalyzeOutcome = {
  analyzed: number;
  stoppedReason: "unverified" | "quota" | "error" | null;
};

export async function autoAnalyzeTopNewDetailed(
  userId: string,
  sourceKey: string,
  topN: number
): Promise<AutoAnalyzeOutcome> {
  const limit = Math.min(ENGINE_MAX_TOP_N, Math.max(0, Math.round(topN)));
  if (limit === 0) return { analyzed: 0, stoppedReason: null };
  const items = await prisma.engineItem.findMany({
    where: { userId, sourceKey, status: "new", analysis: null },
    orderBy: [{ signalScore: "desc" }, { publishedAt: "desc" }],
    take: limit,
    select: {
      id: true,
      title: true,
      url: true,
      sourceKey: true,
      summary: true,
      tags: true,
      platformHint: true,
    },
  });
  let analyzed = 0;
  for (const item of items) {
    const gate = await checkAiAccess(userId);
    if (!gate.ok) {
      return {
        analyzed,
        stoppedReason: gate.status === 403 ? "unverified" : "quota",
      };
    }
    try {
      const analysis = await analyzeEngineItem(userId, item);
      await prisma.engineItem.update({
        where: { id: item.id },
        data: {
          analysis: JSON.stringify(analysis),
          analyzedAt: new Date(),
          status: "analyzed",
        },
      });
      analyzed++;
    } catch (err) {
      console.error(`[engine] auto-analysis failed for ${item.id}:`, err);
      return { analyzed, stoppedReason: "error" };
    }
  }
  return { analyzed, stoppedReason: null };
}

/** Back-compat wrapper: number of items analyzed for one source. */
export async function autoAnalyzeTopNew(
  userId: string,
  sourceKey: string,
  topN: number
): Promise<number> {
  return (await autoAnalyzeTopNewDetailed(userId, sourceKey, topN)).analyzed;
}
