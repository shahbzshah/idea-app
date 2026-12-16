import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAdminUser, requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      emailVerifiedAt: true,
      pendingEmail: true,
      createdAt: true,
    },
  });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json({
    profile: {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: !!user.emailVerifiedAt,
      pendingEmail: user.pendingEmail,
      createdAt: user.createdAt.toISOString(),
      isAdmin: await isAdminUser(user.id, user.email),
    },
  });
}

export async function PATCH(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { name?: unknown };
  if (typeof body.name !== "string") {
    return NextResponse.json({ error: "Name must be text." }, { status: 400 });
  }
  const name = body.name.trim().slice(0, 80) || null;
  const user = await prisma.user.update({
    where: { id: auth.user.id },
    data: { name },
    select: { name: true },
  });
  return NextResponse.json({ ok: true, name: user.name });
}
