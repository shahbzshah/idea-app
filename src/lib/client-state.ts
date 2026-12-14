"use client";

/**
 * Login return-path state kept in sessionStorage under "loginNext".
 * Browser URLs stay clean: producers store the path and navigate to /login;
 * the login page reads, validates, clears it, and falls back to "/".
 * Legacy next= links are still read once on mount.
 */

const LOGIN_NEXT_KEY = "loginNext";

/** Only same-origin absolute paths are valid return targets. */
export function sanitizeSameOriginPath(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  try {
    const origin =
      typeof window !== "undefined" && window.location
        ? window.location.origin
        : "http://localhost";
    const url = new URL(value, origin);
    if (url.origin !== origin) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function rememberLoginNext(path: string): void {
  if (typeof window === "undefined") return;
  const safe = sanitizeSameOriginPath(path);
  if (!safe) return;
  try {
    sessionStorage.setItem(LOGIN_NEXT_KEY, safe);
  } catch {
    /* storage blocked */
  }
}

export function peekLoginNext(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sanitizeSameOriginPath(sessionStorage.getItem(LOGIN_NEXT_KEY));
  } catch {
    return null;
  }
}

/** Read, validate and clear the saved return path (single use). */
export function consumeLoginNext(): string | null {
  if (typeof window === "undefined") return null;
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(LOGIN_NEXT_KEY);
    sessionStorage.removeItem(LOGIN_NEXT_KEY);
  } catch {
    return null;
  }
  return sanitizeSameOriginPath(raw);
}

export function forgetLoginNext(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(LOGIN_NEXT_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Legacy /loginnext=... links: copy a valid same-origin target into
 * sessionStorage once on mount and strip the query string so the address bar
 * shows the clean /login path.
 */
export function absorbLegacyNext(currentPath: string): void {
  if (typeof window === "undefined") return;
  const hasLegacy = new URLSearchParams(window.location.search).has("next");
  if (hasLegacy) {
    const raw = new URLSearchParams(window.location.search).get("next");
    const safe = sanitizeSameOriginPath(raw);
    if (safe) rememberLoginNext(safe);
    else forgetLoginNext();
  }
  if (window.location.search) {
    try {
      window.history.replaceState(null, "", currentPath);
    } catch {
      /* ignore */
    }
  }
}
