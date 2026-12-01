# 2026-12-01 · ARC-107 · A tab of another Space that becomes the active tab switches the core to that Space, except while a switch or deletion of the core's own runs

- Decided by: pm (ARC-107)
- Why: Firefox itself selects and shows a hidden tab of another Space, as on quit for a "Leave page?" prompt (ARC-90); the sidebar must then show that tab's Space and hide the others, and the core's own selections during a switch must never start another one
- Instead of: leaving the active Space as it is, so the tab in view belongs to no Space the sidebar shows
- Topics: spaces, tab-switching, requirement-8
