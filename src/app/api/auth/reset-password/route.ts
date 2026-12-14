import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { hashPassword, validatePassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/reset-password — set a new password with a reset token.
 * Body: { token: string, newPassword: string }
 */
export async function POST(req: Request) {
  const { enforceRateLimit } = await import("@/lib/rate-limit");
  const limited = await enforceRateLimit(req);
  if (limited) return limited;

  const { token, newPassword } = await req.json().catch(() => ({}));
  if (!token || typeof token !== "string") {
    return NextResponse.json({ error: "Invalid reset link." }, { status: 400 });
  }
  if (!newPassword || typeof newPassword !== "string") {
    return NextResponse.json({ error: "New password is required." }, { status: 400 });
  }
  // Look up the token's user for the identity check without claiming the token.
  const resetRecord = await prisma.passwordResetToken
    .findUnique({
      where: { token },
      select: { user: { select: { email: true, name: true } } },
    })
    .catch(() => null);
  const pwError = validatePassword(newPassword, resetRecord?.user ?? null);
  if (pwError) {
    return NextResponse.json({ error: pwError }, { status: 400 });
  }

  // Hash outside the transaction: bcrypt (cost 12) is ~250 ms of CPU and we
  // don't want to hold a DB transaction open across it.
  const newHash = await hashPassword(newPassword);
  const now = new Date();
  let claimed: boolean = false;

  // Atomic claim: flip usedAt only if the token is still unused AND unexpired.
  // Two parallel requests can't both win — the loser's updateMany matches
  // zero rows (usedAt is already set), so it aborts before touching the user.
  await prisma.$transaction(async (tx) => {
    const claim = await tx.passwordResetToken.updateMany({
      where: { token, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claim.count !== 1) return;
    const rt = await tx.passwordResetToken.findUnique({
      where: { token },
      select: { userId: true },
    });
    if (!rt) return;
    await tx.user.update({
      where: { id: rt.userId },
      // Bumping sessionVersion logs out every existing session.
      data: { passwordHash: newHash, sessionVersion: { increment: 1 } },
    });
    claimed = true;
  });

  if (!claimed) {
    return NextResponse.json(
      { error: "This reset link is invalid or expired." },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true });
}
