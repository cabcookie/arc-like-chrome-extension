# 2026-11-30 · ARC-66 · Alphas are unsigned builds, and only betas are signed, at most three betas a day

- Decided by: Carsten, 2026-11-30 (GENESIS.md, PR #50)
- Why: addons.mozilla.org grants the signing key 24 submissions a day; when alphas are not signed at all, that budget is the betas' alone, every product change gets its alpha at once, and three betas a day, re-runs of failed jobs not counted, never reach the limit
- Instead of: ARC-65's alpha budget, which signed alphas at most every 90 minutes, kept a throttle in the Actions cache and still shared the 24 submissions with the betas
- Topics: release, alpha, beta, ci
- Supersedes: 2026-11-30-ARC-65-alphas-keep-90-minutes-apart.md, 2026-11-30-ARC-65-a-throttled-alpha-waits-in-the-actions-cache.md
