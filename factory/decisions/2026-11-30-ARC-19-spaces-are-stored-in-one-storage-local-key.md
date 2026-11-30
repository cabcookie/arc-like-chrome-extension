# 2026-11-30 · ARC-19 · Spaces are stored in one storage.local key, "spaces", written whole after every change

- Decided by: coding agent on ARC-19
- Why: the key holds `version: 1`, the root folder id, the active Space id and each Space (id, name, colour, order, container id, folder id); one key is written in one call, so a reader never sees half a change; the version lets a later layout be told apart and migrated; each Space refers to its container by `cookieStoreId` and to its folder by bookmark id, and the core matches by these ids, never by name, so a user's renaming does not break a Space
- Instead of: one key per Space, which needs several writes per change and can leave the order or the active Space pointing at a Space that is not stored
- Topics: spaces, storage, data
