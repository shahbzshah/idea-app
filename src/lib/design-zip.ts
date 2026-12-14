import { NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { inlineHtmlAssets, trimHtmlForStorage } from "@/lib/design-worker";
import { getStitchKey } from "@/lib/stitch";

/**
 * Build the ZIP download for one design batch of a project. Shared by the
 * clean path route /api/uploads/zip/[projectId]/[batchId] and the legacy
 * query route /api/uploads/zipprojectId=...&batchId=....
 */
export async function designZipResponse(
  req: Request,
  projectId: string | null,
  batchId: string | null
): Promise<Response> {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;

  if (!projectId) {
    return NextResponse.json({ error: "projectId is required." }, { status: 400 });
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: auth.user.id },
    select: { id: true, name: true },
  });
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  const uploads = await prisma.upload.findMany({
    where: {
      projectId,
      ...(batchId ? { batchId } : {}),
      type: { in: ["html", "screenshot", "design_md"] },
    },
    select: { filename: true, type: true, content: true },
    orderBy: { createdAt: "asc" },
  });
  if (uploads.length === 0) {
    return NextResponse.json({ error: "Nothing to download for this design yet." }, { status: 404 });
  }

  const zip = new JSZip();
  const stitchKey = (await getStitchKey(auth.user.id)) ?? undefined;
  for (const u of uploads) {
    if (!u.content) continue;
    const name = u.filename || `${u.type}-${zip.files ? Object.keys(zip.files).length : 0}`;
    if (u.type === "screenshot" && u.content.startsWith("data:")) {
      const [meta, b64] = u.content.split(",");
      const ext = meta.includes("image/png") ? "png" : meta.includes("image/webp") ? "webp" : meta.includes("image/gif") ? "gif" : "jpg";
      zip.file(name.includes(".") ? name : `${name}.${ext}`, Buffer.from(b64 ?? "", "base64"));
    } else if (u.type === "html") {
      zip.file(name, trimHtmlForStorage(await inlineHtmlAssets(u.content, stitchKey), 4_000_000));
    } else {
      zip.file(name, u.content);
    }
  }
  zip.file(
    "README.txt",
    `Stitch design export from Ideas App — ${project.name}\n` +
      `Files: ${uploads.length}\n` +
      `HTML screens are self-contained (styles and images inlined).\n`
  );

  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const slug =
    project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "design";
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slug}-design.zip"`,
      "Content-Length": String(buf.byteLength),
    },
  });
}
