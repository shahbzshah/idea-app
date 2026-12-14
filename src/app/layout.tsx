import type { Metadata } from "next";
import { headers } from "next/headers";
import { Instrument_Sans, Spline_Sans_Mono } from "next/font/google";
import HeaderSwitch from "@/components/HeaderSwitch";
import Footer from "@/components/Footer";
import Onboarding from "@/components/Onboarding";
import ShortcutProvider from "@/components/ShortcutProvider";
import { ToastViewport } from "@/components/ui/toast";
import "./globals.css";

const noFlashScript = `(function(){try{if(localStorage.getItem('theme')==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})()`;

/**
 * Browser-extension noise filter.
 *
 * "Could not establish connection. Receiving end does not exist." is thrown by
 * an extension's injected script when its content script messages a background
 * worker that is not running. Nothing in this app calls chrome.runtime (grep
 * src for sendMessage — there is none), so the error cannot originate here,
 * but it lands in the page's console and looks like an app failure.
 *
 * This suppresses only that exact message. Delete this script if you would
 * rather see every extension error.
 */
const extNoiseScript = `(function(){window.addEventListener('unhandledrejection',function(e){try{var r=e.reason;var m=String((r&&(r.message||r))||'');if(m.indexOf('Receiving end does not exist')!==-1){e.preventDefault()}}catch(_){}})})();`;

/**
 * One UI family. Headings get hierarchy from size, weight and tracking —
 * not from a second typeface — so there is no separate display face.
 * `--font-serif` is a legacy variable name that now points at the same
 * Instrument Sans stack (see globals.css `@theme inline`).
 */
const sans = Instrument_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = Spline_Sans_Mono({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ideas App — Idea to App Pipeline",
  description:
    "Generate app ideas with AI + trends, create Stitch prompts, and export full documentation for AI coding tools.",
  icons: { icon: "/icon.svg" },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Per-request CSP nonce set in middleware (see src/middleware.ts). Next.js
  // adds it to framework scripts automatically; our inline scripts need it
  // explicitly so script-src can drop 'unsafe-inline'.
  const nonce = headers().get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="preload"
          href="/fonts/material-symbols-outlined.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: noFlashScript }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: extNoiseScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
        >
          Skip to content
        </a>
        <HeaderSwitch>
          {/* lg:pb-24 clears the floating steps dock so the last row of a
              page stays reachable while the dock is showing. */}
          <main id="main" tabIndex={-1} className="flex-1 outline-none lg:pb-24">
            {children}
          </main>
          <Footer />
        </HeaderSwitch>
        <Onboarding />
        <ToastViewport />
        <ShortcutProvider />
      </body>
    </html>
  );
}
