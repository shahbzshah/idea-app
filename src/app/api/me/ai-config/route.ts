import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  deleteAiConfig,
  normalizeBaseUrl,
  publicAiConfig,
  saveAiConfig,
  type AiProvider,
} from "@/lib/user-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET/PUT/DELETE /api/me/ai-config — the signed-in user's own AI provider
 * choice (BYOK OpenAI-compatible endpoint + key, or the shared app key).
 * The key is write-only: responses carry status only, never the value.
 * Sensitive (holds keys): real session required, no dev bypass.
 */
async function authed(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  return "response" in auth ? null : auth;
}

export async function GET(req: Request) {
  const auth = await authed(req);
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  return NextResponse.json({ config: await publicAiConfig(auth.user.id) });
}

export async function PUT(req: Request) {
  const auth = await authed(req);
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    provider?: string;
    baseUrl?: string;
    model?: string;
    apiKey?: string;
  };
  const provider: AiProvider = body.provider === "openai" ? "openai" : "nvidia";

  if (provider === "openai") {
    const baseUrl = normalizeBaseUrl(body.baseUrl);
    let url: URL;
    try {
      url = new URL(baseUrl);
    } catch {
      return NextResponse.json({ error: "Base URL must be a valid URL." }, { status: 400 });
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return NextResponse.json({ error: "Base URL must start with http:// or https://." }, { status: 400 });
    }
  }

  try {
    await saveAiConfig(auth.user.id, {
      provider,
      baseUrl: body.baseUrl,
      model: body.model,
      apiKey: body.apiKey,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save AI settings." },
      { status: 400 }
    );
  }
  return NextResponse.json({ config: await publicAiConfig(auth.user.id) });
}

export async function DELETE(req: Request) {
  const auth = await authed(req);
  if (!auth) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  await deleteAiConfig(auth.user.id);
  return NextResponse.json({ config: await publicAiConfig(auth.user.id) });
}
