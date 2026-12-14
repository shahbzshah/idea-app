/**
 * Published category benchmarks for the numbers Play data cannot answer
 * (retention, CAC). Curated from free public reports — NOT fetched live:
 * RevenueCat's site 404s/blocks scrapers and Business of Apps returns
 * 403 to bots, so these are baked in with attribution and checked dates.
 * Refresh when a new edition lands; every figure names its source.
 *
 * Sources:
 * - D30 usage retention medians: UXCam Mobile App Retention Benchmarks
 *   2026 (AppsFlyer State of App Marketing 2025 + Adjust Mobile App
 *   Trends 2026): all-app median D1 25% / D7 8% / D30 4%.
 * - Subscription 12-month retention medians: RevenueCat State of
 *   Subscription Apps 2026 (115,000+ apps, $16B revenue, 2025 data):
 *   all-category monthly 8.2% / annual 27.5% / weekly 1.2%.
 * - CPI: Business of Apps CPI guide (AppsFlyer data): global average
 *   $0.89 in 2025; Android blended CPI by category 2026.
 */

export type CategoryBenchmark = {
  bucket: string;
  /** Day-30 usage retention median, %. */
  d30Retention: number | null;
  /** Subscription retention at 12 months, median %. */
  subsMonthly12m: number | null;
  subsAnnual12m: number | null;
  /** Android blended CPI, USD (2026). */
  cpiAndroid: number | null;
};

const ROWS: Array<CategoryBenchmark & { match: string[] }> = [
  { bucket: "Productivity & Utilities", match: ["productivity", "tools", "utilities", "reference", "weather"], d30Retention: 8, subsMonthly12m: 8.8, subsAnnual12m: 22.9, cpiAndroid: null },
  { bucket: "Social & Lifestyle", match: ["social", "communication", "lifestyle", "dating", "personalization"], d30Retention: 12, subsMonthly12m: 3.9, subsAnnual12m: 24.7, cpiAndroid: null },
  { bucket: "Gaming", match: ["game", "arcade", "casual", "puzzle"], d30Retention: 3, subsMonthly12m: 6.6, subsAnnual12m: 25.3, cpiAndroid: 0.7 },
  // RevenueCat buckets Finance under Utilities for subscription retention
  // (10.3% monthly / 34.2% annual medians); D30/CPI finance figures are
  // published separately (UXCam/AppsFlyer, Business of Apps).
  { bucket: "Finance", match: ["finance"], d30Retention: 7, subsMonthly12m: 10.3, subsAnnual12m: 34.2, cpiAndroid: 1.8 },
  { bucket: "Health & Fitness", match: ["health", "fitness", "medical"], d30Retention: 5, subsMonthly12m: 8.5, subsAnnual12m: 24.4, cpiAndroid: null },
  { bucket: "Shopping / E-Commerce", match: ["shopping", "ecommerce", "e-commerce"], d30Retention: 2, subsMonthly12m: 6.8, subsAnnual12m: 30.2, cpiAndroid: 1.1 },
  { bucket: "Media & Entertainment", match: ["entertainment", "music", "video players", "streaming", "news", "magazines", "comics"], d30Retention: 7, subsMonthly12m: 10.5, subsAnnual12m: 36.0, cpiAndroid: null },
  { bucket: "Education", match: ["education"], d30Retention: null, subsMonthly12m: 6.3, subsAnnual12m: 23.5, cpiAndroid: null },
  { bucket: "Photo & Video", match: ["photography", "photo", "video players"], d30Retention: null, subsMonthly12m: 8.2, subsAnnual12m: 23.3, cpiAndroid: null },
  { bucket: "Business", match: ["business"], d30Retention: null, subsMonthly12m: 14.2, subsAnnual12m: 39.9, cpiAndroid: null },
  { bucket: "Travel", match: ["travel"], d30Retention: null, subsMonthly12m: 9.0, subsAnnual12m: 38.6, cpiAndroid: null },
];

/** All-app medians when the Play category doesn't map to a bucket. */
export const FALLBACK_BENCHMARK: CategoryBenchmark = {
  bucket: "All apps",
  d30Retention: 4,
  subsMonthly12m: 8.2,
  subsAnnual12m: 27.5,
  cpiAndroid: null,
};

/** Global average CPI (Business of Apps / AppsFlyer, 2025). */
export const GLOBAL_AVG_CPI_2025 = 0.89;

export function benchmarkForCategory(category: string | null | undefined): CategoryBenchmark {
  if (!category) return FALLBACK_BENCHMARK;
  const c = category.toLowerCase();
  // "Finance" must win over the Utilities bucket's includes("finance")
  // (RevenueCat buckets Finance under Utilities, but CPI/D30 finance
  // figures are published separately and far more useful).
  const row = ROWS.find((r) => r.match.some((m) => c.includes(m)));
  if (row) {
    const { match: _ignored, ...bench } = row;
    return bench;
  }
  return FALLBACK_BENCHMARK;
}
