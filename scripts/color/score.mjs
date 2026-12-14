/**
 * The rubric. 100 points, every check measurable.
 *
 * Design notes:
 *
 * 1. Checks are BANDS, not pass/fail. A 15:1 body ratio and a 9:1 body ratio
 *    both pass WCAG, but they are not equally good — pass/fail scoring made
 *    every generated candidate score 100 and the ranking meaningless.
 *
 * 2. Some checks exist because the generator does NOT guarantee them: two
 *    brand roles can end up near each other by coincidence, and the primary
 *    can lose its dominance after gamut mapping. Those are the checks that
 *    actually discriminate between candidates.
 *
 * Each check returns 0..1 plus a human detail string, so a losing candidate
 * can say why ("muted text 3.9:1 on surface") instead of just a number.
 */

import { contrast } from "./contrast.mjs";
import { hexToOklch, hueDistance, deltaE } from "./oklch.mjs";
import { roleSeparation } from "./generate.mjs";

const HOUSE_BG = "#12131a";
const HOUSE_PRIMARY = "#9ee939";

/** Expected secondary/accent offsets per scheme, in degrees. */
/* Tolerances are on the SHORTEST hue distance (0..180), not the signed
   offset — a triadic accent at +240° is 120° away, and comparing 120 against
   a 225–255 window rejected every correct triadic palette. */
const SCHEME_TOLERANCE = {
  analogous: { secondary: [18, 58], accent: [18, 58] },
  complementary: { secondary: [165, 180], accent: [130, 180] },
  split: { secondary: [135, 165], accent: [135, 165] },
  triadic: { secondary: [105, 135], accent: [105, 135] },
};

/**
 * Score a value against an ideal band with linear falloff on both sides.
 * 0 outside [lo, hi], 1 inside [idealLo, idealHi].
 */
function band(value, lo, idealLo, idealHi, hi) {
  if (!Number.isFinite(value)) return 0;
  if (value <= lo || value >= hi) return 0;
  if (value >= idealLo && value <= idealHi) return 1;
  if (value < idealLo) return (value - lo) / (idealLo - lo);
  return (hi - value) / (hi - idealHi);
}

const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

/**
 * @param {import("./tokens.mjs").PaletteV2} palette
 * @param {{ category?: string, hueBand?: [number, number] }} [intent]
 * @param {{ skip?: string[] }} [options] checks that cannot be judged (used by
 *   calibration, where a DESIGN.md may not state every role and the missing
 *   ones are derived rather than measured)
 */
