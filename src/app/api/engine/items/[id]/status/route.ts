import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { trackEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = new Set(["new", "saved", "dismissed"]);

/** POST /api/engine/items/[id]/status — save / dismiss / restore an item. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { status?: unknown };
  const status = typeof body.status === "string" ? body.status : "";
  if (!ALLOWED.has(status)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }
  const item = await prisma.engineItem.findFirst({
    where: { id, userId: auth.user.id },
    select: { id: true, sourceKey: true },
  });
  if (!item) return NextResponse.json({ error: "Item not found." }, { status: 404 });
  await prisma.engineItem.update({ where: { id: item.id }, data: { status } });
  if (status === "saved" || status === "dismissed") {
    await trackEvent({
      userId: auth.user.id,
      name: status === "saved" ? "engine_item_saved" : "engine_item_dismissed",
      sourceKey: item.sourceKey,
      itemId: item.id,
    });
  }
  return NextResponse.json({ ok: true, status });
}
