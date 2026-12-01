# 2026-12-01 · ARC-97 · The core reports to open option pages over a runtime port named "options", and an options page asks for the current value before it listens to the reports

- Decided by: coding agent on ARC-97
- Why: an options page must follow a change it did not make, such as a visited page recorded while it is open, so it connects a port as the sidebar does (`onCoreReport` in `src/adapters/firefox/options.ts`, `OptionsReports` in `src/core/options-reports.ts`); the core posts a report only when the value changes, and a page asks for the current value with a request (`visitedPagesHeld`), keeping a report that comes before the answer
- Instead of: broadcasting with `runtime.sendMessage`, which fails when no page listens and reaches the sidebar too, or sending the options page the sidebar's port and reports
- Topics: options-page, messages, command-bar
