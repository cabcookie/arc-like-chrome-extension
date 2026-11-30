# 2026-11-30 · ARC-60 · The options page reads and changes a setting by a message to the core, which stores it and applies it at once

- Decided by: coding agent on ARC-60
- Why: the core owns all state and is the one writer of `storage.local` (src/core/settings.ts), so a change applies in the running background script at once, with no Save button and no restart; the options page reads with `{ type: "adoptionSetting" }` and writes with `{ type: "setAdoption", on }`, and later settings follow the same pattern
- Instead of: the options page writing `storage.local` itself and the core listening to `storage.onChanged`, which makes two writers of one key and needs a storage listener in the adapter
- Topics: settings, options-page, adoption
