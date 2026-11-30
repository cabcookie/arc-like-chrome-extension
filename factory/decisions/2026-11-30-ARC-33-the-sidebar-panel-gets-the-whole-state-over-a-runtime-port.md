# 2026-11-30 · ARC-33 · The sidebar panel gets the whole sidebar state from the core over a runtime port, at once and after every change, and sends its actions as runtime messages

- Decided by: coding agent on ARC-33
- Why: the panel keeps no state of its own (GENESIS.md, architecture), so it needs every change without polling; a port named "sidebar" lets the core push one `SidebarState` (Spaces, active Space, pinned tree, collapsed folders, temporary tabs, the tab each window shows) to every open panel, a burst of changes sends it once, and the panel connects again when the background script restarts; the panel reaches the port and the messages only through the adapter (`SidebarChannel`), so it calls no browser API itself
- Instead of: the panel asking for each part with its own message and polling for changes, or the core broadcasting with runtime.sendMessage, which fails while no panel is open
- Topics: sidebar, architecture, messages
