import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import type { EngineAnalysis } from "@/lib/engine/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseAnalysis(raw: string | null): Partial<EngineAnalysis> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<EngineAnalysis>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/** POST /api/engine/items/[id]/to-refine — create a project + approved idea from a signal. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const { id } = await params;
  const item = await prisma.engineItem.findFirst({
    where: { id, userId: auth.user.id },
    select: {
      id: true,
      sourceKey: true,
      title: true,
      summary: true,
      url: true,
      tags: true,
      platformHint: true,
      analysis: true,
      status: true,
    },
  });
  if (!item) return NextResponse.json({ error: "Item not found." }, { status: 404 });
  if (item.status === "dismissed") {
    return NextResponse.json({ error: "Restore this item first." }, { status: 400 });
  }

  const analysis = parseAnalysis(item.analysis);
  let tags: string[] = [];
  try {
    tags = JSON.parse(item.tags ?? "[]");
  } catch {
    tags = [];
  }
  const title = (analysis?.idea || analysis?.summary || item.title || "Engine idea")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  const pitchParts = [
    item.summary,
    analysis?.problem ? `Problem: ${analysis.problem}` : null,
    analysis?.wedge ? `Wedge: ${analysis.wedge}` : null,
    `Source: ${item.sourceKey} — ${item.url}`,
  ].filter(Boolean);
  const pitch = (pitchParts.join("\n\n") || item.title).slice(0, 4000);
  const features = [
    analysis?.wedge,
    ...(Array.isArray(analysis?.tags) ? analysis!.tags! : []),
    ...tags,
  ]
    .filter((f): f is string => typeof f === "string" && f.trim().length > 0)
    .map((f) => f.trim().slice(0, 140))
    .filter((f, i, arr) => arr.indexOf(f) === i)
    .slice(0, 8);
  const platform =
    analysis?.platform === "mobile" || item.platformHint === "mobile"
      ? "mobile"
      : analysis?.platform === "web" || item.platformHint === "web"
        ? "web"
        : null;

  const project = await prisma.project.create({
    data: {
      userId: auth.user.id,
      name: title.slice(0, 200),
      category: (analysis?.category || "from-engine").slice(0, 120),
      platform,
      status: "refine",
    },
    select: { id: true },
  });
  const idea = await prisma.idea.create({
    data: {
      projectId: project.id,
      title,
      pitch,
      features: JSON.stringify(features),
      targetAudience: (analysis?.targetUser || "General users").slice(0, 500),
      status: "approved",
    },
    select: { id: true },
  });

  return NextResponse.json({
    ok: true,
    projectId: project.id,
    ideaId: idea.id,
    refineUrl: `/refine/${project.id}/${idea.id}`,
  });
}
