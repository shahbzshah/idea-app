import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/overview — platform-wide oversight for the admin
 * dashboard: totals, per-user activity (incl. BYOK status), recent
 * projects, and recent scan failures (24h).
 */
export async function GET(req: Request) {
  const gate = await requireAdmin(req);
  if ("response" in gate) return gate.response;

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [users, projects, ideas, scansToday, aiToday, tokenAgg, failedScans] =
    await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          email: true,
          name: true,
          isAdmin: true,
          createdAt: true,
          _count: { select: { projects: true, scanJobs: true, intakeJobs: true } },
          aiConfig: { select: { provider: true, apiKeyEnc: true } },
        },
      }),
      prisma.project.count(),
      prisma.idea.count(),
      prisma.scanJob.count({ where: { createdAt: { gte: since } } }),
      prisma.aiUsage.count({ where: { createdAt: { gte: since } } }),
      prisma.aiUsage.aggregate({
        where: { createdAt: { gte: since } },
        _sum: { tokensIn: true, tokensOut: true },
      }),
      prisma.scanJob.count({ where: { status: "failed", createdAt: { gte: since } } }),
    ]);

  // Per-user AI calls today (AiUsage has no User relation, so groupBy).
  const byUser = await prisma.aiUsage.groupBy({
    by: ["userId"],
    where: { createdAt: { gte: since } },
    _count: { _all: true },
  });
  const callsByUser = new Map(byUser.map((r) => [r.userId, r._count._all]));

  const recentProjects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    take: 5,
    select: {
      id: true,
      name: true,
      status: true,
      updatedAt: true,
      user: { select: { email: true } },
    },
  });
  const recentFailures = await prisma.scanJob.findMany({
    where: { status: "failed" },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      keyword: true,
      error: true,
      createdAt: true,
      user: { select: { email: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    totals: {
      users: users.length,
      projects,
      ideas,
      scansToday,
      aiCallsToday: aiToday,
      tokensToday: (tokenAgg._sum.tokensIn ?? 0) + (tokenAgg._sum.tokensOut ?? 0),
      failedScans24h: failedScans,
    },
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      isAdmin: u.isAdmin,
      createdAt: u.createdAt.toISOString(),
      projects: u._count.projects,
      scans: u._count.scanJobs,
      intakeJobs: u._count.intakeJobs,
      aiCallsToday: callsByUser.get(u.id) ?? 0,
      byok: u.aiConfig?.provider === "openai" && !!u.aiConfig.apiKeyEnc,
    })),
    recentProjects: recentProjects.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      ownerEmail: p.user?.email ?? null,
    })),
    recentFailures: recentFailures.map((s) => ({
      id: s.id,
      keyword: s.keyword,
      error: s.error,
      createdAt: s.createdAt.toISOString(),
      ownerEmail: s.user?.email ?? null,
    })),
  });
}
