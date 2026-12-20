import { readFileSync } from "fs";
let fail=0; const ok=(c,m)=>{ if(!c){ console.error("FAIL",m); fail++; } };
const checklist = readFileSync("src/lib/seo-checklist.ts","utf8");
for (const term of ["Unique <title>","meta description","og:title","robots.txt","sitemap.xml","alt text","one <h1>","JSON-LD","canonical"])
  ok(checklist.toLowerCase().includes(term.toLowerCase()), `checklist: ${term}`);
const pack = readFileSync("src/lib/export-pack.ts","utf8");
ok(pack.includes('docs/SEO_CHECKLIST.md'), "pack includes checklist");
const layout = readFileSync("src/app/layout.tsx","utf8");
ok(layout.includes("metadataBase") && layout.includes("openGraph") && layout.includes("application/ld+json"), "layout SEO");
const robots = readFileSync("src/app/robots.ts","utf8");
ok(robots.includes("sitemap:"), "robots points to sitemap");
console.log(fail?`${fail} FAILURES`:"ALL PASS"); process.exit(fail?1:0);
