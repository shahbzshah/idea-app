/**
 * Anchor corpus, built from the ui-ux-pro-max skill.
 *
 * The skill ships 194 curated product palettes (colors.csv) with 18 roles and
 * a one-line rationale each ("Trust blue + orange CTA contrast"). That is a
 * better starting point than anything invented from colour theory: those
 * palettes already encode industry convention and were checked by a designer.
 *
 * We do not copy the file. We ask the skill's own CLI for JSON, merge the
 * results across category queries, and cache the merged corpus locally. The
 * generator then derives *variants* from these anchors instead of inventing
 * palettes, which keeps the design logic and still stops two finance apps
 * from looking identical.
 *
 * Refresh:  node scripts/color/corpus.mjs --refresh
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { hexToOklch, oklchToHex } from "./oklch.mjs";
import { bestTextOn } from "./contrast.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, "corpus.cache.json");

const SKILL_DIR =
  process.env.UIUX_SKILL_DIR ?? join(homedir(), ".config", "opencode", "skills", "ui-ux-pro-max");

/**
 * Queries chosen to cover the catalogue's product types. Each returns up to
 * 20 rows; merged and deduped they recover most of the 194.
 */
const QUERIES = [
  "saas", "ecommerce", "health", "finance", "education", "travel", "food",
  "social", "productivity", "gaming", "real estate", "fitness", "beauty",
  "news", "music", "photography", "developer tools", "nonprofit", "legal",
  "logistics", "dating", "weather", "crypto", "banking", "insurance",
  "automotive", "fashion", "kids", "sports", "streaming", "podcast",
  "recipe", "budget", "habit", "meditation", "task", "note", "calendar",
  "chat", "video", "maps", "hotel", "restaurant", "retail", "charity",
  "government", "agriculture", "construction", "manufacturing", "energy",
  "telecom", "security", "analytics", "crm", "erp", "hr", "marketing",
  "portfolio", "agency", "freelance", "startup", "enterprise", "mobile",
];

const HEX = /^#[0-9a-f]{6}$/i;

/** Ask the skill CLI for one query's JSON rows. */
function querySkill(q) {
  const script = join(SKILL_DIR, "scripts", "search.py");
  if (!existsSync(script)) {
    throw new Error(
      `ui-ux-pro-max not found at ${SKILL_DIR}. Set UIUX_SKILL_DIR or install the skill.`
    );
  }
  const raw = execFileSync(
    process.platform === "win32" ? "python" : "python3",
    [script, q, "--domain", "color", "--json", "--max-results", "20"],
    { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }
  );
  const start = raw.indexOf("{");
  if (start < 0) return [];
  try {
    const parsed = JSON.parse(raw.slice(start));
    return Array.isArray(parsed.results) ? parsed.results : [];
  } catch {
    return [];
  }
}

/** Build (or rebuild) the merged corpus and write the cache. */
export function refreshCorpus({ quiet = false } = {}) {
  const byType = new Map();
  for (const q of QUERIES) {
    let rows = [];
    try {
      rows = querySkill(q);
    } catch (err) {
      if (!quiet) console.error(`  ${q}: ${err.message}`);
      continue;
    }
    for (const row of rows) {
      const key = String(row["Product Type"] ?? "").trim();
      if (key && !byType.has(key)) byType.set(key, row);
    }
  }
  const rows = [...byType.values()];
  writeFileSync(CACHE, JSON.stringify({ builtAt: new Date().toISOString(), rows }, null, 2), "utf8");
  if (!quiet) console.log(`corpus: ${rows.length} anchors → ${CACHE}`);
  return rows;
}

/** Load the cache, building it on first use. */
export function loadCorpus() {
  if (existsSync(CACHE)) {
    try {
      const parsed = JSON.parse(readFileSync(CACHE, "utf8"));
      if (Array.isArray(parsed.rows) && parsed.rows.length) return parsed.rows;
    } catch {
      /* fall through to rebuild */
    }
  }
  return refreshCorpus({ quiet: true });
}

