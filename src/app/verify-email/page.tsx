"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePageTitle } from "@/lib/usePageTitle";

type State = "checking" | "ok" | "error" | "missing";

export default function VerifyEmailPage() {
  usePageTitle("Verify email");
  const [state, setState] = useState<State>("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token") ?? "";
    if (!token) {
      setState("missing");
      setMessage("No verification token was found in the link.");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.ok) {
          setState("ok");
          setMessage("Your email address is verified. AI features are now available.");
        } else {
          setState("error");
          setMessage(data.error ?? "This verification link is invalid or has expired.");
        }
      } catch {
        if (!cancelled) {
          setState("error");
          setMessage("Could not reach the server — try again.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-[440px] flex-col justify-center px-4 py-10">
      <div className="card-paper p-6 md:p-8">
        <p className="label-caps mb-2 text-primary">Email verification</p>
        <h1 className="font-serif text-2xl text-foreground">
          {state === "checking"
            ? "Verifying your email…"
            : state === "ok"
              ? "Email verified"
              : "Could not verify email"}
        </h1>
        {state !== "checking" && (
          <p
            role="status"
            className={`mt-3 text-sm ${state === "ok" ? "text-foreground/90" : "text-destructive"}`}
          >
            {message}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/" className="btn-primary inline-flex items-center rounded-md px-4 py-2 text-sm">
            Go to Ideas App
          </Link>
          {(state === "error" || state === "missing") && (
            <Link href="/login" className="text-sm text-muted-foreground underline hover:text-foreground">
              Sign in and resend
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
