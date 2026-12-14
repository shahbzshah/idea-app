import { prisma } from "@/lib/db";

/**
 * Estimates token counts from character lengths when the NVIDIA API response
 * carries no usage block (it usually does not).
 */
export function estimateTokens(chars: number): number {
  return Math.max(0, Math.ceil(chars / 4));
}

/**
 * Records one NVIDIA call for a user/project.
 * kind: "docgen" | "refine" | "design" | "intake" | "stitch".
 *
 * Log the row BEFORE the AI call (an attempt counts against the daily
 * quota even if the call is killed mid-flight) and call completeAiUsage
 * with the row id after success to fill in tokensOut.
 * Skips silently if no userId is available; returns the created row's id
 * or null when nothing was created.
 */
export async function logAiUsage(args: {
  userId?: string | null;
  projectId?: string | null;
  kind: string;
  tokensIn: number;
  tokensOut?: number;
}): Promise<string | null> {
  if (!args.userId) return null;
  try {
    const row = await prisma.aiUsage.create({
      data: {
        userId: args.userId,
        projectId: args.projectId ?? null,
        kind: args.kind,
        tokensIn: args.tokensIn,
        tokensOut: args.tokensOut ?? 0,
      },
    });
    return row.id;
  } catch (err) {
    // Usage tracking must never break the request it measures.
    console.error("[usage] failed to log AI usage:", err);
    return null;
  }
}

/**
 * Fills in the real output-token estimate on an attempt row after the AI
 * call succeeds. Swallows its own errors — a tracking hiccup must never
 * break the request it measures.
 */
export async function completeAiUsage(
  id: string | null,
  tokensOut: number
): Promise<void> {
  if (!id) return;
  try {
    await prisma.aiUsage.update({
      where: { id },
      data: { tokensOut },
    });
  } catch (err) {
    console.error("[usage] failed to complete AI usage row:", err);
  }
}

/** Sums all tokens (in + out) logged for one project. */
export async function getProjectTokenTotal(projectId: string): Promise<number> {
  const agg = await prisma.aiUsage.aggregate({
    where: { projectId },
    _sum: { tokensIn: true, tokensOut: true },
  });
  return (agg._sum.tokensIn ?? 0) + (agg._sum.tokensOut ?? 0);
}
