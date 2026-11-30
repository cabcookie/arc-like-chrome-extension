# 2026-11-30 · ARC-65 · Alphas keep 90 minutes apart, so at most 16 a day sign and 8 of addons.mozilla.org's 24 daily submissions stay free for betas

- Decided by: the ARC-65 coding agent, for pm to review in the PR
- Why: addons.mozilla.org grants one API key 24 submissions over any 24 hours (addons-server `throttling.py`), alphas and betas share the key, and 24 alphas on 2026-11-30 held the first beta back for 17 hours; a run every 15 minutes signs the newest `main` once 90 minutes have passed, so a product change waits at most 105 minutes for its alpha, and 8 submissions a day cover a beta, a fixed beta and re-runs
- Instead of: one alpha an hour, which allows 24 a day and still uses the whole budget; a daily count of alphas, which lets a morning of merges use it up and leaves the afternoon without alphas; or a second API key for betas, which the owner would have to create and set
- Topics: release, alpha, ci
