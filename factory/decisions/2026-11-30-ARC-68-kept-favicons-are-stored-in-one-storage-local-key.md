# 2026-11-30 · ARC-68 · The core keeps each pinned entry's last favicon in one storage.local key, "favicons", by bookmark id, only as a data: image of at most 8192 characters

- Decided by: coding agent on ARC-68
- Why: the bookmark stays unchanged (principle 1); written whole (`{ version: 1, icons: { <bookmark id>: <data: URL> } }`) like "spaces", "bindings" and "folders", and only when an icon changes; 8192 characters hold any 32 × 32 PNG, so 500 entries stay under 4 MB; a tab that drifted shows another page's icon, so it is not kept; an icon goes when its bookmark is removed, and at start when its bookmark is gone
- Instead of: the icon in the bookmark, one storage key per entry, or no cap
- Topics: storage, favicons, pinned
