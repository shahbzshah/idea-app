"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ONBOARD_EVENT } from "@/lib/shortcuts";
import { readJson } from "@/lib/api";
import { forgetLoginNext } from "@/lib/client-state";
import QuotaIndicator from "@/components/QuotaIndicator";
import PipelineStepper, {
  PIPELINE_STEPS,
  STEP_ICONS,
  pipelineStepFromPath,
} from "@/components/ui/stepper";
import { SlideOver } from "@/components/ui/modal";

/** Client-side admin check — mirrors the ADMIN_EMAIL default in src/lib/auth.ts.
 *  The Settings page itself stays server-gated; this only decides whether the
 *  gear icon shows. (If ADMIN_EMAIL is ever overridden by env, the gear hides
 *  for that admin — the page stays reachable directly and stays gated.) */
const OWNER_EMAIL = "megahent8@gmail.com";

/** Bottom-dock pin preference (steps dock stays visible when "1"). */
const DOCK_PIN_KEY = "ideas-steps-dock-pinned";
const DOCK_HIDE_DELAY_MS = 2500;
const HEADER_PIN_KEY = "ideas-header-pinned";
const HEADER_HIDE_DELAY_MS = 3000;
const NAV_PIN_KEY = "ideas-nav-pinned";
const NAV_HIDE_DELAY_MS = 2500;

type ProjectCtx = {
  projectId?: string;
  ideaId?: string;
  projectName?: string;
  ideaTitle?: string;
};

