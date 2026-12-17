"use client";

import { useEffect, useState } from "react";
import {
  applyUiTheme,
  readUiTheme,
  UI_THEME_KEY,
  UI_THEMES,
  type UiTheme,
} from "@/lib/ui-theme";

export default function ThemeSwitcher({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<UiTheme>("smoke-volt");

  useEffect(() => {
    const sync = () => setTheme(readUiTheme());
    sync();
    window.addEventListener("ui-theme-change", sync);
    return () => window.removeEventListener("ui-theme-change", sync);
  }, []);

  function onChange(next: UiTheme) {
    setTheme(next);
    applyUiTheme(next);
    try {
      localStorage.setItem(UI_THEME_KEY, next);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event("ui-theme-change"));
  }

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <span
        aria-hidden
        className="material-symbols pointer-events-none absolute left-2.5 text-[16px] leading-none text-muted-foreground"
      >
        palette
      </span>
      <select
        aria-label="Interface theme"
        title="Interface theme"
        value={theme}
        onChange={(e) => onChange(e.target.value as UiTheme)}
        className="h-9 cursor-pointer appearance-none rounded-lg border border-border bg-card pl-8 pr-8 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        {UI_THEMES.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden
        className="material-symbols pointer-events-none absolute right-2 text-[16px] leading-none text-muted-foreground"
      >
        expand_more
      </span>
    </div>
  );
}