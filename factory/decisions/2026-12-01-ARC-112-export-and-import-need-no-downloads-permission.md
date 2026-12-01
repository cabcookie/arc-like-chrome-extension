# 2026-12-01 · ARC-112 · Export saves a plain download from the options page and import reads one file through a file input, with no new permission (choice 58)

- Decided by: Carsten
- Why: a plain `blob:` download and Firefox's file picker do the job; the `downloads` permission would be named at install and asked again at the update. If about:addons refuses either, the options page opens in a tab of its own (`open_in_tab`)
- Instead of: the `downloads` permission with `downloads.download` and `saveAs`
- Topics: permissions, settings-export, options
