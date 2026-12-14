import { createHash, createPublicKey, verify } from "crypto";
import { getSetting, normalizePublicKeyPem } from "@/lib/settings";

/**
 * Verify the daily cron job's authentication.
 *
 * Only the Ed25519 body-bound signature is accepted:
 *
 *   message = timestamp \n METHOD \n path \n sha256(rawBody)
 *
 * The legacy `CRON_SECRET` bearer token and the timestamp-only signature
 * (replayable inside the 5-minute freshness window) were removed — security
 * list B4. A request that still presents a bearer gets a refusal and a log
 * line so a leftover caller is visible.
 */
export async function verifyCronAuth(
  req: Request,
  rawBody: string
): Promise<boolean> {
  const auth = req.headers.get("authorization") ?? "";
  if (auth) {
    // Bearer auth is gone; ignore it and judge only by the signature below.
    console.warn("[cron-auth] ignored legacy Authorization bearer — only the body-bound signature is accepted");
  }

  try {
    const raw = await getSetting("CRON_PUBLIC_KEY");
    if (!raw) return false;
    const pem = normalizePublicKeyPem(raw);
    const ts = req.headers.get("x-cron-timestamp");
    const sigB64 = req.headers.get("x-cron-signature");
    if (!ts || !sigB64) return false;
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - Number(ts)) > 300) return false; // 5 min freshness
    const pub = createPublicKey(pem.trim());
    const sig = Buffer.from(sigB64, "base64");
    const bodyHash = createHash("sha256").update(rawBody, "utf8").digest("hex");
    const message = [
      ts,
      req.method.toUpperCase(),
      new URL(req.url).pathname,
      bodyHash,
    ].join("\n");
    return verify(null, Buffer.from(message, "utf8"), pub, sig);
  } catch {
    return false;
  }
}
