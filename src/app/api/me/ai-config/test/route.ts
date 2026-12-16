import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  decryptStoredKey,
  getStoredAiConfig,
  normalizeBaseUrl,
} from "@/lib/user-ai";
import { assertPublicUrl } from "@/lib/url-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/me/ai-config/test — probe an OpenAI-compatible endpoint with
 * GET {baseUrl}/models (no tokens spent). Body values win over the saved
 * config so the Settings AI form can test before saving; the API key may be
 * omitted when one is already stored.
 */
export async function POST(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;

  const body = (await req.json().catch(() => ({}))) as {
    baseUrl?: string;
    apiKey?: string;
  };
  const stored = await getStoredAiConfig(auth.user.id);
  let baseUrl: string;
  try {
    baseUrl = normalizeBaseUrl(body.baseUrl ?? stored?.baseUrl);
    // Shape check above is synchronous; this resolves DNS too, so a public
    // hostname that points at a private address is rejected before we send
    // the key anywhere.
    await assertPublicUrl(baseUrl);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Base URL is not allowed." },
      { status: 400 }
    );
  }
  let key = body.apiKey?.trim() || "";
  if (!key && stored?.apiKeyEnc) key = (await decryptStoredKey(stored.apiKeyEnc)) || "";
  if (!key) {
    return NextResponse.json(
      { ok: false, error: "No API key to test with — paste one or save it first." },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      // A redirect could point at a private host that passed the shape check.
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        status: res.status,
        error:
          res.status === 401
            ? "Rejected the API key (401). Check the key and base URL."
            : `Endpoint returned ${res.status}. Check the base URL (should end in /v1).`,
      });
    }
    const data = (await res.json().catch(() => ({}))) as {
      data?: Array<{ id?: string }>;
    };
    const models = (data.data ?? [])
      .map((m) => m.id)
      .filter((id): id is string => !!id)
      .slice(0, 30);
    return NextResponse.json({ ok: true, baseUrl, models });
  } catch (err) {
    return NextResponse.json({
      ok: false,
      error:
        err instanceof Error && err.name === "TimeoutError"
          ? "Timed out after 10s — the endpoint may be unreachable."
          : "Could not reach that endpoint. Check the base URL.",
    });
  }
}
