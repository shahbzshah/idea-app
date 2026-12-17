# Features folder

**Last updated**: 2026-12-17

Reference material for design work lives in `features/`; the main project `.gitignore` ignores it, so do not commit or delete it as part of app changes.

- `features/` is a nested git clone of `https://github.com/VoltAgent/awesome-design-md.git` (its own `.git` and remote).
- `features/design-md/` contains 134 brand entries, each with a `DESIGN.md` plus most with a `README.md` (for example `linear.app`, `airbnb`, `stripe`, `claude`, `vercel`, `figma`). These are reference design systems for UI/layout work.
- `features/engine/` exists but is currently empty.
- `features/README.md` is the awesome-design-md overview; `features/LICENSE` and `CONTRIBUTING.md` belong to that nested repo.
- Main project ignores `features/` via `.gitignore` (`features/`). It is local reference material, not part of the deployed app.
- When asked to use a design reference from `features/design-md/<brand>/DESIGN.md`, read that file directly; keep app changes inside `src/` and do not copy unrelated brand assets unless needed.
