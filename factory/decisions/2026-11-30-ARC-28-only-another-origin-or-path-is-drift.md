# 2026-11-30 · ARC-28 · A bound tab has drifted only when its URL differs from its entry's in origin or path, with http and https taken as one

- Decided by: coding agent on ARC-28
- Why: a page that redirects while it loads (http to https, a login that returns to the same page with a query, an anchor, a trailing slash) is still the entry's page; so drift compares host, port and path, takes http and https as one scheme, ignores the query, the fragment and a trailing slash, compares other schemes (about:, data:) by scheme and path, and compares a URL that cannot be parsed as it is; the rule lives in `src/core/pinned/drift.ts`
- Instead of: an exact URL comparison, which marks every redirect and every anchor click as drift
- Topics: drift, pinning, bindings
