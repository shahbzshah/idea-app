import { PHASE_PRODUCTION_SERVER } from "next/constants.js";

/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV === "development";
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            // Stitch exports are Tailwind CDN documents rendered in a
            // sandboxed iframe; the CDN script + Google Fonts must be
            // allowed or imported screens render unstyled. Everything
            // else stays same-origin.
            value: isDev
              ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://cdn.tailwindcss.com"
              : "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://cdn.tailwindcss.com",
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