export function scorePalette(palette, intent = {}, options = {}) {
  const t = palette.tokens;
  const checks = [];
  const issues = [];
  const skip = new Set(options.skip ?? []);

  const add = (id, label, weight, value, detail) => {
    if (skip.has(id)) return;
    const v = Math.max(0, Math.min(1, value));
    checks.push({ id, label, weight, value: v, detail });
    if (v < 0.8) issues.push(`${label}: ${detail}`);
  };

  /* 1 + 2. Body text. The ideal is comfortable reading, not maximum contrast:
     pure black on pure white is 21:1 and reads as harsh. */
  // No upper penalty. Near-black on white lands at 19–21:1, and the curated
  // catalogue is full of exactly that — calling it "harsh" was taste, not a
  // rule, and it cost real palettes 15 points.
  const inkBg = contrast(t.ink, t.bg);
  add("bodyBg", "Body text on background", 10, Math.min(1, Math.max(0, (inkBg - 5.5) / (9 - 5.5))), `${inkBg.toFixed(2)}:1`);

  const inkSurface = contrast(t.ink, t.surface);
  add("bodySurface", "Body text on surface", 8, Math.min(1, Math.max(0, (inkSurface - 5) / (8 - 5))), `${inkSurface.toFixed(2)}:1`);

  /* 3 + 4. The tokens the old library never had. */
  // Ramp only, no upper penalty: a near-black button with white text is
  // 17:1 and perfectly normal. Only failing to reach 4.5 is a defect.
  const onPrimary = contrast(t.onPrimary, t.primary);
  add("onPrimary", "Text on primary", 10, Math.min(1, Math.max(0, (onPrimary - 3.5) / (4.6 - 3.5))), `${onPrimary.toFixed(2)}:1`);

  const onSecondary = contrast(t.onSecondary, t.secondary);
  add("onSecondary", "Text on secondary", 5, Math.min(1, Math.max(0, (onSecondary - 3.5) / (4.6 - 3.5))), `${onSecondary.toFixed(2)}:1`);

  /* 5. Muted text still carries metadata everywhere. */
  const muted = contrast(t.inkMuted, t.surface);
  add("muted", "Muted text on surface", 8, band(muted, 3, 5, 9, 13), `${muted.toFixed(2)}:1`);

  /* 5b. "Gray text on colour" is one of the ten AI tells (anti-slop map #7):
     muted text should be neutral grey, not a washed-out tint of the brand.
     A tinted grey at low chroma reads as a faded accent and muddies the page. */
  const mutedC = hexToOklch(t.inkMuted)?.C ?? 0;
  add(
    "neutralMuted",
    "Muted text is neutral",
    4,
    band(mutedC, 0, 0, 0.035, 0.08),
    `C ${mutedC.toFixed(3)}`
  );

  /* 6. A hairline must be visible but not a hard rule. */
  const borderRatio = contrast(t.surface, t.border);
  add("border", "Border visible on surface", 6, band(borderRatio, 1.12, 1.2, 1.9, 2.6), `${borderRatio.toFixed(2)}:1`);

  /* 7. Roles must be DISTINGUISHABLE, not hue-distant. The curated catalogue
     proves the point: 60 of 62 professional palettes put primary and
     secondary on the same hue family (a brand scale, e.g. #2563EB and
     #3B82F6). Demanding 15–30° of hue separation rejected nearly all of them.
     ΔE is the real property: two roles are distinct when a person can tell
     them apart, whether by hue, lightness or chroma. */
  const dSepSecondary = deltaE(t.primary, t.secondary);
  const dSepAccent = deltaE(t.primary, t.accent);
  const rampDE = (d) => Math.min(1, Math.max(0, (d - 0.03) / (0.09 - 0.03)));
  add(
    "separation",
    "Brand roles are distinguishable",
    13,
    rampDE(dSepAccent) * 0.55 + rampDE(dSepSecondary) * 0.45,
    `ΔE ${dSepSecondary.toFixed(2)} secondary / ${dSepAccent.toFixed(2)} accent`
  );

  /* 8. Harmony — the roles should belong to one scheme, not be random.
     Anchors from the curated catalogue have no scheme, so the check is
     skipped for them (scorePalette is called with skip: ["harmony"]). */
  const tol = SCHEME_TOLERANCE[palette.scheme] ?? SCHEME_TOLERANCE.analogous;
  const hueSep = roleSeparation(t);
  const okSecondary = inRange(hueSep.secondary, tol.secondary);
  const okAccent = inRange(hueSep.accent, tol.accent);
  add(
    "harmony",
    `Harmony holds (${palette.scheme})`,
    8,
    okSecondary && okAccent ? 1 : okSecondary || okAccent ? 0.5 : 0,
    `${okSecondary ? "secondary ok" : "secondary off"} / ${okAccent ? "accent ok" : "accent off"}`
  );

  /* 9. The three surfaces must actually be three different lightnesses. */
  const lBg = hexToOklch(t.bg)?.L ?? 0;
  const lSurface = hexToOklch(t.surface)?.L ?? 0;
  const lSurface2 = hexToOklch(t.surface2)?.L ?? 0;
  // Order-independent: sort the three lightnesses and grade the two gaps
  // between them. Light mode legitimately puts surface above bg, dark mode
  // below; both are ladders, only the spacing matters.
  // Real systems step surfaces by ~0.015–0.06 L, not 0.03+; the tighter band
  // matches the catalogue (Muted / Card / Background sit close together).
  const sorted = [lBg, lSurface, lSurface2].sort((a, b) => a - b);
  const pairs = [sorted[1] - sorted[0], sorted[2] - sorted[1]];
  const ladder = pairs.reduce((sum, d) => sum + band(d, 0.008, 0.015, 0.06, 0.15), 0) / pairs.length;
  add("ladder", "Surfaces are distinct", 8, ladder, pairs.map((d) => d.toFixed(3)).join(" / "));

  /* 10. Chroma discipline — three neon roles read as a carnival, but an
     all-grey palette has no brand. Reward 1–2 vivid roles. */
  const chromas = ["primary", "secondary", "accent"].map((k) => hexToOklch(t[k])?.C ?? 0);
  const hot = chromas.filter((c) => c > 0.17).length;
  const maxC = Math.max(...chromas);
  const vivid = band(maxC, 0.06, 0.11, 0.22, 0.3);
  add("chroma", "Chroma is vivid but restrained", 6, (hot <= 2 ? 1 : 0.4) * vivid, `peak C ${maxC.toFixed(3)}, ${hot} role(s) above 0.17`);

  /* 11. Semantic fit — finance should not come out pink. */
  let semantic = 1;
  let semanticDetail = "no category";
  if (intent.hueBand) {
    const [lo, hi] = intent.hueBand;
    const h = palette.baseHue;
    const dist = h >= lo && h <= hi ? 0 : Math.min(hueDistance(h, lo), hueDistance(h, hi));
    semantic = band(dist, 60, 0, 1, 45);
    semanticDetail = `${Math.round(h)}° vs band ${lo}–${hi}`;
  }
  add("semantic", "Hue fits the app type", 6, semantic, semanticDetail);

  /* 12. Secondary and accent must not collapse into each other. This is NOT
     guaranteed by the generator and is a real source of flat-looking UIs. */
  const secHue = hexToOklch(t.secondary)?.h ?? 0;
  const accHue = hexToOklch(t.accent)?.h ?? 0;
  const dSecAccent = deltaE(t.secondary, t.accent);
  add(
    "roleDistinction",
    "Secondary and accent differ",
    6,
    Math.min(1, Math.max(0, (dSecAccent - 0.03) / (0.1 - 0.03))),
    `ΔE ${dSecAccent.toFixed(2)}`
  );

  /* 13. The primary must out-rank the secondary, or two buttons carry equal
     weight. The ACCENT is deliberately exempt: real design systems routinely
     use a more saturated accent than the primary (it is meant to pop), and
     penalising that was wrong — calibration against the 134 DESIGN.md files
     flagged it immediately. */
  const cP = hexToOklch(t.primary)?.C ?? 0;
  const cS = hexToOklch(t.secondary)?.C ?? 0;
  const dominance = cP - cS;
  add("dominance", "Primary leads the hierarchy", 1, band(dominance, -0.05, 0.002, 0.1, 0.2), `ΔC ${dominance >= 0 ? "+" : ""}${dominance.toFixed(3)}`);

  /* 14. Distinct from the app's own theme, but low weight: uniqueness is worth
     something, not everything. */
  const dPrimary = deltaE(t.primary, HOUSE_PRIMARY);
  const dBg = deltaE(t.bg, HOUSE_BG);
  // Being further from the house theme is better, with no upper penalty —
  // a light palette is necessarily far from a dark house theme.
  const distinct = Math.min(1, Math.max(0, (Math.max(dPrimary, dBg) - 0.02) / (0.08 - 0.02)));
  add("distinctive", "Distinct from the house theme", 1, distinct, `ΔE ${Math.max(dPrimary, dBg).toFixed(3)}`);

  // Renormalise over the checks that actually ran, so skipping one does not
  // silently cap the maximum at 94.
  const maxWeight = checks.reduce((sum, c) => sum + c.weight, 0);
  const earned = checks.reduce((sum, c) => sum + c.weight * c.value, 0);
  const total = maxWeight > 0 ? (earned / maxWeight) * 100 : 0;

  return { score: Math.round(total * 10) / 10, checks, issues };
}
