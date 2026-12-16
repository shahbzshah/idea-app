import { PHASE_PRODUCTION_SERVER } from "next/constants.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Optional isolated output dir (handy when a dev server owns .next).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async redirects() {
    return [
      { source: "/account", destination: "/settings", permanent: false },
      { source: "/admin", destination: "/settings?tab=admin-overview", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // X-Frame-Options and the app Content-Security-Policy are set per
          // request in src/middleware.ts (nonce-based; /api/preview/[id] sets
          // its own policy and must be frameable by the app).
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
    ];
  },
};

/**
 * Fail fast when the production server starts without AUTH_SECRET.
 *
 * The app signs session JWTs and derives the encryption key for every stored
 * API key from this secret. Falling back to a database row would put that key
 * in plaintext next to the data it protects (security list A1), so the server
 * refuses to start instead. Only the server phase is checked; `next build`
 * still works without the secret.
 */
export default function config(phase) {
  if (phase === PHASE_PRODUCTION_SERVER && !process.env.AUTH_SECRET) {
    throw new Error(
      "AUTH_SECRET is not set. Set AUTH_SECRET in the environment before starting the production server (use the current APP_SECRET value so existing sessions and encrypted keys keep working, then delete the APP_SECRET row)."
    );
  }
  return nextConfig;
}
