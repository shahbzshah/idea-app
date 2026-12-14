#!/usr/bin/env node
/**
 * Password policy regression tests.
 * Run: node scripts/password-test.mjs (or npm run test:password)
 * (Node strips the TypeScript types of src/lib/password-policy.ts on import.)
 */

process.removeAllListeners("warning"); // silence the MODULE_TYPELESS_PACKAGE_JSON note

const {
  validatePassword,
  PASSWORD_PERSONAL_INFO_ERROR,
  MIN_PASSWORD_LENGTH,
} = await import("../src/lib/password-policy.ts");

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

const identity = { email: "Alice.Smith@Example.com", name: "Alice Smith" };
const wrong = (pw, id = identity) => validatePassword(pw, id) === PASSWORD_PERSONAL_INFO_ERROR;

ok("exact personal-info message", PASSWORD_PERSONAL_INFO_ERROR === "Password cannot be your email or name");
ok("min length is 10", MIN_PASSWORD_LENGTH === 10);

// Equal to / containing email (case-insensitive)
ok("password equals email rejected", wrong("Alice.Smith@Example.com"));
ok("password equals email lowercased rejected", wrong("alice.smith@example.com"));
ok("password uppercase email rejected", wrong("ALICE.SMITH@EXAMPLE.COM"));
ok("password contains email rejected", wrong("xxalice.smith@example.comyy"));

// Email username part
ok("password equals username rejected", wrong("alice.smith", { email: "alice.smith@example.com" }));
ok("password contains username rejected", wrong("MyAlice.Smith2026!", { email: "alice.smith@example.com" }));
ok("username check case-insensitive", wrong("ALICE.SMITH123!", { email: "alice.smith@example.com" }));

// Name (full and parts)
ok("password equals name rejected", wrong("Alice Smith"));
ok("password contains name rejected", wrong("99Alice Smith99"));
ok("password contains first name rejected", wrong("AliceIsMyName2026"));
ok("name check case-insensitive", wrong("xxalice smithxx"));
ok("password contains name part rejected", wrong("SmithRocks2026!"));

// Acceptable passwords
ok("unrelated strong password accepted", validatePassword("Str0ngPass!2026x", identity) === null);
ok("unnamed short email does not block unrelated", validatePassword("Str0ngPass!2026x", { email: "a@b.co", name: null }) === null);
ok("no identity still checks base rules", validatePassword("Str0ngPass!2026x") === null);

// Existing base rules
ok("short password rejected before identity rule", validatePassword("Alice1", identity) === "Password must be at least 10 characters.");
ok("common password rejected", validatePassword("password123") != null && validatePassword("password123") !== PASSWORD_PERSONAL_INFO_ERROR);
ok("all digits rejected", validatePassword("9876543210") === "Password can't be all numbers.");
ok("common password that also contains name still rejected", validatePassword("password123", { email: "x@y.com", name: "password" }) === "That password is too common - pick something harder to guess.");

console.log(`\n${passed} passed, ${failed} failed`);
console.log(failed === 0 ? "ALL PASS" : "FAILURES");
process.exit(failed === 0 ? 0 : 1);
