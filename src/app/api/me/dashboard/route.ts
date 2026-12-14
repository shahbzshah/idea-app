import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AI_DAILY_QUOTA } from "@/lib/ai-quota";
import { hasBYOK } from "@/lib/user-ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/me/dashboard — the signed-in user's own work summary:
 * pipeline projects, scans, bookmarks, intake jobs, and today's AI
 * usage vs the shared quota (BYOK users are exempt but still tracked).
 */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const userId = auth.user.id;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    projects,
    ideas,
    scans,
    intakeJobs,
    bookmarks,
    aiToday,
    tokenAgg,
    byok,
    recentProjects,
    recentScans,
  ] = await Promise.all([
    prisma.project.count({ where: { userId } }),
    prisma.idea.count({ where: { project: { userId } } }),
    prisma.scanJob.count({ where: { userId } }),
    prisma.intakeJob.count({ where: { userId } }),
    prisma.opportunity.count({
      where: { isBookmarked: true, scanJob: { userId } },
    }),
    prisma.aiUsage.count({ where: { userId, createdAt: { gte: since } } }),
    prisma.aiUsage.aggregate({
      where: { userId, createdAt: { gte: since } },
      _sum: { tokensIn: true, tokensOut: true },
    }),
    hasBYOK(userId),
    prisma.project.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        status: true,
        updatedAt: true,
        _count: { select: { ideas: true } },
        ideas: { select: { id: true, status: true } },
      },
    }),
    prisma.scanJob.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, keyword: true, status: true, resultsCount: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    user: { email: auth.user.email },
    stats: {
      projects,
      ideas,
      scans,
      intakeJobs,
      bookmarks,
      aiCallsToday: aiToday,
      tokensToday: (tokenAgg._sum.tokensIn ?? 0) + (tokenAgg._sum.tokensOut ?? 0),
    },
    quota: { limit: AI_DAILY_QUOTA, used: aiToday, byok },
    recentProjects: recentProjects.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      ideasCount: p._count.ideas,
      primaryIdeaId:
        (p.ideas.find((i) => i.status === "approved") ?? p.ideas[0])?.id ?? null,
    })),
    recentScans: recentScans.map((s) => ({
      id: s.id,
      keyword: s.keyword,
      status: s.status,
      resultsCount: s.resultsCount,
      createdAt: s.createdAt.toISOString(),
    })),
  });
}
