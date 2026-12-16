import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/stitch/generate/status?jobId=... — poll an auto-Stitch job. */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const jobId = new URL(req.url).searchParams.get("jobId") ?? "";
  if (!jobId) {
    return NextResponse.json({ error: "jobId is required." }, { status: 400 });
  }
  const job = await prisma.stitchGenerationJob.findFirst({
    where: { id: jobId, project: { userId: auth.user.id } },
    select: {
      id: true,
      projectId: true,
      status: true,
      attempts: true,
      batchId: true,
      externalProjectId: true,
      lastErrorCode: true,
      lastErrorMessage: true,
      startedAt: true,
      heartbeatAt: true,
      finishedAt: true,
    },
  });
  if (!job) return NextResponse.json({ error: "Generation job not found." }, { status: 404 });
  const imported = job.batchId
    ? await prisma.upload.count({ where: { projectId: job.projectId, batchId: job.batchId } })
    : 0;
  return NextResponse.json({ ok: true, job, imported });
}
