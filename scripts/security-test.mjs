#!/usr/bin/env node
/**
 * Security regression tests (2026-12-14 fix list).
 *
 * Covers the SSRF guard added for A3/A4. The other Step-1 items (A1 root
 * secret, A2 dev bypass, B4 cron auth) are gated on NODE_ENV and on modules
 * that import the app alias, so they are verified at the route/build level.
 *
 * Run: node scripts/security-test.mjs
 * (Node strips the TypeScript types of src/lib/url-safety.ts on import.)
 */

process.removeAllListeners("warning"); // silence the MODULE_TYPELESS_PACKAGE_JSON note

const { isPrivateIp, checkUrlShape, assertPublicUrl } = await import(
  "../src/lib/url-safety.ts"
);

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

/* ---------------------------------------------------------- isPrivateIp -- */

const PRIVATE = [
  "127.0.0.1",
  "10.1.2.3",
  "172.16.0.1",
  "172.31.255.255",
  "192.168.1.1",
  "169.254.169.254",
  "100.64.0.1",
  "0.0.0.0",
  "224.0.0.1",
  "::1",
  "::",
  "fc00::1",
  "fd12::1",
  "fe80::1",
  "ff02::1",
  "::ffff:127.0.0.1",
];
const PUBLIC = ["8.8.8.8", "1.1.1.1", "172.32.0.1", "192.169.0.1", "11.0.0.1", "2606:4700:4700::1111"];

ok("private/reserved IPs rejected", PRIVATE.every((ip) => isPrivateIp(ip)), PRIVATE.filter((ip) => !isPrivateIp(ip)).join(",") || `${PRIVATE.length} cases`);
ok("public IPs allowed", PUBLIC.every((ip) => !isPrivateIp(ip)), PUBLIC.filter((ip) => isPrivateIp(ip)).join(",") || `${PUBLIC.length} cases`);

/* --------------------------------------------------------- checkUrlShape - */

function shaped(url) {
  try {
    checkUrlShape(url);
    return true;
  } catch {
    return false;
  }
}

process.env.NODE_ENV = "development";
ok("dev: https public passes", shaped("https://api.openai.com/v1"));
ok("dev: http public rejected", !shaped("http://api.openai.com/v1"));
ok("dev: http localhost allowed (LM Studio)", shaped("http://localhost:1234/v1"));
// Loopback is deliberately allowed in dev so a local model endpoint works;
// LAN and metadata ranges are not.
ok("dev: loopback allowed", shaped("https://127.0.0.1/v1"));
ok("dev: LAN 192.168 rejected", !shaped("https://192.168.1.5/v1"));
ok("dev: 10/8 rejected", !shaped("https://10.0.0.5/v1"));
ok("dev: metadata IP rejected", !shaped("https://169.254.169.254/latest"));
ok("dev: non-http scheme rejected", !shaped("ftp://example.com/x"));
ok("dev: dotless host rejected", !shaped("https://intranet/v1"));
ok("dev: .internal host rejected", !shaped("https://box.internal/v1"));

// Intake fetches public web links, which still commonly serve plain http.
function shapedIntake(url) {
  try {
    checkUrlShape(url, { allowHttp: true });
    return true;
  } catch {
    return false;
  }
}
ok("intake: http public allowed", shapedIntake("http://example.com/article"));
ok("intake: https public allowed", shapedIntake("https://example.com/article"));
ok("intake: http private still rejected", !shapedIntake("http://192.168.0.5/admin"));
process.env.NODE_ENV = "production";
ok("intake: http loopback rejected in prod", !shapedIntake("http://127.0.0.1:3000/api/ideas"));
process.env.NODE_ENV = "development";

process.env.NODE_ENV = "production";
ok("prod: https public passes", shaped("https://api.openai.com/v1"));
ok("prod: localhost rejected", !shaped("https://localhost/v1"));
ok("prod: loopback IP rejected", !shaped("https://127.0.0.1/v1"));
ok("prod: http localhost rejected", !shaped("http://localhost:1234/v1"));
ok("prod: 192.168 rejected", !shaped("https://192.168.1.10/v1"));
process.env.NODE_ENV = "development";

/* -------------------------------------------------------- assertPublicUrl */

try {
  await assertPublicUrl("https://localhost/v1");
  ok("DNS: localhost rejected", false);
} catch {
  ok("DNS: localhost rejected", true);
}

try {
  await assertPublicUrl("https://example.com/");
  ok("DNS: public host resolves", true);
} catch (err) {
  // No outbound DNS in this environment — not a code failure.
  console.log(`SKIP DNS public-host resolve — ${err.message}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed === 0 ? "ALL PASS" : "FAILURES");
process.exit(failed === 0 ? 0 : 1);
