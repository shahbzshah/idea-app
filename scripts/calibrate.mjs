#!/usr/bin/env node
/**
 * Calibration against real design systems.
 *
 * Reads the DESIGN.md files cloned into features/design-md/, pulls their colour
 * tokens out of the YAML frontmatter, maps them onto our 16-token model,
 * derives the tokens the file does not state, and scores them with the same
 * rubric the generator is judged by.
 *
 * The question this answers: does the rubric rate Anthropic / Linear / Stripe
 * palettes highly? If real, respected design languages score poorly, the
 * weights are wrong and the generator is optimising for the wrong thing.
 *
 * Read-only. Nothing is copied into output.
 *
 *   node scripts/calibrate.mjs [--dir features/design-md] [--top 10] [--all]
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { scorePalette } from "./color/score.mjs";
import { bestTextOn } from "./color/contrast.mjs";
import { hexToOklch, oklchToHex, hueDistance } from "./color/oklch.mjs";

/* --------------------------------------------------------------- args ---- */

const argv = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : fallback;
};
const dir = arg("--dir", "features/design-md");
const showAll = argv.includes("--all");
const topN = Number(arg("--top", "8"));

/* ------------------------------------------------------------- parsing --- */

/** Extract the `colors:` block from a YAML frontmatter fence. */
function parseColors(md) {
  const fence = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const fm = fence ? fence[1] : md.slice(0, 4000);

  const lines = fm.split(/\r?\n/);
  const colors = new Map();
  let inColors = false;
  let colorsIndent = 0;

  for (const raw of lines) {
    if (/^\s*colors\s*:/.test(raw)) {
      inColors = true;
      colorsIndent = raw.search(/\S/);
      continue;
    }
    if (!inColors) continue;

    const indent = raw.search(/\S/);
    if (raw.trim() && indent <= colorsIndent) {
      inColors = false;
      continue;
    }
    const m = raw.match(/^\s*([A-Za-z0-9_-]+)\s*:\s*(.+?)\s*$/);
    if (!m) continue;
    const key = m[1].toLowerCase().replace(/[_\s]+/g, "-");
    // Values arrive quoted ("#141413") or bare; strip wrapping quotes first,
    // otherwise the leading # never matches a hex pattern.
    const value = m[2].replace(/^["']/, "").replace(/["']$/, "").trim();
    if (/^#?[0-9a-f]{3,8}$/i.test(value)) {
      colors.set(key, value.startsWith("#") ? value : `#${value}`);
    }
  }
  return colors;
}

const norm = (s) => s.replace(/^#/, "").toLowerCase();

/** First key whose name matches any of the patterns. */
function pick(colors, patterns) {
  for (const pattern of patterns) {
    for (const [key, value] of colors) {
      if (pattern.test(key)) return value;
    }
  }
  return null;
}

const ROLE_MAP = {
  bg: [/^(background|canvas|page|base|bg)$/, /background/, /canvas/, /page/],
  surface: [/^surface$/, /surface-card/, /^card$/, /^panel$/, /surface/],
  surface2: [/surface-(strong|elevated|high|variant)/, /elevated/, /^inset$/, /secondary-surface/],
  border: [/^(border|hairline|outline|divider|line)$/, /border/, /hairline/, /outline/],
  ink: [/^(ink|text|foreground)$/, /^on-(background|surface)$/, /text/, /foreground/],
  inkMuted: [/ink-muted/, /^muted$/, /muted/, /text-(secondary|muted)/, /on-surface-variant/],
  inkSubtle: [/ink-(subtle|faint)/, /faint/, /placeholder/, /text-(tertiary|subtle)/],
  primary: [/^primary$/, /^brand$/, /primary/],
  secondary: [/^secondary$/, /^accent$/, /secondary/],
  accent: [/^accent$/, /^highlight$/, /^tertiary$/, /accent/, /highlight/],
  success: [/^success$/, /success/, /^positive$/],
  warning: [/^warning$/, /warning/, /^caution$/],
  danger: [/^danger$/, /^error$/, /^destructive$/, /error/],
};

/** Map a frontmatter colour block onto as many of our 16 tokens as possible. */
function toTokens(colors) {
  const t = {};
  const used = new Set();
  for (const [role, patterns] of Object.entries(ROLE_MAP)) {
    const value = pick(colors, patterns);
    if (value) {
      t[role] = value.startsWith("#") ? value : `#${value}`;
      used.add(norm(value));
    }
  }
  const stated = new Set(Object.keys(t));

  const base = t.surface ?? t.bg ?? "#ffffff";
  const baseL = hexToOklch(base)?.L ?? 0.95;
  const dark = baseL < 0.5;

  // Files name their roles however they like (`navy`, `sky`, `chrome`, `band`).
  // When secondary/accent are still unmapped, take the most chromatic unused
  // colours in the file rather than duplicating the primary — otherwise a
  // perfectly good palette scores zero for "roles are distinct".
  if (!t.secondary || !t.accent) {
    const taken = new Set(Object.values(t).map(norm));
    const spare = [...new Set(colors.values())]
      .map((h) => (h.startsWith("#") ? h : `#${h}`))
      .filter((h) => !taken.has(norm(h)))
      .map((h) => ({ h, c: hexToOklch(h)?.C ?? 0, l: hexToOklch(h)?.L ?? 0 }))
      .filter((x) => x.c > 0.05 && x.l > 0.05 && x.l < 0.95)
      .sort((a, b) => a.c - b.c); // ascending: supporting role first
    // Secondary is the supporting action (calmer), accent is the pop (louder).
    if (!t.secondary && spare.length > 0) t.secondary = spare.shift().h;
    if (!t.accent && spare.length > 0) t.accent = spare.pop().h;
  }

  // Derive what the file does not name. This is the same work a UI generator
  // does when the palette is incomplete — the thing that makes token-poor
  // palettes look wrong downstream.
  t.bg ??= t.surface ?? "#ffffff";
  t.surface ??= t.bg;
  t.surface2 ??= oklchToHex({
    L: dark ? (hexToOklch(t.surface)?.L ?? 0.2) + 0.06 : (hexToOklch(t.surface)?.L ?? 0.98) - 0.06,
    C: 0.008,
    h: hexToOklch(t.surface)?.h ?? 260,
  });
  t.border ??= oklchToHex({
    L: dark ? (hexToOklch(t.surface)?.L ?? 0.2) + 0.12 : (hexToOklch(t.surface)?.L ?? 0.98) - 0.1,
    C: 0.008,
    h: hexToOklch(t.surface)?.h ?? 260,
  });
  t.ink ??= dark ? "#f2f2f4" : "#1b1b1f";
  t.inkMuted ??= dark ? "#a9a9b2" : "#4a4a52";
  t.inkSubtle ??= dark ? "#82828c" : "#6a6a73";
  t.primary ??= t.accent ?? t.secondary ?? "#3b6cff";
  t.secondary ??= t.accent ?? t.primary;
  t.accent ??= t.primary;
  t.success ??= dark ? "#62c37a" : "#1f7a45";
  t.warning ??= dark ? "#f2b036" : "#8a5a00";
  t.danger ??= dark ? "#f66d62" : "#b3261e";
  t.onPrimary ??= bestTextOn(t.primary).hex;
  t.onSecondary ??= bestTextOn(t.secondary).hex;
  t.focusRing ??= t.primary;

  const derived = new Set(Object.keys(t).filter((k) => !stated.has(k)));
  return { tokens: t, mapped: stated.size, dark, derived };
}

/** Guess which harmony scheme a palette is closest to. */
function inferScheme(tokens) {
  const p = hexToOklch(tokens.primary)?.h ?? 0;
  const s = hexToOklch(tokens.secondary)?.h ?? 0;
  const a = hexToOklch(tokens.accent)?.h ?? 0;
  const ds = hueDistance(p, s);
  const da = hueDistance(p, a);
  const cost = {
    analogous: Math.abs(ds - 35) + Math.abs(da - 35),
    complementary: Math.abs(ds - 180) + Math.abs(da - 155),
    split: Math.abs(ds - 150) + Math.abs(da - 150),
    triadic: Math.abs(ds - 120) + Math.abs(da - 120),
  };
  return Object.entries(cost).sort((x, y) => x[1] - y[1])[0][0];
}

/* ---------------------------------------------------------------- main --- */

if (!existsSync(dir)) {
  console.error(`Not found: ${dir}`);
  console.error("Clone it first: git clone https://github.com/VoltAgent/awesome-design-md.git features");
  process.exit(1);
}

const folders = readdirSync(dir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const rows = [];
for (const name of folders) {
  const file = join(dir, name, "DESIGN.md");
  if (!existsSync(file)) continue;
  let md;
  try {
    md = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  const colors = parseColors(md);
  if (colors.size === 0) continue;

  const { tokens, mapped, derived } = toTokens(colors);
  const scheme = inferScheme(tokens);
  const palette = {
    id: `cal-${name}`,
    name,
    mode: hexToOklch(tokens.bg)?.L < 0.5 ? "dark" : "light",
    scheme,
    baseHue: hexToOklch(tokens.primary)?.h ?? 0,
    seed: name,
    tokens,
  };

  // Only judge what the file actually states. A derived token cannot be
  // praised or blamed, and the scheme is inferred, so harmony is a guess.
  const skip = ["semantic", "harmony"];
  if (derived.has("surface2")) skip.push("ladder");
  if (derived.has("border")) skip.push("border");
  if (derived.has("primary")) skip.push("dominance", "onPrimary", "separation");
  if (norm(tokens.secondary) === norm(tokens.accent)) skip.push("roleDistinction");
  if (derived.has("onPrimary")) skip.push("onPrimary");
  if (derived.has("onSecondary")) skip.push("onSecondary");

  const { score, issues } = scorePalette(palette, {}, { skip });
  rows.push({ name, mapped, total: colors.size, scheme, palette, score, issues, mode: palette.mode });
}

rows.sort((a, b) => b.score - a.score);

/* rows are sorted descending, so the p-th percentile counts up from the end */
const q = (p) => {
  if (!rows.length) return 0;
  const idx = rows.length - 1 - Math.floor((p / 100) * (rows.length - 1));
  return rows[Math.max(0, Math.min(rows.length - 1, idx))].score;
};

console.log(`\nCalibration: ${rows.length} DESIGN.md files from ${dir}\n`);
const shown = showAll ? rows : [...rows.slice(0, topN), ...rows.slice(-topN)];
for (const r of shown) {
  const coverage = `${r.mapped}/${r.total}`.padEnd(6);
  console.log(
    `${String(r.score).padStart(5)}  ${r.mode.padEnd(5)} ${r.scheme.padEnd(13)} ${r.name.padEnd(18)} roles ${coverage}`
  );
}
if (!showAll && rows.length > topN * 2) console.log(`  … ${rows.length - topN * 2} more (--all)`);

console.log(
  `\nmedian ${rows[Math.floor(rows.length / 2)]?.score ?? 0} · p10 ${q(10)} · p90 ${q(90)} · ` +
    `min ${rows[rows.length - 1]?.score ?? 0} · max ${rows[0]?.score ?? 0}`
);

const weak = new Map();
for (const r of rows) {
  for (const issue of r.issues) {
    const key = issue.split(":")[0];
    weak.set(key, (weak.get(key) ?? 0) + 1);
  }
}
if (weak.size) {
  console.log("\nmost common weaknesses among real palettes:");
  for (const [k, n] of [...weak.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
    console.log(`  ${String(n).padStart(3)}×  ${k}`);
  }
}
