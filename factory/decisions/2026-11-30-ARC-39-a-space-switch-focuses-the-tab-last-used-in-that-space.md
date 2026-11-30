# 2026-11-30 · ARC-39 · A switch of Space focuses the tab last used in that Space, by Firefox's lastAccessed in any window, or opens a new tab in its container when it has none

- Decided by: coding agent (ARC-39)
- Why: it matches Arc, where a Space reopens where the user left it; Firefox's `lastAccessed` survives a restart and needs no state of our own; a focus must come first because Firefox cannot hide the active tab
- Instead of: the Space's first or newest tab, or a list of the last used tab kept by the extension from `tabs.onActivated`
- Topics: tab-switching, spaces, requirement-8
