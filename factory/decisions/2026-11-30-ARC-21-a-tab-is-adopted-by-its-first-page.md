# 2026-11-30 · ARC-21 · A tab in the default container is adopted by its first page that is not about:blank, and only when that page is a web page outside addons.mozilla.org

- Decided by: coding agent on ARC-21
- Why: a link from another app opens as about:blank and then loads its page, so adoption waits for that first page; reopening it there loses nothing yet. A tab whose first page is about:newtab or another page Firefox refuses to open from an extension (about:, file:, data:, moz-extension:, addons.mozilla.org) stays where it is, also when the user later navigates it, so a page the user is working in is never reloaded in another tab; tabs open before the core started are left alone, and the reopened tab is in a container, so it is never adopted again
- Instead of: adopting every navigation in the default container, which would reload pages the user typed into the address bar of a Firefox new tab
- Topics: tabs, adoption, spaces
