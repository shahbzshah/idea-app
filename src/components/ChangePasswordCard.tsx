"use client";

import { useState } from "react";
import { apiFetch, readJson } from "@/lib/api";
import { validatePassword } from "@/lib/password-policy";
import { Card } from "@/components/ui";

export default function ChangePasswordCard({
  identity,
}: {
  identity?: { email?: string | null; name?: string | null } | null;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    if (!currentPassword) {
      setStatus({ kind: "error", text: "Enter your current password." });
      return;
    }
    if (newPassword !== confirm) {
      setStatus({ kind: "error", text: "New passwords don't match." });
      return;
    }
    const policyError = validatePassword(newPassword, identity);
    if (policyError) {
      setStatus({ kind: "error", text: policyError });
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await readJson(res)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setStatus({ kind: "error", text: data?.error || "Could not change password." });
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setStatus({ kind: "ok", text: "Password changed." });
    } catch {
      setStatus({ kind: "error", text: "Could not change password - try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mt-4 flex flex-col gap-4">
      <div>
        <h2 className="font-serif text-xl font-medium text-foreground">Change password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep it private: the new password cannot be your email, email username, or name.
        </p>
      </div>
      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-score-low/30 bg-score-low/10 text-score-low"
              : "border-score-high/30 bg-score-high/10 text-score-high"
          }`}
        >
          {status.text}
        </p>
      )}
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="label-caps text-muted-foreground">Current password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="input-paper min-h-[44px]"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-caps text-muted-foreground">New password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="input-paper min-h-[44px]"
            placeholder="At least 10 characters"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="label-caps text-muted-foreground">Confirm new password</span>
          <input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="input-paper min-h-[44px]"
          />
        </label>
        <div>
          <button type="submit" disabled={busy} className="btn-primary min-h-[44px]">
            {busy ? "Saving..." : "Change password"}
          </button>
        </div>
      </form>
    </Card>
  );
}
