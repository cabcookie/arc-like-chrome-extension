# 2026-12-01 · ARC-82 · The clean-up does not ask for the `alarms` permission; a tab closes at the first tab event after its period (choice 38)

- Decided by: Carsten
- Why: Firefox wakes the background script on tab events, so no timer is needed; a tab closing late only while nobody uses Firefox is invisible, and the extension asks for no permission its features do not need
- Instead of: `alarms`, for closing on time while Firefox is idle
- Topics: clean-up, permissions
