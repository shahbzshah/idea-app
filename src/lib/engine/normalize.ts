import { createHash } from "crypto";
import type { EngineItemInput, EnginePlatform } from "./sources.ts";

/** Decode common HTML/XML entities without pulling in a parser package. */
export function decodeEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return "";
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return "";
      }
    })
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

export function stripHtml(input: string | null | undefined): string {
  const raw = String(input ?? "");
  return decodeEntities(raw)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + "…";
}

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "guccounter",
  "guce_referrer",
  "guce_referrer_sig",
]);

/** Canonicalize a URL: https/host lower, tracking params stripped, hash removed. */
export function canonicalizeUrl(raw: string): string {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return value;
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) url.searchParams.delete(key);
    }
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch {
    return value;
  }
}

export function canonicalHash(rawUrl: string): string {
  return createHash("sha256").update(canonicalizeUrl(rawUrl)).digest("hex");
}

export function inferPlatform(text: string): EnginePlatform {
  const lower = text.toLowerCase();
  if (/\b(ios|iphone|ipad|android|mobile app|play store|app store|react native|expo)\b/.test(lower)) {
    return "mobile";
  }
  if (/\b(web app|saas|website|browser extension|web platform|chrome extension|dashboard)\b/.test(lower)) {
    return "web";
  }
  return "unknown";
}

/** Normalize one adapter item into safe, bounded, dedupe-ready fields. */
export function normalizeEngineItem(raw: EngineItemInput): EngineItemInput & { canonicalHash: string } {
  const title = truncateText(stripHtml(raw.title), 240) || "Untitled signal";
  const canonicalUrl = canonicalizeUrl(raw.url);
  const summary = truncateText(stripHtml(raw.summary ?? ""), 600);
  const tags = [...new Set((raw.tags ?? []).map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 10);
  const platformHint =
    raw.platformHint && raw.platformHint !== "unknown"
      ? raw.platformHint
      : inferPlatform(`${title} ${summary} ${tags.join(" ")}`);
  const publishedAt =
    raw.publishedAt instanceof Date && !Number.isNaN(raw.publishedAt.getTime())
      ? raw.publishedAt
      : null;
  return {
    ...raw,
    title,
    url: canonicalUrl || raw.url,
    summary: summary || null,
    externalId: raw.externalId ? String(raw.externalId).slice(0, 200) : null,
    author: raw.author ? truncateText(stripHtml(raw.author), 120) : null,
    tags,
    platformHint,
    publishedAt,
    canonicalHash: canonicalHash(canonicalUrl || raw.url),
  };
}
