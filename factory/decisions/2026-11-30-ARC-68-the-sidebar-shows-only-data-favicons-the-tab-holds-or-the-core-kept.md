# 2026-11-30 · ARC-68 · The sidebar shows a favicon only when it is a data: image, the bound tab's own or the one the core kept for a closed entry, and the title's first letter otherwise

- Decided by: coding agent on ARC-68
- Why: loading a favicon from the web would be a network call of the extension's own (principle 3), made outside every Space's container (principle 2); Firefox hands every tab's icon to extensions as a data: image it encodes itself (measured on Firefox 161 for PNG, ICO, SVG, cross-origin and implicit /favicon.ico icons), so nearly every page shows its icon, and a closed entry shows the one its tab last showed
- Instead of: loading every favIconUrl, or fetching favicons in the background script
- Topics: sidebar, privacy, favicons
- Supersedes: 2026-11-30-ARC-33-the-sidebar-shows-only-data-favicons.md
