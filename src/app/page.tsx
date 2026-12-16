"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { timeAgo } from "@/lib/hunter/ui";
import { estimatedRevenue } from "@/lib/hunter/revenueEstimate";
import { usePageTitle } from "@/lib/usePageTitle";
import NewBadge from "@/components/NewBadge";
import {
  Button,
  EmptyState,
  LoadingState,
  MetricChip,
  Modal,
  ScoreBadge,
  Skeleton,
  Spinner,
  Tooltip,
  toast,
} from "@/components/ui";

/**
 * Watchlist keyword count shown in the dashboard stat cards when the live
 * value can't be read from GET /api/hunter/watchlist/keywords.
 * Must match DEFAULT_WATCHLIST_KEYWORDS.length in
 * src/lib/hunter/watchlist-keywords.ts.
 */
const WATCHLIST_KEYWORDS_FALLBACK = 12;

type ScanJob = {
  id: string;
  keyword: string;
  status: string;
  resultsCount: number;
  error: string | null;
  createdAt: string;
};

type Opportunity = {
  id: string;
  appId: string;
  title: string;
  rating: number | null;
  installs: string | null;
  reviewsCount: string | null;
  score: number;
  category: string | null;
  url: string | null;
  isBookmarked: boolean;
  summary: string | null;
  scanJob?: { keyword: string; createdAt: string } | null;
  velocityPerDay?: number | null;
  deltaRatings30?: number | null;
  isRising?: boolean;
  priceText?: string | null;
  installsMin?: string | null;
  offersIap?: boolean | null;
  /** Intake front door: "hunter" for scans, else upload | link | own-idea. */
  source?: string | null;
  /** Thumbnail data URL (or remote icon/thumbnail URL) for intake rows. */
  thumbnail?: string | null;
};

/** Score tiers. */
function tierStyle(score: number): { text: string; pill: string; label: string } {
  if (score >= 71)
    return {
      text: "text-score-high",
      pill: "border-score-high/30 bg-score-high/10 text-score-high",
      label: "High",
    };
  if (score >= 41)
    return {
      text: "text-score-medium",
      pill: "border-score-medium/30 bg-score-medium/10 text-score-medium",
      label: "Medium",
    };
  return {
    text: "text-score-low",
    pill: "border-score-low/30 bg-score-low/10 text-score-low",
    label: "Low",
  };
}

function fmtScore(score: number): string {
  return String(Math.round(score));
}

/** Rating with the Material "star" icon (no raw ★ glyphs). */
function RatingStar({
  rating,
  iconClass = "text-[13px]",
}: {
  rating: number | null;
  iconClass?: string;
}) {
  if (rating == null) return <span aria-label="no rating">—</span>;
  return (
    <span className="inline-flex items-center gap-0.5">
      {rating.toFixed(2)}
      <span className={`material-symbols ${iconClass}`} aria-hidden="true">
        star
      </span>
    </span>
  );
}

/** Warning chip shown when the last automatic watchlist scan failed. */
function WatchlistFailureChip() {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-2 rounded-md border border-score-low/40 bg-score-low/10 px-3 py-2 text-sm text-score-low"
    >
      <span className="material-symbols text-[18px]" aria-hidden="true">
        warning
      </span>
      <span>Last automatic scan failed — check Cron Public Key in Settings → Admin → System vault.</span>
      <Link href="/settings?tab=admin-system" className="font-medium underline underline-offset-2">
        Open Settings
      </Link>
    </div>
  );
}

/** Inline data-load failure with a Retry button (replaces silent ignores). */
function LoadError({ onRetry, message }: { onRetry: () => void; message: string }) {
  return (
    <div className="flex flex-col items-center gap-2 p-8 text-center">
      <span className="material-symbols text-[28px] text-score-low" aria-hidden="true">
        cloud_off
      </span>
      <p className="text-sm text-muted-foreground">{message}</p>
      <button
        onClick={onRetry}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
      >
        <span className="material-symbols text-[18px]" aria-hidden="true">
          refresh
        </span>
        Retry
      </button>
    </div>
  );
}

/** Recent-scan chip — click to re-run. Red variant for failed scans. */
function ScanChip({
  scan,
  onRerun,
  variant = "mobile",
}: {
  scan: ScanJob;
  onRerun: (kw: string) => void;
  variant?: "mobile" | "desktop";
}) {
  const failed = scan.status === "failed";
  const dot =
    scan.status === "completed"
      ? "bg-score-high"
      : failed
        ? "bg-score-low"
        : "animate-pulse bg-score-medium";
  return (
    <button
      onClick={() => onRerun(scan.keyword)}
      title={failed && scan.error ? scan.error : `Re-run scan for "${scan.keyword}"`}
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border text-left text-xs transition-colors ${
        variant === "desktop" ? "px-2.5 py-1.5" : "px-3 py-2"
      } ${
        failed
          ? "border-score-low/40 bg-score-low/10 hover:border-score-low"
          : "border-border bg-card hover:border-primary"
      }`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <span className={`font-medium ${failed ? "text-score-low" : "text-foreground"}`}>
        {scan.keyword}
      </span>
      {failed ? (
        <span className="rounded bg-score-low/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-score-low">
          {scan.error ? scan.error.split(":")[0].slice(0, 24) : "Failed"}
        </span>
      ) : scan.status === "completed" ? (
        <span className="font-mono text-[11px] text-muted-foreground">
          {scan.resultsCount} results
        </span>
      ) : (
        <span className="font-mono text-[11px] text-muted-foreground">{scan.status}…</span>
      )}
      <span className="border-l border-border pl-1.5 font-mono text-[10px] text-muted-foreground">
        {timeAgo(scan.createdAt)}
      </span>
    </button>
  );
}

/** Star bookmark toggle (44px tap target). */
function BookmarkStar({
  active,
  onToggle,
  label,
  variant = "mobile",
}: {
  active: boolean;
  onToggle: () => void;
  label: string;
  variant?: "mobile" | "desktop";
}) {
  const mobile = variant === "mobile";
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-label={label}
      title={label}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md transition-colors ${
        mobile ? "active:scale-90" : "border"
      } ${
        active
          ? mobile
            ? "text-score-medium"
            : "border-score-medium/40 bg-score-medium/10 text-score-medium"
          : mobile
            ? "text-muted-foreground/60 hover:text-score-medium"
            : "border-transparent text-muted-foreground/50 hover:border-border hover:text-score-medium"
      }`}
    >
      <span
        className={`material-symbols ${mobile ? "text-[20px]" : "text-[18px]"}`}
        style={
          active
            ? { fontVariationSettings: '"FILL" 1, "wght" 400, "GRAD" 0, "opsz" 20' }
            : undefined
        }
      >
        star
      </span>
    </button>
  );
}

