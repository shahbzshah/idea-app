import { NextResponse } from "next/server";
import { isAdminUser, requireUser } from "@/lib/auth";

/**
 * Admin gate shared by /api/admin/* routes. Returns the authed admin
 * user, or a ready-to-return 401/403 response. Lives in lib/ because
 * Next route files may only export HTTP handlers and config.
 */
export async function requireAdmin(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth;
  if (!(await isAdminUser(auth.user.id, auth.user.email))) {
    return {
      response: NextResponse.json({ error: "Admin access required." }, { status: 403 }),
    };
  }
  return auth;
}
