/**
 * WCAG 2.x contrast, computed from the same sRGB pipeline as the rest of the
 * engine (no duplicate colour math).
 */

import { parseHex, srgbToLinear } from "./oklch.mjs";

/** WCAG relative luminance of a hex colour (0..1). */
export function luminance(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return 0;
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two hex colours, 1..21. */
export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE = "#ffffff";
const BLACK = "#000000";

/**
 * The best readable foreground for a fill: whichever of white/black has the
 * higher ratio. Returns the colour *and* the ratio so callers can gate on it.
 */
export function bestTextOn(hex) {
  const onWhite = contrast(WHITE, hex);
  const onBlack = contrast(BLACK, hex);
  return onWhite >= onBlack
    ? { hex: WHITE, ratio: onWhite }
    : { hex: BLACK, ratio: onBlack };
}

/** Contrast of a foreground against every one of several backgrounds. */
export function minContrastAgainst(fg, backgrounds) {
  return backgrounds.reduce((min, bg) => Math.min(min, contrast(fg, bg)), Infinity);
}

/**
 * Map a measured ratio onto 0..1 with a linear ramp between `fail` and `pass`.
 * Below `fail` scores 0, at or above `pass` scores 1 — no cliff edges, so the
 * scorer can tell a near-miss from a disaster.
 */
export function ramp(value, fail, pass) {
  if (!Number.isFinite(value)) return 0;
  if (value <= fail) return 0;
  if (value >= pass) return 1;
  return (value - fail) / (pass - fail);
}

/** True when the ratio clears `min`. */
export function passes(value, min) {
  return Number.isFinite(value) && value >= min;
}
