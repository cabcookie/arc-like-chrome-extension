# 2026-12-01 · ARC-94 · The overlay's bar page asks the background script to close the overlay, which passes the request on to the overlay's script in that tab

- Decided by: the ARC-94 coding agent, for pm to review in the PR
- Why: Firefox gives an extension page in a web page's iframe no `tabs` API, so the bar page in the overlay cannot reach its own tab; a runtime message carries the sender's tab, and `tabs.sendMessage` reaches the overlay's script there, out of the page's sight; the bar page is listed in `web_accessible_resources` (no permission) so the page can load it, and it ends in `overlay.html`, the only extension page in a web page
- Instead of: `window.parent.postMessage`, which the page sees as well and which needs a check of the sender's window in the isolated world
- Topics: command-bar, messages, architecture
