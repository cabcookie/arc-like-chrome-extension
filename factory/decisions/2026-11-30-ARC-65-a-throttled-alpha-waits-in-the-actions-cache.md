# 2026-11-30 · ARC-65 · After a throttled signing, the Alpha workflow keeps the time the throttle lifts in the Actions cache and submits nothing before it

- Decided by: the ARC-65 coding agent, for pm to review in the PR
- Why: every submission first uploads the file, and uploads have their own limit of 48 a day; a run every 15 minutes that retried a throttled alpha would spend that limit within hours and block the beta's upload too, so `sign.mjs` writes `amo-throttle.json` and the next runs' plan reads it back
- Instead of: retrying on every run, or storing the time in a repository variable, which the workflow's token cannot write
- Topics: release, alpha, ci
