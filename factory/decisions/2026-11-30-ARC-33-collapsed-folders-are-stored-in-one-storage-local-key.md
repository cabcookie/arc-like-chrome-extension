# 2026-11-30 · ARC-33 · The folders the user collapses in the sidebar are stored by the core in one storage.local key, "folders", and every other folder is expanded

- Decided by: coding agent on ARC-33
- Why: the open or closed state must survive a restart (ticket ARC-33) and is the one thing the panel decides; kept with the rest of the extension's state in `storage.local`, written whole (`{ version: 1, collapsed: [...] }`) like "spaces", "bindings" and "settings", it outlives the panel and is not lost when Firefox clears site data, as a page's localStorage can be
- Instead of: the panel's own localStorage, or a list of expanded folders, which would collapse every new folder
- Topics: sidebar, storage, folders
