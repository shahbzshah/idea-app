import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { getGitHubLogin, githubCallbackUrl } from "@/lib/github";
import { saveGitHubConnection } from "@/lib/github-connection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function clearCookie(name: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
}

/** One-minute flash cookie read (and cleared) by the export page. */
function flashCookie(name: string, value: string, maxAge = 60): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

/**
 * GET /api/github/callback?code=...&state=... — GitHub sends the user back
 * here after authorizing. Verifies the state cookie, exchanges the code
 * for an access token, stores it encrypted in Settings, and redirects
 * back to the page the flow started from.
 */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  // The state cookie was bound to this user id when the flow started.

  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieHeader = req.headers.get("cookie");
  const savedState = readCookie(cookieHeader, "github_oauth_state");
  const returnTo = readCookie(cookieHeader, "github_oauth_return") ?? "/";
  const safeReturnTo =
    returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";

  const fail = (message: string) => {
    // Redirect to the clean return path and carry the error in a short-lived
    // flash cookie (legacy github=error&msg= links still parse client-side).
    const res = NextResponse.redirect(new URL(safeReturnTo, url.origin));
    res.headers.append("Set-Cookie", clearCookie("github_oauth_state"));
    res.headers.append("Set-Cookie", clearCookie("github_oauth_return"));
    res.headers.append("Set-Cookie", flashCookie("github_oauth_flash", "error"));
    res.headers.append("Set-Cookie", flashCookie("github_oauth_msg", message));
    return res;
  };

  const [savedNonce, savedUserId] = (savedState ?? "").split(".");
  if (
    !code ||
    !state ||
    !savedNonce ||
    !savedUserId ||
    state !== savedNonce ||
    savedUserId !== auth.user.id
  ) {
    return fail("GitHub sign-in did not complete — try connecting again.");
  }

  const [clientId, clientSecret] = await Promise.all([
    getSetting("GITHUB_OAUTH_CLIENT_ID"),
    getSetting("GITHUB_OAUTH_SECRET"),
  ]);
  if (!clientId || !clientSecret) {
    return fail("GitHub OAuth App is not set up — add the Client ID and Secret in Settings first.");
  }

  try {
    const res = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: githubCallbackUrl(req),
      }),
    });
    const data = await res.json().catch(() => ({}));
    const token = (data as { access_token?: string }).access_token;
    if (!token) {
      const message =
        (data as { error_description?: string }).error_description ||
        "GitHub did not return an access token.";
      return fail(message);
    }
    const login = await getGitHubLogin(token);
    const scopes = (data as { scope?: string }).scope ?? "repo";
    await saveGitHubConnection(auth.user.id, { token, login, scopes });
  } catch (err) {
    return fail(
      err instanceof Error ? err.message : "Could not finish the GitHub connection."
    );
  }

  const res = NextResponse.redirect(new URL(safeReturnTo, url.origin));
  res.headers.append("Set-Cookie", clearCookie("github_oauth_state"));
  res.headers.append("Set-Cookie", clearCookie("github_oauth_return"));
  res.headers.append("Set-Cookie", flashCookie("github_oauth_flash", "connected"));
  return res;
}
