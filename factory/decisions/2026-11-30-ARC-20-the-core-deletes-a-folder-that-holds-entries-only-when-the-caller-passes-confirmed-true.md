# 2026-11-30 · ARC-20 · The core deletes a folder that holds entries only when the caller passes confirmed true

- Decided by: coding agent on ARC-20
- Why: requirement 1 says deleting a folder that holds entries asks first; the core's `deleteFolder(id, { confirmed })` throws without the flag when an entry sits anywhere below the folder, so the sidebar must ask the user before it passes it; an empty folder, or one holding only empty folders, is deleted at once
- Instead of: leaving the question to the sidebar alone, where a missed dialog deletes bookmarks silently
- Topics: pinning, bookmarks, data
