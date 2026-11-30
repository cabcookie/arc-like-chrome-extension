# ARC-5 split pair spike

Experiment code for `docs/spikes/split-pair.md`. Not part of the build or the gate.

- `extension/`: a throwaway extension. Its background script probes the split view API, tiles two windows, restores a stored pair and opens a window in a container. Its content script catches Alt+click (Option+click on macOS) on links of the test page.
- `run.mjs`: serves the test pages on `127.0.0.1:8765`, starts Firefox with WebDriver BiDi, installs the extension, sends real (trusted) clicks and writes everything the extension and the server saw to `results/<label>.json`.
- `results/linux-xvfb.json`: Firefox 161 under Xvfb (1920×1080, no window manager).
- `results/no-cookies-permission.json`: the same run with `cookies` removed from the manifest.

Run it:

```sh
cd spikes/split-pair
xvfb-run -a -s "-screen 0 1920x1080x24" node run.mjs /opt/firefox/firefox linux-xvfb
```

On macOS or Windows, run `node run.mjs <path to firefox> <label>` without `xvfb-run` to record that platform's geometry.
