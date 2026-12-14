import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { deleteGitHubConnection } from "@/lib/github-connection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/github/disconnect — forget THIS user's GitHub connection. */
export async function POST(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  await deleteGitHubConnection(auth.user.id);
  return NextResponse.json({ ok: true });
}
