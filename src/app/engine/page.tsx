"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, readJson } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";
import { Button, Card, EmptyState, LoadingState, toast } from "@/components/ui";
import QuotaIndicator from "@/components/QuotaIndicator";
import type { EngineAnalysis } from "@/lib/engine/sources";

type IdeaBrief = {
  idea: string;
  platform: "mobile" | "web" | "both";
  category: string;
  problem: string;
  targetUser: string;
  wedge: string;
  tags?: string[];
};

type SourceRow = {
  key: string;
  label: string;
  kind: "rss" | "api" | "scrape";
  access: string;
  description: string;
  homepage: string;
  needsToken: string | null;
  tokenLabel: string | null;
  enabled: boolean;
  defaultEnabled: boolean;
  autoAnalyze: boolean;
  topN: number;
  hasToken: boolean;
  lastSyncedAt: string | null;
  health: {
    status: string;
    httpStatus: number | null;
    lastError: string | null;
    checkedAt: string;
  } | null;
};

type ItemRow = {
  id: string;
  sourceKey: string;
  type: string;
  title: string;
  url: string;
  summary: string | null;
  author: string | null;
  publishedAt: string | null;
  fetchedAt: string;
  tags: string[];
  metrics: Record<string, unknown>;
  platformHint: string | null;
  signalScore: number;
  status: string;
  ideaBrief: IdeaBrief | null;
  analysis: EngineAnalysis | null;
  analyzedAt: string | null;
};

function platformLabel(platform: string | null | undefined): string {
  if (platform === "mobile") return "Mobile app";
  if (platform === "both") return "Mobile + Web";
  if (platform === "web") return "Web app";
  return "App idea";
}

type RunRow = {
  id: string;
  sourceKey: string;
  label: string;
  status: string;
  found: number;
  inserted: number;
  updated: number;
  analyzed: number;
  error: string | null;
  startedAt: string;
  finishedAt: string | null;
};

