# 2026-11-30 · ARC-34 · The extension may use the `search` permission, so the sidebar's address field searches with Firefox's default engine

- Decided by: Carsten
- Why: only `browser.search` reaches the user's default engine; the permission lists engines and runs a search, and cannot read search history or change the default
- Instead of: an address field that opens addresses only
- Topics: permissions, manifest, sidebar, search
