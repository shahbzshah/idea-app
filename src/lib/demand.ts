/**
 * % On-Demand for Auto-Pilot feed cards.
 *
 * Derived from the Engine signal score (0-100: recency + engagement +
 * source weight + idea-signal terms, see src/lib/engine/score.ts). One
 * scoring system, presented as the PRD's demand percentage — not a
 * second invented metric.
 */
export function demandPercent(signalScore: number): number {
  if (!Number.isFinite(signalScore)) return 0;
  return Math.max(0, Math.min(100, Math.round(signalScore)));
}

export type DemandBand = "booming" | "rising" | "watch";

export function demandBand(percent: number): DemandBand {
  if (percent >= 70) return "booming";
  if (percent >= 45) return "rising";
  return "watch";
}

export const DEMAND_BAND_LABEL: Record<DemandBand, string> = {
  booming: "Booming",
  rising: "Rising",
  watch: "Watch",
};
