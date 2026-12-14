/**
 * App-facing wrapper around the palette engine in `scripts/color/`.
 *
 * The engine lives there because it runs without a build step (Node ESM) and
 * is tested by `npm run test:color`. This module is the only place the app
 * touches it, so the surface stays small:
 *
 *   pickPaletteEngine(input) -> legacy Palette (unchanged shape) + 16 tokens
 *
 * Deterministic: the seed is the project id, so a project always gets the same
 * palette. That matters because the palette is baked into the Stitch prompt
 * and into stored `StitchPrompt.colorScheme` strings.
 *
 * Anchors are a statically imported snapshot (`color-anchors.json`, generated
 * from the ui-ux-pro-max catalogue). No filesystem, no Python at runtime; if
 * the snapshot is missing the engine falls back to free-form generation, and
 * if that throws we keep the old library so Design never breaks.
 */

import anchors from "./color-anchors.json";
import { bestPalettes } from "../../scripts/color/index.mjs";
import { toLegacyPalette } from "../../scripts/color/tokens.mjs";
import { describePalette as describeLegacy, pickPalette as pickLegacy } from "./palettes";
import type { Palette, PaletteInput } from "./palettes";

type AnchorSnapshot = { rows?: Array<Record<string, unknown>> };
const ANCHOR_ROWS = ((anchors as AnchorSnapshot).rows ?? []) as Array<Record<string, unknown>>;

export type EngineResult = {
  /** Six-field shape the app stores and renders. */
  palette: Palette;
  /** Full 16-token set (bg, surface2, onPrimary, muted, border, …). */
  tokens: Record<string, string>;
  /** 0–100 from the calibrated rubric. */
  score: number;
  /** Catalogue palette this was derived from, when one matched. */
  anchor: string | null;
  issues: string[];
  /** True when the engine could not run and the old library answered. */
  fallback: boolean;
};

/**
 * Pick the palette for a project.
 *
 * @param input same shape the old pickPalette took
 */
export function pickPaletteEngine(input: PaletteInput): EngineResult {
  const text = `${input.title} ${input.pitch} ${input.features.join(" ")}`.trim();

  try {
    const shortlist = bestPalettes(
      {
        seed: input.projectId,
        category: text,
        title: input.title,
        pitch: input.pitch,
        features: input.features,
        anchorRows: ANCHOR_ROWS,
      },
      { n: 160, top: 1 }
    );

    const best = shortlist[0];
    if (best) {
      const legacy = toLegacyPalette(best) as Palette;
      return {
        palette: { ...legacy, fits: [] },
        tokens: best.tokens as Record<string, string>,
        score: best.score as number,
        anchor: (best.variantOf as string | undefined) ?? null,
        issues: (best.issues as string[] | undefined) ?? [],
        fallback: false,
      };
    }
  } catch (err) {
    // Never let a colour problem break Design.
    console.error("[palette-engine] falling back to the static library:", err);
  }

  const fallback = pickLegacy(input);
  return {
    palette: fallback,
    tokens: {},
    score: 0,
    anchor: null,
    issues: [],
    fallback: true,
  };
}

/**
 * Prompt line for the Stitch hand-off.
 *
 * The old line named six roles; the engine produces sixteen, and the extra
 * ones (on-primary, muted, border, surface-2) are exactly what a UI generator
 * otherwise invents. Falls back to the old sentence when there are no tokens.
 */
export function describePaletteEngine(result: EngineResult): string {
  const t = result.tokens;
  if (!t.primary) return describeLegacy(result.palette);

  return (
    `${result.palette.name} (${result.palette.mode}) — ` +
    `background ${t.bg}, surface ${t.surface}, raised ${t.surface2}, ` +
    `border ${t.border}, text ${t.ink}, muted text ${t.inkMuted}, subtle ${t.inkSubtle}, ` +
    `primary ${t.primary} (text on it ${t.onPrimary}), ` +
    `secondary ${t.secondary} (text on it ${t.onSecondary}), accent ${t.accent}, ` +
    `success ${t.success}, warning ${t.warning}, danger ${t.danger}, focus ${t.focusRing}`
  );
}
