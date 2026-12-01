# 2026-12-01 · ARC-93 · The sidebar's state shows a pinned split pair as a folder with a `pair` field, set only while the flag "split-pairs" is on

- Decided by: the ARC-93 coding agent, for pm to review in the PR
- Why: a pair is stored as a folder (choice 47), so the state keeps it a `PinnedFolder` with its two entries as children, and adds `pair: { name }`, the name after the sign "◫ ". A sidebar that knows no pairs keeps drawing an ordinary folder with two pinned tabs, as choice 47 wants while the flag is off, and the row of ARC-96 reads `pair` and the two entries' `open`, `tabId` and `drifted`. The core reads the shape from the bookmarks, separators included, which the pinned tree leaves out
- Instead of: a node kind of its own, `kind: "pair"`, which every part of the sidebar that walks the tree would have to learn at once
- Topics: split-pair, sidebar, bookmarks
