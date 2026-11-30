# 2026-11-30 · ARC-33 · The address field navigates only text that reads as a web address or about:blank, and sends no other text anywhere

- Decided by: coding agent on ARC-33, with pm
- Why: a search with Firefox's default engine needs the `search` permission, which the owner has not approved yet; until then, text with a space, a single word without a dot, or another scheme (javascript:, data:, file:) stays in the field unsent; `addressToUrl` in `src/core/sidebar/address.ts` answers undefined for exactly the text a later search takes over; a host gets https://, localhost and an IP address get http://
- Instead of: adding the `search` permission in ARC-33, or sending other text to a fixed search engine
- Topics: sidebar, address, permissions
