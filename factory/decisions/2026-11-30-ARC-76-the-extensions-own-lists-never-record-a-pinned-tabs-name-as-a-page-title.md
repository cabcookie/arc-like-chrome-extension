# 2026-11-30 · ARC-76 · The extension's own lists never record a pinned tab's name as a page's title; a tab title equal to the name the core asked the tab to show is left out

- Decided by: coding agent on ARC-76
- Why: while a bound tab shows its entry's name (ARC-75), Firefox reports the name as the tab's title to every listener, the extension's included; a drift label, a temporary tab or a visited page that kept it would show the name for a page that no longer has it; `Pinned.shownName(tabId)` answers the name a tab was asked to show, and a list keeps the title it knew before instead (the bindings' title for the drift label, `TemporaryTabs` for temporary tabs); the command bar's visited pages (ARC-52) must do the same when they are built
- Instead of: recording every reported title and relying on the restore's title event to correct it, which leaves the name in place while a busy page has not answered, or for good when the restore cannot run
- Topics: tabs, privacy, drift, command-bar
