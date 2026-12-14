#!/usr/bin/env node
/**
 * Engine tests. Pure Node, no dependencies.
 *
 *   node scripts/color-test.mjs
 *
 * Covers the things that silently break colour systems: conversion drift,
 * hue shifting under gamut mapping, non-determinism, and a generated palette
 * shipping with unreadable text.
 */

import {
  parseHex,
  toHex,
  rgbToOklab,
  oklchToHex,
  hexToOklch,
  hueDistance,
  maxChroma,
} from "./color/oklch.mjs";
import { contrast } from "./color/contrast.mjs";
import { generatePalette, roleSeparation, variantFromAnchor } from "./color/generate.mjs";
import { generateCandidates, bestPalettes } from "./color/index.mjs";
import { loadCorpus, anchorToPalette } from "./color/corpus.mjs";
import { scorePalette } from "./color/score.mjs";
import { isComplete, TOKEN_KEYS } from "./color/tokens.mjs";

let passed = 0;
let failed = 0;

function ok(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failed++;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const near = (a, b, eps) => Math.abs(a - b) <= eps;

/* ------------------------------------------------------------ colour ---- */

ok("hex round-trips", toHex(parseHex("#9ee939")) === "#9ee939", toHex(parseHex("#9ee939")));
ok("3-digit hex expands", toHex(parseHex("#abc")) === "#aabbcc");
ok("bad hex rejected", parseHex("not-a-colour") === null);

const white = rgbToOklab(parseHex("#ffffff"));
const black = rgbToOklab(parseHex("#000000"));
ok("white L ≈ 1", near(white.L, 1, 0.002), white.L.toFixed(4));
ok("black L ≈ 0", near(black.L, 0, 0.002), black.L.toFixed(4));

let drift = 0;
for (const hex of ["#000000", "#ffffff", "#9ee939", "#ff671a", "#2563eb", "#7c3aed", "#12131a", "#f7f7f8"]) {
  const back = oklchToHex(hexToOklch(hex));
  const a = parseHex(hex);
  const b = parseHex(back);
  drift = Math.max(drift, Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
}
ok("oklch round-trip drift < 1/255", drift < 1 / 255, drift.toFixed(5));

ok("hueDistance wraps", hueDistance(350, 10) === 20, `${hueDistance(350, 10)}`);

// Requesting an impossible chroma must reduce C, never shift the hue.
let worstHue = 0;
for (let h = 0; h < 360; h += 15) {
  for (const L of [0.2, 0.5, 0.8]) {
    const hex = oklchToHex({ L, C: 0.4, h });
    const back = hexToOklch(hex);
    worstHue = Math.max(worstHue, hueDistance(h, back.h));
  }
}
ok("gamut mapping preserves hue", worstHue < 4, `max drift ${worstHue.toFixed(1)}°`);
ok("maxChroma is finite", maxChroma(0.5, 30) >= 0 && maxChroma(0.5, 30) < 0.4);

/* ---------------------------------------------------------- contrast ---- */

ok("white/black = 21", near(contrast("#ffffff", "#000000"), 21, 0.01), contrast("#ffffff", "#000000").toFixed(2));
ok("same colour = 1", near(contrast("#123456", "#123456"), 1, 1e-9));

/* --------------------------------------------------------- generator ---- */

const A = generatePalette({ seed: "project-abc", mode: "dark", hue: 150, scheme: "split" });
const B = generatePalette({ seed: "project-abc", mode: "dark", hue: 150, scheme: "split" });
ok("deterministic", JSON.stringify(A.tokens) === JSON.stringify(B.tokens));

const C = generatePalette({ seed: "project-abc", mode: "dark", hue: 150, scheme: "split" });
const D = generatePalette({ seed: "project-xyz", mode: "dark", hue: 150, scheme: "split" });
ok("different seed changes colours", JSON.stringify(C.tokens) !== JSON.stringify(D.tokens));

ok("all 16 tokens present", isComplete(A.tokens), `${TOKEN_KEYS.length} keys`);

/* 200 seeds × both modes must clear the hard gates. This is the test that
   would have caught "white text on lime". */
let worstInk = Infinity;
let worstInkSurface = Infinity;
let worstOnPrimary = Infinity;
let worstOnSecondary = Infinity;
let worstMuted = Infinity;
let worstSeparation = Infinity;
for (let i = 0; i < 200; i++) {
  for (const mode of ["dark", "light"]) {
    const p = generatePalette({ seed: `seed-${i}`, mode });
    const t = p.tokens;
    worstInk = Math.min(worstInk, contrast(t.ink, t.bg));
    worstInkSurface = Math.min(worstInkSurface, contrast(t.ink, t.surface));
    worstOnPrimary = Math.min(worstOnPrimary, contrast(t.onPrimary, t.primary));
    worstOnSecondary = Math.min(worstOnSecondary, contrast(t.onSecondary, t.secondary));
    worstMuted = Math.min(worstMuted, contrast(t.inkMuted, t.surface));
    const sep = roleSeparation(t);
    worstSeparation = Math.min(worstSeparation, sep.accent, sep.secondary);
  }
}
ok("ink/bg ≥ 7 everywhere", worstInk >= 7, `worst ${worstInk.toFixed(2)}`);
ok("ink/surface ≥ 7 everywhere", worstInkSurface >= 7, `worst ${worstInkSurface.toFixed(2)}`);
ok("on-primary ≥ 4.5 everywhere", worstOnPrimary >= 4.5, `worst ${worstOnPrimary.toFixed(2)}`);
ok("on-secondary ≥ 4.5 everywhere", worstOnSecondary >= 4.5, `worst ${worstOnSecondary.toFixed(2)}`);
ok("muted text ≥ 4.5 everywhere", worstMuted >= 4.5, `worst ${worstMuted.toFixed(2)}`);
ok("roles separated ≥ 15°", worstSeparation >= 15, `worst ${worstSeparation.toFixed(1)}°`);

/* ------------------------------------------------------------ scorer ---- */

const good = generatePalette({ seed: "good", mode: "dark", hue: 150, scheme: "split" });
const goodScore = scorePalette(good);
const broken = { ...good, tokens: { ...good.tokens, ink: good.tokens.bg } };
const brokenScore = scorePalette(broken);
ok("scorer rewards readable palettes", goodScore.score > brokenScore.score, `${goodScore.score} vs ${brokenScore.score}`);
ok("score within 0..100", goodScore.score >= 0 && goodScore.score <= 100, `${goodScore.score}`);
ok("checks sum to 100 weight", goodScore.checks.reduce((s, c) => s + c.weight, 0) === 100);

/* ------------------------------------------------------------ ranking --- */

const list = bestPalettes({ seed: "rank", mode: "dark" }, { n: 200, top: 5 });
ok("shortlist size", list.length === 5, `${list.length}`);
ok("shortlist sorted", list.every((p, i) => i === 0 || list[i - 1].score >= p.score));
const buckets = new Set(list.map((p) => `${p.mode}|${p.scheme}|${Math.round(p.baseHue / 20)}`));
ok("shortlist deduped", buckets.size === list.length);

const all = generateCandidates({ seed: "rank", mode: "dark" }, 50);
ok("candidates all scored", all.every((p) => typeof p.score === "number" && p.score > 0));

/* ------------------------------------------------------- anchor corpus --- */

// The rubric is only trustworthy if the curated catalogue scores well under
// it. If a professional palette fails these gates, the rubric is wrong — not
// the palette. Skipped when the corpus cache has not been built yet.
try {
  const rows = loadCorpus();
  const scored = rows
    .map((r) => anchorToPalette(r))
    .filter(Boolean)
    .map((p) => ({ name: p.name, ...scorePalette(p, {}, { skip: ["harmony", "semantic"] }) }));

  if (scored.length >= 20) {
    scored.sort((a, b) => a.score - b.score);
    const median = scored[Math.floor(scored.length / 2)].score;
    ok("catalogue anchors score high", median >= 90, `median ${median}, min ${scored[0].score}, n ${scored.length}`);
    ok("no catalogue anchor is broken", scored[0].score >= 70, `worst ${scored[0].score} (${scored[0].name})`);
  } else {
    console.log("SKIP anchor corpus — run `node scripts/color/corpus.mjs --refresh`");
  }
} catch (err) {
  console.log(`SKIP anchor corpus — ${err.message}`);
}

// Deriving from an anchor must never break contrast, at any variance.
const sample = loadCorpusSafe();
if (sample) {
  let worst = Infinity;
  for (const row of sample.slice(0, 12)) {
    const anchor = anchorToPalette(row);
    if (!anchor) continue;
    for (let i = 0; i < 20; i++) {
      const v = variantFromAnchor(anchor, `t${i}`, { variance: 2 });
      worst = Math.min(worst, contrast(v.tokens.onPrimary, v.tokens.primary), contrast(v.tokens.onSecondary, v.tokens.secondary));
    }
  }
  if (Number.isFinite(worst)) ok("anchor variants keep on-colour contrast", worst >= 4.5, `worst ${worst.toFixed(2)}`);
}

function loadCorpusSafe() {
  try {
    return loadCorpus();
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------- report --- */

console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed === 0 ? "ALL PASS" : "FAILURES");
process.exit(failed === 0 ? 0 : 1);
