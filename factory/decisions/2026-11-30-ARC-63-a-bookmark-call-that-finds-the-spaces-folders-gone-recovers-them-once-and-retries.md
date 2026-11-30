# 2026-11-30 · ARC-63 · A bookmark call that finds the root folder or a Space's folder gone recovers the folders once and retries

- Decided by: coding agent on ARC-63
- Why: on a new profile, Firefox imports its default bookmarks after start-up with `replace: true` (`PlacesBrowserStartup.initPlaces`), which erases every bookmark, the root folder "Spaces" included; `Spaces.recover()` repairs the folders as `start()` does (ARC-19: find the root by id or title, else create it, recreate only the Spaces' folders that are gone, never delete), and overlapping calls share one recovery so no second root appears; `Spaces.create` and `rename` retry their bookmark call once after it, and Pinned reads the active Space's folder once more after it; a new bookmark call on the Spaces' folders goes through the same path
- Instead of: reacting to `bookmarks.onImportBegan`/`onImportEnded`, which Firefox does not support, or to `onRemoved` of the root folder, which would recreate it while the user deletes it in the bookmark manager even when no call needs it
- Topics: spaces, bookmarks, data
