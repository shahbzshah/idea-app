/**
 * Candidate generation.
 *
 * Every palette is derived from a seed string (the project id), so the same
 * project always gets the same colours — the palette is baked into Stitch
 * prompts and generated docs, and a palette that changes between runs would
 * silently invalidate both.
 *
 * The important difference from the old keyword library: roles are placed by
 * *harmony* with a minimum separation, so the accent can no longer land 2° from
 * the primary (which is what made 13 of the 17 old palettes feel flat).
 */

import { oklchToHex, hexToOklch, rgbToOklch, parseHex, hueDistance, rotateHue } from "./oklch.mjs";
import { bestTextOn, contrast } from "./contrast.mjs";

/* ---------------------------------------------------------------- rng ---- */

/** djb2 — stable across runs and platforms. */
export function hashSeed(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h;
}

/** Small, fast, deterministic PRNG. Never Math.random in this pipeline. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ categories - */

/**
 * Hue bands per app type. A band (not a single hue) keeps the semantic
 * association — finance should not come out pink — while still letting the
 * engine explore.
 */
export const CATEGORY_BANDS = {
  finance: { hue: [140, 195], mode: "dark" },
  trading: { hue: [140, 195], mode: "dark" },
  crypto: { hue: [135, 200], mode: "dark" },
  money: { hue: [140, 185], mode: "light" },
  budget: { hue: [135, 180], mode: "light" },
  health: { hue: [115, 170], mode: "light" },
  fitness: { hue: [115, 165], mode: "light" },
  habit: { hue: [110, 165], mode: "light" },
  meditation: { hue: [175, 215], mode: "light" },
  sleep: { hue: [230, 275], mode: "dark" },
  wellbeing: { hue: [130, 180], mode: "light" },
  food: { hue: [10, 45], mode: "light" },
  recipe: { hue: [8, 42], mode: "light" },
  coffee: { hue: [20, 45], mode: "light" },
  travel: { hue: [185, 225], mode: "light" },
  weather: { hue: [190, 220], mode: "light" },
  music: { hue: [265, 320], mode: "dark" },
  video: { hue: [265, 320], mode: "dark" },
  photo: { hue: [275, 330], mode: "light" },
  art: { hue: [280, 335], mode: "light" },
  dating: { hue: [325, 355], mode: "light" },
  social: { hue: [300, 345], mode: "light" },
  education: { hue: [205, 250], mode: "light" },
  productivity: { hue: [215, 260], mode: "light" },
  note: { hue: [220, 265], mode: "light" },
  task: { hue: [205, 245], mode: "light" },
  shopping: { hue: [15, 45], mode: "light" },
  travel_note: { hue: [190, 220], mode: "light" },
  gaming: { hue: [285, 330], mode: "dark" },
  nature: { hue: [90, 150], mode: "light" },
  pet: { hue: [30, 70], mode: "light" },
  sport: { hue: [95, 145], mode: "light" },
};

/** Category keywords in priority order (first match wins). */
const CATEGORY_ORDER = [
  "trading",
  "crypto",
  "finance",
  "budget",
  "money",
  "health",
  "fitness",
  "habit",
  "meditation",
  "sleep",
  "wellbeing",
  "food",
  "recipe",
  "coffee",
  "travel",
  "weather",
  "music",
  "video",
  "photo",
  "art",
  "dating",
  "social",
  "education",
  "productivity",
  "note",
  "task",
  "shopping",
  "gaming",
  "nature",
  "pet",
  "sport",
];

/** Find the band for a free-text intent (title + pitch + features). */
export function detectCategory(text = "") {
  const t = text.toLowerCase();
  for (const key of CATEGORY_ORDER) {
    if (t.includes(key)) return { key, ...CATEGORY_BANDS[key] };
  }
  return { key: null, hue: [0, 360], mode: null };
}

/* --------------------------------------------------------------- naming -- */

const HUE_NAMES = [
  [15, "Ember"],
  [35, "Amber"],
  [55, "Brass"],
  [78, "Citron"],
  [100, "Lime"],
  [132, "Fern"],
  [162, "Jade"],
  [192, "Teal"],
  [222, "Cyan"],
  [252, "Azure"],
  [282, "Indigo"],
  [312, "Violet"],
  [338, "Magenta"],
  [360, "Rose"],
];

function hueName(h) {
  for (const [max, name] of HUE_NAMES) if (h <= max) return name;
  return "Rose";
}

const SCHEME_WORD = {
  analogous: "Drift",
  complementary: "Split",
  split: "Split",
  triadic: "Trio",
};

/* ------------------------------------------------------------- build ----- */