/**
 * Map one catalogue row onto our 16-token model.
 *
 * The catalogue already carries on-primary / on-secondary / ring, so unlike
 * the DESIGN.md files there is almost nothing to invent — only inkSubtle and
 * the status colours, which the model needs but the catalogue does not name.
 */
export function anchorToTokens(row) {
  const get = (k) => {
    const v = row[k];
    return typeof v === "string" && HEX.test(v) ? v : null;
  };

  const primary = get("Primary");
  const secondary = get("Secondary");
  const accent = get("Accent");
  const bg = get("Background");
  const ink = get("Foreground");
  const surface = get("Card") ?? bg;
  const surface2 = get("Muted") ?? surface;
  const border = get("Border");
  if (!primary || !bg || !ink || !surface) return null;

  const bgL = hexToOklch(bg)?.L ?? 0.95;
  const dark = bgL < 0.5;

  // inkSubtle sits between muted text and the surface: metadata, not labels.
  const lm = hexToOklch(get("Muted Foreground") ?? ink)?.L ?? 0.5;
  const ls = hexToOklch(surface)?.L ?? 0.95;
  const inkSubtle = oklchToHex({
    L: lm + (ls - lm) * 0.28,
    C: hexToOklch(get("Muted Foreground") ?? ink)?.C ?? 0.01,
    h: hexToOklch(get("Muted Foreground") ?? ink)?.h ?? 260,
  });

  return {
    bg,
    surface,
    surface2,
    border: border ?? oklchToHex({ L: dark ? (hexToOklch(surface)?.L ?? 0.2) + 0.1 : 0.9, C: 0.008, h: 260 }),
    ink,
    inkMuted: get("Muted Foreground") ?? ink,
    inkSubtle,
    primary,
    onPrimary: get("On Primary") ?? bestTextOn(primary).hex,
    secondary: secondary ?? primary,
    onSecondary: get("On Secondary") ?? bestTextOn(secondary ?? primary).hex,
    accent: accent ?? primary,
    success: oklchToHex({ L: dark ? 0.74 : 0.5, C: 0.13, h: 150 }),
    warning: oklchToHex({ L: dark ? 0.8 : 0.58, C: 0.14, h: 76 }),
    danger: get("Destructive") ?? oklchToHex({ L: dark ? 0.7 : 0.52, C: 0.18, h: 27 }),
    focusRing: get("Ring") ?? primary,
  };
}

