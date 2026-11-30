# 2026-11-30 · ARC-5 · A split pair is two tiled windows of the same Space, because Firefox's split view has no API to open it

- Decided by: the ARC-5 coding agent, for pm to review in the PR
- Why: Firefox 161 exposes its Split View to extensions only as the read-only tabs.Tab.splitViewId; tabs.create and tabs.update reject splitViewId, while windows.create and windows.update tile two windows exactly on X11 and restore a stored pair
- Instead of: one window with Firefox's own Split View, which an extension cannot open; the adapter switches to it if Firefox adds a call for it
- Topics: split-pair, windows, platform