/** Ranked opportunity card (mobile article list). Desktop uses the ledger table below. */
function OpportunityCard({
  opp,
  rank,
  onBookmark,
  onOpen,
}: {
  opp: Opportunity;
  rank: number;
  onBookmark: (opp: Opportunity) => void;
  onOpen?: (opp: Opportunity) => void;
}) {
  const tier = tierStyle(opp.score);


  return (
    <article
      onClick={() => onOpen?.(opp)}
      className="card-paper cursor-pointer p-3 transition-colors active:scale-[0.99]"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (e.key === " ") e.preventDefault();
          onOpen?.(opp);
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-baseline gap-2.5">
          <span className="shrink-0 font-mono text-sm font-bold text-muted-foreground">
            #{String(rank).padStart(2, "0")}
          </span>
          {opp.thumbnail && (
            <img
              src={opp.thumbnail}
              alt=""
              className="h-8 w-8 shrink-0 rounded border border-border object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
          <h3 className="truncate font-serif text-lg font-medium text-foreground">
            {opp.title}
          </h3>
          <span className={`ml-auto shrink-0 font-serif text-[22px] font-medium ${tier.text}`}>
            {fmtScore(opp.score)}
          </span>
        </div>
        <BookmarkStar
          active={opp.isBookmarked}
          onToggle={() => onBookmark(opp)}
          label={opp.isBookmarked ? "Remove bookmark" : "Bookmark"}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2 font-mono text-[11px]">
        {opp.category && (
          <span className="rounded border border-border bg-muted px-2 py-0.5 text-muted-foreground">
            {opp.category.toUpperCase()}
          </span>
        )}
        <span className={`px-2 py-0.5 font-semibold ${tier.text}`}>
          <RatingStar rating={opp.rating} />
        </span>
        <span className="text-muted-foreground">
          {opp.installs ? `${opp.installs} installs` : "—"}
        </span>
        {(() => {
          const est = estimatedRevenue({
            priceText: opp.priceText,
            installsMin: opp.installsMin,
            offersIap: opp.offersIap,
          });
          return est ? (
            <span className="text-muted-foreground">
              Est. revenue: {est.label} (modelled)
            </span>
          ) : null;
        })()}
        {opp.velocityPerDay != null && (
          <>
            <span className="text-muted-foreground">
              {opp.velocityPerDay.toFixed(1)} ratings/day
            </span>
            <NewBadge />
          </>
        )}
        {opp.isRising && (
          <span className="rounded border border-score-high/30 bg-score-high/10 px-2 py-0.5 text-[10px] font-semibold text-score-high">
            ▲ RISING
          </span>
        )}
        {(!opp.source || opp.source === "hunter") && (
          <span className="max-w-[160px] truncate text-muted-foreground">{opp.appId}</span>
        )}
        {opp.scanJob && (
          <span className="text-muted-foreground">kw: &quot;{opp.scanJob.keyword}&quot;</span>
        )}
        {opp.source && opp.source !== "hunter" && (
          <span className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
            {opp.source === "own-idea" ? "IDEA" : opp.source.toUpperCase()}
          </span>
        )}
        <span className={`ml-auto rounded border px-2 py-0.5 text-[10px] font-semibold ${tier.pill}`}>
          {tier.label.toUpperCase()}
        </span>
      </div>
    </article>
  );
}

/** Compact top app bar (mobile, <lg). Desktop uses the global AppHeader. */
export default function HunterPage() {
  const router = useRouter();
  usePageTitle("Opportunity Hunter");
  const [authChecked, setAuthChecked] = useState(false);

  // Scans
  const [scans, setScans] = useState<ScanJob[]>([]);
  const [scansFailed, setScansFailed] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  // One responsive tree, so one ref per anchor is enough.
  const scanRef = useRef<HTMLElement | null>(null);
  const listRef = useRef<HTMLElement | null>(null);

  function scrollToScan() {
    scanRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Opportunities
  const [opps, setOpps] = useState<Opportunity[]>([]);
  const [oppsLoading, setOppsLoading] = useState(true);
  const [oppsFailed, setOppsFailed] = useState(false);
  const [oppMeta, setOppMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [bookmarkedCount, setBookmarkedCount] = useState(0);
  const [search, setSearch] = useState("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [keywordFilter, setKeywordFilter] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);

    // "How this works" modal - auto-opens once on first visit after login.
  const [howOpen, setHowOpen] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem("ideasapp_first_visit_seen")) {
        localStorage.setItem("ideasapp_first_visit_seen", "1");
        setHowOpen(true);
      }
    } catch {
      /* storage blocked — never auto-open */
    }
  }, []);

  // Watchlist status (M20 chip, D2 keyword count) — the status endpoint is
  // created by another worker; render nothing until it answers.
  const [watchlistFailed, setWatchlistFailed] = useState(false);
  const [watchlistKeywords, setWatchlistKeywords] = useState(
    WATCHLIST_KEYWORDS_FALLBACK
  );
  // Watchlist keyword editor (desktop): the effective list from
  // GET /api/hunter/watchlist/keywords. kwDraft is the working copy while
  // the user adds/removes pills; Save PUTs it back.
  const [watchlistKeywordList, setWatchlistKeywordList] = useState<string[] | null>(null);
  const [kwDraft, setKwDraft] = useState<string[] | null>(null);
  const [newKeyword, setNewKeyword] = useState("");
  const [savingKeywords, setSavingKeywords] = useState(false);

  // Bottom nav
  const [activeTab, setActiveTab] = useState("hunter");

  // Toasts use the shared viewport rendered in the root layout, so every
  // page announces through one live region.
  const showToast = useCallback(
    (msg: string, kind: "info" | "success" | "error" = "info") =>
      toast(msg, kind),
    []
  );

  const loadScans = useCallback(async () => {
    try {
      const res = await fetch("/api/hunter/scans");
      if (res.status === 401) return;
      const data = await res.json();
      setScans(data.scans ?? []);
      setScansFailed(false);
    } catch {
      setScansFailed(true);
    }
  }, []);

  const loadOpps = useCallback(
    async (p = page, s = search, b = bookmarkedOnly, kf = keywordFilter) => {
      setOppsLoading(true);
      try {
        const q = new URLSearchParams({
          page: String(p),
          perPage: "20",
          ...(s ? { search: s } : {}),
          ...(b ? { bookmarked: "1" } : {}),
          ...(kf ? { keyword: kf } : {}),
        });
        const res = await fetch(`/api/hunter/opportunities?${q}`);
        if (res.status === 401) return;
        const data = await res.json();
        setOpps(data.opportunities ?? []);
        setOppMeta({
          total: data.total ?? 0,
          page: data.page ?? 1,
          totalPages: data.totalPages ?? 1,
        });
        setOppsFailed(false);
      } catch {
        setOppsFailed(true);
      } finally {
        setOppsLoading(false);
      }
    },
    [page, search, bookmarkedOnly, keywordFilter]
  );

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        if (!data.user) {
          router.push("/login");
          return;
        }
        setAuthChecked(true);
        loadScans();
        loadOpps(1, "", false);
        // Watchlist status: defensive — the endpoint is built by another
        // worker and may not exist yet (404) or be unreachable.
        try {
          const wRes = await fetch("/api/hunter/watchlist/status");
          if (wRes.ok) {
            const wData = await wRes.json();
            const last = wData?.lastRun;
            setWatchlistFailed(!!last && last.ok === false);
          }
        } catch {
          /* endpoint missing — chip stays hidden */
        }
        // Watchlist keywords: the live count feeds the "Watchlist" stat card
        // and the keyword editor below. Falls back to the hardcoded count.
        try {
          const kRes = await fetch("/api/hunter/watchlist/keywords");
          if (kRes.ok) {
            const kData = await kRes.json();
            if (Array.isArray(kData?.keywords)) {
              setWatchlistKeywordList(kData.keywords);
              setWatchlistKeywords(kData.keywords.length);
            }
          }
        } catch {
          /* keep the fallback count */
        }
        try {
          const bRes = await fetch("/api/hunter/opportunities?bookmarked=1&perPage=1");
          if (bRes.ok) {
            const bData = await bRes.json();
            setBookmarkedCount(bData.total ?? 0);
          }
        } catch {
          /* ignore */
        }
      } catch {
        router.push("/login");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runScan(e?: React.FormEvent, kw?: string) {
    const k = (kw ?? keyword).trim();
    if (e) e.preventDefault();
    if (!k || scanning) return;
    setScanning(true);
    setScanError("");
    showToast(`Scanning Play Store for "${k}"…`);
    try {
      const res = await fetch("/api/hunter/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: k }),
        // Don't hang on "Scanning…" forever if the server never answers.
        signal: AbortSignal.timeout(180_000),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error ?? "Scan failed.");
        return;
      }
      setKeyword(k);
      await loadScans();
      setPage(1);
      setSearch("");
      setBookmarkedOnly(false);
      setKeywordFilter(k);
      await loadOpps(1, "", false, k);
      const found =
        data?.scan?.resultsCount ?? data?.opportunities?.length ?? 0;
      showToast(
        `Scan finished — ${found} ${found === 1 ? "opportunity" : "opportunities"}.`
      );
    } catch (err) {
      setScanError(
        err instanceof DOMException && err.name === "TimeoutError"
          ? "Scan timed out — retry."
          : "Couldn't reach the server — check your connection and retry."
      );
    } finally {
      setScanning(false);
    }
  }

  async function setBookmark(opp: Opportunity, next: boolean) {
    try {
      const res = await fetch(`/api/hunter/opportunities/${opp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isBookmarked: next }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const nowBookmarked = data.opportunity.isBookmarked as boolean;
      setOpps((prev) =>
        prev.map((o) => (o.id === opp.id ? { ...o, isBookmarked: nowBookmarked } : o))
      );
      if (nowBookmarked !== opp.isBookmarked) {
        setBookmarkedCount((c) => c + (nowBookmarked ? 1 : -1));
      }
      return nowBookmarked;
    } catch {
      return null;
    }
  }

  async function toggleBookmark(opp: Opportunity) {
    const nowBookmarked = await setBookmark(opp, !opp.isBookmarked);
    if (nowBookmarked === null) {
      toast("Couldn't update the bookmark — try again.", "error");
      return;
    }
    // Reversible action: offer Undo instead of a dead-end toast.
    toast(
      nowBookmarked ? `Bookmarked "${opp.title}"` : "Bookmark removed",
      "success",
      {
        label: "Undo",
        onClick: () => {
          void setBookmark(opp, opp.isBookmarked);
        },
      }
    );
  }

  function applyFilters(s: string, b: boolean) {
    setSearch(s);
    setBookmarkedOnly(b);
    setKeywordFilter("");
    setPage(1);
    loadOpps(1, s, b, "");
  }

  /** Watchlist keyword editor helpers (desktop). */
  const kwList = kwDraft ?? watchlistKeywordList ?? [];

  function addWatchlistKeyword(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const t = newKeyword.trim();
    if (!t) return;
    if (kwList.some((k) => k.toLowerCase() === t.toLowerCase())) {
      setNewKeyword("");
      return;
    }
    if (kwList.length >= 30) {
      showToast("At most 30 watchlist keywords.", "error");
      return;
    }
    setKwDraft([...kwList, t]);
    setNewKeyword("");
  }

  function removeWatchlistKeyword(k: string) {
    setKwDraft(kwList.filter((x) => x !== k));
  }

  async function saveWatchlistKeywords() {
    setSavingKeywords(true);
    try {
      const res = await fetch("/api/hunter/watchlist/keywords", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords: kwDraft ?? watchlistKeywordList ?? [] }),
      });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error ?? "Couldn't save keywords.", "error");
        return;
      }
      const saved = Array.isArray(data.keywords) ? data.keywords : kwList;
      setWatchlistKeywordList(saved);
      setKwDraft(null);
      setWatchlistKeywords(saved.length);
      showToast(`Watchlist keywords saved (${saved.length}).`);
    } catch {
      showToast("Couldn't reach the server - check your connection and retry.", "error");
    } finally {
      setSavingKeywords(false);
    }
  }

  /** Download the currently filtered+sorted opportunities as a CSV file. */
  function exportCsv() {
    if (sortedOpps.length === 0) {
      showToast("Nothing to export - run a scan first.", "error");
      return;
    }
    const esc = (v: unknown): string => {
      const s = String(v ?? "");
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = [
      "title",
      "appId",
      "rating",
      "installs",
      "reviews",
      "score",
      "category",
      "url",
      "bookmarked",
    ];
    const lines = [
      header.join(","),
      ...sortedOpps.map((o) =>
        [
          o.title,
          o.appId,
          o.rating ?? "",
          o.installs ?? "",
          o.reviewsCount ?? "",
          Math.round(o.score),
          o.category ?? "",
          o.url ?? "",
          o.isBookmarked ? "yes" : "no",
        ]
          .map(esc)
          .join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `opportunities-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${sortedOpps.length} opportunities as CSV.`);
  }

  const sortedOpps = [...opps].sort((a, b) =>
    sortDir === "desc" ? b.score - a.score : a.score - b.score
  );
  // Editor's pick: the true #1, only on the unfiltered first page (high→low).
  const showPick =
    page === 1 && !search && !bookmarkedOnly && sortDir === "desc" && sortedOpps.length > 0;
  const pick = showPick ? sortedOpps[0] : null;
  const listOpps = showPick ? sortedOpps.slice(1) : sortedOpps;
  const pickTier = pick ? tierStyle(pick.score) : null;
  // Pagination range for the footer line.
  const rangeStart = oppMeta.total === 0 ? 0 : (oppMeta.page - 1) * 20 + 1;
  const rangeEnd = Math.min(oppMeta.page * 20, oppMeta.total);

  function scrollToList() {
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!authChecked) {
    return (
      <div className="w-full px-4 py-8 md:px-6">
        <LoadingState label="Loading…" />
      </div>
    );
  }

  const tabs = [
    {
      id: "hunter",
      label: "Hunter",
      icon: "radar",
      action: () => window.scrollTo({ top: 0, behavior: "smooth" }),
    },
    {
      id: "triage",
      label: "Triage",
      icon: "filter_list",
      action: () => scrollToList(),
    },
    {
      id: "radar",
      label: "Engine",
      icon: "travel_explore",
      action: () => {
        router.push("/engine");
      },
    },
    {
      id: "saved",
      label: "Saved",
      icon: "bookmark",
      action: () => {
        applyFilters(search, !bookmarkedOnly);
        setTimeout(() => scrollToList(), 60);
      },
    },
    {
      id: "history",
      label: "History",
      icon: "history",
      action: () => {
        router.push("/history");
      },
    },
  ];

  return (
    <>
      {/* One responsive tree. Phones stack the radar below the content; the
          desktop layout adds the sticky right rail. */}
      <div className="mx-auto w-full max-w-[1580px] flex-1 px-4 pb-28 pt-6 md:px-6 lg:pb-0">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:gap-8">
          {/* LEFT: main content */}
          <div className="flex min-w-0 flex-col gap-6 xl:col-span-12">
            {/* 1. Page title */}
            <header className="flex flex-col gap-1 border-b border-border pb-5">
              <h1 className="font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl md:text-5xl">
                Opportunity Hunter
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Trending app ideas, validated against Play Store listings. High ratings
                coupled with underserved install volume.
              </p>
            </header>

            {watchlistFailed && <WatchlistFailureChip />}

            {/* 2 + 3. Scan and the stat strip share one row on desktop. */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <section
                ref={scanRef}
                aria-labelledby="scan-heading"
                className="card-elevated flex scroll-mt-24 flex-col gap-4 p-5 lg:col-span-2"
              >
                <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                  <h2
                    id="scan-heading"
                    className="label-caps flex items-center gap-1.5 text-foreground"
                  >
                    <span className="material-symbols text-[14px] text-primary" aria-hidden>
                      radar
                    </span>
                    Algorithmic keyword probe
                  </h2>
                  <span className="shrink-0 rounded border border-primary/30 bg-primary/10 px-2 py-0.5 font-mono text-[11px] text-primary">
                    LIVE
                  </span>
                </div>

                <form onSubmit={(e) => runScan(e)} className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <span
                      aria-hidden
                      className="material-symbols pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-muted-foreground"
                    >
                      search
                    </span>
                    <input
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="e.g. minimalist habit tracker, offline inventory…"
                      className="input-paper pl-10"
                      aria-label="Play Store keyword"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={scanning || !keyword.trim()}
                    className="btn-primary min-h-[44px] shrink-0"
                  >
                    <span className="material-symbols text-[18px]" aria-hidden>
                      qr_code_scanner
                    </span>
                    <span>{scanning ? "Scanning…" : "Scan Play Store"}</span>
                  </button>
                </form>

                {scanError && (
                  <p
                    role="alert"
                    className="rounded-md border border-score-low/40 bg-score-low/10 px-3 py-2 text-sm text-score-low"
                  >
                    {scanError}
                  </p>
                )}

                {scansFailed && (
                  <p className="text-sm text-muted-foreground">
                    Couldn&apos;t load recent scans.{" "}
                    <button
                      onClick={loadScans}
                      className="font-medium text-primary underline underline-offset-2"
                    >
                      Retry
                    </button>
                  </p>
                )}

                {scans.length > 0 && (
                  <div className="flex flex-col gap-2 border-t border-border pt-3">
                    <p className="label-caps text-muted-foreground">
                      Recent scans (click to rerun)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {scans.slice(0, 8).map((s) => (
                        <ScanChip
                          key={s.id}
                          scan={s}
                          onRerun={(kw) => {
                            setKeyword(kw);
                            runScan(undefined, kw);
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <aside
                aria-label="Overview"
                className="card-paper grid grid-cols-2 gap-4 p-4 sm:gap-5 sm:p-5 lg:flex lg:flex-col lg:justify-center"
              >
                <MetricChip
                  label="Opportunities"
                  value={oppMeta.total.toLocaleString()}
                  tooltip="Total verified Play Store packages indexed across all your scans."
                  hint="Verified Play Store packages"
                />
                <MetricChip
                  label="Bookmarked"
                  value={bookmarkedCount.toLocaleString()}
                  tooltip="Apps you saved for the pipeline."
                  hint="Saved for Refine"
                />
                <MetricChip
                  label="Scans"
                  value={scans.length}
                  tooltip="Scan runs in your history."
                  hint="Recent scan runs"
                />
                <MetricChip
                  label="Watchlist"
                  value={`${watchlistKeywords} terms`}
                  tooltip="Keywords the watchlist auto-scans every morning at 06:51 EAT."
                  hint="Daily 06:51 EAT"
                />
              </aside>
            </div>

            {/* 4. Add your own idea/link lives in Idea Engine now. */}
            <section className="card-paper flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h2 className="font-serif text-lg font-medium text-foreground">Have your own link or idea?</h2>
                <p className="text-sm text-muted-foreground">Add it directly in Idea Engine with the other discovery sources.</p>
              </div>
              <Link href="/engine" className="btn-primary inline-flex min-h-[40px] items-center gap-1.5">
                Open Idea Engine
                <span aria-hidden className="material-symbols text-[18px] leading-none">arrow_forward</span>
              </Link>
            </section>

            {/* 5. Watchlist keywords editor */}
            <section
              id="watchlist"
              aria-label="Watchlist keywords"
              className="card-elevated scroll-mt-24 p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="label-caps text-foreground">Automated watchlist</h2>
                  <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                    Auto-scans daily at 06:51 EAT
                  </span>
                </div>
                <button
                  onClick={saveWatchlistKeywords}
                  disabled={savingKeywords}
                  className="btn-primary min-h-[40px] !px-4 !py-1.5 text-xs disabled:opacity-40"
                >
                  {savingKeywords ? "Saving…" : "Save keywords"}
                </button>
              </div>
              {watchlistKeywordList === null ? (
                <p
                  role="status"
                  className="flex items-center gap-2 pt-4 text-sm text-muted-foreground"
                >
                  <Spinner className="h-4 w-4" /> Loading watchlist keywords…
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2 pt-4">
                    {kwList.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        No custom keywords — the default set will be used. Saving an empty
                        list restores the defaults.
                      </p>
                    )}
                    {kwList.map((k) => (
                      <span
                        key={k}
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-border bg-muted py-1 pl-3 pr-1.5 text-xs font-medium text-foreground"
                      >
                        {k}
                        <button
                          onClick={() => removeWatchlistKeyword(k)}
                          aria-label={`Remove ${k}`}
                          className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                        >
                          <span className="material-symbols text-[14px]">close</span>
                        </button>
                      </span>
                    ))}
                  </div>
                  <form onSubmit={addWatchlistKeyword} className="flex gap-2 pt-4">
                    <input
                      value={newKeyword}
                      onChange={(e) => setNewKeyword(e.target.value)}
                      placeholder="Add a keyword, e.g. plant identifier…"
                      aria-label="Add watchlist keyword"
                      className="input-paper min-h-[40px] flex-1 !text-xs"
                    />
                    <button
                      type="submit"
                      disabled={!newKeyword.trim()}
                      className="btn-ghost min-h-[40px] text-xs disabled:opacity-40"
                    >
                      Add
                    </button>
                  </form>
                </>
              )}
            </section>

            {/* 6. Editor's pick */}
            {pick && pickTier && (
              <section
                aria-label="Top opportunity"
                className="card-elevated relative overflow-hidden p-5"
              >
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
                  <h2 className="text-base font-semibold text-foreground">
                    Top opportunity
                  </h2>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                    <RatingStar rating={pick.rating} /> /{" "}
                    {pick.installs ? `${pick.installs} installs` : "—"}
                  </span>
                </div>

                <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-12">
                  <div className="flex flex-col items-start justify-center gap-3 border-b border-border pb-3 md:col-span-3 md:border-b-0 md:border-r md:pb-0 md:pr-4">
                    <span className="label-caps text-muted-foreground">Opportunity</span>
                    <ScoreBadge
                      score={pick.score}
                      size="lg"
                      tierLabel={`${pickTier.label} Potential`}
                    />
                  </div>

                  <div className="flex h-full flex-col justify-between md:col-span-9">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/hunter/opportunities/${pick.id}`}
                            className="font-serif text-xl font-bold tracking-tight text-foreground transition-colors hover:text-primary"
                          >
                            {pick.title}
                          </Link>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-xs text-muted-foreground">
                            <span className="font-semibold text-score-medium">
                              <RatingStar rating={pick.rating} />
                            </span>
                            <span className="font-medium text-foreground">
                              {pick.installs ? `${pick.installs} installs` : "—"}
                            </span>
                            {pick.velocityPerDay != null && (
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                                  pick.velocityPerDay >= 0
                                    ? "border-score-high/30 bg-score-high/10 text-score-high"
                                    : "border-score-low/30 bg-score-low/10 text-score-low"
                                }`}
                              >
                                {pick.velocityPerDay >= 0 ? "+" : ""}
                                {Math.round(pick.velocityPerDay)} / day
                                {pick.isRising ? " (RISING)" : ""}
                              </span>
                            )}
                            <span className="truncate">{pick.appId}</span>
                            {pick.scanJob && (
                              <span className="rounded border border-border bg-muted px-1.5 py-0.5">
                                kw: &quot;{pick.scanJob.keyword}&quot;
                              </span>
                            )}
                          </div>
                        </div>
                        <BookmarkStar
                          variant="desktop"
                          active={pick.isBookmarked}
                          onToggle={() => toggleBookmark(pick)}
                          label={pick.isBookmarked ? "Remove bookmark" : "Bookmark"}
                        />
                      </div>

                      {pick.summary && (
                        <div className="mt-3 rounded-md border border-border bg-muted/50 p-3">
                          <p className="label-caps text-muted-foreground">
                            Telemetry audit synthesis
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                            {pick.summary}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {pick.scanJob
                          ? `Scanned ${timeAgo(pick.scanJob.createdAt)}`
                          : "Scanned recently"}
                      </span>
                      <Link
                        href={`/hunter/opportunities/${pick.id}`}
                        className="btn-primary min-h-[44px] !px-4 !py-2 text-xs"
                      >
                        <span>Analyze</span>
                        <span className="material-symbols text-[16px]" aria-hidden>
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* 7. Ranked opportunities */}
            <section
              ref={listRef}
              aria-label="Ranked opportunities"
              className="card-paper flex scroll-mt-24 flex-col"
            >
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border px-4 py-3">
                <div className="min-w-0">
                  <h2 className="label-caps text-foreground">Ranked opportunities</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Scores compare apps within each scan, not across scans.
                  </p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  {oppMeta.total} total
                </span>
              </div>

              <div className="flex flex-col gap-2 border-b border-border p-4 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="relative w-full min-w-[200px] flex-1">
                  <span
                    aria-hidden
                    className="material-symbols pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-muted-foreground"
                  >
                    filter_list
                  </span>
                  <input
                    value={search}
                    onChange={(e) => applyFilters(e.target.value, bookmarkedOnly)}
                    placeholder="Filter ranked opportunities…"
                    aria-label="Filter ranked opportunities"
                    type="search"
                    className="input-paper pl-10 !text-xs"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {keywordFilter && (
                    <button
                      onClick={() => applyFilters("", false)}
                      title="Clear keyword filter"
                      className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-primary/50 bg-primary/10 px-3 font-mono text-[11px] font-medium uppercase tracking-wider text-primary transition-colors hover:border-primary"
                    >
                      <span className="material-symbols text-[16px]" aria-hidden>
                        filter_alt
                      </span>
                      <span>{keywordFilter}</span>
                      <span className="material-symbols text-[16px]" aria-hidden>
                        close
                      </span>
                    </button>
                  )}

                  <button
                    onClick={() => applyFilters(search, !bookmarkedOnly)}
                    aria-pressed={bookmarkedOnly}
                    className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border px-3 font-mono text-[11px] font-medium uppercase tracking-wider transition-colors ${
                      bookmarkedOnly
                        ? "border-score-medium/50 bg-score-medium/10 text-score-medium"
                        : "border-border bg-card text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    <span
                      aria-hidden
                      className="material-symbols text-[18px]"
                      style={
                        bookmarkedOnly
                          ? {
                              fontVariationSettings:
                                '"FILL" 1, "wght" 400, "GRAD" 0, "opsz" 20',
                            }
                          : undefined
                      }
                    >
                      bookmark
                    </span>
                    <span>Saved only</span>
                  </button>

                  <div className="relative shrink-0">
                    <select
                      aria-label="Sort opportunities"
                      value={sortDir}
                      onChange={(e) => setSortDir(e.target.value as "desc" | "asc")}
                      className="input-paper min-h-[44px] cursor-pointer appearance-none pr-8 font-mono text-[11px] uppercase tracking-wider"
                    >
                      <option value="desc">Score: High → Low</option>
                      <option value="asc">Score: Low → High</option>
                    </select>
                    <span
                      aria-hidden
                      className="material-symbols pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[16px] text-muted-foreground"
                    >
                      unfold_more
                    </span>
                  </div>

                  <button
                    onClick={exportCsv}
                    title="Download the filtered opportunities as CSV"
                    className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-3 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <span className="material-symbols text-[16px]" aria-hidden>
                      download
                    </span>
                    <span>CSV</span>
                  </button>

                  {(search || bookmarkedOnly || keywordFilter) && (
                    <button
                      onClick={() => applyFilters("", false)}
                      title="Reset filters"
                      aria-label="Reset filters"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                    >
                      <span className="material-symbols text-[18px]" aria-hidden>
                        restart_alt
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {oppsFailed ? (
                <LoadError
                  onRetry={() => loadOpps()}
                  message="Couldn't load opportunities — check your connection."
                />
              ) : oppsLoading && listOpps.length === 0 ? (
                <div role="status" aria-live="polite" className="space-y-2 p-4">
                  <span className="sr-only">Loading opportunities…</span>
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : listOpps.length === 0 ? (
                <EmptyState
                  icon="radar"
                  title={scans.length === 0 ? "No scans yet" : "No opportunities yet"}
                  description={
                    scans.length === 0
                      ? "Enter a keyword above to start."
                      : "Run a scan above to find underrated apps."
                  }
                />
              ) : (
                <>
                  {/* Ledger on wide screens; cards below lg so nothing scrolls sideways. */}
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full table-fixed border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted text-left">
                          <th
                            scope="col"
                            className="label-caps w-10 px-3 py-2.5 text-muted-foreground"
                          >
                            #
                          </th>
                          <th
                            scope="col"
                            className="label-caps w-[38%] px-3 py-2.5 text-muted-foreground"
                          >
                            App details &amp; package
                          </th>
                          <th
                            scope="col"
                            className="label-caps hidden w-24 px-3 py-2.5 text-muted-foreground 2xl:table-cell"
                          >
                            <Tooltip content="The Play Store category the app is listed under.">
                              <span>Category</span>
                            </Tooltip>
                          </th>
                          <th
                            scope="col"
                            className="label-caps w-24 whitespace-nowrap px-2 py-2.5 text-right text-muted-foreground"
                          >
                            Rating{" "}
                            <span className="hidden 2xl:inline">&amp; installs</span>
                          </th>
                          <th
                            scope="col"
                            className="label-caps hidden w-20 px-3 py-2.5 text-right text-muted-foreground 2xl:table-cell"
                          >
                            <Tooltip content="New ratings per day — how fast the app is gaining reviews.">
                              <span>Velocity</span>
                            </Tooltip>
                          </th>
                          <th
                            scope="col"
                            className="label-caps w-20 px-3 py-2.5 text-right text-muted-foreground"
                          >
                            Score
                          </th>
                          <th
                            scope="col"
                            className="label-caps hidden w-28 px-3 py-2.5 text-muted-foreground 2xl:table-cell"
                          >
                            Tier
                          </th>
                          <th
                            scope="col"
                            className="label-caps w-16 px-3 py-2.5 text-right text-muted-foreground 2xl:w-24"
                          >
                            <span className="sr-only">Actions</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {listOpps.map((o, i) => {
                          const oTier = tierStyle(o.score);
                          return (
                            <tr
                              key={o.id}
                              className="border-b border-border align-middle transition-colors last:border-b-0 hover:bg-muted/50 hover:shadow-[inset_2px_0_0_var(--primary)]"
                            >
                              <td className="whitespace-nowrap px-3 py-3 font-mono text-sm font-bold text-muted-foreground">
                                {String(showPick ? i + 2 : i + 1).padStart(2, "0")}
                              </td>
                              <td className="min-w-[160px] px-3 py-3">
                                <div className="flex items-center gap-2.5">
                                  {o.thumbnail && (
                                    <img
                                      src={o.thumbnail}
                                      alt=""
                                      className="h-9 w-9 shrink-0 rounded border border-border object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                      }}
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <Link
                                        href={`/hunter/opportunities/${o.id}`}
                                        className="truncate font-serif font-bold text-foreground transition-colors hover:text-primary"
                                      >
                                        {o.title}
                                      </Link>
                                      {o.source && o.source !== "hunter" && (
                                        <span className="shrink-0 rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
                                          {o.source === "own-idea"
                                            ? "IDEA"
                                            : o.source.toUpperCase()}
                                        </span>
                                      )}
                                    </div>
                                    {(!o.source || o.source === "hunter") && (
                                      <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                                        {o.appId}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="hidden px-3 py-3 text-xs text-muted-foreground 2xl:table-cell">
                                {o.category ?? "—"}
                              </td>
                              <td className="whitespace-nowrap px-3 py-3 text-right">
                                <span className="block font-mono text-sm font-semibold text-score-medium">
                                  <RatingStar rating={o.rating} />
                                </span>
                                <span className="mt-0.5 hidden font-mono text-[11px] text-muted-foreground 2xl:block">
                                  {o.installs ? `${o.installs} installs` : "—"}
                                </span>
                              </td>
                              <td className="hidden whitespace-nowrap px-3 py-3 text-right 2xl:table-cell">
                                {o.velocityPerDay != null ? (
                                  <span className="inline-flex flex-col items-end gap-1">
                                    <span className="inline-flex items-center gap-1">
                                      <span
                                        className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                                          o.velocityPerDay >= 0
                                            ? "border-score-high/30 bg-score-high/10 text-score-high"
                                            : "border-score-low/30 bg-score-low/10 text-score-low"
                                        }`}
                                      >
                                        {o.velocityPerDay >= 0 ? "+" : ""}
                                        {Math.round(o.velocityPerDay)}/d
                                      </span>
                                      <NewBadge />
                                    </span>
                                    {o.isRising && (
                                      <span className="font-mono text-[10px] font-semibold text-score-high">
                                        ▲ RISING
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="font-mono text-sm text-muted-foreground">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-3 py-3 text-right">
                                <span
                                  className={`font-mono text-lg font-semibold tabular-nums ${oTier.text}`}
                                >
                                  {fmtScore(o.score)}
                                </span>
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  /100
                                </span>
                              </td>
                              <td className="hidden whitespace-nowrap px-3 py-3 2xl:table-cell">
                                <span
                                  className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-semibold ${oTier.pill}`}
                                >
                                  {oTier.label}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-3 py-3">
                                <div className="flex items-center justify-end gap-1">
                                  <BookmarkStar
                                    variant="desktop"
                                    active={o.isBookmarked}
                                    onToggle={() => toggleBookmark(o)}
                                    label={
                                      o.isBookmarked ? "Remove bookmark" : "Bookmark"
                                    }
                                  />
                                  <Link
                                    href={`/hunter/opportunities/${o.id}`}
                                    className="inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:text-primary-hover hover:decoration-primary"
                                  >
                                    Inspect
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col gap-2 p-3 lg:hidden">
                    {listOpps.map((o, i) => (
                      <OpportunityCard
                        key={o.id}
                        opp={o}
                        rank={showPick ? i + 2 : i + 1}
                        onBookmark={toggleBookmark}
                        onOpen={(opp) =>
                          router.push(`/hunter/opportunities/${opp.id}`)
                        }
                      />
                    ))}
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/40 p-3.5 text-xs">
                <span className="font-mono text-muted-foreground">
                  Page <strong className="text-foreground">{oppMeta.page}</strong> of{" "}
                  <strong className="text-foreground">{oppMeta.totalPages}</strong> ·
                  Showing {rangeStart}-{rangeEnd} of {oppMeta.total}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    disabled={page <= 1}
                    onClick={() => {
                      setPage(page - 1);
                      loadOpps(page - 1, search, bookmarkedOnly);
                    }}
                    className="btn-ghost min-h-[44px] !px-3 !py-1 text-xs disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    disabled={page >= oppMeta.totalPages}
                    onClick={() => {
                      setPage(page + 1);
                      loadOpps(page + 1, search, bookmarkedOnly);
                    }}
                    className="btn-ghost min-h-[44px] !px-3 !py-1 text-xs disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </div>

        </div>
      </div>

      {/* In-page quick nav (phones only; the global steps dock is desktop-only). */}
      <nav
        aria-label="Page sections"
        className="pb-safe fixed bottom-0 left-0 z-40 flex h-16 w-full items-center justify-around border-t border-border bg-card-elevated lg:hidden"
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setActiveTab(t.id);
                t.action();
              }}
              aria-pressed={active}
              className={`flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-0.5 font-mono text-[10px] uppercase tracking-wider transition-transform active:scale-95 ${
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                aria-hidden
                className="material-symbols text-[22px]"
                style={
                  active
                    ? {
                        fontVariationSettings:
                          '"FILL" 1, "wght" 400, "GRAD" 0, "opsz" 20',
                      }
                    : undefined
                }
              >
                {t.icon}
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      <Modal open={howOpen} onClose={() => setHowOpen(false)} title="How this works">
        <ol className="flex flex-col gap-5">
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-sm font-semibold text-primary-foreground">
              1
            </span>
            <div>
              <p className="font-serif text-lg font-semibold text-foreground">Scan</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Enter a keyword. The app scores Play Store apps and ranks the
                underrated ones.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-sm font-semibold text-primary-foreground">
              2
            </span>
            <div>
              <p className="font-serif text-lg font-semibold text-foreground">Refine</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Send the best one to Refine and chat the idea into shape — features,
                audience, monetization.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-sm font-semibold text-primary-foreground">
              3
            </span>
            <div>
              <p className="font-serif text-lg font-semibold text-foreground">Export</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Design it in Stitch, generate the 19 documents, and export the pack to your
                AI coding tool or GitHub.
              </p>
            </div>
          </li>
        </ol>
        <div className="mt-6 flex justify-end">
          <Button variant="primary" onClick={() => setHowOpen(false)}>
            Got it
          </Button>
        </div>
      </Modal>
    </>
  );
}
