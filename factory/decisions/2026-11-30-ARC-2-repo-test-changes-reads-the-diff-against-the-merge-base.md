# 2026-11-30 · ARC-2 · repo:test-changes flags removed test names, added skip markers and removed lines inside an assertion, read from the diff against the merge base

- Decided by: the ARC-2 coding agent, for pm to review in the PR
- Why: a line-based reading needs no parser for Vitest and node:test alike and catches every case FACTORY.md names; a test that moves to another file, or an assertion that moves, cancels out and is not flagged; a renamed test is flagged, since a reviewer cannot tell a rename from a removal without reading it; files under `tests/` and every `*.test.*` or `*.spec.*` file are test files
- Instead of: parsing the test files into syntax trees, which costs a parser dependency for each test style, or comparing test counts, which misses a removed assertion and a changed expected value
- Topics: factory, gate, tests
