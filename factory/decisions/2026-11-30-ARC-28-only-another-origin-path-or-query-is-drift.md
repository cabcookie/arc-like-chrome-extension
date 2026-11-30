# 2026-11-30 · ARC-28 · A bound tab has drifted only when its URL differs from its entry's in origin, path or query, with http and https taken as one

- Decided by: pm, in the review of ARC-28
- Why: a page that redirects while it loads (http to https, an anchor, a trailing slash) is still the entry's page, but the query names the page in many web apps (a video's `?v=`, a document's or a record's `?id=`, a search's terms), so drift compares host, port, path and query, takes http and https as one scheme, ignores the fragment and a trailing slash, compares other schemes (about:, data:) by scheme, path and query, and compares a URL that cannot be parsed as it is; a login redirect that returns with an extra query counts as drift, which the user sees and can take back; the rule lives in `src/core/pinned/drift.ts`
- Instead of: ignoring the query too, which misses a pinned video whose tab plays another one; or an exact URL comparison, which marks every redirect and every anchor click as drift
- Topics: drift, pinning, bindings
