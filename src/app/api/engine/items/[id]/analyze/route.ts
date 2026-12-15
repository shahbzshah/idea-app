import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { checkAiAccess } from "@/lib/ai-quota";
import { analyzeEngineItem } from "@/lib/engine/analyze";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** POST /api/engine/items/[id]/analyze — AI analysis of one engine item (quota-gated). */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const gate = await checkAiAccess(auth.user.id);
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const { id } = await params;
  const item = await prisma.engineItem.findFirst({
    where: { id, userId: auth.user.id },
    select: {
      id: true,
      title: true,
      url: true,
      sourceKey: true,
      summary: true,
      tags: true,
      platformHint: true,
      analysis: true,
    },
  });
  if (!item) return NextResponse.json({ error: "Item not found." }, { status: 404 });
  if (item.analysis) {
    try {
      return NextResponse.json({ analysis: JSON.parse(item.analysis), cached: true });
    } catch {
      /* re-analyze invalid cache */
    }
  }
  try {
    const analysis = await analyzeEngineItem(auth.user.id, item);
    await prisma.engineItem.update({
      where: { id: item.id },
      data: {
        analysis: JSON.stringify(analysis),
        analyzedAt: new Date(),
        status: "analyzed",
      },
    });
    return NextResponse.json({ analysis, cached: false });
  } catch (err) {
    console.error("[engine] item analysis failed:", err);
    return NextResponse.json(
      { error: "AI analysis failed. Check your AI settings." },
      { status: 502 }
    );
  }
}
