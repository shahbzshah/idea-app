/**
 * Public surface of the palette engine.
 *
 *   generatePalette(intent)            one deterministic palette
 *   generateCandidates(intent, n)      n scored candidates
 *   bestPalettes(intent, { n, top })   ranked + deduped shortlist
 *
 * Nothing in src/app imports this yet, on purpose.
 */

import { generatePalette, variantFromAnchor } from "./generate.mjs";
import { scorePalette } from "./score.mjs";
import { loadCorpus, findAnchors, anchorToPalette } from "./corpus.mjs";

export { generatePalette, variantFromAnchor, detectCategory, roleSeparation, CATEGORY_BANDS } from "./generate.mjs";
export { loadCorpus, findAnchors, anchorToPalette } from "./corpus.mjs";
export { scorePalette } from "./score.mjs";
export { contrast, bestTextOn } from "./contrast.mjs";
export { hexToOklch, oklchToHex, deltaE, hueDistance } from "./oklch.mjs";
export { toLegacyPalette, describePalette, TOKEN_KEYS, isComplete } from "./tokens.mjs";

/**
 * Generate `n` candidates from one intent, varying the seed suffix so each
 * draw is different while staying reproducible from the original seed.
 *
 * @param {object} intent
 * @param {number} [n]
 */
export function generateCandidates(intent, n = 240) {
  const out = [];

  // Preferred path: derive from the curated catalogue. The skill's palettes
  // already encode industry convention, so we vary them instead of inventing.
  const anchors = anchorPalettesFor(intent);
  if (anchors.length) {
    // With only one or two matching anchors, five near-identical cards are
    // useless to judge. Widen the derivation so each variant is visibly its
    // own palette while staying on the anchor's design language.
    const variance = intent.variance ?? (anchors.length < 3 ? 2.5 : 1);
    for (let i = 0; i < n; i++) {
      const anchor = anchors[i % anchors.length];
      const palette = variantFromAnchor(anchor, `${intent.seed}#${i}`, { variance });
      if (intent.mode && palette.mode !== intent.mode) continue;
      // A derived palette has no scheme of its own, so harmony is not judged.
      // Nor is the hue band: the catalogue anchor already encodes the
      // industry's convention (finance legitimately comes out indigo), and
      // our band is a guess by comparison.
      const { score, checks, issues } = scorePalette(
        palette,
        { category: intent.category, hueBand: intent.hueBand },
        { skip: ["harmony", "semantic"] }
      );
      out.push({ ...palette, score, checks, issues });
    }
    if (out.length) return out.sort((a, b) => b.score - a.score);
  }

  // Fallback: free-form generation when no anchor matches the product type.
  for (let i = 0; i < n; i++) {
    const palette = generatePalette({ ...intent, seed: `${intent.seed}#${i}` });
    const { score, checks, issues } = scorePalette(palette, {
      category: intent.category,
      hueBand: intent.hueBand,
    });
    out.push({ ...palette, score, checks, issues });
  }
  return out.sort((a, b) => b.score - a.score);
}

/**
 * Catalogue anchors whose product type or rationale matches the intent.
 *
 * `intent.anchorRows` lets the app pass a statically imported snapshot, so the
 * server never shells out to Python or reads the scripts folder at runtime.
 */
function anchorPalettesFor(intent) {
  const text = [intent.category, intent.query, intent.title, intent.pitch, ...(intent.features ?? [])]
    .filter(Boolean)
    .join(" ");
  if (!text.trim()) return [];

  let rows = intent.anchorRows ?? null;
  if (!rows) {
    try {
      rows = loadCorpus();
    } catch {
      return []; // skill not installed → fall back to free-form
    }
  }
  if (!Array.isArray(rows) || rows.length === 0) return [];

  // Only the three closest product types. A wider pool lets a loosely
  // related palette (Food Delivery, matched on a rationale word) outscore the
  // right one and win the shortlist.
  return findAnchors(rows, text)
    .slice(0, 3)
    .map(anchorToPalette)
    .filter(Boolean);
}

/**
 * Ranked shortlist with near-duplicates collapsed: one winner per
 * (mode, scheme, 20° hue bucket) so five cards are five different ideas
 * rather than five shades of the same one.
 */
export function bestPalettes(intent, { n = 240, top = 5 } = {}) {
  const ranked = generateCandidates(intent, n);

  const take = (pool, count) => {
    const seen = new Set();
    const out = [];
    for (const p of pool) {
      // One card per anchor (variants of the same anchor are near-identical),
      // and one per (scheme, hue bucket) for free-form palettes.
      const bucket = p.variantOf
        ? `anchor|${p.variantOf}`
        : `${p.mode}|${p.scheme}|${Math.round(p.baseHue / 20)}`;
      if (seen.has(bucket)) continue;
      seen.add(bucket);
      out.push(p);
      if (out.length >= count) break;
    }
    return out;
  };

  // Dark palettes average ~1.7 points higher than light ones, so a pure
  // score sort buries light mode entirely. When the mode is not forced,
  // guarantee both so the shortlist is actually judgeable.
  let picked;
  if (intent.mode) {
    picked = take(ranked, top);
  } else {
    const dark = take(ranked.filter((p) => p.mode === "dark"), Math.ceil(top / 2));
    const light = take(ranked.filter((p) => p.mode === "light"), Math.floor(top / 2));
    picked = [...dark, ...light];
  }

  // Fill any shortfall (one anchor, or a forced mode with few matches) so the
  // sheet always shows `top` cards. Variants of one anchor are close relatives
  // — the generator widens variance in that case, see anchorPalettesFor.
  if (picked.length < top) {
    const used = new Set(picked.map((p) => p.id));
    for (const p of ranked) {
      if (picked.length >= top) break;
      if (!used.has(p.id)) {
        used.add(p.id);
        picked.push(p);
      }
    }
  }
  return picked.sort((a, b) => b.score - a.score);
}