/** Pick the best readable foreground and nudge L until it clears 4.5. */
function ensureReadable(h, { L, C, h: _h, direction }) {
  let l = L;
  for (let i = 0; i < 24; i++) {
    const hex = oklchToHex({ L: l, C, h });
    const best = bestTextOn(hex);
    if (best.ratio >= 4.6) return { hex, on: best.hex, L: l };
    l = direction === "down" ? l - 0.015 : l + 0.015;
    if (l < 0.22 || l > 0.94) break;
  }
  const hex = oklchToHex({ L: l, C, h });
  const best = bestTextOn(hex);
  return { hex, on: best.hex, L: l };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/**
 * Generate one candidate.
 *
 * @param {object} intent
 * @param {string} intent.seed          stable seed (project id)
 * @param {"dark"|"light"|null} [intent.mode]
 * @param {string} [intent.category]    category key, or free text to detect
 * @param {number} [intent.hue]         force base hue
 * @param {"analogous"|"complementary"|"split"|"triadic"} [intent.scheme]
 * @returns {import("./tokens.mjs").PaletteV2}
 */
export function generatePalette(intent) {
  const seed = String(intent.seed ?? "seed");
  const rng = mulberry32(hashSeed(seed));

  const detected = intent.category
    ? CATEGORY_BANDS[intent.category] ?? detectCategory(intent.category)
    : { hue: [0, 360], mode: null };

  const mode = intent.mode ?? detected.mode ?? (rng() > 0.55 ? "dark" : "light");
  const [lo, hi] = detected.hue ?? [0, 360];
  const baseHue = clamp(
    typeof intent.hue === "number" ? intent.hue : lo + rng() * (hi - lo),
    0,
    360
  );

  const scheme = intent.scheme ?? (["analogous", "complementary", "split", "triadic"][Math.floor(rng() * 4)]);

  // Hue placement per scheme. Secondary and accent are deliberately far from
  // the primary — that separation is the whole point.
  let secondaryOffset;
  let accentOffset;
  if (scheme === "analogous") {
    secondaryOffset = 30 + rng() * 12;
    accentOffset = -(30 + rng() * 12);
  } else if (scheme === "complementary") {
    secondaryOffset = 180;
    accentOffset = 180 + (rng() > 0.5 ? 38 : -38);
  } else if (scheme === "split") {
    secondaryOffset = 150;
    accentOffset = 210;
  } else {
    secondaryOffset = 120;
    accentOffset = 240;
  }

  const secondaryHue = rotateHue(baseHue, secondaryOffset);
  const accentHue = rotateHue(baseHue, accentOffset);

  let tokens;

  if (mode === "dark") {
    const bgL = 0.145 + rng() * 0.03;
    const bgC = 0.012 + rng() * 0.01;
    const primary = ensureReadable(baseHue, {
      L: 0.72 + rng() * 0.06,
      C: 0.15 + rng() * 0.035,
      direction: "up",
    });
    const secondary = ensureReadable(secondaryHue, {
      L: 0.62 + rng() * 0.05,
      C: 0.11 + rng() * 0.03,
      direction: "up",
    });

    tokens = {
      bg: oklchToHex({ L: bgL, C: bgC, h: baseHue }),
      surface: oklchToHex({ L: bgL + 0.035, C: bgC * 0.9, h: baseHue }),
      surface2: oklchToHex({ L: bgL + 0.07, C: bgC * 0.8, h: baseHue }),
      border: oklchToHex({ L: bgL + 0.13, C: 0.01, h: baseHue }),
      ink: oklchToHex({ L: 0.95, C: 0.008, h: baseHue }),
      inkMuted: oklchToHex({ L: 0.74, C: 0.012, h: baseHue }),
      inkSubtle: oklchToHex({ L: 0.62, C: 0.012, h: baseHue }),
      primary: primary.hex,
      onPrimary: primary.on,
      secondary: secondary.hex,
      onSecondary: secondary.on,
      accent: oklchToHex({ L: 0.82, C: 0.105, h: accentHue }),
      success: oklchToHex({ L: 0.74, C: 0.14, h: 150 }),
      warning: oklchToHex({ L: 0.80, C: 0.15, h: 78 }),
      danger: oklchToHex({ L: 0.70, C: 0.17, h: 27 }),
      focusRing: oklchToHex({ L: 0.84, C: 0.16, h: baseHue }),
    };
  } else {
    // Light elevation: the page is dimmer than the card, and the inset
    // surface is dimmer still. Gaps are wide enough that the ladder check
    // sees three distinct surfaces, not three near-whites.
    const bgL = 0.955 - rng() * 0.008;
    const bgC = 0.006 + rng() * 0.009;
    const primary = ensureReadable(baseHue, {
      L: 0.48 + rng() * 0.06,
      C: 0.13 + rng() * 0.04,
      direction: "down",
    });
    const secondary = ensureReadable(secondaryHue, {
      L: 0.44 + rng() * 0.05,
      C: 0.10 + rng() * 0.02,
      direction: "down",
    });

    tokens = {
      bg: oklchToHex({ L: bgL, C: bgC, h: baseHue }),
      surface: oklchToHex({ L: 0.998, C: 0.002, h: baseHue }),
      surface2: oklchToHex({ L: 0.912, C: 0.008, h: baseHue }),
      border: oklchToHex({ L: 0.885, C: 0.008, h: baseHue }),
      ink: oklchToHex({ L: 0.22, C: 0.015, h: baseHue }),
      inkMuted: oklchToHex({ L: 0.46, C: 0.02, h: baseHue }),
      inkSubtle: oklchToHex({ L: 0.60, C: 0.02, h: baseHue }),
      primary: primary.hex,
      onPrimary: primary.on,
      secondary: secondary.hex,
      onSecondary: secondary.on,
      accent: oklchToHex({ L: 0.66, C: 0.10, h: accentHue }),
      success: oklchToHex({ L: 0.48, C: 0.13, h: 150 }),
      warning: oklchToHex({ L: 0.56, C: 0.14, h: 74 }),
      danger: oklchToHex({ L: 0.52, C: 0.18, h: 27 }),
      focusRing: oklchToHex({ L: 0.42, C: 0.17, h: baseHue }),
    };
  }

  const name = `${mode === "dark" ? "Deep" : ""} ${hueName(baseHue)} ${SCHEME_WORD[scheme]}`.trim();

  return {
    id: `gen-${seed}-${scheme}-${Math.round(baseHue)}`,
    name,
    mode,
    scheme,
    baseHue,
    seed,
    score: 0,
    tokens,
  };
}

/**
 * Derive a variant from a curated anchor palette.
 *
 * The catalogue's palettes are the design logic; this only keeps two projects
 * of the same product type from looking identical. Neutrals move ~1/6 as much
 * as the brand roles so the anchor's surface hierarchy survives, and the
 * on-colours are recomputed rather than nudged, so contrast can only improve.
 *
 * @param {import("./tokens.mjs").PaletteV2} anchor
 * @param {string} seed
 * @param {{ variance?: number }} [options] 0 = exact anchor, 1 = default, 2 = wide
 * @returns {import("./tokens.mjs").PaletteV2}
 */
export function variantFromAnchor(anchor, seed, { variance = 1 } = {}) {
  const rng = mulberry32(hashSeed(`${anchor.id}|${seed}`));
  const t = anchor.tokens;

  const hueShift = (rng() - 0.5) * 10 * variance; // ±5°
  const chromaScale = 1 + (rng() - 0.5) * 0.16 * variance; // ±8%
  const lightShift = (rng() - 0.5) * 0.04 * variance; // ±2%

  const chromatic = ["primary", "secondary", "accent", "danger", "warning", "success", "focusRing"];
  const neutrals = ["bg", "surface", "surface2", "border", "ink", "inkMuted", "inkSubtle"];

  const tokens = { ...t };
  for (const key of chromatic) {
    const c = hexToOklch(t[key]);
    if (!c) continue;
    tokens[key] = oklchToHex({
      L: clamp(c.L + lightShift * 0.6, 0.06, 0.97),
      C: Math.max(0.008, c.C * chromaScale),
      h: rotateHue(c.h, hueShift),
    });
  }
  for (const key of neutrals) {
    const c = hexToOklch(t[key]);
    if (!c) continue;
    tokens[key] = oklchToHex({
      L: clamp(c.L + lightShift * 0.15, 0.02, 0.998),
      C: c.C,
      h: rotateHue(c.h, hueShift * 0.5),
    });
  }
  tokens.onPrimary = bestTextOn(tokens.primary).hex;
  tokens.onSecondary = bestTextOn(tokens.secondary).hex;

  return {
    ...anchor,
    id: `${anchor.id}-v${Math.floor(rng() * 1e6).toString(36)}`,
    name: `${anchor.name} · v${Math.floor(rng() * 90 + 10)}`,
    seed,
    scheme: "anchor",
    variantOf: anchor.name,
    tokens,
  };
}

/** Total hue separation between the three brand roles, for diagnostics. */
export function roleSeparation(tokens) {
  const p = rgbToOklch(parseHex(tokens.primary));
  const s = rgbToOklch(parseHex(tokens.secondary));
  const a = rgbToOklch(parseHex(tokens.accent));
  if (!p || !s || !a) return { secondary: 0, accent: 0 };
  return {
    secondary: hueDistance(p.h, s.h),
    accent: hueDistance(p.h, a.h),
    primaryChroma: p.C,
  };
}

/** Convenience re-export so callers do not import contrast directly. */
export { contrast };
