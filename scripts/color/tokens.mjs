/**
 * The token model.
 *
 * The old Palette had six roles (background, surface, primary, secondary,
 * accent, ink). Six is not enough to specify a UI: the thing that generates
 * screens has to invent on-primary, muted text and hairline colours, and
 * that invention is where most "ugly" comes from. These sixteen are the
 * minimum a component library actually consumes.
 *
 * @typedef {"dark"|"light"} Mode
 * @typedef {"analogous"|"complementary"|"split"|"triadic"} Scheme
 *
 * @typedef {Object} ColorTokens
 * @property {string} bg          page canvas
 * @property {string} surface     card / row surface
 * @property {string} surface2    raised surface, hover, input fill
 * @property {string} border      hairline between surfaces
 * @property {string} ink         primary text
 * @property {string} inkMuted    secondary text
 * @property {string} inkSubtle   metadata, placeholders
 * @property {string} primary     brand fill / primary action
 * @property {string} onPrimary   text and icons on `primary`
 * @property {string} secondary   supporting action
 * @property {string} onSecondary text and icons on `secondary`
 * @property {string} accent      highlight, chart stroke, live indicator
 * @property {string} success
 * @property {string} warning
 * @property {string} danger
 * @property {string} focusRing
 *
 * @typedef {Object} PaletteV2
 * @property {string} id
 * @property {string} name
 * @property {Mode} mode
 * @property {Scheme} scheme
 * @property {number} baseHue
 * @property {string} seed
 * @property {number} score       0..100, filled by the scorer
 * @property {ColorTokens} tokens
 */

export const TOKEN_KEYS = /** @type {const} */ ([
  "bg",
  "surface",
  "surface2",
  "border",
  "ink",
  "inkMuted",
  "inkSubtle",
  "primary",
  "onPrimary",
  "secondary",
  "onSecondary",
  "accent",
  "success",
  "warning",
  "danger",
  "focusRing",
]);

/**
 * The six-field shape the app stores today, so the engine can be wired in
 * later without touching StitchPrompt or the docs pipeline.
 *
 * @param {PaletteV2} p
 */
export function toLegacyPalette(p) {
  return {
    id: p.id,
    name: p.name,
    mode: p.mode,
    background: p.tokens.bg,
    surface: p.tokens.surface,
    primary: p.tokens.primary,
    secondary: p.tokens.secondary,
    accent: p.tokens.accent,
    ink: p.tokens.ink,
    fits: [],
  };
}

/**
 * One-line description in the same format the app already stores in
 * StitchPrompt.colorScheme.
 *
 * @param {PaletteV2} p
 */
export function describePalette(p) {
  const t = p.tokens;
  return (
    `${p.name} (${p.mode}) — background ${t.bg}, surface ${t.surface}, ` +
    `primary ${t.primary}, secondary ${t.secondary}, accent ${t.accent}, ` +
    `text ${t.ink}, muted ${t.inkMuted}, border ${t.border}`
  );
}

/** Every token is a well-formed six-digit hex. */
export function isComplete(tokens) {
  return TOKEN_KEYS.every((k) => typeof tokens[k] === "string" && /^#[0-9a-f]{6}$/i.test(tokens[k]));
}
