import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { removeStitchKey, saveStitchKey, stitchStatus, testStitchKey } from "@/lib/stitch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET/PUT/DELETE /api/me/stitch-config — the signed-in user's own Stitch
 * API key (for the auto-generation hand). Write-only: responses carry
 * connection status only, never the key. Real session required.
 */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  return NextResponse.json({ stitch: await stitchStatus(auth.user.id) });
}

export async function PUT(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;

  const body = (await req.json().catch(() => ({}))) as { apiKey?: string };
  const apiKey = (body.apiKey ?? "").trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Paste your Stitch API key first." }, { status: 400 });
  }
  const ok = await testStitchKey(apiKey).catch(() => false);
  if (!ok) {
    return NextResponse.json(
      { error: "Stitch rejected that key. Check it in Stitch Settings → API keys and try again." },
      { status: 400 }
    );
  }
  await saveStitchKey(auth.user.id, apiKey);
  return NextResponse.json({ stitch: await stitchStatus(auth.user.id) });
}

export async function DELETE(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  await removeStitchKey(auth.user.id);
  return NextResponse.json({ stitch: await stitchStatus(auth.user.id) });
}
