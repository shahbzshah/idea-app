"use client";

import type { ReactNode } from "react";
import SectionLabel from "./section-label";

export type CardProps = {
  /** Small-caps mono header label rendered above the body. */
  label?: ReactNode;
  /** Right-aligned header actions (buttons, pills). */
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
};

/**
 * Design-system card: card surface, hairline border, 8px radius and the
 * shared `.card-pad` interior (16px, 20px from sm up). Every card in the app
 * uses the same interior so padding cannot drift page by page.
 */
export default function Card({ label, actions, className = "", children }: CardProps) {
  return (
    <section className={`card-paper card-pad ${className}`}>
      {(label || actions) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          {label ? <SectionLabel>{label}</SectionLabel> : <span />}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}
