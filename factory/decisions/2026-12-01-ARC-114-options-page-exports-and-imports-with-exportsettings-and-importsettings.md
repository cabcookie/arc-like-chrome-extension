# 2026-12-01 · ARC-114 · The options page gets the settings file with exportSettings and imports one with importSettings, whose answers carry what frames 43 to 47 say

- Decided by: the ARC-114 coding agent, for pm to review in the PR
- Why: the core alone knows the settings, the Spaces and the keys, so the options page (ARC-117) only saves and reads text. `exportSettings` answers `{ fileName, spaces, text }`; `importSettings` with `{ text }` answers `{ outcome: "imported", spaces, leftOut }`, `{ outcome: "damaged" }` or `{ outcome: "newer" }`. The core reads the build's version and channel through the adapter's `build`, and the keys through `commands.shortcuts()` and `commands.setShortcut()`
- Instead of: the options page building or reading the file itself from storage.local, which would duplicate the core's checks
- Topics: settings-export, options, messages
