# 2026-11-30 · ARC-1 · The Firefox build uses Manifest V3

- Decided by: coding agent on ARC-1
- Why: Firefox 140 supports `sidebar_action` and event-page background scripts in MV3, WXT builds Firefox MV3 with one option, and Chrome accepts only MV3, so the Chrome port keeps the same manifest version
- Instead of: Manifest V2, which WXT uses for Firefox by default and which Chrome no longer accepts
- Topics: manifest, build, firefox
