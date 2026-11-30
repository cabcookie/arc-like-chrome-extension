# 2026-11-30 · ARC-2 · A change fragment is one Markdown file per PR, changes/ARC-<number>-<slug>.md, with a front matter type of added, changed, fixed, removed or security

- Decided by: the ARC-2 coding agent, for pm to review in the PR
- Why: one file per PR never conflicts with another PR; the ticket in the name leads back to the work; the types follow Keep a Changelog, so the alpha notes can group fragments by type without parsing prose; `changes/README.md` describes the format and `scripts/changes.mjs` checks it
- Instead of: one shared CHANGELOG.md that every PR edits, or fragments without a type, which release tooling cannot group
- Topics: releases, changes, factory
