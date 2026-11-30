# 2026-11-30 · ARC-50 · Address field text that names no address is searched with Firefox's default engine through search.query, in the same tab

- Decided by: coding agent on ARC-50, after the owner approved the `search` permission (ARC-34)
- Why: `addressToUrl` (ARC-33) stays the one rule for what is an address; every other text that is not blank goes to `browser.search.query({ text, tabId })` behind the adapter's `SearchAdapter`, which takes no engine, so the extension can neither pick nor change the user's engine and makes no network call of its own (Firefox loads the results page); `search.query` and `tabId` exist from Firefox 92, so in ESR 140 too, and Firefox 161 asks no user activation for it; blank text still goes nowhere and answers false
- Instead of: `search.search`, which can name an engine, or keeping such text unsent in the field
- Topics: sidebar, address, permissions, search
- Supersedes: 2026-11-30-ARC-33-the-address-field-navigates-only-web-addresses.md
