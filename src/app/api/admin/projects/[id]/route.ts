import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** DELETE /api/admin/projects/[id] — admin removal of any project. */
export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  const gate = await requireAdmin(req);
  if ("response" in gate) return gate.response;

  const project = await prisma.project.findUnique({ where: { id: params.id } });
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  await prisma.project.delete({ where: { id: project.id } });
  return NextResponse.json({ ok: true });
}
