# 2026-12-01 · ARC-96 · The sidebar's state names the windows of every split pair in `pairWindows`, empty while the flag "split-pairs" is off

- Decided by: the ARC-96 coding agent, for pm to review in the PR
- Why: Pin split pair shows only in the menu of a tab that a window of a pair shows (choice 42). The sidebar already has each window's active tab in `activeTabs`, so a list of window ids is enough for it to tell; the core sends the state again whenever a pair forms or ends
- Instead of: a field on each temporary tab and pinned entry, which every part of the state that lists tabs would have to carry
- Topics: split-pair, sidebar, experimental
