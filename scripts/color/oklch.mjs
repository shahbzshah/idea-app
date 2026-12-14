/**
 * Colour math: sRGB <-> OKLab <-> OKLCH, gamut mapping, ΔE.
 *
 * OKLCH is used everywhere because it is perceptually uniform: equal steps in
 * L look like equal steps in lightness, and hue is stable when you change
 * chroma. HSL lies about all three, which is why hand-tuned HSL palettes end
 * up with one muddy role.
 *
 * All public colour objects are plain { L, C, h } with h in degrees 0..360.
 * Conversions return linear-light values internally; hex in/out is sRGB.
 */

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/* ---------------------------------------------------------------- hex ---- */

/** "#rgb" | "#rrggbb" -> { r, g, b } in 0..1, or null when unparseable. */
export function parseHex(input) {
  if (typeof input !== "string") return null;
  let h = input.trim().replace(/^#/, "");
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (h.length === 8) h = h.slice(0, 6); // ignore alpha
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
}

const to255 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
const hex2 = (n) => n.toString(16).padStart(2, "0");

/** { r, g, b } in 0..1 (sRGB, gamma-encoded) -> "#rrggbb". */
export function toHex({ r, g, b }) {
  return `#${hex2(to255(r))}${hex2(to255(g))}${hex2(to255(b))}`;
}

/* ------------------------------------------------------------ transfer --- */

export function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(c) {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/* --------------------------------------------------------------- Oklab --- */

/** sRGB (0..1, gamma) -> { L, a, b } OKLab. */
export function rgbToOklab({ r, g, b }) {
  const R = srgbToLinear(r);
  const G = srgbToLinear(g);
  const B = srgbToLinear(b);

  const l = 0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B;
  const m = 0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B;
  const s = 0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

/** { L, a, b } OKLab -> linear-light { r, g, b }. May be out of gamut. */
export function oklabToLinearRgb({ L, a, b }) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}

/* --------------------------------------------------------------- Oklch --- */

export function oklabToOklch({ L, a, b }) {
  const C = Math.hypot(a, b);
  let h = (Math.atan2(b, a) * R2D + 360) % 360;
  return { L, C, h };
}

export function oklchToOklab({ L, C, h }) {
  const rad = h * D2R;
  return { L, a: C * Math.cos(rad), b: C * Math.sin(rad) };
}

/** sRGB { r, g, b } (0..1) -> { L, C, h }. */
export function rgbToOklch(rgb) {
  return oklabToOklch(rgbToOklab(rgb));
}

export function hexToOklch(hex) {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  return oklabToOklch(rgbToOklab(rgb));
}

/* -------------------------------------------------------------- gamut ---- */

/** True when linear rgb sits inside sRGB (small epsilon for rounding). */
export function inGamut(linear, eps = 1e-4) {
  return (
    linear.r >= -eps &&
    linear.r <= 1 + eps &&
    linear.g >= -eps &&
    linear.g <= 1 + eps &&
    linear.b >= -eps &&
    linear.b <= 1 + eps
  );
}

/**
 * Largest chroma at this (L, h) that still fits sRGB.
 *
 * This is the part everyone gets wrong: clamping R/G/B independently shifts
 * the hue and turns vivid colours muddy. Reducing chroma keeps L and h
 * exactly where they were asked to be.
 */
export function maxChroma(L, h, { lo = 0, hi = 0.4, steps = 24 } = {}) {
  if (inGamut(oklabToLinearRgb(oklchToOklab({ L, C: 0, h })))) {
    // binary search the boundary
    let outside = hi;
    let inside = 0;
    for (let i = 0; i < steps; i++) {
      const mid = (inside + outside) / 2;
      if (inGamut(oklabToLinearRgb(oklchToOklab({ L, C: mid, h })))) inside = mid;
      else outside = mid;
    }
    return inside;
  }
  return lo;
}

/** OKLCH -> hex, reducing chroma until it is displayable. */
export function oklchToHex({ L, C, h }) {
  const clampedL = Math.min(1, Math.max(0, L));
  const safeC = Math.min(C, maxChroma(clampedL, h));
  const linear = oklabToLinearRgb(oklchToOklab({ L: clampedL, C: safeC, h }));
  return toHex({
    r: linearToSrgb(Math.min(1, Math.max(0, linear.r))),
    g: linearToSrgb(Math.min(1, Math.max(0, linear.g))),
    b: linearToSrgb(Math.min(1, Math.max(0, linear.b))),
  });
}

/* --------------------------------------------------------------- delta --- */

/** Perceptual distance in OKLab (≈ ΔEOK). */
export function deltaE(hexA, hexB) {
  const A = parseHex(hexA);
  const B = parseHex(hexB);
  if (!A || !B) return Infinity;
  const a = rgbToOklab(A);
  const b = rgbToOklab(B);
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}

/** Shortest distance between two hues, in degrees (0..180). */
export function hueDistance(h1, h2) {
  const d = Math.abs(((h1 - h2) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** Rotate a hue by `deg`, wrapping into 0..360. */
export function rotateHue(h, deg) {
  return ((h + deg) % 360 + 360) % 360;
}
