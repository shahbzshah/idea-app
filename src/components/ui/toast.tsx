"use client";

import { useEffect, useState } from "react";

type ToastAction = { label: string; onClick: () => void };

type ToastItem = {
  id: number;
  message: string;
  kind: "info" | "success" | "error";
  action?: ToastAction;
};

let nextId = 1;
const listeners = new Set<(item: ToastItem) => void>();

/**
 * Show a small toast ("Link copied", "Saved", "Idea updated from your
 * chat"). No provider needed — the module holds the subscriber list and
 * <ToastViewport/> (rendered once in the root layout) displays them.
 *
 * Pass `action` for an undo affordance; those toasts stay up longer so the
 * button can be reached by keyboard.
 */
export function toast(
  message: string,
  kind: ToastItem["kind"] = "info",
  action?: ToastAction
) {
  const item = { id: nextId++, message, kind, action };
  listeners.forEach((fn) => fn(item));
}

export function ToastViewport() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const add = (item: ToastItem) => {
      setItems((prev) => [...prev.slice(-2), item]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== item.id));
      }, item.action ? 8000 : 3500);
    };
    listeners.add(add);
    return () => {
      listeners.delete(add);
    };
  }, []);
  // Always mounted: a live region must exist before the message arrives or
  // some screen readers won't announce the first toast.
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-[90] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4 sm:left-auto sm:right-4 sm:translate-x-0 sm:items-end sm:px-0"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-card-elevated px-4 py-2.5 text-sm text-foreground shadow-lg"
        >
          <span
            aria-hidden
            className={`material-symbols text-[18px] leading-none ${
              t.kind === "success"
                ? "text-score-high"
                : t.kind === "error"
                  ? "text-destructive"
                  : "text-primary"
            }`}
          >
            {t.kind === "success"
              ? "check_circle"
              : t.kind === "error"
                ? "error"
                : "info"}
          </span>
          <span className="min-w-0">{t.message}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.onClick();
                setItems((prev) => prev.filter((x) => x.id !== t.id));
              }}
              className="ml-1 shrink-0 rounded border border-border px-2 py-1 text-xs font-medium text-primary transition-colors hover:border-primary/50 hover:bg-primary/10"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
