import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clearSessionCookie, requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/auth/logout-all — revoke every session, including this one. */
export async function POST(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  await prisma.user.update({
    where: { id: auth.user.id },
    data: { sessionVersion: { increment: 1 } },
  });
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearSessionCookie());
  return res;
}
