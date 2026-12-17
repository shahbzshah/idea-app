import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getDesignTheme } from "@/lib/design-themes";
import { recordThemeEvent } from "@/lib/design-selection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/design-theme/feedback { projectId, themeId, feedback: "liked" | "disliked" } */
export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const body = (await req.json().catch(() => ({}))) as {
    projectId?: unknown;
    themeId?: unknown;
    feedback?: unknown;
  };
  const projectId = typeof body.projectId === "string" ? body.projectId : "";
  const themeId = typeof body.themeId === "string" ? body.themeId : "";
  const feedback = body.feedback === "liked" || body.feedback === "disliked" ? body.feedback : null;
  if (!projectId || !themeId || !feedback) {
    return NextResponse.json(
      { error: "projectId, themeId, and feedback (liked|disliked) are required." },
      { status: 400 }
    );
  }
  if (!getDesignTheme(themeId)) {
    return NextResponse.json({ error: "Unknown design theme." }, { status: 400 });
  }
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: auth.user.id },
    select: { id: true },
  });
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  await recordThemeEvent({
    userId: auth.user.id,
    projectId: project.id,
    themeId,
    type: feedback,
  });
  return NextResponse.json({ ok: true, themeId, feedback });
}
