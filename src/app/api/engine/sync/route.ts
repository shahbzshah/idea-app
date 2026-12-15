import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { syncUserEngine } from "@/lib/engine/sync";
import { isEngineSourceKey } from "@/lib/engine/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * POST /api/engine/sync — "Run now" for the signed-in user's enabled sources.
 * Body (optional): { sourceKeys?: string[] }
 */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { sourceKeys?: unknown };
  const sourceKeys = Array.isArray(body.sourceKeys)
    ? body.sourceKeys.filter(isEngineSourceKey)
    : undefined;
  try {
    const result = await syncUserEngine(auth.user.id, { sourceKeys });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[engine] sync failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Engine sync failed." },
      { status: 500 }
    );
  }
}
