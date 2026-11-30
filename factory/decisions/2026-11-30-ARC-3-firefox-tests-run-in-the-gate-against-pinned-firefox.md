# 2026-11-30 · ARC-3 · The Firefox tests run in pnpm gates against a pinned Firefox release, and in a CI job of their own against a pinned Firefox ESR 140

- Decided by: the ARC-3 coding agent, for pm to review in the PR
- Why: the suite takes about ten seconds, well under the two minutes that would justify a separate job, so every PR runs it as part of the gate; CI installs exact versions from Mozilla (`FIREFOX_RELEASE`, `FIREFOX_ESR` at the top of `.github/workflows/ci.yml`), so a new Firefox reaches the tests through a reviewed PR, as a dependency bump does; ESR 140 is the oldest Firefox GENESIS.md supports
- Instead of: the Firefox that comes with the CI runner, which changes under us; a separate, optional CI job for the Firefox tests, which a PR could merge past
- Topics: tests, firefox, ci, gate
