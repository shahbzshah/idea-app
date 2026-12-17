/**
 * Auto-hide preferences for the app chrome bars (left nav, top bar,
 * steps dock). A bar is "pinned" when its auto-hide is disabled and it
 * stays always visible. Preferences live in localStorage on this device;
 * changing one dispatches CHROME_PREFS_EVENT so AppHeader applies it
 * immediately without a reload.
 */
export const CHROME_PIN_KEYS = {
  nav: "ideas-nav-pinned",
  header: "ideas-header-pinned",
  dock: "ideas-steps-dock-pinned",
} as const;

export type ChromeBar = keyof typeof CHROME_PIN_KEYS;

export const CHROME_PREFS_EVENT = "ideas-chrome-prefs";

export function readChromePins(): Record<ChromeBar, boolean> {
  const pins: Record<ChromeBar, boolean> = { nav: false, header: false, dock: false };
  try {
    (Object.keys(CHROME_PIN_KEYS) as ChromeBar[]).forEach((bar) => {
      pins[bar] = localStorage.getItem(CHROME_PIN_KEYS[bar]) === "1";
    });
  } catch {
    /* storage unavailable — defaults (auto-hide on) apply */
  }
  return pins;
}

export function setChromePinned(bar: ChromeBar, pinned: boolean) {
  try {
    localStorage.setItem(CHROME_PIN_KEYS[bar], pinned ? "1" : "0");
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(CHROME_PREFS_EVENT));
}
