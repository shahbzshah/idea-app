/**
 * Design worker tests — the one place user-supplied HTML controls
 * server-side fetches. Guards the host filter, the HTTPS-only rule, the
 * inline transform and the idempotency marker.
 * Run: npm run test:worker  (Node 24 executes the TS module directly)
 */
import { inlineHtmlAssets, isBlockedHost, WORKER_MARKER } from "../src/lib/design-worker.ts";

let pass = 0;
let fail = 0;
function check(name, ok) {
  if (ok) {
    pass++;
    console.log(`PASS ${name}`);
  } else {
    fail++;
    console.log(`FAIL ${name}`);
  }
}

// Host filter: private / loopback / link-local / non-routable hosts.
for (const host of [
  "localhost",
  "foo.local",
  "svc.internal",
  "127.0.0.1",
  "10.0.0.5",
  "192.168.1.10",
  "169.254.169.254",
  "172.16.0.1",
  "172.31.255.255",
  "0.0.0.0",
  "fd00::1",
]) {
  check(`blocks ${host}`, isBlockedHost(host) === true);
}
// Public hosts must pass — a false positive breaks real Stitch exports.
for (const host of ["fonts.googleapis.com", "cdn.tailwindcss.com", "172.32.0.1", "8.8.8.8"]) {
  check(`allows ${host}`, isBlockedHost(host) === false);
}

// Non-HTTPS and blocked targets are never fetched; the reference survives.
const html =
  '<html><body><img src="http://127.0.0.1:9/x.png"><img src="https://localhost/x.png"><img src="file:///etc/passwd"><link rel="stylesheet" href="http://example.com/a.css"></body></html>';
const out = await inlineHtmlAssets(html);
check("loopback image URL left untouched", out.includes("127.0.0.1:9/x.png"));
check("localhost image URL left untouched", out.includes("https://localhost/x.png"));
check("file:// URL left untouched", out.includes("file:///etc/passwd"));
check("http stylesheet not inlined", !out.includes("<style>"));
check("marker appended", out.includes(WORKER_MARKER));

// Idempotency: a processed document is returned byte-identical.
const again = await inlineHtmlAssets(out);
check("already-processed document unchanged", again === out);

// No-asset documents still get the marker and keep their content.
const plain = await inlineHtmlAssets("<html><body><h1>Hi</h1></body></html>");
check("plain document keeps content", plain.includes("<h1>Hi</h1>"));
check("plain document gets marker", plain.includes(WORKER_MARKER));

console.log(fail === 0 ? "ALL PASS" : `${fail} FAILED`);
process.exit(fail === 0 ? 0 : 1);
