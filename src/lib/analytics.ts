import { prisma } from "@/lib/db";

export type AnalyticsEventInput = {
  userId?: string | null;
  name: string;
  sourceKey?: string | null;
  itemId?: string | null;
  projectId?: string | null;
  ideaId?: string | null;
  props?: Record<string, string | number | boolean | null>;
};

/**
 * Record a product funnel event. Never pass secrets, prompts, or document text.
 * Failures are swallowed so analytics can never break a user action.
 */
export async function trackEvent(input: AnalyticsEventInput): Promise<void> {
  try {
    await prisma.analyticsEvent.create({
      data: {
        userId: input.userId ?? null,
        name: input.name.slice(0, 80),
        sourceKey: input.sourceKey?.slice(0, 40) ?? null,
        itemId: input.itemId?.slice(0, 80) ?? null,
        projectId: input.projectId?.slice(0, 80) ?? null,
        ideaId: input.ideaId?.slice(0, 80) ?? null,
        props: input.props ? JSON.stringify(input.props).slice(0, 2000) : null,
      },
    });
  } catch (err) {
    console.warn("[analytics] track failed:", err instanceof Error ? err.message : err);
  }
}
