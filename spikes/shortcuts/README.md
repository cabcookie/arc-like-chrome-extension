# ARC-4 shortcut spike: experiment code

Throwaway code for `docs/spikes/shortcuts.md`. Not part of the build.

- `run.mjs`: starts Firefox headless through Marionette and presses each key; writes `results/<os>-firefox-<version>.json`.
- `marionette.mjs`: a minimal Marionette client.
- `extension/`: a probe extension that registers every key through `commands`.
- `fallback-extension/`: the Cmd+D fallback through `bookmarks.onCreated`.
- `page.html`: the page the keys are pressed on; it lists the key events it saw in its title, and with `?block=1` cancels every Ctrl key combination.

Run it with `node spikes/shortcuts/run.mjs [path/to/firefox]` (default `/opt/firefox/firefox`). It takes about a minute.
