# 2026-12-01 · ARC-79 · The command bar searches with the core's searchSpace request, opens with openSearchResult, and forgetVisitedPages empties every Space's list; a URL shows once, an open entry before an open tab before a closed entry before a visited page

- Decided by: coding agent on ARC-79, with the design proposal part 5's recommendations that pm passed on
- Why: the bar's page stays a view like the sidebar, and an open page is focused instead of opened twice; a match needs every typed word in the title or URL, ignoring case and accents, and ranks prefix, then word start, then any match, and within each open tabs, then pinned entries, then visited pages, then the most recent, as `src/core/visits/search.ts` documents
- Instead of: the bar reading the lists itself, showing a visited row beside the open tab or entry of the same URL, or ranking by recency before kind
- Topics: command-bar, messages, privacy
