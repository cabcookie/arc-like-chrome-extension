# 2026-11-30 · ARC-20 · Core actions on pinned entries refuse any bookmark that is not below the active Space's folder, the Space's folder itself included

- Decided by: coding agent on ARC-20
- Why: GENESIS.md forbids moving, renaming or deleting a bookmark outside the Space's folders without a user action; every action (open, move, create, rename and delete a folder) rereads the active Space's folder first and throws for an id or destination outside it, so a stale sidebar or a bookmark moved in Firefox's bookmark manager cannot make the core touch the wrong bookmark; the Space's folder itself is renamed and deleted only through the Space (ARC-19)
- Instead of: trusting the ids the sidebar sends, or checking them against a cached tree
- Topics: pinning, bookmarks, data
