# 2026-11-30 · ARC-4 · Recent-use switching uses Firefox's own recent-order Ctrl+Tab; the extension registers no Ctrl+Tab command

- Decided by: ARC-4 coding agent, from the spike's tests (docs/spikes/shortcuts.md)
- Why: Tab is not an allowed key for commands (an add-on naming Ctrl+Tab does not install), commands give no key-release event to know when Ctrl is let go, and Firefox's recent-order Ctrl+Tab skips hidden tabs, so hiding other Spaces' tabs scopes it to one Space
- Instead of: an extension-built recent-use cycle on another key
- Topics: shortcuts, tab-switching
