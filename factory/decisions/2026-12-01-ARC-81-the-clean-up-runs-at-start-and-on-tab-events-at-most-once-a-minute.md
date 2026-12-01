# 2026-12-01 · ARC-81 · Temporary tabs are cleaned up at start, on tab activation, creation and load, and on setting changes, at most once a minute, without the alarms permission

- Decided by: the ARC-81 coding agent, following the ticket and pm's request from design proposal part 5 (ARC-78), for pm to review in the PR
- Why: the extension asks for no new permission until the design (ARC-78) settles `alarms`. The core hears these events anyway: a tab activated, created or done loading (`tabs.onUpdated` with status "complete"), and a change of the period or the experimental switch. A check less than a minute after the last one is skipped, not deferred, so a tab can close later than its period by as long as the browser stays idle. The trigger lives alone in `src/core/tabs/clean-up-trigger.ts`, and the choice of which tabs close in `src/core/tabs/clean-up.ts`, so a switch to `alarms` changes only the trigger
- Instead of: the `alarms` permission now, which ARC-78 decides
- Topics: tabs, permissions, experimental
