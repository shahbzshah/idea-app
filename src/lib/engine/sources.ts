/**
 * Idea Engine source catalog — all 13 requested sources.
 *
 * 100% no-scraping: every automatically enabled source uses an official
 * public API or RSS/Atom feed. Sources without a public read API/RSS are
 * registered as manual-only (the app never fetches their HTML pages).
 */

export type EngineSourceKey =
  | "techcrunch"
  | "theverge"
  | "wired"
  | "producthunt"
  | "angellist"
  | "hackernews"
  | "indiehackers"
  | "github"
  | "appstore"
  | "googleplay"
  | "gartner"
  | "forrester";

export type EngineSourceKind = "rss" | "api" | "manual";
export type EngineTokenKind = "producthunt" | "github" | null;

export type EngineSourceMeta = {
  key: EngineSourceKey;
  label: string;
  kind: EngineSourceKind;
  access: string;
  description: string;
  defaultEnabled: boolean;
  needsToken: EngineTokenKind;
  tokenLabel?: string;
  manualReason?: string;
  homepage: string;
};

export const ENGINE_SOURCES: EngineSourceMeta[] = [
  {
    key: "techcrunch",
    label: "TechCrunch",
    kind: "rss",
    access: "RSS feed",
    description: "Startup, funding and product launch news from TechCrunch RSS.",
    defaultEnabled: true,
    needsToken: null,
    homepage: "https://techcrunch.com",
  },
  {
    key: "theverge",
    label: "The Verge",
    kind: "rss",
    access: "RSS feed",
    description: "Consumer tech and product news from The Verge feed.",
    defaultEnabled: true,
    needsToken: null,
    homepage: "https://www.theverge.com",
  },
  {
    key: "wired",
    label: "Wired",
    kind: "rss",
    access: "RSS feed",
    description: "Tech and culture stories from Wired RSS.",
    defaultEnabled: true,
    needsToken: null,
    homepage: "https://www.wired.com",
  },
  {
    key: "hackernews",
    label: "Hacker News",
    kind: "api",
    access: "Algolia public API",
    description: "Show HN launches and fresh startup signals via HN Algolia API.",
    defaultEnabled: true,
    needsToken: null,
    homepage: "https://news.ycombinator.com",
  },
  {
    key: "github",
    label: "GitHub",
    kind: "api",
    access: "GitHub REST Search API",
    description: "Recently created trending repositories via GitHub Search API.",
    defaultEnabled: true,
    needsToken: "github",
    tokenLabel: "GitHub token (optional — raises rate limit; uses your connected GitHub account if present)",
    homepage: "https://github.com",
  },
  {
    key: "appstore",
    label: "Apple App Store",
    kind: "api",
    access: "Apple Marketing Tools RSS/JSON",
    description: "New and top free apps from Apple's public RSS feed.",
    defaultEnabled: true,
    needsToken: null,
    homepage: "https://apps.apple.com",
  },
  {
    key: "producthunt",
    label: "Product Hunt",
    kind: "api",
    access: "Product Hunt GraphQL API v2",
    description: "Trending product launches. Requires a Product Hunt developer token.",
    defaultEnabled: false,
    needsToken: "producthunt",
    tokenLabel: "Product Hunt developer token",
    homepage: "https://www.producthunt.com",
  },
  {
    key: "gartner",
    label: "Gartner",
    kind: "rss",
    access: "Public newsroom RSS only",
    description: "Public Gartner newsroom RSS; may return 403 to cloud IPs (no HTML fallback/scraping).",
    defaultEnabled: false,
    needsToken: null,
    homepage: "https://www.gartner.com",
  },
  {
    key: "forrester",
    label: "Forrester",
    kind: "rss",
    access: "Public newsroom/blog RSS only",
    description: "Public Forrester feed; paywalled research is never fetched.",
    defaultEnabled: true,
    needsToken: null,
    homepage: "https://www.forrester.com",
  },
  {
    key: "googleplay",
    label: "Google Play Store",
    kind: "manual",
    access: "Manual link intake",
    description: "No public search/chart API; paste an app link through Intake instead of scraping.",
    defaultEnabled: false,
    needsToken: null,
    manualReason: "No public Google Play search API — use manual link intake (no scraping).",
    homepage: "https://play.google.com/store",
  },
  {
    key: "angellist",
    label: "AngelList / Wellfound",
    kind: "manual",
    access: "Manual link intake",
    description: "No public read API; paste startup links through Intake instead of scraping.",
    defaultEnabled: false,
    needsToken: null,
    manualReason: "No public AngelList API — use manual link intake (no scraping).",
    homepage: "https://angel.co",
  },
  {
    key: "indiehackers",
    label: "Indie Hackers",
    kind: "manual",
    access: "Manual link intake",
    description: "No public API or verified official feed; paste links through Intake instead.",
    defaultEnabled: false,
    needsToken: null,
    manualReason: "No public Indie Hackers API — use manual link intake (no scraping).",
    homepage: "https://www.indiehackers.com",
  },
];

export const ENGINE_SOURCE_MAP: Record<EngineSourceKey, EngineSourceMeta> =
  Object.fromEntries(ENGINE_SOURCES.map((s) => [s.key, s])) as Record<
    EngineSourceKey,
    EngineSourceMeta
  >;

export function isEngineSourceKey(value: unknown): value is EngineSourceKey {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(ENGINE_SOURCE_MAP, value)
  );
}

export type EnginePlatform = "mobile" | "web" | "unknown";

export type EngineItemInput = {
  sourceKey: EngineSourceKey;
  externalId?: string | null;
  type?: string;
  title: string;
  url: string;
  summary?: string | null;
  author?: string | null;
  publishedAt?: Date | null;
  tags?: string[];
  metrics?: Record<string, number | string | null>;
  platformHint?: EnginePlatform;
};

export type EngineAnalysis = {
  summary: string;
  problem: string;
  targetUser: string;
  idea: string;
  platform: "mobile" | "web" | "both";
  category: string;
  wedge: string;
  confidence: number;
  tags: string[];
};

export const ENGINE_DEFAULT_TOP_N = 3;
export const ENGINE_MAX_TOP_N = 10;
