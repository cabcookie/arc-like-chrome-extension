# 2026-12-01 · ARC-102 · A folder whose name starts with the pair's sign but that is no pair shows its name without the sign in the sidebar, while the flag "split-pairs" is on

- Decided by: the ARC-102 coding agent, for pm to review in the PR
- Why: choice 46 has a pair that lost one page show as a folder with the pair's name, without the sign, and choice 45 has the sidebar never show the sign; the sidebar's state strips it from the folder's title, so the bookmark keeps its name “◫ {name}” untouched and the undo of Firefox's Remove (ARC-37) makes the folder a pair again by putting the bookmark back alone. The rule holds for every folder with the sign and no pair's shape, as the sidebar cannot tell how it lost that shape. With the flag off, the folder shows its whole name, as any version without split pairs does
- Instead of: renaming the folder in Firefox's bookmarks to drop the sign, which rewrites a bookmark the user did not ask to change (principle 1) and needs the undo to write it back
- Topics: split-pair, sidebar, bookmarks
