# 2026-11-30 · ARC-38 · "Copy the current URL" writes the clipboard without the clipboardWrite permission, right after the key press and before anything else waits

- Decided by: coding agent on ARC-38
- Why: Firefox counts the command's key press as user activation and lets the background script write the clipboard (spikes/copy-url/: Firefox 161 writes on the key and refuses a write with no key press; CI's Firefox ESR 140 job runs the same check in `tests/firefox/copy-url.firefox.test.ts`); the activation is short-lived, so the copy does not wait for the Spaces to start
- Instead of: asking for `clipboardWrite`, which ARC-11 did not approve and which would let the extension write the clipboard at any time
- Topics: permissions, clipboard, copy-url, requirement-7
