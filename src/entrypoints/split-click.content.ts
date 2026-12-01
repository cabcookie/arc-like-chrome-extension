// The click watch for split pairs (ARC-85). WXT builds it to
// content-scripts/split-click.js and leaves it out of the manifest: the core
// registers it at run time, only while the flag "split-pairs" is on.

import { defineContentScript } from "wxt/utils/define-content-script";
import { watchSplitClicks } from "../adapters/firefox/split-click";

export default defineContentScript({
  matches: ["<all_urls>"],
  registration: "runtime",
  main: () => watchSplitClicks(),
});
