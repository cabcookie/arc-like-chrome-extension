# 2026-11-30 · ARC-51 · A new bookmark is a pin only when just added and of the focused browser window's active tab in a Space's container; a bound tab moves to it only when it drifted to that page

- Decided by: coding agent on ARC-51, after the owner's answer to ARC-40 (option A)
- Why: the filter of ARC-37 stays as it was: the bookmark's `dateAdded` is at most 10 seconds old, its URL is that of the active tab of the focused browser window, and the tab is in a Space's container and not private; what changes is a tab that is bound already: when its entry's URL and the new bookmark's URL differ by the drift rule (ARC-28, `drift.ts`), the bookmark moves to the end of the Space's folder like any pin, the tab is bound to it without a reload, and the old entry stays unchanged and shows as closed; when they do not differ, the tab keeps its entry and the bookmark stays where Firefox saved it, as Cmd+D on such a tab opens Firefox's own panel for the entry's bookmark
- Instead of: keeping every bound tab on its entry, which left a drifted tab's new bookmark outside the Space and the user's pin without effect
- Topics: pinning, bookmarks, drift, bindings
- Supersedes: 2026-11-30-ARC-37-a-new-bookmark-pins-only-when-just-added-and-of-the-focused-window-active-tab.md
