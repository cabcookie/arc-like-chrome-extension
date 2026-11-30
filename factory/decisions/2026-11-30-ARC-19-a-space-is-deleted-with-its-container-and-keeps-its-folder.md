# 2026-11-30 · ARC-19 · Deleting a Space removes its container, and removes its bookmark folder only when the caller passes deleteFolder true

- Decided by: coding agent on ARC-19
- Why: GENESIS.md forbids deleting bookmarks silently; the core's `delete(id, { deleteFolder })` defaults to keeping the folder, so the sidebar must ask the user and say so explicitly before any bookmark goes
- Instead of: deleting the folder with the Space by default
- Topics: spaces, bookmarks, data
