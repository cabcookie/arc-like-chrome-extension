# 2026-12-01 · ARC-79 · Each Space's visited pages live in their own storage.local key, "visited:<Space id>", at most 5,000 rows, removed with the Space

- Decided by: coding agent on ARC-79
- Why: a page load writes only its own Space's list, and deleting a Space removes one key; rows are [url, title, time], oldest first, one per URL, recorded when a tab in the Space's container finishes loading an http or https page outside private windows, and only while the experimental feature "command-bar" is on, so the extension keeps no browsing list the user cannot see or clear; turning it off keeps the stored lists
- Instead of: one key for every Space, which rewrites all lists on each page load
- Topics: command-bar, storage, privacy
