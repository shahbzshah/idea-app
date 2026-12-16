import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clearSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/me/email/verify { token } — confirm a pending email change. */
export async function POST(req: Request) {
  const { enforceRateLimit } = await import("@/lib/rate-limit");
  const limited = await enforceRateLimit(req);
  if (limited) return limited;
  const body = (await req.json().catch(() => ({}))) as { token?: unknown };
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json({ error: "Verification token is missing." }, { status: 400 });
  }
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const user = await prisma.user.findFirst({
    where: { emailChangeTokenHash: tokenHash },
    select: {
      id: true,
      email: true,
      pendingEmail: true,
      emailChangeExpiresAt: true,
    },
  });
  if (!user || !user.pendingEmail || !user.emailChangeExpiresAt) {
    return NextResponse.json(
      { error: "This email change link is invalid or has already been used." },
      { status: 400 }
    );
  }
  if (user.emailChangeExpiresAt.getTime() < Date.now()) {
    return NextResponse.json(
      { error: "This email change link has expired. Sign in and request a new one." },
      { status: 400 }
    );
  }
  const taken = await prisma.user.findFirst({
    where: { id: { not: user.id }, email: user.pendingEmail },
    select: { id: true },
  });
  if (taken) {
    return NextResponse.json({ error: "That email address is no longer available." }, { status: 400 });
  }
  const newEmail = user.pendingEmail;
  await prisma.user.update({
    where: { id: user.id },
    data: {
      email: newEmail,
      pendingEmail: null,
      emailChangeTokenHash: null,
      emailChangeExpiresAt: null,
      emailVerifiedAt: new Date(),
      sessionVersion: { increment: 1 },
    },
  });
  // The address is part of the session identity; force a fresh sign-in on all devices.
  const res = NextResponse.json({ ok: true, email: newEmail });
  res.headers.set("Set-Cookie", clearSessionCookie());
  return res;
}
