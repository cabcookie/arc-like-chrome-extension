# 2026-12-01 · ARC-100 · A visited page keeps its favicon as a small data: image, fitted as a pinned tab's, stored once per distinct icon in its Space's "visited:" key

- Decided by: coding agent on ARC-100
- Why: the bar can show a data: image without a network call of the extension's own (principles 2 and 3, as the sidebar does since ARC-33 and ARC-68); one over 8192 characters is scaled to 32 × 32 by the browser and left out if it still does not fit; the record stays version 1, each row `[url, title, time]` gains an optional fourth element, the index of its icon in a new `icons` list, so a site's pages share one copy and a list written before ARC-100 reads as it is; a visit whose tab shows no icon yet keeps the URL's earlier one
- Instead of: the favicon's web address, which the bar could show only by fetching it; or a data: image in every row, which writes a site's icon once per page on each visit
- Topics: command-bar, storage, favicons, privacy
