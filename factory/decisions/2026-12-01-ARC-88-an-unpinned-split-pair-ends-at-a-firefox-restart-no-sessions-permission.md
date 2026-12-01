# 2026-12-01 · ARC-88 · A split pair that is not pinned ends when Firefox restarts; a pinned one stays; no `sessions` permission (choice 49)

- Decided by: Carsten
- Why: pinning keeps a pair across restarts with one menu item, so a new permission that Firefox names at install and update is not worth it
- Instead of: `sessions`, whose `setWindowValue` would bring an unpinned pair back after a restart
- Topics: split-pair, permissions, storage
