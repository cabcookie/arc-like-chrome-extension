# 2026-12-01 · ARC-117 · The options page stays inside about:addons, without open_in_tab, as its blob: download and its file picker both work there

- Decided by: the ARC-117 coding agent, for pm to review in the PR
- Why: `tests/firefox/switch-versions.firefox.test.ts` clicks Export settings… and Import settings… inside about:addons in Firefox 161: Firefox saves the download and opens its file picker, so choice 58 needs no page of its own. A later change that breaks either sets `open_in_tab` in `options_ui`, and this test shows it
- Instead of: `options_ui.open_in_tab`, which takes the user out of about:addons for every setting
- Topics: options, settings-export, permissions
