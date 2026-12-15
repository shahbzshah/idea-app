"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { usePageTitle } from "@/lib/usePageTitle";
import ConfirmDialog from "@/components/ConfirmDialog";
import ChangePasswordCard from "@/components/ChangePasswordCard";
import { Card, LoadingState } from "@/components/ui";

type AiConfig = {
  provider: "megahai" | "openai";
  baseUrl: string;
  model: string;
  hasKey: boolean;
  updatedAt: string | null;
};

export default function AccountPage() {
  usePageTitle("My AI");
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<"megahai" | "openai">("megahai");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string; models?: string[] } | null>(null);
  // Stitch hand connection (separate from the AI provider above).
  const [stitchSource, setStitchSource] = useState<"yours" | "shared" | null>(null);
  const [stitchKeyInput, setStitchKeyInput] = useState("");
  const [stitchBusy, setStitchBusy] = useState(false);
  const [stitchNotice, setStitchNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  // Email verification state (AI routes return 403 until verified).
  const [emailVerified, setEmailVerified] = useState<boolean | null>(null);
  const [accountIdentity, setAccountIdentity] = useState<{
    email?: string | null;
    name?: string | null;
  } | null>(null);
  const [verifySending, setVerifySending] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [verifyLink, setVerifyLink] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const meRes = await apiFetch("/api/auth/me", undefined, { redirectOn401: false }).catch(() => null);
        if (meRes?.ok) {
          const meJson = (await meRes.json().catch(() => ({}))) as {
            user?: { email?: string; name?: string | null; emailVerified?: boolean } | null;
          };
          if (meJson.user) {
            setEmailVerified(!!meJson.user.emailVerified);
            setAccountIdentity({ email: meJson.user.email, name: meJson.user.name });
          }
        }
        const res = await apiFetch("/api/me/ai-config");
        if (res.status === 401) return;
        const json = (await res.json().catch(() => ({}))) as { config?: AiConfig };
        if (res.ok && json.config) {
          setProvider(json.config.provider);
          setBaseUrl(json.config.baseUrl || "");
          setModel(json.config.model || "");
          setHasKey(json.config.hasKey);
        }
      } catch {
        setNotice({ kind: "error", text: "Could not load your AI settings." });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function resendVerification() {
    setVerifySending(true);
    setVerifyNotice(null);
    setVerifyLink(null);
    try {
      const res = await apiFetch("/api/auth/verify-email/send", { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        sent?: boolean;
        alreadyVerified?: boolean;
        devVerifyUrl?: string;
      };
      if (json.alreadyVerified) {
        setEmailVerified(true);
        setVerifyNotice("Your email is already verified.");
        return;
      }
      if (json.devVerifyUrl) {
        setVerifyLink(json.devVerifyUrl);
        setVerifyNotice(
          json.sent
            ? "Verification email sent — check your inbox."
            : (json.error || "Email could not be sent.") +
                " Local fallback: use the verification link below."
        );
        return;
      }
      if (!res.ok || !json.sent) {
        throw new Error(json.error || "Could not send the verification email.");
      }
      setVerifyNotice("Verification email sent — check your inbox.");
    } catch (err) {
      setVerifyNotice(err instanceof Error ? err.message : "Could not send the verification email.");
    } finally {
      setVerifySending(false);
    }
  }

  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiFetch("/api/me/ai-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, baseUrl, model, apiKey: apiKey || undefined }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        config?: AiConfig;
      };
      if (!res.ok) throw new Error(json.error || "Could not save.");
      if (json.config) {
        setProvider(json.config.provider);
        setHasKey(json.config.hasKey);
        setBaseUrl(json.config.baseUrl || "");
        setModel(json.config.model || "");
      }
      setApiKey("");
      setNotice({
        kind: "ok",
        text:
          provider === "openai"
            ? "Saved. AI calls now run on your own endpoint and key."
            : "Saved. AI calls now run on the shared app key.",
      });
    } catch (err) {
      setNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not save. Try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function removeConfig() {
    setConfirmRemove(false);
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiFetch("/api/me/ai-config", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not remove the configuration.");
      setProvider("megahai");
      setBaseUrl("");
      setModel("");
      setApiKey("");
      setHasKey(false);
      setTestResult(null);
      setNotice({ kind: "ok", text: "Removed. AI calls now run on the shared app key." });
    } catch {
      setNotice({ kind: "error", text: "Could not remove the configuration. Try again." });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/me/stitch-config");
        if (res.status === 401) return;
        const json = (await res.json().catch(() => ({}))) as {
          stitch?: { connected: boolean; source: "yours" | "shared" | null };
        };
        if (res.ok && json.stitch?.connected) setStitchSource(json.stitch.source);
      } catch {
        /* status only — the form still works */
      }
    })();
  }, []);

  async function saveStitchKey() {
    const key = stitchKeyInput.trim();
    if (!key || stitchBusy) return;
    setStitchBusy(true);
    setStitchNotice(null);
    try {
      const res = await apiFetch("/api/me/stitch-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: key }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Stitch rejected that key.");
      setStitchKeyInput("");
      setStitchSource("yours");
      setStitchNotice({ kind: "ok", text: "Stitch connected. “Send to Stitch (auto)” on the Design page will generate and import automatically." });
    } catch (err) {
      setStitchNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not connect Stitch." });
    } finally {
      setStitchBusy(false);
    }
  }

  async function removeStitchKey() {
    setStitchBusy(true);
    setStitchNotice(null);
    try {
      const res = await apiFetch("/api/me/stitch-config", { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as {
        stitch?: { connected: boolean; source: "yours" | "shared" | null };
      };
      if (!res.ok) throw new Error("Could not remove the Stitch key.");
      setStitchSource(json.stitch?.source ?? null);
      setStitchNotice({ kind: "ok", text: "Your Stitch key was removed." });
    } catch {
      setStitchNotice({ kind: "error", text: "Could not remove the Stitch key." });
    } finally {
      setStitchBusy(false);
    }
  }

  async function test() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await apiFetch("/api/me/ai-config/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl, apiKey: apiKey || undefined }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        models?: string[];
      };
      if (json.ok) {
        setTestResult({
          ok: true,
          text: `Connected. ${json.models?.length ?? 0} models available — pick one below or type its name.`,
          models: json.models,
        });
      } else {
        setTestResult({ ok: false, text: json.error || "Connection failed." });
      }
    } catch {
      setTestResult({ ok: false, text: "Connection test failed. Check your connection and try again." });
    } finally {
      setTesting(false);
    }
  }

  const providerBtn = (value: "megahai" | "openai", title: string, sub: string) => (
    <button
      type="button"
      onClick={() => setProvider(value)}
      aria-pressed={provider === value}
      className={`rounded-lg border px-4 py-3 text-left transition-colors ${
        provider === value
          ? "border-primary bg-primary/10 text-foreground"
          : "border-border bg-background text-muted-foreground hover:text-foreground"
      }`}
    >
      <span className="block text-sm font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs">{sub}</span>
    </button>
  );

  if (loading) {
    return (
      <div className="w-full max-w-[720px] px-4 py-6 md:px-6 md:py-8">
        <LoadingState label="Loading your AI settings…" />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[720px] px-4 py-6 md:px-6 md:py-8">
      <div className="mb-6">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-foreground">My AI</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Use the shared MegahAI app key, or bring your own OpenAI-compatible endpoint and key.
          Your key is stored encrypted and never shown again.
        </p>
      </div>

      {emailVerified === false && (
        <div className="mb-4 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <p className="text-foreground">
            Verify your email address to use AI features. Check your inbox for the verification link.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={resendVerification}
              disabled={verifySending}
              className="btn-ghost px-3 py-1.5 text-sm"
            >
              {verifySending ? "Sending…" : "Resend verification email"}
            </button>
            {verifyNotice && (
              <span className="text-muted-foreground">
                {verifyNotice}
                {verifyLink && (
                  <>
                    {" "}
                    <a
                      href={verifyLink}
                      className="font-medium text-primary underline hover:text-primary-hover"
                    >
                      Open verification link
                    </a>
                  </>
                )}
              </span>
            )}
          </div>
        </div>
      )}

      {notice && (
        <p
          role={notice.kind === "error" ? "alert" : "status"}
          className={`mb-4 rounded-md border px-4 py-3 text-sm ${
            notice.kind === "error"
              ? "border-score-low/30 bg-score-low/10 text-score-low"
              : "border-score-high/30 bg-score-high/10 text-score-high"
          }`}
        >
          {notice.text}
        </p>
      )}

      <Card className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="group" aria-label="AI provider">
          {providerBtn("megahai", "Shared app key (MegahAI)", "Default. Counts toward the daily AI cap.")}
          {providerBtn("openai", "OpenAI-compatible (own key)", "Your endpoint, your bill, no shared cap.")}
        </div>

        {provider === "openai" && (
          <>
            <label className="flex flex-col gap-1.5">
              <span className="label-caps text-muted-foreground">Base URL</span>
              <input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.openai.com/v1"
                inputMode="url"
                className="input-paper"
              />
              <span className="text-xs text-muted-foreground">
                The /v1 endpoint of any OpenAI-compatible provider (OpenAI, OpenRouter, Groq, local LM Studio…).
              </span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label-caps text-muted-foreground">API key</span>
              <input
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={hasKey ? "Saved — paste a new key to replace it" : "sk-…"}
                className="input-paper"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="label-caps text-muted-foreground">Model</span>
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="input-paper"
              />
              <span className="text-xs text-muted-foreground">
                Use Test connection to list the models your endpoint offers. Vision calls (uploads) use this model too — pick a vision-capable one.
              </span>
            </label>

            {testResult && (
              <div
                role={testResult.ok ? "status" : "alert"}
                className={`rounded-md border px-3 py-2.5 text-sm ${
                  testResult.ok
                    ? "border-score-high/30 bg-score-high/10 text-score-high"
                    : "border-score-low/30 bg-score-low/10 text-score-low"
                }`}
              >
                <p>{testResult.text}</p>
                {testResult.ok && testResult.models && testResult.models.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {testResult.models.slice(0, 12).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModel(m)}
                        className="rounded-full border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-foreground transition-colors hover:border-primary/60"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void test()} disabled={testing} className="btn-secondary">
                {testing ? "Testing…" : "Test connection"}
              </button>
              {hasKey && (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  disabled={saving}
                  className="btn-ghost text-score-low"
                >
                  Remove my key
                </button>
              )}
            </div>
          </>
        )}

        <div>
          <button type="button" onClick={() => void save()} disabled={saving} className="btn-primary min-h-[44px]">
            {saving ? "Saving…" : "Save AI settings"}
          </button>
        </div>
      </Card>

      <Card className="mt-4 flex flex-col gap-4">
        <div>
          <h2 className="font-serif text-xl font-medium text-foreground">Stitch auto-generation</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The “Send to Stitch (auto)” hand generates your design via Google&apos;s
            Stitch API and imports the screens into your project.{" "}
            {stitchSource === "yours"
              ? "Connected with your own Stitch API key."
              : stitchSource === "shared"
                ? "Connected with the shared app key."
                : "Not connected yet — add your key below."}
          </p>
        </div>
        {stitchNotice && (
          <p
            role={stitchNotice.kind === "error" ? "alert" : "status"}
            className={`rounded-md border px-4 py-3 text-sm ${
              stitchNotice.kind === "error"
                ? "border-score-low/30 bg-score-low/10 text-score-low"
                : "border-score-high/30 bg-score-high/10 text-score-high"
            }`}
          >
            {stitchNotice.text}
          </p>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="label-caps text-muted-foreground">Your Stitch API key</span>
          <input
            type="password"
            autoComplete="off"
            value={stitchKeyInput}
            onChange={(e) => setStitchKeyInput(e.target.value)}
            placeholder={stitchSource === "yours" ? "Saved — paste a new key to replace it" : "AIza…"}
            className="input-paper"
          />
          <span className="text-xs text-muted-foreground">
            Create one in{" "}
            <a
              href="https://stitch.withgoogle.com/settings"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary hover:text-primary-hover"
            >
              Stitch Settings → API keys
            </a>
            . Stored encrypted, never shown again.
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void saveStitchKey()} disabled={stitchBusy || !stitchKeyInput.trim()} className="btn-primary">
            {stitchBusy ? "Connecting…" : "Connect Stitch"}
          </button>
          {stitchSource === "yours" && (
            <button type="button" onClick={() => void removeStitchKey()} disabled={stitchBusy} className="btn-ghost text-score-low">
              Remove my key
            </button>
          )}
        </div>
      </Card>

      <ChangePasswordCard identity={accountIdentity} />

      {confirmRemove && (
        <ConfirmDialog
          title="Remove your AI key?"
          message="Your OpenAI-compatible endpoint and key will be deleted. AI calls will fall back to the shared app key."
          confirmLabel="Remove key"
          onCancel={() => setConfirmRemove(false)}
          onConfirm={() => void removeConfig()}
        />
      )}
    </div>
  );
}
