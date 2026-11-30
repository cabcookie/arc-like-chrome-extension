# ARC-6 command bar spike

Experiment code for `docs/spikes/command-bar.md`. Not part of the build or the gate.

- `extension/`: a throwaway extension. Its background script opens the same command bar page (`bar.html`) in each candidate surface and times it: an overlay injected into the page on the keyboard command (`activeTab` + `scripting`), an extension popup window, the toolbar button's popup and the sidebar. It also logs `tabs.onUpdated` per container, reads Firefox's history and benchmarks the search (`search.js`) on generated data (`data.js`).
- `run.mjs`: serves the test pages on `127.0.0.1:8766`, starts Firefox with WebDriver BiDi, installs the extension, presses its shortcut (Alt+Shift+U) and types through the X server with `xdotool`, screenshots the screen with ImageMagick's `import`, and writes everything to `results/<label>.json`.
- `results/linux-xvfb.json` and `results/linux-xvfb-*.png`: Firefox 161 under Xvfb (1920×1080) with the openbox window manager.
- `results/no-tabs-history-permission.json`: the same run without the `tabs` and `history` permissions.

Run it (needs `xvfb-run`, `openbox`, `xdotool` and ImageMagick):

```sh
cd spikes/command-bar
xvfb-run -a -s "-screen 0 1920x1080x24" node run.mjs /opt/firefox/firefox linux-xvfb --wm=openbox
xvfb-run -a -s "-screen 0 1920x1080x24" node run.mjs /opt/firefox/firefox no-tabs-history-permission --wm=openbox --drop=tabs,history
```

Two traps the run works around:

- WebDriver key actions reach only the page, never Firefox's own shortcuts, so they cannot trigger an extension command (`shortcut-by-webdriver-keys` in the results). The run sends real key events through the X server instead.
- Without a window manager, Firefox's window never becomes active: the extension's shortcut does nothing and `action.openPopup()` fails with "Cannot show popup for an inactive window". Hence `--wm=openbox`.
- Ctrl+Shift+Y, the shortcut tried first, is Firefox's own Downloads key on Linux and Firefox kept it, so the spike uses Alt+Shift+U.
