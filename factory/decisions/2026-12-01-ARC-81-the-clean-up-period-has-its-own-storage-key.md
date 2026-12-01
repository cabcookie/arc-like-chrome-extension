# 2026-12-01 · ARC-81 · The clean-up period has its own storage.local key, "cleanUp", with the values 12h, 24h, 7d and off, and 7d by default

- Decided by: the ARC-81 coding agent, for pm to review in the PR
- Why: for the same reason as the experimental switch (ARC-80), a second writer of the `settings` key would undo the adoption setting's writes; `cleanUp` holds `{ version: 1, period }`, a missing or unreadable value reads as 7 days, and the options page reads and sets it with `cleanUpPeriod` and `setCleanUpPeriod`
- Instead of: a field in the `settings` key, as ARC-21 foresaw, which needs every writer to read and merge first
- Topics: settings, storage, tabs, experimental
