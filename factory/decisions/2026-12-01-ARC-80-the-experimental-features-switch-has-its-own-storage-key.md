# 2026-12-01 · ARC-80 · The "Experimental features" switch has its own storage.local key, and a feature asks for its flag with isOn(featureId)

- Decided by: the ARC-80 coding agent, for pm to review in the PR
- Why: the adoption setting holds the whole `settings` object in memory and writes it back whole, so a second writer of that key would undo the other's change; a separate key `experimental` (`{ version, on }`) never races it. Core code asks `isOn(featureId)`, which is true only for a feature listed in `src/core/experimental/features.ts` while the switch is on; the sidebar hears an `experimentalChanged` report over its port
- Instead of: a field in the `settings` key, which needs every writer to read and merge first
- Topics: settings, experimental, storage
