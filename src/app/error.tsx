"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Full messages can carry stack frames, SQL and provider text — log them for
  // the console, never render them to the user.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div
        role="alert"
        className="card-paper w-full max-w-md space-y-4 p-8 text-center"
      >
        <span
          aria-hidden
          className="material-symbols text-[40px] leading-none text-destructive"
        >
          error
        </span>
        <h1 className="font-serif text-xl font-semibold text-foreground">
          Something went wrong
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          This page couldn&apos;t finish loading. Your data is safe — try again,
          and if it keeps happening, contact support with the reference below.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button onClick={reset} className="btn-primary">
            Try again
          </button>
          <Link href="/" className="btn-secondary">
            Back to the dashboard
          </Link>
        </div>
        {error.digest && (
          <details className="mx-auto max-w-xs text-left">
            <summary className="cursor-pointer text-xs text-muted-foreground">
              Technical details
            </summary>
            <p className="mt-2 rounded border border-border bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">
              Reference: {error.digest}
            </p>
          </details>
        )}
      </div>
    </div>
  );
}
