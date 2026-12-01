# 2026-12-01 · ARC-79 · The command bar searches with the core's searchSpace request and opens with openSearchResult; a URL shows once, an open entry before an open tab before a closed entry before a visited page

- Decided by: coding agent on ARC-79
- Why: the bar's page stays a view like the sidebar, and an open page is focused instead of opened twice; the ranking (prefix, then word start, then any match; recent first within each) is documented in `src/core/visits/search.ts` for the design proposal part 5 to refine
- Instead of: the bar reading the lists itself, or showing a visited row beside the open tab or entry of the same URL
- Topics: command-bar, messages
