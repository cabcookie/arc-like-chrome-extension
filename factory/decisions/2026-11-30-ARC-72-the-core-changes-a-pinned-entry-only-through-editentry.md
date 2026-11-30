# 2026-11-30 · ARC-72 · A pinned entry's name and address change only through the core's editEntry, which takes http and https addresses and never touches the entry's tab

- Decided by: coding agent on ARC-72
- Why: renaming in place and the Edit pinned tab card send the same request, `editEntry { id, title, url? }`; the core checks that the bookmark is a pinned entry below the active Space's folder (ARC-20), that the name is not blank and that a given `url` is http or https by the rule in `src/core/pinned/entry-address.ts`, so a page that skips the card's own check still cannot write a `javascript:` or `file:` address into a bookmark; it calls `bookmarks.update` on that one bookmark only, and drift then follows from the binding's URL (ARC-28), so the open tab is never reloaded (ARC-67); a request without `url` leaves the address as it is, which keeps an `about:` pin's address until the user edits it
- Instead of: a rename request and a separate address request, or trusting the sidebar's check alone
- Topics: pinning, bookmarks, sidebar, drift
