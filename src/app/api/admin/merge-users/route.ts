import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyCronAuth } from "@/lib/cron-auth";
import { requireUser, isAdminUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/admin/merge-users — one-shot account consolidation.
 * Moves ALL user-scoped rows to the keeper account, then deletes every
 * other user. Auth: the daily cron's signature (Ed25519, same key as the
 * watchlist job), OR a signed-in admin session (so a human needs admin,
 * not just the Settings-readable secret). Body: { keepEmail: string,
 * confirm: true }
 *
 * This exists because user rows cascade-delete their data (onDelete: Cascade),
 * so rows must be reassigned BEFORE the old users are removed.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  // Auth: the daily cron signature, OR a signed-in admin session. This
  // keeps the cron working while a human needs admin access to run the
  // destructive route (not just the Settings-readable secret).
  if (!(await verifyCronAuth(req, rawBody))) {
    const auth = await requireUser(req, { allowBypass: false });
    if ("response" in auth) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!(await isAdminUser(auth.user.id, auth.user.email))) {
      return NextResponse.json(
        { error: "Admin access required." },
        { status: 403 }
      );
    }
  }

  let body: { keepEmail?: string; confirm?: boolean };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (body.confirm !== true || !body.keepEmail) {
    return NextResponse.json(
      { error: "Pass { keepEmail, confirm: true } to run the merge." },
      { status: 400 }
    );
  }

  const keeper = await prisma.user.findFirst({
    where: { email: { equals: body.keepEmail.trim(), mode: "insensitive" } },
  });
  if (!keeper) {
    return NextResponse.json(
      { error: `Keeper account ${body.keepEmail} not found — register it first.` },
      { status: 400 }
    );
  }

  const others = await prisma.user.findMany({
    where: { id: { not: keeper.id } },
    select: { id: true, email: true },
  });

  const moved: Record<string, number> = {};
  if (others.length > 0) {
    const otherIds = others.map((u) => u.id);
    // Reassign every user-scoped table BEFORE deleting (relations cascade).
    moved.refineMessages = (
      await prisma.refineMessage.updateMany({
        where: { userId: { in: otherIds } },
        data: { userId: keeper.id },
      })
    ).count;
    moved.projects = (
      await prisma.project.updateMany({
        where: { userId: { in: otherIds } },
        data: { userId: keeper.id },
      })
    ).count;
    moved.aiUsage = (
      await prisma.aiUsage.updateMany({
        where: { userId: { in: otherIds } },
        data: { userId: keeper.id },
      })
    ).count;
    moved.scanJobs = (
      await prisma.scanJob.updateMany({
        where: { userId: { in: otherIds } },
        data: { userId: keeper.id },
      })
    ).count;
    moved.scoreHistories = (
      await prisma.opportunityScoreHistory.updateMany({
        where: { userId: { in: otherIds } },
        data: { userId: keeper.id },
      })
    ).count;
    moved.resetTokens = (
      await prisma.passwordResetToken.updateMany({
        where: { userId: { in: otherIds } },
        data: { userId: keeper.id },
      })
    ).count;

    await prisma.user.deleteMany({ where: { id: { in: otherIds } } });
  }

  const remaining = await prisma.user.findMany({
    select: { email: true, isAdmin: true },
  });

  return NextResponse.json({
    ok: true,
    keeper: keeper.email,
    deleted: others.map((u) => u.email),
    moved,
    remaining,
  });
}
