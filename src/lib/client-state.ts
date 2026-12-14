"use client";

/**
 * Client-side navigation state kept in sessionStorage so browser URLs stay
 * clean paths (no next=, idea=, etc.). Legacy query params are still read
 * as a fallback wherever they used to be emitted.
 */

const RETURN_KEY = "tt:return-to";
const ACTIVE_IDEA_PREFIX = "tt:active-idea:";

/** Only same-origin absolute paths are valid return targets. */
export function sanitizeInternalPath(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}

export function rememberReturnTo(path: string): void {
  if (typeof window === "undefined") return;
  const safe = sanitizeInternalPath(path);
  if (!safe) return;
  try {
    sessionStorage.setItem(RETURN_KEY, safe);
  } catch {
    /* storage blocked */
  }
}

export function peekReturnTo(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sanitizeInternalPath(sessionStorage.getItem(RETURN_KEY));
  } catch {
    return null;
  }
}

export function consumeReturnTo(): string | null {
  const value = peekReturnTo();
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    /* ignore */
  }
  return value;
}

export function forgetReturnTo(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Legacy next= links: copy the target into sessionStorage once on mount and
 * strip the query string so the address bar still shows a clean path.
 */
export function absorbLegacyReturnTo(currentPath: string): void {
  if (typeof window === "undefined") return;
  const legacy = sanitizeInternalPath(
    new URLSearchParams(window.location.search).get("next")
  );
  if (legacy) rememberReturnTo(legacy);
  if (window.location.search) {
    try {
      window.history.replaceState(null, "", currentPath);
    } catch {
      /* ignore */
    }
  }
}

export function rememberActiveIdea(projectId: string, ideaId: string): void {
  if (typeof window === "undefined" || !projectId || !ideaId) return;
  try {
    sessionStorage.setItem(ACTIVE_IDEA_PREFIX + projectId, ideaId);
  } catch {
    /* storage blocked */
  }
}

export function recallActiveIdea(projectId: string): string | null {
  if (typeof window === "undefined" || !projectId) return null;
  try {
    return sessionStorage.getItem(ACTIVE_IDEA_PREFIX + projectId) || null;
  } catch {
    return null;
  }
}

export type ProjectIdeaSummary = { id: string; status?: string; title?: string };

/**
 * Pick the active idea for a clean /refine/[projectId] or /stitch/[projectId]
 * URL. Order: legacy idea= param (remembered), sessionStorage, then the
 * project's approved/first idea from the API.
 */
export async function resolveProjectIdeaId(
  projectId: string,
  legacyIdeaId?: string | null
): Promise<string | null> {
  const legacy = (legacyIdeaId ?? "").trim();
  if (legacy) {
    rememberActiveIdea(projectId, legacy);
    return legacy;
  }
  const stored = recallActiveIdea(projectId);
  if (stored) return stored;
  try {
    const res = await fetch(`/api/projects/${projectId}`);
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      project?: { ideas?: ProjectIdeaSummary[] };
    };
    const ideas = Array.isArray(data?.project?.ideas) ? data!.project!.ideas! : [];
    const chosen =
      ideas.find((i) => i?.status === "approved")?.id ?? ideas[0]?.id ?? null;
    if (typeof chosen === "string" && chosen) {
      rememberActiveIdea(projectId, chosen);
      return chosen;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function cleanCurrentUrl(cleanPath: string): void {
  if (typeof window === "undefined") return;
  if (window.location.search) {
    try {
      window.history.replaceState(null, "", cleanPath);
    } catch {
      /* ignore */
    }
  }
}
