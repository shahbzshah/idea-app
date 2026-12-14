import { prisma } from "@/lib/db";
import { decryptValue, encryptValue } from "@/lib/settings";

/**
 * Per-user GitHub connection storage (security list A5). Each user connects
 * their own GitHub account via OAuth; the access token is encrypted with the
 * app secret and never shared across accounts. The OAuth App client id/secret
 * stay app-level settings.
 */

export type GitHubConnectionRecord = {
  login: string;
  token: string;
  scopes: string | null;
};

export async function saveGitHubConnection(
  userId: string,
  conn: { login: string; token: string; scopes?: string | null }
): Promise<void> {
  const tokenEnc = await encryptValue(conn.token);
  await prisma.gitHubConnection.upsert({
    where: { userId },
    create: {
      userId,
      login: conn.login,
      tokenEnc,
      scopes: conn.scopes ?? null,
    },
    update: {
      login: conn.login,
      tokenEnc,
      scopes: conn.scopes ?? null,
    },
  });
}

export async function getGitHubConnection(
  userId: string
): Promise<GitHubConnectionRecord | null> {
  const row = await prisma.gitHubConnection.findUnique({ where: { userId } });
  if (!row) return null;
  let token: string;
  try {
    token = await decryptValue(row.tokenEnc);
  } catch {
    // Corrupt/undecryptable row (e.g. AUTH_SECRET rotated) — treat as not
    // connected so the user simply reconnects.
    return null;
  }
  if (!token) return null;
  return { login: row.login, token, scopes: row.scopes };
}

export async function deleteGitHubConnection(userId: string): Promise<void> {
  await prisma.gitHubConnection.deleteMany({ where: { userId } });
}
