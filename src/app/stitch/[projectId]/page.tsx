import { redirect } from "next/navigation";

/**
 * Legacy /stitch/[projectId]idea=[ideaId] links redirect to the clean path
 * /stitch/[projectId]/[ideaId]. A bare /stitch/[projectId] without an idea
 * falls back to History (all producers now include the ideaId segment).
 */
export default async function LegacyStitchRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ idea?: string | string[] }>;
}) {
  const { projectId } = await params;
  const sp = await searchParams;
  const ideaParam = sp?.idea;
  const ideaId = (Array.isArray(ideaParam) ? ideaParam[0] : ideaParam)?.trim();
  if (projectId && ideaId) {
    redirect(`/stitch/${encodeURIComponent(projectId)}/${encodeURIComponent(ideaId)}`);
  }
  redirect("/history");
}
