# 2026-12-01 · ARC-95 · The new tab page names its own tab to the core: openSearchResult's `newTab` opens a page in that tab or closes it after a focus, and closeNewTab closes it on Esc unless it is the only tab its window shows

- Decided by: the ARC-95 coding agent, for pm to review in the PR
- Why: the bar component stays the same on every surface (ARC-91); only the channel differs, and `FirefoxNewTabChannel` reads its tab with `tabs.getCurrent()`, which needs no permission. The core then loads a visited page or the last line in that tab with the tab list's `navigate`, and closes the tab once a pinned tab or an open tab is focused. Esc keeps a tab that is its window's only shown tab, counting other Spaces' hidden tabs as gone, since Firefox would otherwise show one of them or close the window; the page then empties the bar
- Instead of: the core reading the sender's tab from the runtime message, which the adapter's message handler does not pass on; or the page navigating and closing its tab itself, which would put browser calls in the bar
- Topics: command-bar, tabs, architecture
