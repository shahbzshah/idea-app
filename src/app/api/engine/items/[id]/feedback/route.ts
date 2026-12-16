import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { trackEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/engine/items/[id]/feedback — one-tap good/weak idea signal. */
export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as { feedback?: unknown };
  const feedback = body.feedback === "good" || body.feedback === "weak" ? body.feedback : null;
  if (!feedback) {
    return NextResponse.json({ error: "Feedback must be good or weak." }, { status: 400 });
  }
  const item = await prisma.engineItem.findFirst({
    where: { id: params.id, userId: auth.user.id },
    select: { id: true, sourceKey: true, signalScore: true },
  });
  if (!item) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }
  const delta = feedback === "good" ? 6 : -6;
  const signalScore = Math.max(0, Math.min(100, item.signalScore + delta));
  await prisma.engineItem.update({
    where: { id: item.id },
    data: { signalScore },
  });
  await trackEvent({
    userId: auth.user.id,
    name: feedback === "good" ? "idea_feedback_good" : "idea_feedback_weak",
    sourceKey: item.sourceKey,
    itemId: item.id,
  });
  return NextResponse.json({ ok: true, feedback, signalScore });
}
