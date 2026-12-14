import { designZipResponse } from "@/lib/design-zip";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Clean path route: GET /api/uploads/zip/[projectId] and
 * /api/uploads/zip/[projectId]/[batchId].
 * Legacy query route still works: /api/uploads/zipprojectId=...&batchId=...
 */
export async function GET(
  req: Request,
  { params }: { params: { parts?: string[] } }
) {
  const parts = params.parts ?? [];
  if (parts.length > 0) {
    return designZipResponse(req, parts[0] ?? null, parts[1] ?? null);
  }
  const url = new URL(req.url);
  return designZipResponse(
    req,
    url.searchParams.get("projectId"),
    url.searchParams.get("batchId")
  );
}
