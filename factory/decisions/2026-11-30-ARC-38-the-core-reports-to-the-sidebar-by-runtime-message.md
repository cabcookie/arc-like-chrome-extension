# 2026-11-30 · ARC-38 · The core reports to the sidebar with a runtime message through BrowserAdapter.notifySidebar, and a report sent while no sidebar is open is lost

- Decided by: coding agent on ARC-38
- Why: the sidebar already reaches the core through runtime messages, so the core answers on the same path (`runtime.sendMessage` in Firefox); a report such as `{ type: "linkCopied", url }` matters only while the sidebar shows, so the core keeps no queue, and an open sidebar loads its state through its requests anyway
- Instead of: a long-lived port the sidebar opens with `runtime.connect`, or reports written to storage for the sidebar to watch
- Topics: messages, sidebar, adapter, copy-url
