# 2026-11-30 · ARC-25 · Deleting a Space deletes its bookmark folder too, after a confirmation that warns clearly that its pinned tabs are deleted

- Decided by: Carsten
- Why: the owner chose option B; the delete-Space confirmation says plainly how many pinned tabs are deleted with the Space, so nothing is deleted silently (GENESIS.md); the core keeps its explicit `deleteFolder` flag (ARC-19), and the sidebar passes it only from this confirmation; the confirmation's wording in docs/design/sidebar.md changes accordingly (ARC-26)
- Instead of: keeping the folder (ARC-22's proposal), or a checkbox that is off by default
- Topics: spaces, bookmarks, data, sidebar
