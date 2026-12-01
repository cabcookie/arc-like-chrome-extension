# 2026-12-01 · ARC-92 · Each experimental feature in the registry has a name the options page lists, and an options-page setting that belongs to a feature carries its flag's id in data-flag

- Decided by: the ARC-92 coding agent, for pm to review in the PR
- Why: choice 39 lists each feature "with its name and what it does", so `ExperimentalFeature` in `src/core/experimental/features.ts` has `name` next to `id` and `description`, and a new feature adds all three. A setting on the options page that only makes sense while its feature is on is marked `data-flag="<feature id>"` and starts `hidden`; the Experimental features section shows it while the switch is on and the registry lists that id, as the core's `isOn` does
- Instead of: deriving the name from the id, which cannot write "clean-up", or one hand-written show-and-hide per setting
- Topics: experimental, options-page, settings
