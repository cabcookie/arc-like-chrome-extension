# 2026-11-30 · ARC-28 · Drift is read from the binding's last known URL against its entry's URL, and the binding stores no drift flag

- Decided by: coding agent on ARC-28
- Why: the binding in `storage.local` already follows the bound tab's URL (and now its title, an optional field, so the key stays `version: 1`); deriving drift from it each time the tree is built keeps one source of truth, survives a restart with the binding, and stays right when the user edits the bookmark's URL in Firefox; the pinned tree exposes `drifted` and, while drifted, `current` with the tab's title and URL
- Instead of: a stored `drifted` flag, which can disagree with the URLs after a bookmark edit or a missed tab event
- Topics: drift, bindings, storage
