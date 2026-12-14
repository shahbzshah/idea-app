"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";
import { timeAgo } from "@/lib/hunter/ui";
import { Card, MetricChip, LoadingState } from "@/components/ui";

type DashboardData = {
  ok: boolean;
  user: { email: string };
  stats: {
    projects: number;
    ideas: number;
    scans: number;
    intakeJobs: number;
    bookmarks: number;
    aiCallsToday: number;
    tokensToday: number;
  };
  quota: { limit: number; used: number; byok: boolean };
  recentProjects: Array<{
    id: string;
    name: string;
    status: string;
    updatedAt: string;
    ideasCount: number;
    primaryIdeaId?: string | null;
  }>;
  recentScans: Array<{
    id: string;
    keyword: string;
    status: string;
    resultsCount: number;
    createdAt: string;
  }>;
};

function projectHref(p: {
  id: string;
  status: string;
  primaryIdeaId?: string | null;
}): string {
  if (!p.primaryIdeaId) return "/history";
  if (p.status === "design") return `/stitch/${p.id}/${p.primaryIdeaId}`;
  if (p.status === "refine" || p.status === "hunter") {
    return `/refine/${p.id}/${p.primaryIdeaId}`;
  }
  return "/history";
}

export default function DashboardPage() {
  usePageTitle("Dashboard");
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/me/dashboard");
        if (res.status === 401) return; // redirect already fired
        const json = (await res.json().catch(() => ({}))) as DashboardData;
        if (!res.ok) throw new Error("Could not load your dashboard.");
        setData(json);
      } catch {
        setError("Could not load your dashboard. Check your connection and reload.");
      }
    })();
  }, []);

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 py-6 md:px-6 md:py-8">
        <p role="alert" className="rounded-md border border-score-low/30 bg-score-low/10 px-4 py-3 text-sm text-score-low">
          {error}
        </p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 py-6 md:px-6 md:py-8">
        <LoadingState label="Loading your dashboard…" />
      </div>
    );
  }

  const { stats, quota } = data;
  const pct = Math.min(100, Math.round((quota.used / quota.limit) * 100));

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-6 md:px-6 md:py-8">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-foreground">Your dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Everything you&apos;ve built and scanned, in one place. Signed in as {data.user.email}.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <MetricChip label="Projects" value={stats.projects} hint="In your pipeline" />
        </Card>
        <Card>
          <MetricChip label="Ideas" value={stats.ideas} hint="Across your projects" />
        </Card>
        <Card>
          <MetricChip label="Scans run" value={stats.scans} hint={`${stats.bookmarks} bookmarked finds`} />
        </Card>
        <Card>
          <MetricChip
            label="Intake jobs"
            value={stats.intakeJobs}
            hint="Uploads, links and typed ideas"
          />
        </Card>
      </div>

      <Card className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-medium text-foreground">AI usage today</h2>
          {quota.byok ? (
            <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary">
              Own AI key — no shared cap
            </span>
          ) : (
            <span className="font-mono text-xs text-muted-foreground">
              {quota.used} / {quota.limit} calls
            </span>
          )}
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={quota.used}
          aria-valuemin={0}
          aria-valuemax={quota.limit}
          aria-label="AI calls used today"
        >
          <div
            className={`h-full rounded-full ${quota.byok ? "bg-primary" : pct >= 90 ? "bg-score-low" : pct >= 75 ? "bg-score-medium" : "bg-score-high"}`}
            style={{ width: `${quota.byok ? 100 : pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {stats.aiCallsToday} calls, {stats.tokensToday.toLocaleString()} tokens today.
          {quota.byok
            ? " Calls run on your own provider key (see My AI)."
            : " Calls run on the shared app key. Add your own under My AI to lift the daily cap."}
        </p>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-foreground">Recent projects</h2>
            <Link href="/history" className="text-sm font-medium text-primary hover:text-primary-hover">
              All history
            </Link>
          </div>
          {data.recentProjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No projects yet. Run a scan on the Hunter page, bookmark a find, and send it to Refine to start one.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.recentProjects.map((p) => (
                <li key={p.id}>
                  <Link
                    href={projectHref(p)}
                    className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5 transition-colors hover:border-primary/50"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{p.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {p.status}, {p.ideasCount} {p.ideasCount === 1 ? "idea" : "ideas"}, {timeAgo(p.updatedAt)}
                      </span>
                    </span>
                    <span aria-hidden className="material-symbols text-[18px] text-muted-foreground">arrow_forward</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-foreground">Recent scans</h2>
            <Link href="/" className="text-sm font-medium text-primary hover:text-primary-hover">
              New scan
            </Link>
          </div>
          {data.recentScans.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No scans yet. Enter a keyword on the Hunter page to find underrated apps.
            </p>
          ) : (
            <ul className="space-y-2">
              {data.recentScans.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5"
                >
                  <span
                    aria-hidden
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      s.status === "completed" ? "bg-score-high" : s.status === "failed" ? "bg-score-low" : "bg-score-medium"
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{s.keyword}</span>
                    <span className="block text-xs text-muted-foreground">
                      {s.status}, {s.resultsCount} results, {timeAgo(s.createdAt)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
