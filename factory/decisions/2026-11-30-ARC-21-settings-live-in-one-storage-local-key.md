# 2026-11-30 · ARC-21 · The user's settings live in one storage.local key, "settings", written whole after every change

- Decided by: coding agent on ARC-21
- Why: like the Spaces' key, one versioned object (`version: 1`) is written in one call, so a reader never sees half a change; each setting has a default that applies when the key or the field is missing or unreadable, so a later setting adds a field to `src/core/settings.ts` instead of a key of its own; the first field is `adoptTabs`, on by default
- Instead of: one key per setting, which every later setting (clean-up period, experimental features) would multiply
- Topics: settings, storage, data
