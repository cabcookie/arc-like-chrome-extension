# 2026-11-30 · ARC-2 · A PR changes the product when it touches src/, public/ or wxt.config.ts, and only then needs a change fragment

- Decided by: the ARC-2 coding agent, for pm to review in the PR
- Why: these are the extension's source, its static files and its manifest, the only paths that change what a user installs; tests, scripts, factory files, the website and dependency bumps alone do not
- Instead of: every PR adds a fragment, which fills the release notes with tooling changes users never see
- Topics: releases, changes, ci
