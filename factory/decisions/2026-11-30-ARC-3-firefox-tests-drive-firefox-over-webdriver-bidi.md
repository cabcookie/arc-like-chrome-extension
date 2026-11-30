# 2026-11-30 · ARC-3 · Firefox tests drive a headless Firefox over WebDriver BiDi, with no WebDriver dependency, and install the build under a test-only add-on id

- Decided by: the ARC-3 coding agent, for pm to review in the PR
- Why: Firefox speaks WebDriver BiDi itself, so a 60-line client in `tests/firefox/bidi.ts` installs the extension and runs code in its pages without geckodriver, Selenium or Playwright to pin and update; the harness's copy of the build gets the add-on id `harness@browse-like-with-arc.test` and the profile pins its `moz-extension://` host, so every extension page has a known URL, while the product build stays without an id; recent Firefox refuses WebDriver navigation to extension pages without `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1`, which only the test Firefox gets
- Instead of: Playwright, whose Firefox build is not the Firefox users run and cannot load extensions; Selenium with geckodriver, two more pinned dependencies for the same protocol; `web-ext run`, which cannot run code in the extension's pages
- Topics: tests, firefox, harness
