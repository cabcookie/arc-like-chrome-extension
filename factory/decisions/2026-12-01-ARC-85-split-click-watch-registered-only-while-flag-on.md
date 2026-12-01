# 2026-12-01 · ARC-85 · The split pair's click watch is a content script the core registers at run time, only while the flag "split-pairs" is on

- Decided by: the ARC-85 coding agent, for pm to review in the PR
- Why: with the flag off no script of ours runs in pages, so Option+click stays Firefox's own and a page cannot tell the extension is there; the script cannot hold back a click while it asks the core for the flag, and registering it with `scripting.registerContentScripts` (not across sessions, again at every start) needs no permission beyond `scripting` and `<all_urls>`. Pages already open when the flag turns on get the watch only once they load again
- Instead of: a content script in the manifest on every page that asks the core or storage for the flag
- Topics: split-pair, experimental, permissions
