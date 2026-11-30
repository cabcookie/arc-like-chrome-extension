# 2026-11-30 · ARC-4 · Cmd+W stays Firefox's close-tab key; the sidebar follows the closed bound tab through tabs.onRemoved

- Decided by: ARC-4 coding agent, from the spike's tests (docs/spikes/shortcuts.md)
- Why: Firefox's Cmd+W is reserved and runs before any extension key, and closing the tab is exactly what requirement 1 asks; the entry stays because the bookmark is untouched
- Instead of: registering Ctrl+W through commands, which never fires
- Topics: shortcuts, pinning
