# 2026-11-30 · ARC-71 · A favicon over the 8192-character cap is scaled down to a 32 × 32 px PNG by the browser adapter, from the data: image the tab holds, and kept if it then fits

- Decided by: coding agent on ARC-71
- Why: pages that link only a large icon (192 px and up) would otherwise lose it once their tab closes; the core stays browser-agnostic behind a new `ImageAdapter.scaleDown`, called once per new tab favicon; Firefox decodes with an `<img>` (its `createImageBitmap` cannot decode SVG) and draws on an `OffscreenCanvas` in the background script, so nothing is fetched (principles 2 and 3); a 32 × 32 PNG takes at most about 5 600 characters even from noise, so every icon Firefox can decode is kept and none falls back to the letter for its size; an image it cannot decode is not kept; 500 icons of 192 px scale down in about 260 ms in Firefox 161, outside the sidebar's render path
- Instead of: raising the cap, storing the icon at full size, or `createImageBitmap` alone, which loses SVG icons
- Topics: favicons, storage, privacy