/** Turn a catalogue row into a PaletteV2-shaped anchor. */
export function anchorToPalette(row) {
  const tokens = anchorToTokens(row);
  if (!tokens) return null;
  const mode = (hexToOklch(tokens.bg)?.L ?? 0.95) < 0.5 ? "dark" : "light";
  const notes = String(row["Notes"] ?? "");
  return {
    id: `anchor-${String(row["Product Type"] ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    name: String(row["Product Type"] ?? "Anchor"),
    mode,
    scheme: "anchor",
    baseHue: hexToOklch(tokens.primary)?.h ?? 0,
    seed: notes,
    notes,
    tokens,
  };
}

/**
 * Query words expanded to the catalogue's vocabulary. Without this, "finance"
 * misses "Fintech/Crypto" and "Insurance Platform" even though they are the
 * same domain, and the shortlist collapses to a single anchor.
 */
const SYNONYMS = {
  finance: ["fintech", "banking", "money", "crypto", "invest", "budget", "insurance", "payment", "tax"],
  health: ["healthcare", "medical", "clinic", "patient", "telemedicine", "wellness", "mental"],
  food: ["recipe", "restaurant", "delivery", "grocery", "cooking", "meal"],
  travel: ["booking", "hotel", "tourism", "flight"],
  education: ["learning", "lms", "kids", "school", "course", "study"],
  social: ["chat", "messaging", "community", "dating"],
  productivity: ["task", "note", "calendar", "scheduling", "project"],
  commerce: ["ecommerce", "shopping", "retail", "store", "marketplace"],
  media: ["news", "streaming", "music", "podcast", "video"],
  estate: ["property", "housing", "rent", "real"],
  fitness: ["gym", "workout", "sport"],
  beauty: ["spa", "salon", "wellness"],
  developer: ["api", "ide", "devtool", "code"],
};

/**
 * Words too generic to identify a product type. "real-time budget alerts"
 * matched Real Estate on the word "real"; a design brief is full of these.
 */
const STOPWORDS = new Set([
  "real", "time", "rate", "rated", "review", "reviews", "app", "apps", "data", "mode",
  "system", "support", "using", "local", "live", "update", "updates", "level", "top",
  "small", "major", "shared", "report", "reports", "engine", "model", "based", "with",
  "from", "that", "this", "your", "their", "when", "what", "have", "will", "into",
  "over", "under", "more", "most", "than", "then", "also", "only", "just", "like",
  "make", "made", "need", "needs", "want", "used", "user", "users", "new", "one",
  "two", "get", "set", "run", "add", "via", "per", "and", "the", "for", "are",
]);

function expandWords(text) {
  const base = String(text)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3 && !STOPWORDS.has(w));
  const out = new Set(base);
  for (const word of base) {
    for (const [key, list] of Object.entries(SYNONYMS)) {
      if (word === key || list.includes(word)) {
        out.add(key);
        for (const s of list) if (!STOPWORDS.has(s)) out.add(s);
      }
    }
  }
  return [...out];
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Anchors matching the text, ranked.
 *
 * The product type is worth three times a rationale hit. Without that
 * weighting an expense tracker matched "Real Estate/Property" because that
 * palette's *notes* happen to mention budget — a rationale word is a hint,
 * the product type is the actual subject.
 */
export function findAnchors(rows, text = "") {
  const t = String(text).toLowerCase();
  if (!t.trim()) return [];
  const words = expandWords(t);
  const scored = rows
    .map((row) => {
      const type = String(row["Product Type"] ?? "").toLowerCase();
      const notes = String(row["Notes"] ?? "").toLowerCase();
      // Whole-word matching: substring matching let "real" hit "Real Estate"
      // and "rent" hit unrelated words.
      const hits = words.reduce((n, w) => {
        const re = new RegExp(`\\b${escapeRe(w)}`, "i");
        return n + (re.test(type) ? 3 : 0) + (re.test(notes) ? 1 : 0);
      }, 0);
      return { row, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits);
  return scored.map((x) => x.row);
}

/**
 * Emit a snapshot the app can import statically.
 *
 * The server bundle cannot read `scripts/color/corpus.cache.json` at runtime
 * (the file is not part of the build output), and it must not shell out to
 * Python. Importing a JSON module gives the same anchors with no filesystem
 * and no interpreter.
 */
export function emitSnapshot(path) {
  const rows = loadCorpus();
  const payload = {
    source: "ui-ux-pro-max colors.csv (github.com/…/ui-ux-pro-max), MIT licence",
    note: "Derived anchor palettes. Rules only; no brand assets. Regenerate with: node scripts/color/corpus.mjs --emit",
    builtAt: new Date().toISOString(),
    rows,
  };
  writeFileSync(path, JSON.stringify(payload, null, 2), "utf8");
  return rows.length;
}

/* CLI: refresh the cache on demand, or emit the app snapshot. */
if (process.argv[1] && process.argv[1].endsWith("corpus.mjs")) {
  const emitIndex = process.argv.indexOf("--emit");
  if (emitIndex >= 0) {
    const target = process.argv[emitIndex + 1];
    if (!target) {
      console.error("usage: node scripts/color/corpus.mjs --emit <path>");
      process.exit(1);
    }
    const n = emitSnapshot(target);
    console.log(`emitted ${n} anchors → ${target}`);
  } else if (process.argv.includes("--refresh") || !existsSync(CACHE)) {
    refreshCorpus();
  } else {
    const rows = loadCorpus();
    console.log(`corpus cached: ${rows.length} anchors (${CACHE})`);
    console.log("use --refresh to rebuild, --emit <path> to snapshot for the app");
  }
}
