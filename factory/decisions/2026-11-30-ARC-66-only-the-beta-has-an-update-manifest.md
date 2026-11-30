# 2026-11-30 · ARC-66 · Only the beta has an update manifest, at updates/beta.json; alpha builds carry no update_url

- Decided by: the ARC-66 coding agent, for pm to review in the PR
- Why: release Firefox does not install an unsigned alpha, so it cannot update to one either; the beta's `update_url` points to `updates/beta.json`, so that path must never move once a beta is out
- Instead of: keeping `updates/alpha.json` for alphas installed in Developer Edition or Nightly, which would publish unsigned builds as updates and keep a manifest no release Firefox can use
- Topics: website, releases, updates, alpha
- Supersedes: 2026-11-30-ARC-7-update-manifests-live-at-updates-channel-json.md
