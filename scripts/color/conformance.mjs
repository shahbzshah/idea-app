/**
 * Conformance checks, transcribed from the skills that actually specify them.
 *
 * These do NOT feed the 100-point score. The score is calibrated against the
 * curated catalogue; these are a separate checklist so a palette can score
 * well and still be told it breaks a named rule.
 *
 * Two tiers, because the research separated them:
 *
 *   floor  — cross-industry. Violating it is a defect in any design system.
 *   style  — one house's taste. Hallmark's own themes tint every grey toward
 *            the anchor hue and never use a pure white surface; the curated
 *            catalogue does the opposite in 62 of 62 cases. Useful as a
 *            direction, wrong as a quality bar.
 *
 * Sources:
 * - Hallmark `references/craft.md` §2 Colour (MIT): OKLCH, paper/ink L ranges,
 *   tinted neutrals, one accent at chroma 0.12–0.22, never a pure absolute.
 * - unslop pass 2 (CC BY 4.0, Damir Sokolovsky): one grey set tinted toward the
 *   product's world, three text colours, one accent.
 * - Anthropic `frontend-design` (Apache 2.0): names cream + serif + terracotta
 *   as the generated default, plus near-black + acid accent.
 * - diagram-design (MIT): one accent for the one or two things that matter.
 */

import { hexToOklch } from "./oklch.mjs";
import { contrast } from "./contrast.mjs";

const lch = (hex) => hexToOklch(hex) ?? { L: 0, C: 0, h: 0 };

/**
 * @param {import("./tokens.mjs").ColorTokens} t
 * @param {"dark"|"light"} mode
 * @returns {{ id: string; label: string; tier: "floor"|"style"; pass: boolean; detail: string }[]}
 */
export function checkConformance(t, mode) {
  const out = [];
  const add = (id, label, tier, pass, detail) => out.push({ id, label, tier, pass, detail });

  const bg = lch(t.bg);
  const surface = lch(t.surface);
  const ink = lch(t.ink);
  const primary = lch(t.primary);

  /* ---- floor ------------------------------------------------------------ */

  /* Hallmark: one accent at chroma 0.12–0.22. Wide enough to cover the
     catalogue, narrow enough to catch an accent that is really a second grey. */
  const accentC = lch(t.accent).C;
  add("accent", "Accent carries colour", "floor", accentC >= 0.08 && accentC <= 0.26, `C ${accentC.toFixed(3)}`);

  /* Anthropic frontend-design: cream paper + terracotta accent is the named
     generated default. */
  const cream = bg.L > 0.88 && bg.h >= 50 && bg.h <= 110 && bg.C >= 0.006 && bg.C <= 0.04;
  const terracotta = primary.h >= 12 && primary.h <= 42 && primary.C >= 0.08;
  add(
    "cream",
    "Not cream + terracotta",
    "floor",
    !(cream && terracotta),
    cream && terracotta ? "cream paper + terracotta accent (named AI default)" : "clear"
  );

  /* unslop / diagram-design: one accent for the one or two things that matter.
     More than two competing saturated roles is the "rainbow dashboard" tell. */
  const loud = ["primary", "secondary", "accent"].filter((k) => lch(t[k]).C > 0.17).length;
  add("oneAccent", "At most two loud roles", "floor", loud <= 2, `${loud} role(s) above C 0.17`);

  /* Body text has to be readable regardless of house style. Judge it by
     contrast, not lightness: a dark-blue ink at L 39 on near-white paper is
     8.9:1 and perfectly fine, but an L-threshold called it a defect. */
  const inkContrast = contrast(t.ink, t.bg);
  add("inkFloor", "Body text readable (≥7:1)", "floor", inkContrast >= 7, `${inkContrast.toFixed(2)}:1`);

  /* ---- style (Hallmark's material rules) -------------------------------- */

  const paperL = mode === "dark" ? [0.08, 0.22] : [0.88, 0.99];
  add(
    "paper",
    "Paper lightness in Hallmark range",
    "style",
    bg.L >= paperL[0] && bg.L <= paperL[1],
    `L ${(bg.L * 100).toFixed(1)} (want ${paperL[0] * 100}–${paperL[1] * 100})`
  );

  const inkL = mode === "dark" ? [0.84, 0.98] : [0.12, 0.30];
  add(
    "ink",
    "Ink lightness in Hallmark range",
    "style",
    ink.L >= inkL[0] && ink.L <= inkL[1],
    `L ${(ink.L * 100).toFixed(1)} (want ${inkL[0] * 100}–${inkL[1] * 100})`
  );

  /* Hallmark tints every grey toward the anchor; the catalogue does not. */
  const neutralKeys = ["bg", "surface", "surface2", "border", "inkMuted"];
  const minTint = Math.min(...neutralKeys.map((k) => lch(t[k]).C));
  add("tinted", "Greys tinted, not pure", "style", minTint >= 0.003, `min C ${minTint.toFixed(4)}`);

  const pure =
    ["#ffffff", "#000000"].includes(t.bg.toLowerCase()) ||
    ["#ffffff", "#000000"].includes(t.surface.toLowerCase());
  add("absolute", "No pure white/black surface", "style", !pure, pure ? "pure absolute used" : "tinted surface");

  return out;
}

/** "5/5 floor · 2/4 style" */
export function conformanceSummary(checks) {
  const count = (tier) => {
    const list = checks.filter((c) => c.tier === tier);
    return `${list.filter((c) => c.pass).length}/${list.length}`;
  };
  return `floor ${count("floor")} · style ${count("style")}`;
}
