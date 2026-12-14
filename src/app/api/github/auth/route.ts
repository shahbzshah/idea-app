import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { githubCallbackUrl } from "@/lib/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cookie(name: string, value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

/**
 * GET /api/github/auth — start the GitHub OAuth connect flow. Redirects to
 * github.com; GitHub sends the user back to /api/github/callback. The return
 * path is learned from the same-origin Referer (stored in a cookie for the
 * callback), so the link stays the clean /api/github/auth. Legacy
 * returnTo=/export/<ideaId> links are still accepted as a fallback.
 */
export async function GET(req: Request) {
  const auth = await requireUser(req, { allowBypass: false });
  if ("response" in auth) return auth.response;
  // Each user connects their own GitHub account; the callback stores the
  // token on this user's GitHubConnection, bound by id in the state cookie.

  const clientId = await getSetting("GITHUB_OAUTH_CLIENT_ID");
  if (!clientId) {
    return NextResponse.json(
      {
        error:
          "GitHub OAuth App is not set up yet — add the Client ID and Secret in Settings first.",
      },
      { status: 400 }
    );
  }

  const url = new URL(req.url);
  const referer = req.headers.get("referer");
  let refererReturnTo = "/";
  if (referer) {
    try {
      const ref = new URL(referer);
      if (ref.origin === url.origin) refererReturnTo = ref.pathname || "/";
    } catch {
      /* ignore malformed referer */
    }
  }
  const rawReturnTo = url.searchParams.get("returnTo") ?? refererReturnTo;
  const safeReturnTo =
    rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//")
      ? rawReturnTo.split("?")[0]
      : "/";
  const state = randomBytes(16).toString("hex");

  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", clientId);
  authorize.searchParams.set("redirect_uri", githubCallbackUrl(req));
  authorize.searchParams.set("scope", "repo");
  authorize.searchParams.set("state", state);

  const res = NextResponse.redirect(authorize);
  // Bind the random state to the signed-in user: the callback refuses a
  // state cookie that belongs to a different account.
  res.headers.append("Set-Cookie", cookie("github_oauth_state", `${state}.${auth.user.id}`, 600));
  res.headers.append("Set-Cookie", cookie("github_oauth_return", safeReturnTo, 600));
  return res;
}
