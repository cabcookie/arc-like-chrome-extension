# 2026-12-01 · ARC-88 · A pinned split pair is a folder “◫ {name}” in the Space's folder that holds exactly two bookmarks, left then right (choice 47)

- Decided by: Carsten
- Why: the pair lives in the user's bookmarks, so Sync carries it and Firefox's Library shows it as a plain folder; any edit that breaks the shape turns it into an ordinary folder, so no page is lost. It adds a kind of folder and migrates nothing, and `storage.local` gets no new key
- Instead of: a separator as the sign, a record in `storage.local` (not synced), or two bookmarks side by side with a shared sign in their titles
- Topics: split-pair, bookmarks, storage
