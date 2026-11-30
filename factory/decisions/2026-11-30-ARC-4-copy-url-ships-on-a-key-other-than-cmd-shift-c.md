# 2026-11-30 · ARC-4 · Copy URL ships on a default key other than Cmd+Shift+C, which the user can rebind

- Decided by: ARC-4 coding agent, from the spike's tests (docs/spikes/shortcuts.md)
- Why: Cmd+Shift+C opens Firefox's Inspector on every platform and an extension cannot take it; a key Firefox does not use fires and can be rebound in about:addons
- Instead of: registering Ctrl+Shift+C through commands, which never fires
- Topics: shortcuts, copy-url
