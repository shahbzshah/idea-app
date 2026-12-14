"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";
import { timeAgo } from "@/lib/hunter/ui";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Card, LoadingState, MetricChip } from "@/components/ui";

type Overview = {
  ok: boolean;
  totals: {
    users: number;
    projects: number;
    ideas: number;
    scansToday: number;
    aiCallsToday: number;
    tokensToday: number;
    failedScans24h: number;
  };
  users: Array<{
    id: string;
    email: string;
    name: string | null;
    isAdmin: boolean;
    createdAt: string;
    projects: number;
    scans: number;
    intakeJobs: number;
    aiCallsToday: number;
    byok: boolean;
  }>;
  recentProjects: Array<{
    id: string;
    name: string;
    status: string;
    updatedAt: string;
    ownerEmail: string | null;
  }>;
  recentFailures: Array<{
    id: string;
    keyword: string;
    error: string | null;
    createdAt: string;
    ownerEmail: string | null;
  }>;
};

export default function AdminPage() {
  usePageTitle("Admin");
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<Overview["users"][number] | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<Overview["recentProjects"][number] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    try {
      const res = await apiFetch("/api/admin/overview");
      if (res.status === 401) return;
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      const json = (await res.json().catch(() => ({}))) as Overview;
      if (!res.ok) throw new Error("load failed");
      setData(json);
    } catch {
      setError("Could not load the admin overview. Check your connection and reload.");
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleAdmin(u: Overview["users"][number]) {
    setBusyId(u.id);
    try {
      const res = await apiFetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAdmin: !u.isAdmin }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not update this user.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this user.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteUser(u: Overview["users"][number]) {
    setConfirmDeleteUser(null);
    setBusyId(u.id);
    try {
      const res = await apiFetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not delete this user.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this user.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteProject(p: Overview["recentProjects"][number]) {
    setConfirmDeleteProject(null);
    setBusyId(p.id);
    try {
      const res = await apiFetch(`/api/admin/projects/${p.id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not delete this project.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this project.");
    } finally {
      setBusyId(null);
    }
  }

  if (forbidden) {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 py-6 md:px-6 md:py-8">
        <p role="alert" className="rounded-md border border-score-low/30 bg-score-low/10 px-4 py-3 text-sm text-score-low">
          Admin access required. This dashboard is only for app administrators.
        </p>
      </div>
    );
  }
  if (error && !data) {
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
        <LoadingState label="Loading admin overview…" />
      </div>
    );
  }

  const t = data.totals;
  const thCls = "label-caps px-3 py-2 text-left text-muted-foreground";
  const tdCls = "px-3 py-2.5 text-sm text-foreground";

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6 md:py-8">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-foreground">Admin overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every user, project, scan and AI call on the platform.</p>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md border border-score-low/30 bg-score-low/10 px-4 py-3 text-sm text-score-low">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card><MetricChip label="Users" value={t.users} hint="Accounts on the platform" /></Card>
        <Card><MetricChip label="Projects" value={t.projects} hint={`${t.ideas.toLocaleString()} ideas total`} /></Card>
        <Card><MetricChip label="Scans today" value={t.scansToday} hint={`${t.failedScans24h} failed in 24h`} /></Card>
        <Card>
          <MetricChip
            label="AI calls today"
            value={t.aiCallsToday}
            hint={`${t.tokensToday.toLocaleString()} tokens today`}
          />
        </Card>
      </div>

      <Card className="mt-4 overflow-x-auto">
        <div className="mb-3 border-b border-border pb-3">
          <h2 className="font-serif text-lg font-medium text-foreground">Users</h2>
        </div>
        <table className="w-full min-w-[820px] border-collapse">
          <thead>
            <tr className="border-b border-border">
              <th className={thCls}>Email</th>
              <th className={thCls}>Joined</th>
              <th className={thCls}>Projects</th>
              <th className={thCls}>Scans</th>
              <th className={thCls}>AI today</th>
              <th className={thCls}>Provider</th>
              <th className={thCls}>Role</th>
              <th className={thCls}><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id} className="border-b border-border last:border-0">
                <td className={tdCls}>
                  <span className="font-medium">{u.email}</span>
                  {u.name && <span className="block text-xs text-muted-foreground">{u.name}</span>}
                </td>
                <td className={`${tdCls} whitespace-nowrap text-muted-foreground`}>{timeAgo(u.createdAt)}</td>
                <td className={tdCls}>{u.projects}</td>
                <td className={tdCls}>{u.scans}</td>
                <td className={tdCls}>{u.aiCallsToday}</td>
                <td className={tdCls}>
                  {u.byok ? (
                    <span className="rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                      OWN KEY
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Shared</span>
                  )}
                </td>
                <td className={tdCls}>
                  {u.isAdmin ? (
                    <span className="rounded-full border border-score-medium/40 bg-score-medium/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-score-medium">
                      ADMIN
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">User</span>
                  )}
                </td>
                <td className={`${tdCls} whitespace-nowrap`}>
                  <button
                    type="button"
                    onClick={() => void toggleAdmin(u)}
                    disabled={busyId === u.id}
                    className="btn-ghost !px-2.5 !py-1 !text-xs"
                    aria-label={`${u.isAdmin ? "Revoke admin from" : "Make admin"} ${u.email}`}
                  >
                    {u.isAdmin ? "Revoke admin" : "Make admin"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteUser(u)}
                    disabled={busyId === u.id}
                    className="btn-danger !px-2.5 !py-1 !text-xs ml-1"
                    aria-label={`Delete user ${u.email}`}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.users.length === 0 && (
          <p className="px-5 py-6 text-sm text-muted-foreground">No users yet.</p>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-serif text-lg font-medium text-foreground">Recent projects</h2>
          {data.recentProjects.length === 0 ? (
            <p className="text-sm text-muted-foreground">No projects yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.recentProjects.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {p.status}, {p.ownerEmail ?? "no owner"}, {timeAgo(p.updatedAt)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteProject(p)}
                    disabled={busyId === p.id}
                    className="btn-danger !px-2.5 !py-1 !text-xs shrink-0"
                    aria-label={`Delete project ${p.name}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 font-serif text-lg font-medium text-foreground">Recent scan failures</h2>
          {data.recentFailures.length === 0 ? (
            <p className="text-sm text-muted-foreground">No failed scans. Clean so far.</p>
          ) : (
            <ul className="space-y-2">
              {data.recentFailures.map((s) => (
                <li key={s.id} className="rounded-md border border-border bg-background px-3 py-2.5">
                  <p className="truncate text-sm font-medium text-foreground">{s.keyword}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {s.ownerEmail ?? "no owner"}, {timeAgo(s.createdAt)}
                  </p>
                  {s.error && <p className="mt-1 truncate font-mono text-[11px] text-score-low">{s.error}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {confirmDeleteUser && (
        <ConfirmDialog
          title="Delete this user?"
          message={`"${confirmDeleteUser.email}" and all their projects, scans and intake jobs will be permanently deleted. This cannot be undone.`}
          confirmLabel="Delete user"
          onCancel={() => setConfirmDeleteUser(null)}
          onConfirm={() => void deleteUser(confirmDeleteUser)}
        />
      )}
      {confirmDeleteProject && (
        <ConfirmDialog
          title="Delete this project?"
          message={`"${confirmDeleteProject.name}" will be permanently deleted for its owner. This cannot be undone.`}
          confirmLabel="Delete project"
          onCancel={() => setConfirmDeleteProject(null)}
          onConfirm={() => void deleteProject(confirmDeleteProject)}
        />
      )}
    </div>
  );
}
