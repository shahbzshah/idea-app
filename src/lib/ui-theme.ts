export const UI_THEME_KEY = "ui-theme";

export type UiTheme = "smoke-volt" | "field-notes";

export const UI_THEMES: Array<{ id: UiTheme; label: string }> = [
  { id: "smoke-volt", label: "Smoke & Volt" },
  { id: "field-notes", label: "Field Notes" },
];

export function applyUiTheme(theme: UiTheme) {
  if (typeof document === "undefined") return;
  if (theme === "field-notes") {
    document.documentElement.setAttribute("data-theme", "field-notes");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function readUiTheme(): UiTheme {
  try {
    return localStorage.getItem(UI_THEME_KEY) === "field-notes"
      ? "field-notes"
      : "smoke-volt";
  } catch {
    return "smoke-volt";
  }
}