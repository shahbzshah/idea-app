import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyEmailVerificationToken } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/verify-email — body { token } from the verification email.
 * Marks the account verified. The token is a purpose-bound signed JWT, so it
 * cannot be used as a session cookie, and it expires after 24 hours.
 */
export async function POST(req: Request) {
  const { enforceRateLimit } = await import("@/lib/rate-limit");
  const limited = await enforceRateLimit(req);
  if (limited) return limited;

  const body = (await req.json().catch(() => ({}))) as { token?: string };
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json({ error: "Verification token is missing." }, { status: 400 });
  }
  const claims = await verifyEmailVerificationToken(token);
  if (!claims) {
    return NextResponse.json(
      { error: "This verification link is invalid or has expired. Sign in and request a new one." },
      { status: 400 }
    );
  }
  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: { id: true, email: true },
  });
  if (!user || user.email.toLowerCase() !== claims.email.toLowerCase()) {
    return NextResponse.json(
      { error: "This verification link is no longer valid." },
      { status: 400 }
    );
  }
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerifiedAt: new Date() },
  });
  return NextResponse.json({ ok: true, email: user.email });
}
