"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import AppHeader from "./AppHeader";
import Footer from "./Footer";
import Onboarding from "./Onboarding";
import ShortcutProvider from "./ShortcutProvider";
import { ToastViewport } from "@/components/ui/toast";
import { isBareAuthPath } from "@/lib/chrome";

function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:border focus:border-border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
    >
      Skip to content
    </a>
  );
}

/**
 * Chooses the layout chrome for the current route:
 * - auth pages: bare shell — only the page content (auth card), no header,
 *   nav, footer, drawers, onboarding, shortcuts or toasts;
 * - public share pages: no AppHeader, keeps the simple footer;
 * - everything else: the full app shell.
 *
 * `initialPath` is computed server-side from the middleware x-pathname header
 * so the first HTML response on an auth route already has no chrome (no flash
 * before hydration). usePathname then keeps client-side navigation correct.
 */
export default function AppShell({
  initialPath = "",
  children,
}: {
  initialPath?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const path = pathname || initialPath;
  const bare = isBareAuthPath(path);

  if (bare) {
    return (
      <main
        id="main"
        tabIndex={-1}
        className="flex min-h-dvh flex-1 flex-col outline-none"
      >
        {children}
      </main>
    );
  }

  const share = path.startsWith("/share");

  if (share) {
    return (
      <>
        <SkipLink />
        <main
          id="main"
          tabIndex={-1}
          className="flex-1 outline-none lg:pb-24"
        >
          {children}
        </main>
        <Footer />
        <Onboarding />
        <ToastViewport />
        <ShortcutProvider />
      </>
    );
  }

  return (
    <>
      <SkipLink />
      <AppHeader>
        {/* lg:pb-24 clears the floating steps dock so the last row of a page
            stays reachable while the dock is showing. */}
        <main id="main" tabIndex={-1} className="flex-1 outline-none lg:pb-24">
          {children}
        </main>
        <Footer />
      </AppHeader>
      <Onboarding />
      <ToastViewport />
      <ShortcutProvider />
    </>
  );
}
