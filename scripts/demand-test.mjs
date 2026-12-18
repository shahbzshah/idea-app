// % On-Demand derivation tests. Mirrors src/lib/demand.ts (plain JS copy
// kept in sync by hand, same pattern as other test scripts).
function demandPercent(s){ if(!Number.isFinite(s)) return 0; return Math.max(0,Math.min(100,Math.round(s))); }
function demandBand(p){ if(p>=70) return "booming"; if(p>=45) return "rising"; return "watch"; }
let fail=0; const eq=(a,b,m)=>{ if(a!==b){ console.error("FAIL",m,a,b); fail++; } };
eq(demandPercent(87.4),87,"round down"); eq(demandPercent(87.6),88,"round up");
eq(demandPercent(140),100,"clamp high"); eq(demandPercent(-5),0,"clamp low");
eq(demandPercent(NaN),0,"nan"); eq(demandBand(70),"booming","band 70");
eq(demandBand(69),"rising","band 69"); eq(demandBand(45),"rising","band 45");
eq(demandBand(44),"watch","band 44");
console.log(fail? `${fail} FAILURES` : "ALL PASS"); process.exit(fail?1:0);
