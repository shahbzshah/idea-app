# Hallmark design pilot (Stitch themes + lint)

**Last updated**: 2026-12-17

Pilot for sample-derived Stitch design directions, random + AI + memory selection, prompt guardrails, and deterministic Design Lint.

- **Flag:** `DESIGN_PILOT_MODE` env or Settings → Admin → System vault → Design pilot. Set to `pilot` (or `on`/`1`/`true`); empty/`legacy` keeps the old deterministic palette engine. Rollback is turning the flag off.
- **Themes:** `src/lib/design-themes.ts` holds 5 sample-derived material themes (Oscillate Lime, Obsidian Coral, Aubergine Amber, Cobalt Lime, Cool Mist Light). No default theme; tokens + material/layout/components/charts/avoid guidance + shared quality floor.
- **Selection:** `src/lib/design-selection.ts` deals 3 weighted random candidates from the theme pool (recent-used themes skipped when possible; likes boost, dislikes lower, capped), then AI picks only from those candidates using the idea + user memory. AI failure/invalid id falls back to the first random candidate (never a hardcoded default).
- **Storage:** `StitchPrompt.designThemeId/designThemeSnapshot/designDirectionReason/designDirectionSource`; `DesignThemeEvent` records `used`, `shuffled`, `liked`, `disliked` per user. Migration `20261217120000_design_pilot`.
- **Behavior:** first prompt generation chooses a theme; normal reload/regenerate reuses saved theme; Design page "Shuffle theme" deals new candidates + regenerates prompt; Like/Dislike buttons store memory; prompt includes exact theme tokens/hexes + Hallmark-inspired Floor/Reflex guardrails.
- **Design Lint:** `src/lib/design-lint.ts` + `GET /api/design/lint?projectId=`. Local deterministic checks on latest HTML batch: viewport/title, image alt, form labels, button names, focus-outline removal, reduced-motion, contrast, repeated tracked caps, gradient headline. Design page shows counts/score/findings; advisory only.
- **Tests:** `npm run test:design` (26 pure tests). Smoke test on prod port 3001 with mock OpenAI-compatible endpoint (`MEGAHAI_BASE_URL`) passed generation, stable theme, 3 candidates, p2 non-repeat, shuffle, feedback, lint, memory events.
- **Local gotcha:** the existing BYOK key in the local DB was encrypted under a different secret in this environment, so real AI smoke used env `MEGAHAI_API_KEY=local-mock-key` + `MEGAHAI_BASE_URL=http://127.0.0.1:4111/v1`; do not print keys.
- **Build gotcha:** do not run `next build` while `next dev` owns `.next`; stop the watchdog first. Full `npm run build` passed after stopping dev.
