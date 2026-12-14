import { prisma } from "@/lib/db";

/**
 * Daily per-user cap on AI-generation calls, to bound NVIDIA quota burn.
 * Counts AiUsage rows for the user in the last 24 hours.
 */
export const AI_DAILY_QUOTA = 200;

/**
 * Returns true if the user is under their daily AI quota, false if they
 * have already made >= AI_DAILY_QUOTA AI calls in the last 24 hours.
 *
 * Fails CLOSED (returns false) if the count itself cannot be read: during a
 * Neon blip this refuses AI for minutes, which costs less than the
 * unbounded bill an open cap would let through.
 */
export async function checkAiQuota(userId: string): Promise<boolean> {
  // BYOK users pay their own provider bill, so the shared-quota cap does
  // not apply to them (their calls are still logged in AiUsage).
  try {
    const { hasBYOK } = await import("@/lib/user-ai");
    if (await hasBYOK(userId)) return true;
  } catch {
    /* fall through to the cap */
  }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  try {
    const count = await prisma.aiUsage.count({
      where: { userId, createdAt: { gte: since } },
    });
    return count < AI_DAILY_QUOTA;
  } catch (err) {
    console.error("[ai-quota] failed to check quota:", err);
    return false;
  }
}
