import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyCronAuth } from "@/lib/cron-auth";
import { syncUserEngine } from "@/lib/engine/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * POST /api/cron/engine — daily automatic Engine run.
 * Authenticated with the existing Ed25519 cron signature (CRON_PUBLIC_KEY).
 * Each user runs at most once per 20 hours; the per-run AI cap and quota gate
 * still apply inside syncUserEngine.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  if (!(await verifyCronAuth(req, rawBody))) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  let onlyUserId: string | null = null;
  if (rawBody.trim()) {
    try {
      const body = JSON.parse(rawBody) as { userId?: unknown };
      if (typeof body.userId === "string") onlyUserId = body.userId;
    } catch {
      /* no body / invalid body treated as full run */
    }
  }
  const cutoff = new Date(Date.now() - 20 * 60 * 60 * 1000);
  const users = await prisma.user.findMany({
    where: {
      ...(onlyUserId ? { id: onlyUserId } : {}),
      OR: [{ lastEngineAutoRunAt: null }, { lastEngineAutoRunAt: { lt: cutoff } }],
    },
    select: { id: true },
    take: 100,
  });
  const results: Array<{ userId: string; ok: boolean; analyzed?: number; error?: string }> = [];
  for (const user of users) {
    const started = new Date();
    try {
      const result = await syncUserEngine(user.id);
      await prisma.user.update({
        where: { id: user.id },
        data: { lastEngineAutoRunAt: started },
      });
      results.push({ userId: user.id, ok: true, analyzed: result.analyzed });
    } catch (err) {
      results.push({
        userId: user.id,
        ok: false,
        error: err instanceof Error ? err.message.slice(0, 200) : "Engine run failed.",
      });
    }
  }
  return NextResponse.json({ ok: true, ran: results.length, results });
}
