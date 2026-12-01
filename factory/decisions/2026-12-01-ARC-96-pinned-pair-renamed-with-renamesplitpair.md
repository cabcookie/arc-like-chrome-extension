# 2026-12-01 · ARC-96 · The sidebar renames a pinned split pair with renameSplitPair and changes a page's address with editEntry

- Decided by: the ARC-96 coding agent, for pm to review in the PR
- Why: `{ type: "renameSplitPair", pairId, name }` writes the folder's name as “◫ {name}”, so the sign stays the core's alone and the sidebar never sees or writes it (choice 47); it is refused while the flag "split-pairs" is off, for a folder that is no pair, and for an empty name. The Edit split pair card sends `editEntry` for each page whose address the user changed, with that page's bookmark title unchanged, as the two bookmarks keep the titles their pages had when pinned (choice 45)
- Instead of: `renameFolder` with the sign written by the sidebar, which would spread the storage format of choice 47 into the panel
- Topics: split-pair, sidebar, messages, bookmarks
