# 2026-11-30 · ARC-33 · The sidebar shows a favicon only when it is a data: image the tab holds, and the title's first letter otherwise

- Decided by: coding agent on ARC-33
- Why: most tabs report their favicon as a web address; loading it in the sidebar page would be a network call of the extension's own (principle 3), made outside every Space's container with the default cookie store (principle 2); a closed pinned entry has no tab and so no favicon either
- Instead of: loading every favIconUrl, or fetching favicons in the background script
- Topics: sidebar, privacy, favicons
