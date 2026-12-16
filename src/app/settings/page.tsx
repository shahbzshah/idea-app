"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiFetch, readJson } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";
import { LoadingState } from "@/components/ui";
import PersonalSettings from "@/components/settings/PersonalSettings";
import AdminSettings from "@/components/settings/AdminSettings";

const PERSONAL_TABS = [
  { id: "profile", label: "Profile", icon: "person" },
  { id: "security", label: "Security", icon: "lock" },
  { id: "ai", label: "AI", icon: "smart_toy" },
  { id: "integrations", label: "Integrations", icon: "extension" },
  { id: "preferences", label: "Preferences", icon: "tune" },
  { id: "data", label: "Data & privacy", icon: "shield" },
] as const;

const ADMIN_TABS = [
  { id: "admin-overview", label: "Overview", icon: "dashboard" },
  { id: "admin-users", label: "Users", icon: "group" },
  { id: "admin-maintenance", label: "Projects", icon: "folder" },
  { id: "admin-system", label: "System vault", icon: "key" },
  { id: "admin-diagnostics", label: "Diagnostics", icon: "stethoscope" },
] as const;

export default function SettingsPage() {
  usePageTitle("Settings");
  const router = useRouter();
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab") ?? "profile";
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/me/profile");
        if (res.status === 401) return;
        const data = (await readJson(res)) as { profile?: { isAdmin?: boolean } } | null;
        setIsAdmin(!!data?.profile?.isAdmin);
      } catch {
        setIsAdmin(false);
      }
    })();
  }, []);

  const isAdminTab = requested.startsWith("admin-");
  const validPersonal = PERSONAL_TABS.some((t) => t.id === requested);
  const validAdmin = ADMIN_TABS.some((t) => t.id === requested);
  const activeTab: string =
    isAdminTab && isAdmin
      ? validAdmin
        ? requested
        : "admin-overview"
      : validPersonal
        ? requested
        : isAdminTab && isAdmin === false
          ? "profile"
          : "profile";

  useEffect(() => {
    if (isAdmin === false && isAdminTab) setForbidden(true);
    else setForbidden(false);
  }, [isAdmin, isAdminTab]);

  function go(tab: string) {
    router.replace(`/settings?tab=${tab}`, { scroll: false });
  }

  if (isAdmin === null) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-6 md:px-6 md:py-8">
        <LoadingState label="Loading settings..." />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-6 md:px-6 md:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="label-caps text-primary">Account &amp; workspace</p>
          <h1 className="mt-1 font-serif text-3xl font-normal tracking-tight text-foreground md:text-4xl">
            Settings
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Manage your profile, security, AI keys, integrations, preferences, data, and — for admins — workspace controls.
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="btn-secondary inline-flex min-h-[40px] items-center gap-1.5"
        >
          <span className="material-symbols text-[18px] leading-none" aria-hidden>close</span>
          Back to app
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside aria-label="Settings sections" className="h-fit rounded-lg border border-border bg-card p-2">
          <p className="label-caps px-2.5 pb-1.5 pt-1 text-muted-foreground">Personal</p>
          <nav className="flex flex-col gap-0.5">
            {PERSONAL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => go(t.id)}
                aria-current={activeTab === t.id ? "page" : undefined}
                className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                  activeTab === t.id
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span aria-hidden className="material-symbols text-[18px] leading-none">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </nav>
          {isAdmin && (
            <>
              <p className="label-caps px-2.5 pb-1.5 pt-4 text-muted-foreground">Admin</p>
              <nav className="flex flex-col gap-0.5">
                {ADMIN_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => go(t.id)}
                    aria-current={activeTab === t.id ? "page" : undefined}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${
                      activeTab === t.id
                        ? "bg-primary font-semibold text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <span aria-hidden className="material-symbols text-[18px] leading-none">{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </nav>
            </>
          )}
        </aside>

        <main className="min-w-0">
          {forbidden && (
            <p role="alert" className="mb-4 rounded-md border border-score-medium/30 bg-score-medium/10 px-4 py-3 text-sm text-score-medium">
              Admin access required for that section. Showing your Profile instead.
            </p>
          )}
          {activeTab.startsWith("admin-") ? (
            <AdminSettings tab={activeTab} />
          ) : (
            <PersonalSettings tab={activeTab} />
          )}
        </main>
      </div>
    </div>
  );
}
