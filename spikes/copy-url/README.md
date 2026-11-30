# ARC-38 clipboard spike: experiment code

Throwaway code that settles whether "Copy the current URL" needs the `clipboardWrite` permission. Not part of the build.

- `run.mjs`: starts Firefox headless through Marionette, installs the probe extension once without and once with `clipboardWrite`, presses Alt+Shift+C through `nsITextInputProcessor` (the path a real key takes, as in the ARC-4 spike `spikes/shortcuts/`) and reads the clipboard back; writes `results/<os>-firefox-<version>.json`.
- `extension/`: a probe extension whose command handler writes the active tab's URL with `navigator.clipboard.writeText()`. As a control, it also tries a write with no key press behind it, half a second after it starts.

Run it with `node spikes/copy-url/run.mjs [path/to/firefox]` (default `/opt/firefox/firefox`).

Result on Linux, Firefox 161: the command's handler writes the clipboard without `clipboardWrite`, because Firefox counts the key press as user activation; the control write, with no key press, fails with "NotAllowedError: Clipboard write was blocked due to lack of user activation." With `clipboardWrite`, both writes succeed. Firefox ESR 140 is checked by the product's own Firefox test (`tests/firefox/copy-url.firefox.test.ts`), which presses the key and runs in CI's `firefox-esr` job.
