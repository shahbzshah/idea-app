import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isEngineSourceKey } from "@/lib/engine/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** GET /api/engine/items — owner-scoped engine feed with filters. */
export async function GET(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const url = new URL(req.url);
  const source = url.searchParams.get("source") ?? "";
  const platform = url.searchParams.get("platform") ?? "";
  const status = url.searchParams.get("status") ?? "";
  const q = (url.searchParams.get("q") ?? "").trim();
  const minScore = Number(url.searchParams.get("minScore") ?? "");
  const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, parseInt(url.searchParams.get("limit") ?? "30", 10) || 30)
  );

  const where: {
    userId: string;
    sourceKey?: string;
    platformHint?: string | { in: string[] };
    ideaBrief?: { not: null };
    status?: string | { not: string };
    signalScore?: { gte: number };
    OR?: Array<{ title?: { contains: string; mode: "insensitive" }; summary?: { contains: string; mode: "insensitive" } }>;
  } = {
    userId: auth.user.id,
    // App/web-app ideas only: filtered items always have a platform + brief.
    platformHint: { in: ["mobile", "web", "both"] },
    ideaBrief: { not: null },
  };

  if (source && isEngineSourceKey(source)) where.sourceKey = source;
  if (["mobile", "web", "both"].includes(platform)) where.platformHint = platform;
  if (["new", "saved", "analyzed", "dismissed"].includes(status)) where.status = status;
  else where.status = { not: "dismissed" };
  if (Number.isFinite(minScore) && minScore > 0) where.signalScore = { gte: minScore };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { summary: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.engineItem.count({ where }),
    prisma.engineItem.findMany({
      where,
      orderBy: [{ signalScore: "desc" }, { publishedAt: "desc" }, { fetchedAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        sourceKey: true,
        externalId: true,
        type: true,
        title: true,
        url: true,
        summary: true,
        author: true,
        publishedAt: true,
        fetchedAt: true,
        tags: true,
        metrics: true,
        platformHint: true,
        signalScore: true,
        status: true,
        ideaBrief: true,
        analysis: true,
        analyzedAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    items: rows.map((r) => ({
      ...r,
      tags: parseJson<string[]>(r.tags, []),
      metrics: parseJson<Record<string, unknown>>(r.metrics, {}),
      ideaBrief: parseJson<unknown>(r.ideaBrief, null),
      analysis: parseJson<unknown>(r.analysis, null),
    })),
    total,
    page,
    limit,
    hasMore: page * limit < total,
  });
}
