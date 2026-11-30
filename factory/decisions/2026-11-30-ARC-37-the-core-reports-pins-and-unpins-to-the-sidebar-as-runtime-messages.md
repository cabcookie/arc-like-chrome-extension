# 2026-11-30 · ARC-37 · The core reports a pin and an unpin to the sidebar as runtime messages, and the sidebar undoes an unpin with an undoUnpin request

- Decided by: coding agent on ARC-37
- Why: a pin and an unpin start in Firefox, not in the sidebar, so the sidebar cannot learn of them from an answer; the adapter's `report(message)` sends `{ type: "pinned", entryId, tabId }` and `{ type: "unpinned", entryId, tabId, title, undoUntil }` through `runtime.sendMessage`, which reaches every open page of the extension and is dropped while none is open; the undo bar sends `{ type: "undoUnpin", entryId }` on the same path as every other request and gets `{ entryId }` of the bookmark created again; the core keeps what an undo needs in memory only, for 5 seconds (ARC-24), so a restart of the background script ends every pending undo
- Instead of: the sidebar asking the core for news at intervals, which wakes the background script for nothing, or storing pending undos in `storage.local`, which keeps data the user meant to remove past the 5 seconds
- Topics: pinning, sidebar, messages
