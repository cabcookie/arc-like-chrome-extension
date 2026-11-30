# 2026-11-30 · ARC-1 · The source tree splits into src/entrypoints, src/core and src/adapters, and only src/adapters may call browser APIs

- Decided by: coding agent on ARC-1
- Why: it mirrors GENESIS.md's architecture: `src/entrypoints/` holds WXT's entry points (the background script and the Svelte sidebar in `sidepanel/`), `src/core/` the browser-agnostic core and the `BrowserAdapter` interface in `adapter.ts`, `src/adapters/<browser>/` one adapter per browser; ESLint refuses `browser.*`, `chrome.*` and imports of `wxt/browser` everywhere else, and WXT's auto-imports are off so every use is visible to that rule; tests live in `tests/`, mirroring `src/`
- Instead of: WXT's default layout with auto-imports, where `browser` is usable in any file without an import
- Topics: architecture, layout, adapter, lint
