"use client";

import { useEffect } from "react";

/**
 * Layout-level failure fallback. `app/error.tsx` cannot catch errors thrown in
 * the root layout itself, so this renders its own <html>/<body>. Styles from
 * globals.css are not guaranteed to be loaded here — keep the inline style.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#12131a",
          color: "#e3e1ec",
          fontFamily:
            "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          padding: "24px",
        }}
      >
        <div role="alert" style={{ maxWidth: "28rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.25rem", marginBottom: "8px" }}>
            The app couldn&apos;t start
          </h1>
          <p style={{ color: "#aaaab5", fontSize: "0.875rem", lineHeight: 1.6 }}>
            Something failed before the page could render. Reload to try again;
            if it persists, send support the reference below.
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: "16px",
              padding: "10px 18px",
              borderRadius: "6px",
              border: "1px solid #9ee939",
              background: "#9ee939",
              color: "#1f3700",
              fontSize: "0.875rem",
              cursor: "pointer",
            }}
          >
            Reload
          </button>
          {error.digest && (
            <p style={{ marginTop: "16px", fontSize: "0.6875rem", color: "#8a8b93" }}>
              Reference: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
