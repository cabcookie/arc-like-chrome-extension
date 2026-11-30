# 2026-11-30 · ARC-52 · The command bar keeps its own list of visited pages per Space and does not read Firefox's history or need the `history` permission

- Decided by: Carsten
- Why: Firefox's history mixes all Spaces and cannot tell them apart; the extension already sees the tabs of each Space (ARC-6), and GENESIS.md's requirement 10 now says so
- Instead of: reading Firefox's history with the `history` permission
- Topics: command-bar, permissions, genesis