export default function AppHeader({ children, className = "" }: { children?: ReactNode; className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [ctx, setCtx] = useState<ProjectCtx | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [stageMenuOpen, setStageMenuOpen] = useState(false);
  // Pipeline-steps dock (bottom, desktop): pinned = always visible;
  // otherwise auto-hides after an idle delay and reappears on
  // bottom-edge hover, dock hover/focus, or its edge handle.
  const [dockPinned, setDockPinned] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const dockHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dockNavRef = useRef<HTMLElement | null>(null);
  const dockVisible = dockPinned || !dockHidden;

  const showDock = useCallback(() => {
    if (dockHideTimer.current) clearTimeout(dockHideTimer.current);
    setDockHidden(false);
  }, []);
  const scheduleDockHide = useCallback(() => {
    if (dockHideTimer.current) clearTimeout(dockHideTimer.current);
    dockHideTimer.current = setTimeout(() => setDockHidden(true), DOCK_HIDE_DELAY_MS);
  }, []);
  // Top navigation bar: same hideable treatment as the dock — hides on
  // scroll-down past the fold or after idle (only once scrolled), returns
  // on scroll-up, top-edge hover, focus, or its edge handle. Pinnable.
  const [headerPinned, setHeaderPinned] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const headerHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  // Guards the scroll handler against the layout shift our own hide/show
  // causes (scroll anchoring fires synthetic up/down events that would
  // otherwise toggle the header in a loop).
  const lastHeaderToggleRef = useRef(0);
  const headerVisible = headerPinned || !headerHidden;

  const showHeader = useCallback(() => {
    if (headerHideTimer.current) clearTimeout(headerHideTimer.current);
    lastHeaderToggleRef.current = Date.now();
    setHeaderHidden(false);
  }, []);
  const scheduleHeaderHide = useCallback(() => {
    if (headerHideTimer.current) clearTimeout(headerHideTimer.current);
    headerHideTimer.current = setTimeout(() => {
      // Never idle-hide at the very top of the page.
      if (window.scrollY > 120) {
        lastHeaderToggleRef.current = Date.now();
        setHeaderHidden(true);
      }
    }, HEADER_HIDE_DELAY_MS);
  }, []);
  // Left navigation sidebar (desktop): same hideable pattern — auto-hides
  // when idle, reappears on left-edge hover/focus or its edge handle.
  const [navPinned, setNavPinned] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const [watchlistCount, setWatchlistCount] = useState<number | null>(null);
  const navHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const navVisible = navPinned || !navHidden;

  const showNav = useCallback(() => {
    if (navHideTimer.current) clearTimeout(navHideTimer.current);
    setNavHidden(false);
  }, []);
  const scheduleNavHide = useCallback(() => {
    if (navHideTimer.current) clearTimeout(navHideTimer.current);
    navHideTimer.current = setTimeout(() => setNavHidden(true), NAV_HIDE_DELAY_MS);
  }, []);

  // Remember the last pipeline page so /settings keeps its highlight
  // instead of jumping back to Hunter.
  useEffect(() => {
    if (pathname !== "/settings") {
      try {
        sessionStorage.setItem("lastAppPath", pathname);
      } catch {
        /* ignore */
      }
    }
  }, [pathname]);
  const effectivePath =
    pathname === "/settings" && typeof window !== "undefined"
      ? sessionStorage.getItem("lastAppPath") || "/"
      : pathname;
  const current = pipelineStepFromPath(effectivePath);
  const isAdmin = !!email && email.toLowerCase() === OWNER_EMAIL;

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    try {
      if (localStorage.getItem(DOCK_PIN_KEY) === "1") setDockPinned(true);
      if (localStorage.getItem(HEADER_PIN_KEY) === "1") setHeaderPinned(true);
      if (localStorage.getItem(NAV_PIN_KEY) === "1") setNavPinned(true);
    } catch {
      /* ignore */
    }
    // Watchlist badge in the left nav (silent on failure / signed out).
    (async () => {
      try {
        const res = await fetch("/api/hunter/watchlist/keywords");
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data?.keywords)) setWatchlistCount(data.keywords.length);
      } catch {
        /* ignore */
      }
    })();
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) return;
        const data = await res.json();
        if (data.user?.email) setEmail(data.user.email);
      } catch {
        /* not signed in */
      }
    })();
  }, []);

  // Resolve the current project/idea so completed stepper steps can link
  // backward and the second-row strip can name the project + idea.
  useEffect(() => {
    let cancelled = false;
    async function resolve() {
      const projectMatch = effectivePath.match(
        /^\/(refine|stitch)\/([^/?#]+)\/([^/?#]+)/
      );
      const ideaMatch = effectivePath.match(/^\/(docs|export)\/([^/?#]+)/);
      try {
        if (projectMatch) {
          const projectId = projectMatch[2];
          const ideaId = projectMatch[3];
          let projectName: string | undefined;
          let ideaTitle: string | undefined;
          try {
            const d = await readJson(await fetch(`/api/projects/${projectId}`));
            projectName = d?.project?.name;
          } catch {
            /* leave unnamed */
          }
          try {
            const d = await readJson(await fetch(`/api/ideas/${ideaId}`));
            ideaTitle = d?.idea?.title;
          } catch {
            /* leave unnamed */
          }
          if (!cancelled) setCtx({ projectId, ideaId, projectName, ideaTitle });
        } else if (ideaMatch) {
          const ideaId = ideaMatch[2];
          let projectId: string | undefined;
          let ideaTitle: string | undefined;
          let projectName: string | undefined;
          try {
            const d = await readJson(await fetch(`/api/ideas/${ideaId}`));
            projectId = d?.idea?.project?.id;
            ideaTitle = d?.idea?.title;
          } catch {
            /* leave unnamed */
          }
          if (projectId) {
            try {
              const d = await readJson(await fetch(`/api/projects/${projectId}`));
              projectName = d?.project?.name;
            } catch {
              /* leave unnamed */
            }
          }
          if (!cancelled) setCtx({ projectId, ideaId, projectName, ideaTitle });
        } else if (!cancelled) {
          setCtx(null);
        }
      } catch {
        if (!cancelled) setCtx(null);
      }
    }
    resolve();
    return () => {
      cancelled = true;
    };
  }, [effectivePath]);

  // Dock auto-hide lifecycle (desktop): schedule hide on mount and when
  // unpinned; reveal when the pointer reaches the bottom edge.
  useEffect(() => {
    if (dockPinned) {
      showDock();
      return;
    }
    scheduleDockHide();
    const onMove = (e: MouseEvent) => {
      if (window.innerHeight - e.clientY <= 24) showDock();
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [dockPinned, scheduleDockHide, showDock]);

  // While auto-hidden the dock is inert: nothing inside stays tabbable.
  useEffect(() => {
    if (dockNavRef.current) {
      (dockNavRef.current as HTMLElement & { inert: boolean }).inert = !dockVisible;
    }
  }, [dockVisible]);

  // Header auto-hide lifecycle: hide on scroll-down past 160px or idle
  // while scrolled; reveal on scroll-up or top-edge hover.
  useEffect(() => {
    if (headerPinned) {
      showHeader();
      return;
    }
    scheduleHeaderHide();
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Date.now() - lastHeaderToggleRef.current < 450) {
        lastY = y;
        return;
      }
      if (y > lastY && y > 160) {
        if (headerHideTimer.current) clearTimeout(headerHideTimer.current);
        lastHeaderToggleRef.current = Date.now();
        setHeaderHidden(true);
      } else if (y < lastY) {
        showHeader();
        scheduleHeaderHide();
      }
      lastY = y;
    };
    const onMove = (e: MouseEvent) => {
      if (e.clientY <= 24) showHeader();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousemove", onMove);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousemove", onMove);
    };
  }, [headerPinned, scheduleHeaderHide, showHeader]);

  // While hidden the header is inert and pulled out of flow by its own
  // height, so no blank strip is left behind.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    (el as HTMLElement & { inert: boolean }).inert = !headerVisible;
    el.style.marginTop = headerVisible ? "0px" : `-${el.offsetHeight}px`;
  }, [headerVisible]);

  // Left-nav auto-hide lifecycle: reveal when the pointer reaches the
  // left edge; hide again after idle unless hovered/focused.
  useEffect(() => {
    if (navPinned) {
      showNav();
      return;
    }
    scheduleNavHide();
    const onMove = (e: MouseEvent) => {
      if (e.clientX <= 24) showNav();
    };
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, [navPinned, scheduleNavHide, showNav]);

  // While hidden the left nav is inert and pulled out of flow by its own width.
  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    (el as HTMLElement & { inert: boolean }).inert = !navVisible;
    el.style.marginLeft = navVisible ? "0px" : `-${el.offsetWidth}px`;
  }, [navVisible]);

  /** Pin/unpin all chrome bars (left nav + top bar + steps dock) together. */
  function toggleChromePins() {
    const next = !(dockPinned && headerPinned && navPinned);
    setDockPinned(next);
    setHeaderPinned(next);
    setNavPinned(next);
    try {
      localStorage.setItem(DOCK_PIN_KEY, next ? "1" : "0");
      localStorage.setItem(HEADER_PIN_KEY, next ? "1" : "0");
      localStorage.setItem(NAV_PIN_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    if (next) {
      setDockHidden(false);
      setHeaderHidden(false);
      setNavHidden(false);
    }
  }

  function hideDockNow() {
    setDockPinned(false);
    try {
      localStorage.setItem(DOCK_PIN_KEY, "0");
    } catch {
      /* ignore */
    }
    setDockHidden(true);
  }

  function toggleTheme() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // ignore
    }
    setDark(next);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    forgetLoginNext();
    setEmail(null);
    router.push("/login");
    router.refresh();
  }

  function openTour() {
    window.dispatchEvent(new Event(ONBOARD_EVENT));
  }

  // Backward-only stepper links (forward jumps stay blocked — the stepper
  // only renders links for completed steps).
  const stepLinks: Array<string | null> = [
    "/",
    ctx?.projectId && ctx?.ideaId ? `/refine/${ctx.projectId}/${ctx.ideaId}` : null,
    ctx?.projectId && ctx?.ideaId ? `/stitch/${ctx.projectId}/${ctx.ideaId}` : null,
    ctx?.ideaId ? `/docs/${ctx.ideaId}` : null,
    ctx?.ideaId ? `/export/${ctx.ideaId}` : null,
  ];

  const stageName = current >= 5 ? "History" : PIPELINE_STEPS[current];
  const showProjectStrip = current >= 1 && current <= 4 && (ctx?.projectName || ctx?.ideaTitle);

  return (
    <>
    <div className="flex min-h-dvh w-full">
      {/* Left navigation sidebar (desktop) — auto-hides when idle */}
      <aside
        ref={navRef}
        aria-label="Navigation"
        onMouseEnter={showNav}
        onMouseLeave={() => { if (!navPinned) scheduleNavHide(); }}
        onFocus={showNav}
        onBlur={(e) => {
          if (!navPinned && !e.currentTarget.contains(e.relatedTarget as Node)) scheduleNavHide();
        }}
        className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between overflow-hidden border-r border-border bg-card lg:flex motion-safe:transition-[margin-left] motion-safe:duration-200"
      >
        <div className="flex flex-col gap-6 overflow-y-auto p-3">
          <Link href="/" className="group flex items-center gap-2 px-2 pt-2" aria-label="Ideas App — home">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary font-mono text-sm font-bold text-primary-foreground">
              I
            </span>
            <span className="whitespace-nowrap font-serif text-lg font-semibold leading-none tracking-tight text-foreground transition-colors group-hover:text-primary">
              Ideas App
            </span>
          </Link>
          <nav aria-label="Workspace" className="flex flex-col gap-1">
            <span className="label-caps px-3 pb-1 text-muted-foreground">Workspace</span>
            <Link
              href="/dashboard"
              aria-current={pathname.startsWith("/dashboard") ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                pathname.startsWith("/dashboard")
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">dashboard</span>
              <span className="flex-1 whitespace-nowrap">Dashboard</span>
            </Link>
            <Link
              href="/engine"
              aria-current={pathname.startsWith("/engine") ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                pathname.startsWith("/engine")
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">travel_explore</span>
              <span className="flex-1 whitespace-nowrap">Idea Engine</span>
            </Link>
            <Link
              href="/history"
              aria-current={current === 5 ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                current === 5
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">history</span>
              <span className="flex-1 whitespace-nowrap">History</span>
            </Link>
            <Link
              href="/#watchlist"
              className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">visibility</span>
              <span className="flex-1 whitespace-nowrap">Watchlist</span>
              {watchlistCount !== null && (
                <span className="font-mono text-xs font-semibold text-score-medium">{watchlistCount}</span>
              )}
            </Link>
            <Link
              href="/methodology"
              aria-current={pathname.startsWith("/methodology") ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                pathname.startsWith("/methodology")
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">menu_book</span>
              <span className="flex-1 whitespace-nowrap">Methodology</span>
            </Link>
            <Link
              href="/account"
              aria-current={pathname.startsWith("/account") ? "page" : undefined}
              className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                pathname.startsWith("/account")
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">smart_toy</span>
              <span className="flex-1 whitespace-nowrap">My AI</span>
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                aria-current={pathname.startsWith("/admin") ? "page" : undefined}
                className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${
                  pathname.startsWith("/admin")
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span aria-hidden className="material-symbols text-[18px] leading-none">admin_panel_settings</span>
                <span className="flex-1 whitespace-nowrap">Admin</span>
              </Link>
            )}
          </nav>
        </div>
        {email && (
          <div className="flex items-center justify-between gap-2 border-t border-border p-3">
            <span className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-primary/10 font-mono text-xs font-bold text-primary"
              >
                {email.split("@")[0]?.replace(/[^a-zA-Z]/g, "").slice(0, 2).toUpperCase() || "•"}
              </span>
              <span className="truncate font-mono text-xs text-muted-foreground" title={email}>
                {email}
              </span>
            </span>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <span aria-hidden className="material-symbols text-[16px] leading-none">logout</span>
            </button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
    <header
      ref={headerRef}
      onMouseEnter={showHeader}
      onMouseLeave={() => { if (!headerPinned) scheduleHeaderHide(); }}
      onFocus={showHeader}
      onBlur={(e) => {
        if (!headerPinned && !e.currentTarget.contains(e.relatedTarget as Node)) scheduleHeaderHide();
      }}
      className={`sticky top-0 z-40 bg-background motion-safe:transition-[margin-top] motion-safe:duration-200 ${className}`}
    >
      <div className="mx-auto flex w-full max-w-[1580px] items-center justify-between gap-4 px-4 py-2.5 md:px-6">
        <div className="flex min-w-0 items-center gap-6">
          {/* Wordmark — Ideas App */}
          <Link href="/" className="group flex shrink-0 items-center gap-2 lg:hidden" aria-label="Ideas App — home">
            <div className="flex h-7 w-7 items-center justify-center rounded border border-primary bg-primary/10 font-serif text-lg font-bold text-primary">
              I
            </div>
            <div className="flex flex-col">
              <span className="font-serif text-lg font-semibold leading-none tracking-tight text-foreground transition-colors group-hover:text-primary">
                Ideas App
              </span>
            </div>
          </Link>

          {/* The History link lives in the left sidebar on desktop. */}
        </div>

        {/* Right utility controls (desktop) */}
        <div className="hidden shrink-0 items-center gap-2 md:gap-3 xl:flex">
          <QuotaIndicator />
          <button
            type="button"
            onClick={toggleChromePins}
            aria-pressed={dockPinned && headerPinned && navPinned}
            aria-label={dockPinned && headerPinned && navPinned ? "Navigation bars pinned — always visible" : "Keep navigation bars visible"}
            title={dockPinned && headerPinned && navPinned ? "Navigation pinned — click to auto-hide" : "Keep the top bar and steps dock visible"}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              dockPinned && headerPinned && navPinned
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
            }`}
          >
            <span aria-hidden className="material-symbols text-[18px] leading-none">push_pin</span>
          </button>
          <button
            onClick={openTour}
            aria-label="Help and pipeline tour"
            title="Help — take the pipeline tour"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
          >
            <span aria-hidden className="material-symbols text-[20px] leading-none">
              help
            </span>
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
          >
            <span aria-hidden className="material-symbols text-[20px] leading-none">
              {dark ? "light_mode" : "dark_mode"}
            </span>
          </button>
          {isAdmin && (
            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
            >
              <span aria-hidden className="material-symbols text-[20px] leading-none">
                settings
              </span>
            </Link>
          )}
          {/* Identity + sign out live in the left sidebar footer. */}
        </div>

        {/* Mobile: hamburger */}
        <div className="flex shrink-0 items-center gap-2 xl:hidden">
          <QuotaIndicator />
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
          >
            <span aria-hidden className="material-symbols text-[22px] leading-none">
              menu
            </span>
          </button>
        </div>
      </div>

      {/* Mobile row 2: current stage pill with a dropdown of completed stages */}
      <div className="border-t border-border px-4 py-2 xl:hidden">
        <button
          type="button"
          aria-expanded={stageMenuOpen}
          onClick={() => setStageMenuOpen((v) => !v)}
          className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
            Stage {Math.min(current + 1, 5)} of 5
          </span>
          <span className="font-medium text-foreground">· {stageName}</span>
          <span
            aria-hidden
            className={`material-symbols text-[18px] leading-none text-muted-foreground transition-transform ${stageMenuOpen ? "rotate-180" : ""}`}
          >
            expand_more
          </span>
        </button>
        {stageMenuOpen && (
          <div className="mt-2 flex flex-col gap-1 rounded-xl border border-border bg-card p-2">
            {PIPELINE_STEPS.map((label, i) => {
              const isActive = i === current;
              const isDone = i < current;
              // Future steps stay hidden, same as the desktop stepper.
              if (!isActive && !isDone) return null;
              const href = isDone ? stepLinks[i] : null;
              const row = (
                <>
                  <span className="font-mono text-[11px]">{i + 1}</span>
                  <span>{label}</span>
                  {isActive && (
                    <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.08em] text-primary">
                      Current
                    </span>
                  )}
                  {isDone && (
                    <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.08em] text-score-high">
                      Done
                    </span>
                  )}
                  {!isActive && !isDone && (
                    <span aria-hidden className="material-symbols ml-auto text-[14px] leading-none text-muted-foreground/70">
                      lock
                    </span>
                  )}
                </>
              );
              const cls =
                "flex items-center gap-2 rounded-lg px-3 py-2 text-sm " +
                (isActive
                  ? "font-semibold text-foreground"
                  : isDone
                    ? "text-foreground hover:bg-muted"
                    : "text-muted-foreground/70");
              return href ? (
                <Link key={label} href={href} className={cls} onClick={() => setStageMenuOpen(false)}>
                  {row}
                </Link>
              ) : (
                <span key={label} className={cls}>
                  {row}
                </span>
              );
            })}
            <Link
              href="/history"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setStageMenuOpen(false)}
            >
              <span className="font-mono text-[11px]">↺</span>
              <span>History</span>
            </Link>
          </div>
        )}
      </div>

      {/* Second row (inside a project, stages 2–5): project + idea + back link */}
      {showProjectStrip && (
        <div className="border-t border-border">
          <div className="mx-auto flex w-full max-w-[1580px] items-center gap-3 px-4 py-1.5 text-sm md:px-6">
            <Link href="/" className="shrink-0 text-muted-foreground transition-colors hover:text-primary">
              ← Back to Hunter
            </Link>
            <span className="h-3 w-px shrink-0 bg-border" />
            {ctx?.projectName && (
              <span className="truncate font-serif font-semibold text-foreground">
                {ctx.projectName}
              </span>
            )}
            {/* Projects are often named after their idea — don't print it twice. */}
            {ctx?.ideaTitle && ctx.ideaTitle !== ctx.projectName && (
              <span className="min-w-0 truncate text-muted-foreground">
                {ctx.projectName ? "· " : ""}
                {ctx.ideaTitle}
              </span>
            )}
          </div>
        </div>
      )}

      </header>
      {children}
      </div>
    </div>

    {/* Left edge handle, shown while the navigation sidebar is auto-hidden */}
    {!navVisible && (
      <button
        type="button"
        aria-expanded={false}
        aria-label="Show navigation menu"
        title="Show navigation"
        onMouseEnter={showNav}
        onFocus={showNav}
        onClick={showNav}
        className="fixed left-0 top-1/2 z-40 hidden h-16 w-6 -translate-y-1/2 items-center justify-center rounded-r-full border border-l-0 border-border bg-card-elevated text-muted-foreground transition-colors hover:text-primary lg:flex"
      >
        <span aria-hidden className="material-symbols rotate-90 text-[16px] leading-none">expand_more</span>
      </button>
    )}

    {/* Top edge handle, shown while the navigation bar is auto-hidden */}
    {!headerVisible && (
      <button
        type="button"
        aria-expanded={false}
        aria-label="Show navigation"
        title="Show navigation"
        onMouseEnter={showHeader}
        onFocus={showHeader}
        onClick={showHeader}
        className="fixed left-1/2 top-0 z-40 flex h-6 w-16 -translate-x-1/2 items-center justify-center rounded-b-full border border-t-0 border-border bg-card-elevated text-muted-foreground transition-colors hover:text-primary"
      >
        <span aria-hidden className="material-symbols text-[16px] leading-none">expand_more</span>
      </button>
    )}

    {/* Floating pipeline-steps dock (desktop): auto-hides when idle,
        reappears on bottom-edge hover, dock hover/focus, or its handle. */}
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 hidden justify-center lg:flex">
      <nav
        ref={dockNavRef}
        aria-label="Pipeline steps"
        onMouseEnter={showDock}
        onMouseLeave={() => { if (!dockPinned) scheduleDockHide(); }}
        onFocus={showDock}
        onBlur={(e) => {
          if (!dockPinned && !e.currentTarget.contains(e.relatedTarget as Node)) scheduleDockHide();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") hideDockNow();
        }}
        className={`pointer-events-auto flex items-center gap-1 rounded-full border border-border bg-card-elevated p-1.5 shadow-lg motion-safe:transition-all motion-safe:duration-200 ${
          dockVisible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-24 opacity-0"
        }`}
      >
        {PIPELINE_STEPS.map((label, i) => {
          const isActive = i === current;
          const isDone = i < current;
          const href = isDone ? stepLinks[i] : null;
          const fullLabel = `${String(i + 1).padStart(2, "0")} ${label}`;
          const icon = (
            <span className="relative inline-flex shrink-0">
              <span aria-hidden className="material-symbols text-[20px] leading-none">
                {STEP_ICONS[i]}
              </span>
              {isDone && !isActive && (
                <span aria-hidden className="material-symbols absolute -bottom-1 -right-1.5 text-[11px] leading-none text-score-high">
                  check_circle
                </span>
              )}
              {!isActive && !isDone && (
                <span aria-hidden className="material-symbols absolute -bottom-1 -right-1.5 text-[10px] leading-none text-muted-foreground/70">
                  lock
                </span>
              )}
            </span>
          );
          const cls = `relative flex h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm transition-colors ${
            isActive
              ? "bg-primary font-semibold text-primary-foreground"
              : isDone
                ? "text-muted-foreground hover:bg-muted hover:text-foreground"
                : "cursor-not-allowed text-muted-foreground/50"
          }`;
          if (isActive) {
            return (
              <span key={label} className={cls} aria-current="step" title={fullLabel}>
                {icon}
                <span className="whitespace-nowrap">{label}</span>
              </span>
            );
          }
          return href ? (
            <Link key={label} href={href} className={cls} aria-label={fullLabel} title={fullLabel}>
              {icon}
            </Link>
          ) : (
            <span key={label} className={cls} title={fullLabel}>
              {icon}
              <span className="sr-only">{fullLabel}</span>
            </span>
          );
        })}
        <span aria-hidden className="mx-1 h-6 w-px bg-border" />
        <button
          type="button"
          onClick={hideDockNow}
          aria-label="Hide steps dock"
          title="Hide steps"
          className="flex h-11 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <span aria-hidden className="material-symbols text-[18px] leading-none">expand_more</span>
        </button>
      </nav>
    </div>

    {/* Dock edge handle, shown while the dock is auto-hidden */}
    {!dockVisible && (
      <button
        type="button"
        aria-expanded={false}
        aria-label="Show pipeline steps"
        title="Show pipeline steps"
        onMouseEnter={showDock}
        onFocus={showDock}
        onClick={showDock}
        className="fixed bottom-2 left-1/2 z-40 hidden h-6 w-16 -translate-x-1/2 items-center justify-center rounded-t-full border border-b-0 border-border bg-card-elevated text-muted-foreground transition-colors hover:text-primary lg:flex"
      >
        <span aria-hidden className="material-symbols text-[16px] leading-none">expand_less</span>
      </button>
    )}

    {/* Mobile hamburger drawer */}
      <SlideOver open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Menu">
        <div className="flex flex-col gap-5">
          <div>
            <p className="label-caps mb-2 text-muted-foreground">Pipeline</p>
            <PipelineStepper current={current} links={stepLinks} className="flex-wrap gap-y-2" />
            <Link
              href="/history"
              onClick={() => setDrawerOpen(false)}
              className="label-caps mt-3 inline-block text-muted-foreground hover:text-foreground"
            >
              History
            </Link>
            <div className="mt-3 flex flex-col gap-1">
              <Link href="/dashboard" onClick={() => setDrawerOpen(false)} className="btn-ghost justify-start">
                <span aria-hidden className="material-symbols text-[18px] leading-none">dashboard</span>
                Dashboard
              </Link>
              <Link href="/engine" onClick={() => setDrawerOpen(false)} className="btn-ghost justify-start">
                <span aria-hidden className="material-symbols text-[18px] leading-none">travel_explore</span>
                Idea Engine
              </Link>
              <Link href="/account" onClick={() => setDrawerOpen(false)} className="btn-ghost justify-start">
                <span aria-hidden className="material-symbols text-[18px] leading-none">smart_toy</span>
                My AI
              </Link>
              {isAdmin && (
                <Link href="/admin" onClick={() => setDrawerOpen(false)} className="btn-ghost justify-start">
                  <span aria-hidden className="material-symbols text-[18px] leading-none">admin_panel_settings</span>
                  Admin
                </Link>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                openTour();
              }}
              className="btn-ghost justify-start"
            >
              <span aria-hidden className="material-symbols text-[18px] leading-none">
                help
              </span>
              Pipeline tour
            </button>
            <button type="button" onClick={toggleTheme} className="btn-ghost justify-start">
              <span aria-hidden className="material-symbols text-[18px] leading-none">
                {dark ? "light_mode" : "dark_mode"}
              </span>
              {dark ? "Switch to light" : "Switch to dark"}
            </button>
            {isAdmin && (
              <Link href="/settings" onClick={() => setDrawerOpen(false)} className="btn-ghost justify-start">
                <span aria-hidden className="material-symbols text-[18px] leading-none">
                  settings
                </span>
                Settings
              </Link>
            )}
          </div>
          {email && (
            <div className="border-t border-border pt-4">
              <p className="truncate font-mono text-xs text-muted-foreground" title={email}>
                {email}
              </p>
              <button type="button" onClick={logout} className="btn-ghost mt-3">
                Sign out
              </button>
            </div>
          )}
        </div>
      </SlideOver>
    </>
  );
}
