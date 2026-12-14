import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Outbound URL safety — used everywhere the server fetches a user-supplied URL
 * (link intake, AI provider probe). Rejects anything that could reach the
 * machine itself or the private network it runs in (SSRF), including a public
 * hostname that resolves to a private address (DNS rebinding).
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

/** True when `ip` is a private, loopback, link-local or reserved address. */
export function isPrivateIp(ip: string): boolean {
  const raw = ip.trim().replace(/^\[|\]$/g, "").toLowerCase();

  // IPv4-mapped IPv6 (::ffff:127.0.0.1) — check the embedded v4.
  const mapped = raw.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIp(mapped[1]);

  const v = isIP(raw);
  if (v === 4) {
    const parts = raw.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // private
    if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
    if (a === 127) return true; // loopback
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // private
    if (a === 192 && b === 168) return true; // private
    if (a === 192 && b === 0) return true; // 192.0.0.0/24 + 192.0.2.0/24 test nets
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a === 198 && b === 51) return true; // documentation
    if (a === 203 && b === 0) return true; // documentation
    if (a >= 224) return true; // multicast + reserved
    return false;
  }

  if (v === 6) {
    if (raw === "::" || raw === "::1") return true;
    if (raw.startsWith("fc") || raw.startsWith("fd")) return true; // unique local fc00::/7
    if (/^fe[89ab]/.test(raw)) return true; // link-local fe80::/10
    if (raw.startsWith("ff")) return true; // multicast ff00::/8
    if (raw.startsWith("::ffff:")) {
      // Any other mapped form — be conservative.
      const tail = raw.slice(7);
      if (isIP(tail) === 4) return isPrivateIp(tail);
      return true;
    }
    return false;
  }

  return true; // not an IP at all — caller should not pass it here
}

function isLoopbackHost(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "");
  return h === "localhost" || h === "::1" || h === "127.0.0.1" || h.endsWith(".localhost");
}

/**
 * Shape checks that need no DNS: scheme, literal addresses, local names.
 * Safe to call synchronously (e.g. when saving a base URL).
 *
 * http:// is accepted only in local development for loopback hosts, so a
 * local LM Studio / Ollama endpoint still works on a dev machine.
 */
export function checkUrlShape(raw: string, opts: { allowHttp?: boolean } = {}): URL {
  let url: URL;
  try {
    url = new URL(String(raw).trim());
  } catch {
    throw new UnsafeUrlError("That is not a valid URL.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new UnsafeUrlError("Only https:// URLs are allowed.");
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const local = isLoopbackHost(host);
  const dev = process.env.NODE_ENV !== "production";

  // http:// is accepted for AI base URLs only in local dev (loopback), and for
  // general link intake (allowHttp) because public sites still serve http.
  if (url.protocol === "http:" && !(opts.allowHttp || (dev && local))) {
    throw new UnsafeUrlError("Only https:// URLs are allowed (http:// is dev-only for localhost).");
  }

  if (host === "localhost" || local) {
    if (!dev) throw new UnsafeUrlError("Local addresses are not allowed.");
    return url;
  }
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localdomain")) {
    throw new UnsafeUrlError("Internal hostnames are not allowed.");
  }

  if (isIP(host) && isPrivateIp(host)) {
    throw new UnsafeUrlError("Private and reserved addresses are not allowed.");
  }

  if (!host.includes(".")) {
    throw new UnsafeUrlError("That hostname does not look like a public address.");
  }

  return url;
}

/**
 * Full check: shape + DNS. Every resolved address must be public — one
 * private record is enough to reject (partial rebinding).
 */
export async function assertPublicUrl(
  raw: string,
  opts: { allowHttp?: boolean } = {}
): Promise<URL> {
  const url = checkUrlShape(raw, opts);
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (isIP(host)) return url; // shape check already vetted the literal

  let addrs: Array<{ address: string }> = [];
  try {
    addrs = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new UnsafeUrlError(`Could not resolve ${host}.`);
  }
  if (addrs.length === 0) throw new UnsafeUrlError(`Could not resolve ${host}.`);
  for (const a of addrs) {
    if (isPrivateIp(a.address)) {
      throw new UnsafeUrlError("That hostname resolves to a private address.");
    }
  }
  return url;
}
