# 2026-11-30 · ARC-59 · An import's undo deletes one by one only the copies still inside the Space's folder, and a copied folder only once it is empty

- Decided by: coding agent on ARC-59
- Why: "Undo deletes exactly the copies the import made, and nothing else" (choice 17); the core keeps the ids the import created, deletes them in reverse order with `bookmarks.remove`, never `removeTree`, skips a copy the user moved out of the Space's folder meanwhile, and keeps a copied folder, with what the user put into it, when it is not empty
- Instead of: `removeTree` on each copied folder, which would delete a bookmark the user added to it within the 5 seconds
- Topics: import, bookmarks, data
