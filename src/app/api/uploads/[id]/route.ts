import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { inlineHtmlAssets, WORKER_MARKER, trimHtmlForStorage } from "@/lib/design-worker";
import { getStitchKey } from "@/lib/stitch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/uploads/[id] — fetch one upload's content for preview.
 * Ownership checked via the parent project.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(req);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  const upload = await prisma.upload.findFirst({
    where: {
      id,
      project: { userId: auth.user.id },
    },
    select: { id: true, filename: true, type: true, content: true },
  });
  if (!upload) {
    return NextResponse.json({ error: "Upload not found." }, { status: 404 });
  }
  // Worker backfill: HTML imported before asset inlining existed gets
  // processed (and persisted) the first time it's previewed. Also heals
  // older rows that stored Stitch's download URL instead of HTML.
  const looksUrlOnly = /^https:\/\/\S+/.test((upload.content ?? "").trim());
  if (
    upload.type === "html" &&
    upload.content &&
    (!upload.content.includes(WORKER_MARKER) || looksUrlOnly)
  ) {
    try {
      const source = looksUrlOnly
        ? upload.content.replace(WORKER_MARKER, "").trim()
        : upload.content;
      // Stitch file downloads need the owner's API key header.
      const apiKey = looksUrlOnly ? (await getStitchKey(auth.user.id)) ?? undefined : undefined;
      const processed = await inlineHtmlAssets(source, apiKey);
      if (processed !== upload.content && processed !== source) {
        const stored = trimHtmlForStorage(processed, 2_000_000);
        await prisma.upload.update({
          where: { id: upload.id },
          data: { content: stored },
        });
        return NextResponse.json({ upload: { ...upload, content: processed } });
      }
      if (looksUrlOnly && processed === source) {
        // Still unfetchable — surface it instead of pretending it's a screen.
        return NextResponse.json({
          upload: {
            ...upload,
            content:
              "<html><body style=\"font-family:system-ui;padding:24px;color:#888\">" +
              "<p>This screen's HTML could not be downloaded from Stitch.</p>" +
              "<p>Re-sync it, or upload the export ZIP.</p></body></html>",
          },
        });
      }
    } catch {
      /* fall through to the raw content */
    }
  }
  return NextResponse.json({ upload });
}
