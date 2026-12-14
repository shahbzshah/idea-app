#!/usr/bin/env node
/**
 * Palette lab.
 *
 * Generates N candidates, scores them, and writes a proof sheet that renders
 * the top K as a real interface — not swatches. Open the file in a browser and
 * judge them the way you would judge the product.
 *
 *   node scripts/palette-lab.mjs --seed demo --n 300 --top 5
 *   node scripts/palette-lab.mjs --category finance --mode dark --scheme split
 *   node scripts/palette-lab.mjs --seed demo --json > palettes.json
 *
 * No dependencies, no build step.
 */

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { bestPalettes, generatePalette, scorePalette, detectCategory } from "./color/index.mjs";
import { contrast } from "./color/contrast.mjs";
import { TOKEN_KEYS } from "./color/tokens.mjs";
import { checkConformance, conformanceSummary } from "./color/conformance.mjs";

/* --------------------------------------------------------------- args ---- */

function parseArgs(argv) {
  const args = {
    seed: "palette-lab",
    n: 300,
    top: 5,
    out: "palette-proof.html",
    category: null,
    mode: null,
    hue: null,
    scheme: null,
    json: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => argv[++i];
    if (a === "--seed") args.seed = next();
    else if (a === "--n") args.n = Number(next());
    else if (a === "--top") args.top = Number(next());
    else if (a === "--out") args.out = next();
    else if (a === "--category") args.category = next();
    else if (a === "--mode") args.mode = next();
    else if (a === "--hue") args.hue = Number(next());
    else if (a === "--scheme") args.scheme = next();
    else if (a === "--json") args.json = true;
    else if (a === "--help" || a === "-h") {
      console.log(
        "usage: node scripts/palette-lab.mjs [--seed s] [--n 300] [--top 5] " +
          "[--out file] [--category key] [--mode dark|light] [--hue 0-360] [--scheme name] [--json]"
      );
      process.exit(0);
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));

/* ------------------------------------------------------------- intent ---- */

const detected = args.category ? detectCategory(args.category) : { hue: [0, 360], mode: null };
const intent = {
  seed: args.seed,
  category: args.category,
  // Mode comes from the catalogue anchor when one matches; only an explicit
  // --mode overrides it. Forcing it from the category band hid the light
  // anchors entirely.
  mode: args.mode ?? null,
  scheme: args.scheme,
  hue: args.hue,
  hueBand: args.category ? detected.hue : undefined,
};

/* --------------------------------------------------------- candidates ---- */

const shortlist = bestPalettes(intent, { n: args.n, top: args.top });

// The app's own theme, as the comparison baseline.
const baseline = {
  ...generatePalette({ seed: "baseline", mode: "dark", hue: 86, scheme: "complementary" }),
  name: "Smoke & Volt (house baseline)",
  score: null,
  issues: [],
  tokens: {
    bg: "#12131a", surface: "#1e1f26", surface2: "#292932", border: "#33343c",
    ink: "#e3e1ec", inkMuted: "#aaaab5", inkSubtle: "#8a8b93",
    primary: "#9ee939", onPrimary: "#1f3700", secondary: "#ff671a", onSecondary: "#1a1b22",
    accent: "#5fedb0", success: "#5fedb0", warning: "#ff9e66", danger: "#ffb4ab",
    focusRing: "#9ee939",
  },
};

if (args.json) {
  console.log(JSON.stringify({ intent, shortlist }, null, 2));
  process.exit(0);
}

/* -------------------------------------------------------------- render --- */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function vars(t) {
  return Object.entries(t)
    .map(([k, v]) => `--${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}:${v};`)
    .join("");
}

function swatches(t) {
  return TOKEN_KEYS.map(
    (k) => `<span class="sw" style="background:${t[k]}" title="${k} ${t[k]}"></span>`
  ).join("");
}

function sampleUI(t) {
  return `
  <div class="ui" style="${vars(t)}">
    <header class="topbar">
      <span class="mark">N</span>
      <strong class="wordmark">Northwind</strong>
      <nav class="nav">
        <a class="on">Overview</a><a>Reports</a><a>Settings</a>
      </nav>
      <span class="avatar">MH</span>
    </header>
    <div class="canvas">
      <h1>Monthly overview</h1>
      <p class="sub">Spend, budget and forecast for November.</p>

      <div class="stats">
        <div class="stat"><span class="k">Balance</span><span class="v">$12,480</span><span class="d up">+4.2%</span></div>
        <div class="stat"><span class="k">Budget used</span><span class="v">68%</span><span class="d">of $9,000</span></div>
        <div class="stat"><span class="k">Forecast</span><span class="v">$3,120</span><span class="d down">-1.8%</span></div>
      </div>

      <div class="panel">
        <div class="row head"><span>Merchant</span><span>Status</span><span class="r">Amount</span></div>
        <div class="row"><span>Figma</span><span><b class="badge ok">Cleared</b></span><span class="r">$24.00</span></div>
        <div class="row"><span>AWS</span><span><b class="badge warn">Pending</b></span><span class="r">$310.40</span></div>
        <div class="row"><span>Chargeback</span><span><b class="badge bad">Failed</b></span><span class="r">$89.00</span></div>
      </div>

      <div class="form">
        <label>Add a transaction</label>
        <div class="field">
          <input value="Coffee, 09:40" readonly />
          <button class="btn primary">Save</button>
          <button class="btn secondary">Cancel</button>
        </div>
      </div>

      <p class="meta">Last synced 2 minutes ago · 3 accounts connected</p>
    </div>
  </div>`;
}

function card(p) {
  const t = p.tokens;
  const checks = p.checks ?? [];
  const issues = (p.issues ?? []).slice(0, 3);
  const body = `contrast body ${contrast(t.ink, t.bg).toFixed(2)}:1 · on-primary ${contrast(t.onPrimary, t.primary).toFixed(2)}:1 · muted ${contrast(t.inkMuted, t.surface).toFixed(2)}:1`;

  // Skill conformance: floor = universal, style = Hallmark house rules.
  const conf = checkConformance(t, p.mode);
  const chips = conf
    .map(
      (c) =>
        `<span class="chip ${c.tier} ${c.pass ? "pass" : "fail"}" title="${esc(c.label)} — ${esc(c.detail)}">${esc(
          c.label
        )}</span>`
    )
    .join("");

  return `
  <section class="card${p.score == null ? " baseline" : ""}">
    <div class="card-head">
      <div>
        <h2>${esc(p.name)}</h2>
        <p class="tag">${p.mode} · ${p.scheme}${p.score == null ? "" : ` · <strong>${p.score}/100</strong>`}
          ${p.variantOf ? ` · from ${esc(p.variantOf)}` : ""}</p>
      </div>
      <div class="swatches">${swatches(t)}</div>
    </div>
    ${sampleUI(t)}
    <div class="report">
      <p class="mono">${body}</p>
      <p class="mono dim">${esc(conformanceSummary(conf))}</p>
      <div class="chips">${chips}</div>
      ${issues.length ? `<ul>${issues.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : `<p class="ok">No score check below 85%.</p>`}
      ${checks.length ? `<p class="mono dim">${checks.filter((c) => c.value < 1).map((c) => `${esc(c.label)} ${Math.round(c.value * 100)}%`).join(" · ") || "all score checks perfect"}</p>` : ""}
    </div>
  </section>`;
}

const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<title>Palette lab — ${esc(args.seed)}</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin:0; padding:32px; background:#0b0c10; color:#e6e6ea;
         font:14px/1.5 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  h1.page { font-size:20px; margin:0 0 4px; }
  p.lede { color:#9a9aa6; margin:0 0 6px; }
  p.mono, .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size:11px; }
  .dim { color:#6f6f7a; }
  .grid { display:grid; gap:24px; grid-template-columns:repeat(auto-fit,minmax(560px,1fr)); margin-top:24px; }
  .card { border:1px solid #26262e; border-radius:14px; padding:14px; background:#111116; }
  .card.baseline { border-style:dashed; }
  .card-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:12px; }
  .card-head h2 { font-size:15px; margin:0; }
  .tag { margin:2px 0 0; color:#9a9aa6; font-size:11px; text-transform:uppercase; letter-spacing:.06em; }
  .swatches { display:flex; gap:3px; flex-wrap:wrap; justify-content:flex-end; max-width:260px; }
  .sw { width:14px; height:14px; border-radius:4px; border:1px solid #ffffff22; display:block; }
  .report { margin-top:10px; }
  .report ul { margin:6px 0 0; padding-left:16px; color:#c9a36a; font-size:11px; }
  .report .ok { color:#7fd6a4; font-size:11px; margin:6px 0 0; }
  .chips { display:flex; flex-wrap:wrap; gap:4px; margin:6px 0 0; }
  .chip { font-size:10px; padding:2px 7px; border-radius:999px; border:1px solid #2a2a33; color:#8b8b96; }
  .chip.pass { color:#7fd6a4; border-color:#2c4a3a; }
  .chip.fail.floor { color:#f08a80; border-color:#5a2f2b; background:#2a1715; }
  .chip.fail.style { color:#c9a36a; border-color:#4a3f28; }
  .chip.style { opacity:.85; }

  /* ---- the sample interface, entirely driven by the candidate tokens ---- */
  .ui { background:var(--bg); color:var(--ink); border-radius:10px; overflow:hidden;
        border:1px solid var(--border); font-size:13px; }
  .topbar { display:flex; align-items:center; gap:12px; padding:10px 14px;
            background:var(--surface); border-bottom:1px solid var(--border); }
  .mark { width:26px; height:26px; border-radius:7px; background:var(--primary);
          color:var(--on-primary); display:grid; place-items:center; font-weight:700; }
  .wordmark { font-size:14px; }
  .nav { display:flex; gap:2px; margin-left:auto; }
  .nav a { padding:5px 10px; border-radius:6px; color:var(--ink-muted); font-size:12px; }
  .nav a.on { background:var(--surface2); color:var(--ink); }
  .avatar { width:26px; height:26px; border-radius:999px; background:var(--accent);
            color:var(--ink); display:grid; place-items:center; font-size:10px; font-weight:700; }
  .canvas { padding:16px; }
  .canvas h1 { font-size:20px; margin:0 0 2px; letter-spacing:-.01em; }
  .sub { margin:0 0 14px; color:var(--ink-muted); font-size:12px; }
  .stats { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin-bottom:12px; }
  .stat { background:var(--surface); border:1px solid var(--border); border-radius:8px; padding:10px; }
  .stat .k { display:block; font-size:10px; text-transform:uppercase; letter-spacing:.07em; color:var(--ink-subtle); }
  .stat .v { display:block; font-size:19px; font-weight:650; margin-top:3px; font-variant-numeric:tabular-nums; }
  .stat .d { display:block; font-size:11px; color:var(--ink-muted); margin-top:1px; }
  .stat .d.up { color:var(--success); }
  .stat .d.down { color:var(--danger); }
  .panel { background:var(--surface); border:1px solid var(--border); border-radius:8px; overflow:hidden; }
  .row { display:grid; grid-template-columns:1.4fr .9fr .6fr; gap:8px; padding:8px 12px;
         border-top:1px solid var(--border); align-items:center; }
  .row:first-child { border-top:0; }
  .row.head { background:var(--surface2); color:var(--ink-subtle); font-size:10px;
              text-transform:uppercase; letter-spacing:.07em; }
  .row .r { text-align:right; font-variant-numeric:tabular-nums; }
  .badge { font-size:10px; font-weight:600; padding:2px 7px; border-radius:999px; }
  .badge.ok { background:color-mix(in oklab, var(--success) 18%, transparent); color:var(--success); }
  .badge.warn { background:color-mix(in oklab, var(--warning) 18%, transparent); color:var(--warning); }
  .badge.bad { background:color-mix(in oklab, var(--danger) 18%, transparent); color:var(--danger); }
  .form { margin-top:12px; }
  .form label { display:block; font-size:11px; color:var(--ink-muted); margin-bottom:5px; }
  .field { display:flex; gap:8px; }
  .field input { flex:1; background:var(--surface2); border:1px solid var(--border); color:var(--ink);
                 border-radius:7px; padding:8px 10px; font-size:12px; min-width:0; }
  .btn { border-radius:7px; padding:8px 14px; font-size:12px; font-weight:600; border:1px solid transparent; }
  .btn.primary { background:var(--primary); color:var(--on-primary); }
  .btn.secondary { background:transparent; color:var(--ink); border-color:var(--border); }
  .meta { margin:10px 0 0; font-size:11px; color:var(--ink-subtle); }
</style></head>
<body>
  <h1 class="page">Palette lab — ${esc(args.seed)}</h1>
  <p class="lede">${esc(String(args.n))} candidates · top ${esc(String(args.top))} · ${esc(stamp)}
    ${args.category ? ` · category “${esc(args.category)}”` : ""}${args.mode ? ` · forced ${esc(args.mode)}` : ""}</p>
  <p class="lede mono dim">Same seed always produces the same shortlist. Judge the screens, not the swatches.</p>
  <div class="grid">
    ${shortlist.map(card).join("\n")}
    ${card(baseline)}
  </div>
</body></html>`;

const out = resolve(process.cwd(), args.out);
writeFileSync(out, html, "utf8");

console.log(`\n${shortlist.length} candidates → ${out}`);
for (const p of shortlist) {
  console.log(`  ${String(p.score).padStart(5)}  ${p.mode.padEnd(5)} ${p.scheme.padEnd(13)} ${p.name}`);
}

// Also print the single best as a legacy-shaped object, for eyeballing the
// values before anything is wired into the app.
const best = shortlist[0];
if (best) {
  console.log("\nbest tokens:");
  for (const k of TOKEN_KEYS) console.log(`  ${k.padEnd(12)} ${best.tokens[k]}`);
}