function ItemCard({
  item,
  sourceLabel,
  busy,
  onAnalyze,
  onStatus,
  onToRefine,
  onFeedback,
}: {
  item: ItemRow;
  sourceLabel: string;
  busy: boolean;
  onAnalyze: (id: string) => void;
  onStatus: (id: string, status: string) => void;
  onToRefine: (id: string) => void;
  onFeedback: (id: string, feedback: "good" | "weak") => void;
}) {
  const metrics = Object.entries(item.metrics ?? {}).filter(([, v]) => typeof v === "number" && v > 0).slice(0, 4);
  const idea = item.analysis?.idea || item.ideaBrief?.idea || item.title;
  const platform = item.analysis?.platform || item.ideaBrief?.platform || item.platformHint;
  const category = item.analysis?.category || item.ideaBrief?.category || "";
  const problem = item.analysis?.problem || item.ideaBrief?.problem || "";
  const wedge = item.analysis?.wedge || item.ideaBrief?.wedge || "";
  const targetUser = item.analysis?.targetUser || item.ideaBrief?.targetUser || "";
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-primary">
              {platformLabel(platform)}
            </span>
            <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase">
              {sourceLabel}
            </span>
            {category && (
              <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] uppercase">
                {category}
              </span>
            )}
            <span className="font-mono">{item.publishedAt ? item.publishedAt.slice(0, 10) : item.fetchedAt.slice(0, 10)}</span>
            <span className="font-mono text-score-high">score {Math.round(item.signalScore)}</span>
            {item.status !== "new" && <span className="font-mono text-[10px] uppercase">{item.status}</span>}
          </div>
          {item.sourceKey === "manual" ? (
            <span className="font-serif text-lg font-medium leading-snug text-foreground">
              {idea}
            </span>
          ) : (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-serif text-lg font-medium leading-snug text-foreground hover:text-primary"
            >
              {idea}
            </a>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Source:{" "}
            {item.sourceKey === "manual" ? (
              <span>Manually added idea</span>
            ) : (
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                {item.title}
              </a>
            )}
          </p>
        </div>
      </div>

      {metrics.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {metrics.map(([k, v]) => (
            <span key={k} className="rounded border border-border bg-background px-2 py-0.5 font-mono">
              {k}: {String(v)}
            </span>
          ))}
        </div>
      )}

      {(item.analysis || item.ideaBrief) && (
        <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm">
          <p className="label-caps text-[10px] text-primary">
            {item.analysis ? "AI idea analysis" : "App idea brief"}
          </p>
          {problem && <p className="mt-1 text-muted-foreground">Problem: {problem}</p>}
          {targetUser && <p className="mt-1 text-muted-foreground">For: {targetUser}</p>}
          {wedge && <p className="mt-1 text-muted-foreground">Wedge: {wedge}</p>}
          {item.analysis && (
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              confidence {item.analysis.confidence}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {!item.analysis && (
          <button type="button" disabled={busy} onClick={() => onAnalyze(item.id)} className="btn-ghost px-3 py-1.5 text-xs">
            Enrich with AI
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => onStatus(item.id, item.status === "saved" ? "new" : "saved")} className="btn-ghost px-3 py-1.5 text-xs">
          {item.status === "saved" ? "Unsave" : "Save"}
        </button>
        <button type="button" disabled={busy} onClick={() => onStatus(item.id, "dismissed")} className="btn-ghost px-3 py-1.5 text-xs">
          Dismiss
        </button>
        <button type="button" disabled={busy} onClick={() => onFeedback(item.id, "good")} className="btn-ghost px-3 py-1.5 text-xs">
          Good idea
        </button>
        <button type="button" disabled={busy} onClick={() => onFeedback(item.id, "weak")} className="btn-ghost px-3 py-1.5 text-xs">
          Weak idea
        </button>
        <button type="button" disabled={busy} onClick={() => onToRefine(item.id)} className="btn-primary px-3 py-1.5 text-xs">
          Send to Refine
        </button>
      </div>
    </Card>
  );
}

export default function EnginePage() {
  usePageTitle("Idea Engine");
  const router = useRouter();
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [runNote, setRunNote] = useState<string | null>(null);
  const [tokenInputs, setTokenInputs] = useState<Record<string, string>>({});
  const [analyzeCap, setAnalyzeCap] = useState(3);
  const [topicsInput, setTopicsInput] = useState("");
  const [excludeInput, setExcludeInput] = useState("");
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [manualIdea, setManualIdea] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const [manualSaving, setManualSaving] = useState(false);

  const sourceLabel = useCallback(
    (key: string) => sources.find((s) => s.key === key)?.label ?? (key === "manual" ? "Manual" : key),
    [sources]
  );

  const loadItems = useCallback(async () => {
    const q = new URLSearchParams();
    if (search.trim()) q.set("q", search.trim());
    if (sourceFilter) q.set("source", sourceFilter);
    if (platformFilter) q.set("platform", platformFilter);
    if (statusFilter) q.set("status", statusFilter);
    try {
      const res = await apiFetch(`/api/engine/items?${q.toString()}`);
      if (res.status === 401) return;
      const data = (await readJson(res)) as { items?: ItemRow[]; total?: number } | null;
      if (data) {
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [search, sourceFilter, platformFilter, statusFilter]);

  const loadSources = useCallback(async () => {
    try {
      const res = await apiFetch("/api/engine/sources");
      if (res.status === 401) return;
      const data = (await readJson(res)) as { sources?: SourceRow[] } | null;
      if (data?.sources) setSources(data.sources);
    } catch {
      /* ignore */
    }
  }, []);

  const loadRuns = useCallback(async () => {
    try {
      const res = await apiFetch("/api/engine/runs");
      if (res.status === 401) return;
      const data = (await readJson(res)) as { runs?: RunRow[] } | null;
      if (data?.runs) setRuns(data.runs);
    } catch {
      /* ignore */
    }
  }, []);

  const loadPreferences = useCallback(async () => {
    try {
      const res = await apiFetch("/api/me/preferences");
      if (res.status === 401) return;
      const data = (await readJson(res)) as {
        preferences?: {
          engineAnalyzePerRun?: number;
          engineTopics?: string[];
          engineExclude?: string[];
        };
      } | null;
      if (data?.preferences) {
        setAnalyzeCap(data.preferences.engineAnalyzePerRun ?? 3);
        setTopicsInput((data.preferences.engineTopics ?? []).join(", "));
        setExcludeInput((data.preferences.engineExclude ?? []).join(", "));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    loadSources();
    loadRuns();
    loadPreferences();
  }, [loadSources, loadRuns, loadPreferences]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadItems(), 250);
    return () => window.clearTimeout(t);
  }, [loadItems]);

  async function patchSource(key: string, patch: Record<string, unknown>) {
    try {
      const res = await apiFetch("/api/engine/sources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceKey: key, ...patch }),
      });
      const data = (await readJson(res)) as { sources?: SourceRow[]; error?: string } | null;
      if (!res.ok) {
        toast(data?.error || "Could not update source", "error");
        return;
      }
      if (data?.sources) setSources(data.sources);
    } catch {
      toast("Could not update source", "error");
    }
  }

  async function runNow() {
    setRunning(true);
    setRunNote(null);
    try {
      const res = await apiFetch("/api/engine/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await readJson(res)) as {
        ok?: boolean;
        analyzed?: number;
        analysisCap?: number;
        skippedAnalysisReason?: string | null;
        sources?: Array<{ label?: string; sourceKey?: string; status?: string; inserted?: number; analyzed?: number; error?: string | null }>;
        error?: string;
      } | null;
      if (!res.ok) {
        setRunNote(data?.error || "Engine sync failed.");
      } else {
        const parts = (data?.sources ?? []).map((s) =>
          `${s.label || s.sourceKey}: ${s.status}` +
          (s.status === "ok" ? ` (+${s.inserted ?? 0} new, ${s.analyzed ?? 0} analyzed)` : "") +
          (s.error ? ` — ${s.error}` : "")
        );
        const skipNote =
          data?.skippedAnalysisReason === "cap"
            ? ` Stopped at the per-run cap of ${data?.analysisCap ?? analyzeCap}.`
            : data?.skippedAnalysisReason === "quota"
              ? " Auto-analysis stopped: daily AI quota reached."
              : data?.skippedAnalysisReason === "unverified"
                ? " Auto-analysis stopped: verify your email to use AI."
                : data?.skippedAnalysisReason === "error"
                  ? " Auto-analysis stopped after an AI error."
                  : "";
        setRunNote(
          `Run complete. ${data?.analyzed ?? 0} item(s) auto-analyzed (cap ${data?.analysisCap ?? analyzeCap}).${skipNote} ${parts.join(" | ")}`
        );
        toast("Engine run complete", "success");
      }
      await Promise.all([loadItems(), loadSources(), loadRuns()]);
    } catch {
      setRunNote("Engine sync failed — try again.");
    } finally {
      setRunning(false);
    }
  }

  async function analyzeItem(id: string) {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/engine/items/${id}/analyze`, { method: "POST" });
      const data = (await readJson(res)) as { analysis?: EngineAnalysis; error?: string } | null;
      if (!res.ok || !data?.analysis) {
        toast(data?.error || "Analysis failed", "error");
        return;
      }
      setItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? { ...it, analysis: data.analysis!, analyzedAt: new Date().toISOString(), status: "analyzed" }
            : it
        )
      );
    } catch {
      toast("Analysis failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function setItemStatus(id: string, status: string) {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/engine/items/${id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        toast("Could not update item", "error");
        return;
      }
      if (status === "dismissed") {
        setItems((prev) => prev.filter((it) => it.id !== id));
      } else {
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)));
      }
    } catch {
      toast("Could not update item", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function toRefine(id: string) {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/engine/items/${id}/to-refine`, { method: "POST" });
      const data = (await readJson(res)) as { refineUrl?: string; error?: string } | null;
      if (!res.ok || !data?.refineUrl) {
        toast(data?.error || "Could not create project", "error");
        return;
      }
      router.push(data.refineUrl);
    } catch {
      toast("Could not create project", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function savePreferences() {
    setPrefsSaving(true);
    try {
      const list = (v: string) =>
        v.split(",").map((x) => x.trim()).filter(Boolean);
      const res = await apiFetch("/api/me/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engineAnalyzePerRun: analyzeCap,
          engineTopics: list(topicsInput),
          engineExclude: list(excludeInput),
        }),
      });
      if (!res.ok) {
        toast("Could not save Engine preferences", "error");
        return;
      }
      toast("Engine preferences saved", "success");
    } catch {
      toast("Could not save Engine preferences", "error");
    } finally {
      setPrefsSaving(false);
    }
  }

  async function addManualItem() {
    setManualSaving(true);
    try {
      const res = await apiFetch("/api/engine/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea: manualIdea.trim(), url: manualUrl.trim() }),
      });
      const data = (await readJson(res)) as { error?: string } | null;
      if (!res.ok) {
        toast(data?.error || "Could not add idea", "error");
        return;
      }
      setManualIdea("");
      setManualUrl("");
      toast("Idea added to Engine", "success");
      await loadItems();
    } catch {
      toast("Could not add idea", "error");
    } finally {
      setManualSaving(false);
    }
  }

  async function feedbackItem(id: string, feedback: "good" | "weak") {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/engine/items/${id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedback }),
      });
      const data = (await readJson(res)) as { signalScore?: number; error?: string } | null;
      if (!res.ok) {
        toast(data?.error || "Could not save feedback", "error");
        return;
      }
      if (typeof data?.signalScore === "number") {
        setItems((prev) =>
          prev.map((it) => (it.id === id ? { ...it, signalScore: data.signalScore! } : it))
        );
      }
      toast(feedback === "good" ? "Marked as a good idea" : "Marked as a weak idea", "success");
    } catch {
      toast("Could not save feedback", "error");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="label-caps text-primary">Idea sourcing</p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-foreground md:text-4xl">
            Idea Engine
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Turns public API/RSS signals and best-effort public-page scrapes into app and web-app ideas only.
            Each run auto-analyzes at most {analyzeCap} item(s) across all sources.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <QuotaIndicator />
          <Button onClick={() => void runNow()} loading={running} className="min-h-[44px]">
            Run engine now
          </Button>
        </div>
      </div>

      {runNote && (
        <p role="status" className="mt-4 rounded-md border border-border bg-card px-4 py-3 text-sm text-foreground">
          {runNote}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
        <aside className="xl:col-span-4">
          <Card className="mb-4 flex flex-col gap-3">
            <div>
              <h2 className="font-serif text-xl font-medium">Engine preferences</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Cap total AI analysis per run. Sources only supply eligible items.
              </p>
            </div>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Auto-analyze max per run (0–5)
              <input
                type="number"
                min={0}
                max={5}
                value={analyzeCap}
                onChange={(e) => setAnalyzeCap(Math.min(5, Math.max(0, Number(e.target.value) || 0)))}
                className="w-20 rounded border border-border bg-background px-2 py-1 font-mono text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Topics to include (comma separated)
              <input
                value={topicsInput}
                onChange={(e) => setTopicsInput(e.target.value)}
                placeholder="e.g. productivity, ai, developer tools"
                className="rounded border border-border bg-background px-2 py-1 text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Keywords to exclude
              <input
                value={excludeInput}
                onChange={(e) => setExcludeInput(e.target.value)}
                placeholder="e.g. crypto, politics"
                className="rounded border border-border bg-background px-2 py-1 text-xs"
              />
            </label>
            <button type="button" onClick={() => void savePreferences()} disabled={prefsSaving} className="btn-secondary min-h-[36px] text-xs">
              {prefsSaving ? "Saving..." : "Save preferences"}
            </button>
          </Card>
          <Card className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-serif text-xl font-medium">Sources</h2>
              <span className="font-mono text-xs text-muted-foreground">{sources.length} registered</span>
            </div>
            {sources.map((s) => (
              <div key={s.key} className="rounded-md border border-border bg-background p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{s.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{s.access}</p>
                  </div>
                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={s.enabled}
                      onChange={(e) => void patchSource(s.key, { enabled: e.target.checked })}
                      aria-label={`Enable ${s.label}`}
                    />
                    {s.enabled ? "on" : "off"}
                  </label>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{s.description}</p>
                {s.health && s.health.status !== "ok" && (
                  <p className="mt-1 text-xs font-medium text-score-low">
                    {s.health.httpStatus === 403
                      ? "Blocked by site (403)"
                      : s.health.httpStatus
                        ? `Source error (${s.health.httpStatus})`
                        : "Source error"}{" "}
                    <span className="font-normal text-muted-foreground">
                      · last checked {s.health.checkedAt.slice(0, 10)}
                    </span>
                  </p>
                )}
                {s.health?.status === "ok" && (
                  <p className="mt-1 text-xs text-muted-foreground">Last checked OK · {s.health.checkedAt.slice(0, 10)}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={s.autoAnalyze}
                      onChange={(e) => void patchSource(s.key, { autoAnalyze: e.target.checked })}
                    />
                    eligible for auto-analysis
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={s.topN}
                    onChange={(e) => void patchSource(s.key, { topN: Number(e.target.value) })}
                    className="w-16 rounded border border-border bg-background px-2 py-1 font-mono text-xs"
                    aria-label={`Auto-analyze top N for ${s.label}`}
                  />
                  {s.lastSyncedAt && <span>synced {s.lastSyncedAt.slice(0, 10)}</span>}
                </div>
                {s.needsToken && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      value={tokenInputs[s.key] ?? ""}
                      onChange={(e) => setTokenInputs((v) => ({ ...v, [s.key]: e.target.value }))}
                      placeholder={s.hasToken ? "Token saved — enter new to replace" : s.tokenLabel || "API token"}
                      className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      className="btn-ghost px-2 py-1 text-xs"
                      onClick={() => {
                        const token = (tokenInputs[s.key] ?? "").trim();
                        if (!token) return;
                        void patchSource(s.key, { token });
                        setTokenInputs((v) => ({ ...v, [s.key]: "" }));
                      }}
                    >
                      Save token
                    </button>
                    {s.hasToken && (
                      <button
                        type="button"
                        className="btn-ghost px-2 py-1 text-xs"
                        onClick={() => void patchSource(s.key, { clearToken: true })}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </Card>

          {runs.length > 0 && (
            <Card className="mt-4 flex flex-col gap-2">
              <h2 className="font-serif text-xl font-medium">Recent runs</h2>
              {runs.slice(0, 6).map((r) => (
                <div key={r.id} className="rounded border border-border bg-background px-3 py-2 text-xs">
                  <span className="font-medium text-foreground">{r.label}</span>{" "}
                  <span className="text-muted-foreground">
                    {r.status} · +{r.inserted} new · {r.analyzed} analyzed
                  </span>
                  {r.error && <p className="mt-1 text-score-low">{r.error}</p>}
                </div>
              ))}
            </Card>
          )}
        </aside>

        <section className="flex min-w-0 flex-col gap-4 xl:col-span-8">
          <Card className="flex flex-col gap-2">
            <h2 className="font-serif text-xl font-medium">Add link or idea</h2>
            <p className="text-xs text-muted-foreground">
              Have your own idea or a source link? Add it here and it flows through the same Analyze and Send to Refine actions.
            </p>
            <textarea
              value={manualIdea}
              onChange={(e) => setManualIdea(e.target.value)}
              rows={2}
              placeholder="Describe the app or web-app idea..."
              className="rounded border border-border bg-background px-2 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              <input
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder="Optional source URL (https://...)"
                className="min-w-[200px] flex-1 rounded border border-border bg-background px-2 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => void addManualItem()}
                disabled={manualSaving || manualIdea.trim().length < 8}
                className="btn-secondary min-h-[38px] text-xs"
              >
                {manualSaving ? "Adding..." : "Add to Engine"}
              </button>
            </div>
          </Card>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles/summaries…"
              className="input-paper min-h-[40px] min-w-[180px] flex-1"
            />
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="input-paper min-h-[40px]"
              aria-label="Filter by source"
            >
              <option value="">All sources</option>
              {sources.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="input-paper min-h-[40px]"
              aria-label="Filter by platform"
            >
              <option value="">Any platform</option>
              <option value="mobile">Mobile app</option>
              <option value="web">Web app</option>
              <option value="both">Mobile + Web</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-paper min-h-[40px]"
              aria-label="Filter by status"
            >
              <option value="">Active (not dismissed)</option>
              <option value="new">New</option>
              <option value="saved">Saved</option>
              <option value="analyzed">Analyzed</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>

          <p className="font-mono text-xs text-muted-foreground">{total} item(s)</p>

          {loading ? (
            <LoadingState label="Loading engine feed…" />
          ) : items.length === 0 ? (
            <EmptyState
              icon="travel_explore"
              title="No engine items yet"
              description="Hit “Run engine now” to pull public signals from your enabled sources."
            />
          ) : (
            items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                sourceLabel={sourceLabel(item.sourceKey)}
                busy={busyId === item.id}
                onAnalyze={analyzeItem}
                onStatus={setItemStatus}
                onToRefine={toRefine}
                onFeedback={feedbackItem}
              />
            ))
          )}
        </section>
      </div>
    </div>
  );
}
