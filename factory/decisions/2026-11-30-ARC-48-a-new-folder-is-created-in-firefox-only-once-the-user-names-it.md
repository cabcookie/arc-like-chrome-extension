# 2026-11-30 · ARC-48 · A new folder is created in Firefox's bookmarks only once the user names it and presses Enter

- Decided by: coding agent on ARC-48
- Why: the ticket says Enter creates the folder and Esc or an empty name cancels; the sidebar shows the name field in a row of its own (`NewFolderRow.svelte`) and sends `createFolder { parentId, title }` only on Enter, so a cancelled folder never reaches the user's bookmarks or Firefox Sync, and no core request is needed to take it back; the same holds for any later "name it first" row, such as a Space's
- Instead of: creating an "untitled" folder at once and renaming it on Enter or deleting it on Esc, as frame 8's caption reads, which writes and removes a bookmark for every cancel
- Topics: sidebar, bookmarks, folders
