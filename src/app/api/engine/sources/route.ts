import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  engineSourcesPayload,
  updateEngineConfig,
} from "@/lib/engine/config";
import { isEngineSourceKey } from "@/lib/engine/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/engine/sources — per-user Engine source settings + availability. */
export async function GET(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const sources = await engineSourcesPayload(auth.user.id);
  return NextResponse.json({ sources });
}

/**
 * PATCH /api/engine/sources — update one per-user source:
 * { sourceKey, enabled?, autoAnalyze?, topN?, token?, clearToken? }
 * Tokens are stored encrypted and never returned.
 */
export async function PATCH(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as {
    sourceKey?: unknown;
    enabled?: unknown;
    autoAnalyze?: unknown;
    topN?: unknown;
    token?: unknown;
    clearToken?: unknown;
  };
  if (!isEngineSourceKey(body.sourceKey)) {
    return NextResponse.json({ error: "Unknown engine source." }, { status: 400 });
  }
  const patch: {
    enabled?: boolean;
    autoAnalyze?: boolean;
    topN?: number;
    token?: string;
    clearToken?: boolean;
  } = {};
  if (typeof body.enabled === "boolean") patch.enabled = body.enabled;
  if (typeof body.autoAnalyze === "boolean") patch.autoAnalyze = body.autoAnalyze;
  if (typeof body.topN === "number") patch.topN = body.topN;
  if (typeof body.token === "string") patch.token = body.token;
  if (body.clearToken === true) patch.clearToken = true;

  const updated = await updateEngineConfig(auth.user.id, body.sourceKey, patch);
  if (!updated) {
    return NextResponse.json({ error: "Source not found." }, { status: 404 });
  }
  return NextResponse.json({
    ok: true,
    sources: await engineSourcesPayload(auth.user.id),
  });
}
