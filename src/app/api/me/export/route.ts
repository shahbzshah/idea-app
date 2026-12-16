import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/me/export — download the signed-in user's own data as JSON. */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const user = await prisma.user.findUnique({
    where: { id: auth.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      emailVerifiedAt: true,
      projects: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          category: true,
          platform: true,
          status: true,
          shippedAt: true,
          shippedUrl: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
          ideas: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              title: true,
              pitch: true,
              features: true,
              targetAudience: true,
              monetization: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              documents: {
                orderBy: { createdAt: "asc" },
                select: {
                  id: true,
                  kind: true,
                  content: true,
                  createdAt: true,
                  updatedAt: true,
                },
              },
            },
          },
        },
      },
      engineItems: {
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          id: true,
          sourceKey: true,
          title: true,
          url: true,
          summary: true,
          status: true,
          signalScore: true,
          createdAt: true,
        },
      },
    },
  });
  if (!user) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  const payload = {
    exportedAt: new Date().toISOString(),
    format: "ideas-app-account-export-v1",
    user,
  };
  const body = JSON.stringify(payload, null, 2);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ideas-app-export-${auth.user.id.slice(0, 8)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
