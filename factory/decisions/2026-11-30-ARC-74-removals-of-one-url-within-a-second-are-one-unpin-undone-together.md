# 2026-11-30 · ARC-74 · Removals of one URL's pinned entries within a second are one unpin, offered for undo when it took a bound entry or several entries

- Decided by: coding agent on ARC-74
- Why: Firefox's Edit bookmark panel removes a page's bookmark in every folder as one transaction, which the extension hears as one `bookmarks.onRemoved` per bookmark; the core (`src/core/pinned/undo.ts`) joins a removed pinned entry, open or closed, to the unpin of its URL while the last removal of that unpin is at most 1 second old, keeps only entries inside a Space's folder (a bookmark outside "Spaces" is never recreated, principle 1), reports `unpinned` once per unpin with the first removed entry's id (its `tabId` only when the unpin took a bound entry), and `undoUnpin` with that id recreates every entry, the last removed first, each in its folder at its place; a single closed entry's removal still offers no undo
- Instead of: one undo bar per removed entry, which would offer only the last one, or an undo for every removal of a closed entry, which the undo bar never offered
- Topics: pinning, bookmarks, sidebar, messages
