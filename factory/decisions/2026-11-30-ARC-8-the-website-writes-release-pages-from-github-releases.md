# 2026-11-30 · ARC-8 · The website's update manifest, install link and release notes are written at every deploy from the GitHub releases, and CI commits nothing to main

- Decided by: the ARC-8 coding agent, for pm to review in the PR
- Why: the GitHub releases already hold every signed file, its hash and its notes; the Pages workflow writes them into a copy of site/ (`scripts/release/site.mjs`) and runs again after every Alpha run, so no bot commit bypasses review and no push races a merge; the committed `site/updates/alpha.json` stays an empty template
- Instead of: the Alpha workflow committing the new version into site/ on main, which needs a push past branch rules and adds a commit to every merge
- Topics: website, releases, updates, ci
