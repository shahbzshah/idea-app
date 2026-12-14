import { NextResponse } from "next/server";
import { requireUser, isAdminUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { getGitHubLogin } from "@/lib/github";
import { getGitHubConnection } from "@/lib/github-connection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/github/status — is THIS user's GitHub connected, as who, and is the
 * OAuth App configured? Never returns the token. Each user has their own
 * connection, so a user never sees another account's GitHub login.
 */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  const isAdmin = await isAdminUser(auth.user.id, auth.user.email);

  const [clientId, clientSecret, connection] = await Promise.all([
    getSetting("GITHUB_OAUTH_CLIENT_ID"),
    getSetting("GITHUB_OAUTH_SECRET"),
    getGitHubConnection(auth.user.id),
  ]);
  const oauthConfigured = !!(clientId && clientSecret);
  if (!connection) {
    return NextResponse.json({
      connected: false,
      login: null,
      oauthConfigured,
      isAdmin,
    });
  }
  try {
    const login = await getGitHubLogin(connection.token);
    return NextResponse.json({
      connected: true,
      login,
      oauthConfigured,
      isAdmin,
    });
  } catch {
    // Token stored but GitHub rejects it (revoked / expired) — treat as
    // disconnected; reconnecting overwrites it.
    return NextResponse.json({
      connected: false,
      login: null,
      oauthConfigured,
      tokenInvalid: true,
      isAdmin,
    });
  }
}
