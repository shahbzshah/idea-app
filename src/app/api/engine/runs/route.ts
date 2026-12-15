import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ENGINE_SOURCE_MAP, isEngineSourceKey } from "@/lib/engine/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/engine/runs — recent sync attempts for the signed-in user. */
export async function GET(req: Request) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;
  const runs = await prisma.engineSourceRun.findMany({
    where: { userId: auth.user.id },
    orderBy: { startedAt: "desc" },
    take: 20,
    select: {
      id: true,
      sourceKey: true,
      status: true,
      found: true,
      inserted: true,
      updated: true,
      analyzed: true,
      error: true,
      startedAt: true,
      finishedAt: true,
    },
  });
  return NextResponse.json({
    runs: runs.map((r) => ({
      ...r,
      label: isEngineSourceKey(r.sourceKey)
        ? ENGINE_SOURCE_MAP[r.sourceKey].label
        : r.sourceKey,
    })),
  });
}
