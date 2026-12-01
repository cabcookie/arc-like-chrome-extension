# 2026-12-01 · ARC-118 · A Space here that an import matches takes the file's container, and its own is deleted, while Firefox has the file's container, no other Space uses it and no tab is open in its own

- Decided by: pm, for ARC-118
- Why: after a reinstall, ARC-115's first start gives each found Space a new, empty container, while the file's container keeps the user's logins, as the website's page on switching promises. With a tab open in its own container the Space keeps it, as 2026-12-01-ARC-114-an-imported-space-matched-by-its-folder-keeps-its-id-and-container.md decided; this narrows that decision's container part, and the matched Space still keeps its own id
- Instead of: a matched Space always keeping its own container, which left the file's container behind with nothing using it
- Topics: settings-export, spaces, containers
