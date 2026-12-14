import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSessionToken,
  hashPassword,
  requireUser,
  sessionCookie,
  sessionMaxAgeSeconds,
  validatePassword,
  verifyPassword,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/auth/change-password — signed-in user changes their own password.
 * Body: { currentPassword, newPassword }. Requires the current password, runs
 * the shared password policy against the user's email + name, bumps
 * sessionVersion (logging out other sessions) and refreshes this session's
 * cookie.
 */
export async function POST(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;

  const body = (await req.json().catch(() => ({}))) as {
    currentPassword?: unknown;
    oldPassword?: unknown;
    newPassword?: unknown;
  };
  const currentPassword =
    typeof body.currentPassword === "string"
      ? body.currentPassword
      : typeof body.oldPassword === "string"
        ? body.oldPassword
        : "";
  const newPassword =
    typeof body.newPassword === "string" ? body.newPassword : "";
  if (!currentPassword) {
    return NextResponse.json(
      { error: "Current password is required." },
      { status: 400 }
    );
  }
  if (!newPassword) {
    return NextResponse.json(
      { error: "New password is required." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      isAdmin: true,
    },
  });
  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    return NextResponse.json(
      { error: "Current password is wrong." },
      { status: 400 }
    );
  }
  const pwError = validatePassword(newPassword, {
    email: user.email,
    name: user.name,
  });
  if (pwError) {
    return NextResponse.json({ error: pwError }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      sessionVersion: { increment: 1 },
    },
  });
  const token = await createSessionToken({
    id: user.id,
    email: user.email,
    name: user.name,
  });
  const res = NextResponse.json({ ok: true });
  res.headers.set(
    "Set-Cookie",
    sessionCookie(token, sessionMaxAgeSeconds(user.isAdmin))
  );
  return res;
}
