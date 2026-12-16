import { decodeEntities, stripHtml } from "./normalize.ts";

/**
 * Safe external fetch for engine adapters. Only allowlisted HTTPS hosts are
 * ever contacted (fixed official API/RSS endpoints), redirects are manual and
 * revalidated, and response bodies are capped. No HTML article pages are
 * fetched by the engine.
 */

const MAX_REDIRECTS = 3;
const DEFAULT_MAX_BYTES = 1_000_000;

export type SafeFetchOptions = {
  allowedHosts: string[];
  timeoutMs?: number;
  maxBytes?: number;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
};

function hostAllowed(hostname: string, allowed: string[]): boolean {
  const host = hostname.toLowerCase();
  return allowed.some((a) => {
    const base = a.toLowerCase();
    return host === base || host.endsWith(`.${base}`);
  });
}

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) {
    const text = await res.text();
    return text.slice(0, maxBytes);
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value || value.byteLength === 0) continue;
    const remaining = maxBytes - total;
    if (value.byteLength >= remaining) {
      chunks.push(value.subarray(0, remaining));
      total = maxBytes;
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
    total += value.byteLength;
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

export async function safeFetchText(
  rawUrl: string,
  opts: SafeFetchOptions
): Promise<{ text: string; finalUrl: string }> {
  let current = new URL(rawUrl);
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (current.protocol !== "https:") {
      throw new Error("Engine fetch only allows https URLs.");
    }
    if (!hostAllowed(current.hostname, opts.allowedHosts)) {
      throw new Error(`Engine fetch blocked host: ${current.hostname}`);
    }
    const res = await fetch(current.toString(), {
      method: opts.method ?? "GET",
      headers: {
        "User-Agent": "IdeasApp-Engine/0.1 (official API/RSS reader)",
        Accept: "*/*",
        ...(opts.headers ?? {}),
      },
      body: opts.body,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error(`Redirect without location (${res.status}).`);
      current = new URL(loc, current);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${current.hostname}`);
    const text = await readCapped(res, maxBytes);
    return { text, finalUrl: current.toString() };
  }
  throw new Error("Too many redirects.");
}

export type ParsedFeedItem = {
  title: string;
  link: string;
  summary: string;
  publishedAt: Date | null;
  author: string | null;
  externalId: string | null;
};

function tagText(block: string, names: string[]): string {
  for (const name of names) {
    const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i");
    const m = block.match(re);
    if (m && m[1].trim()) return decodeEntities(m[1].trim());
  }
  return "";
}

function atomLink(block: string): string {
  const rel = block.match(/<link[^>]+rel=["']alternate["'][^>]*href=["']([^"']+)["'][^>]*>/i);
  if (rel) return decodeEntities(rel[1]).trim();
  const any = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*>/i);
  if (any) return decodeEntities(any[1]).trim();
  const text = tagText(block, ["link"]);
  return text.trim();
}

function parseDate(raw: string): Date | null {
  if (!raw) return null;
  const d = new Date(raw.trim());
  return Number.isNaN(d.getTime()) ? null : d;
}

export type ScrapedLink = { title: string; url: string };

/**
 * Minimal public-page anchor extractor for best-effort scrapers (Google Play
 * uses its own package; Indie Hackers / AngelList use this). Only links whose
 * path matches `includePath` are kept; HTML is never rendered/executed.
 */
export function parseScrapeLinks(
  html: string,
  baseUrl: string,
  includePath: RegExp,
  limit = 20
): ScrapedLink[] {
  const out: ScrapedLink[] = [];
  const seen = new Set<string>();
  let baseHost = "";
  try {
    baseHost = new URL(baseUrl).hostname.toLowerCase();
  } catch {
    return [];
  }
  const re = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const href = decodeEntities(m[1]).trim();
    const title = stripHtml(m[2]);
    if (!href || title.length < 8) continue;
    let url: URL;
    try {
      url = new URL(href, baseUrl);
    } catch {
      continue;
    }
    if (url.protocol !== "https:") continue;
    if (url.hostname.toLowerCase() !== baseHost) continue;
    if (!includePath.test(url.pathname)) continue;
    url.hash = "";
    const key = url.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ title: title.slice(0, 240), url: key });
    if (out.length >= limit) break;
  }
  return out;
}

/** Minimal RSS 2.0 / Atom parser (no HTML article fetching). */
export function parseFeed(xml: string): ParsedFeedItem[] {
  const blocks: string[] = [];
  const itemRe = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(xml))) blocks.push(m[1]);
  if (blocks.length === 0) {
    const entryRe = /<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi;
    while ((m = entryRe.exec(xml))) blocks.push(m[1]);
  }
  return blocks.map((block) => {
    const rawTitle = tagText(block, ["title"]);
    const rawLink = block.includes("<link") ? atomLink(block) : tagText(block, ["link"]);
    const rawSummary = tagText(block, ["description", "summary", "content:encoded", "content"]);
    const rawDate = tagText(block, ["pubDate", "published", "updated", "dc:date"]);
    const rawAuthor = tagText(block, ["dc:creator", "author", "name"]);
    const rawId = tagText(block, ["guid", "id"]);
    return {
      title: stripHtml(rawTitle),
      link: decodeEntities(rawLink).trim(),
      summary: stripHtml(rawSummary),
      publishedAt: parseDate(rawDate),
      author: stripHtml(rawAuthor) || null,
      externalId: rawId || null,
    };
  }).filter((i) => i.title && i.link);
}
