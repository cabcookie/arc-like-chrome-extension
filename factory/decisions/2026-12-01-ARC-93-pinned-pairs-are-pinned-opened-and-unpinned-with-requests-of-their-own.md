# 2026-12-01 · ARC-93 · The sidebar pins, opens and unpins a split pair with pinSplitPair, openSplitPair and unpinSplitPair, and undoes the unpin with undoUnpin

- Decided by: the ARC-93 coding agent, for pm to review in the PR
- Why: `{ type: "pinSplitPair", tabId }` pins the pair of the window that shows the tab and answers `{ pairId }`, the folder's id; `{ type: "openSplitPair", pairId, area }` tiles the pair on the screen whose available area the sidebar sends, as the click watch does (ARC-85); `{ type: "unpinSplitPair", pairId }` deletes the folder and reports `unpinned` with the pair's id as `entryId`, so the existing undo bar sends `undoUnpin` with it and gets `{ entryId }` of the folder made again. The undo lasts 5 seconds, in memory only, as every unpin's (ARC-37, ARC-87). Every request but the undo is refused while the flag is off
- Instead of: a separate undo request for pairs, which the undo bar would have to tell apart from a pinned tab's
- Topics: split-pair, sidebar, messages, pinning
