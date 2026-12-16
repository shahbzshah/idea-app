import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { clearSessionCookie, isOwnerEmail, requireUser, verifyPassword } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DELETE /api/me { password } — delete the signed-in user's own account and
 * all owned data. Requires the current password. The owner account and the
 * last remaining admin cannot be deleted here.
 */
export async function DELETE(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { password?: unknown };
  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    return NextResponse.json({ error: "Password is required to delete your account." }, { status: 400 });
  }
  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: { id: true, email: true, passwordHash: true, isAdmin: true },
  });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  if (isOwnerEmail(user.email)) {
    return NextResponse.json({ error: "The owner account cannot be deleted here." }, { status: 400 });
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "Password is wrong." }, { status: 400 });
  }
  if (user.isAdmin) {
    const otherAdmins = await prisma.user.count({
      where: { isAdmin: true, id: { not: user.id } },
    });
    if (otherAdmins === 0) {
      return NextResponse.json(
        { error: "You are the last admin. Promote another admin before deleting your account." },
        { status: 400 }
      );
    }
  }
  await prisma.user.delete({ where: { id: user.id } });
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearSessionCookie());
  return res;
}
