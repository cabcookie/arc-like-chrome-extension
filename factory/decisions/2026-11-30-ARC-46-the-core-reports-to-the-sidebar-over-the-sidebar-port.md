# 2026-11-30 · ARC-46 · The core sends its reports to the sidebar over the "sidebar" port, to the panels open at that moment

- Decided by: coding agent on ARC-46
- Why: the port that carries `sidebarState` (ARC-33) already reaches every open panel and drops a closed one, so a report needs no second path; the core's `SidebarBroadcast.report()` posts `{ type: "pinned", entryId, tabId }`, `{ type: "unpinned", entryId, tabId, title, undoUntil }` and `{ type: "linkCopied", url }` at once to every connected port, a panel that connects later never gets an earlier report (it shows no stale undo bar), and the browser adapter has no `report()` of its own; the undo bar still sends `{ type: "undoUnpin", entryId }` as a runtime message, like every other request, and the core still keeps a pending undo in memory only, for 5 seconds
- Instead of: `runtime.sendMessage` from the adapter, which fails while no page of the extension listens and goes to every extension page, not only the sidebar
- Topics: pinning, sidebar, messages
- Supersedes: 2026-11-30-ARC-37-the-core-reports-pins-and-unpins-to-the-sidebar-as-runtime-messages.md
