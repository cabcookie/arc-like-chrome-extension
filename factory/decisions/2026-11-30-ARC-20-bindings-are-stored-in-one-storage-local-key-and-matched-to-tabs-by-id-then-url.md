# 2026-11-30 · ARC-20 · Bindings are stored in one storage.local key, "bindings", and after a restart each is matched to its tab by id, else by URL in its container

- Decided by: coding agent on ARC-20
- Why: tab ids last only until Firefox restarts, so each binding stores its entry id, tab id, the bound tab's last known URL and its container; a binding keeps a tab that still has its id, URL and container (the background script restarted), else takes an unbound tab of its URL in its container (Firefox restarted), else it is dropped; only an entry that had a bound tab gets one again, so a temporary tab that shows an entry's URL stays temporary; drift (requirement 4) keeps the stored URL current; the key holds `version: 1` and is written whole after every change, as the Spaces' key is
- Instead of: matching every open tab to an entry by URL alone, which turns a temporary tab into a bound tab and binds two tabs of one URL to one entry
- Topics: pinning, bindings, storage, data
