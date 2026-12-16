import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getUserPreferences, updateUserPreferences } from "@/lib/user-preferences";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  return NextResponse.json({ preferences: await getUserPreferences(auth.user.id) });
}

export async function PATCH(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const preferences = await updateUserPreferences(auth.user.id, body);
  return NextResponse.json({ ok: true, preferences });
}
