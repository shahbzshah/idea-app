"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import AppHeader from "./AppHeader";

/**
 * Renders the app chrome (left navigation sidebar + top bar + steps dock,
 * owned by AppHeader) around the page content. Public share pages render
 * without app chrome.
 */
export default function HeaderSwitch({ children }: { children?: ReactNode }) {
  const pathname = usePathname();
  // Public share pages render without auth and without the app chrome.
  if (pathname.startsWith("/share")) return <>{children}</>;
  return <AppHeader>{children}</AppHeader>;
}
