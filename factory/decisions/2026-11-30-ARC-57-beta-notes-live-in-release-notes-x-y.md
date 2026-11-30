# 2026-11-30 · ARC-57 · A beta's curated notes are the file release-notes/X.Y.md on its tagged commit, one file per X.Y release

- Decided by: the ARC-57 coding agent, for pm to review in the PR
- Why: the notes travel with the release branch and are reviewed like code; one file per X.Y means a fix beta updates the notes in the same PR as the cherry-pick, and the Beta workflow publishes the file as it stands, stopping with a clear message when it is missing or empty
- Instead of: one file per beta tag, which repeats the release's notes in every file, or notes generated from the change fragments, which GENESIS.md rules out for beta
- Topics: releases, notes
