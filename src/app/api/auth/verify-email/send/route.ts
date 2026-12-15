import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email-verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/verify-email/send — send (or re-send) the verification email
 * to the signed-in user. Real session required; no dev bypass.
 */
export async function POST(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;

  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { id: true, email: true, name: true, emailVerifiedAt: true },
  });
  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  if (user.emailVerifiedAt) {
    return NextResponse.json({ ok: true, alreadyVerified: true });
  }
  const result = await sendVerificationEmail(user);
  if (result.sent) {
    return NextResponse.json({ ok: true, sent: true });
  }
  return NextResponse.json(
    {
      ok: false,
      sent: false,
      error: result.error || "The verification email could not be sent right now.",
      ...(result.devVerifyUrl ? { devVerifyUrl: result.devVerifyUrl } : {}),
    },
    { status: 502 }
  );
}
