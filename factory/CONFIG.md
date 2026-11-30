# CONFIG.md

The values of this repository's factory. FACTORY.md is copied unchanged between repositories; this file is the one that changes.

| Setting                            | Value |
| ---------------------------------- | ----- |
| Owner (the source)                 | Carsten |
| Product file                       | `factory/GENESIS.md` |
| Decision log                       | `factory/decisions/`, one file per decision; read it with `pnpm decisions` (`--help` lists the options) |
| Tracker (the sink)                 | Linear, team `ARC` (arc-extensions), through the Linear connector |
| Ticket id in commits and PR titles | `ARC-<number>` |
| Initiative for the daily note      | `Arc-like extension` |
| Label for questions to the owner   | `needs-owner` |
| Coding agents in parallel          | 3 |
| A lane is free again               | when pm has reviewed the PR and hands it to the owner; a PR that waits only for the owner holds no lane |
| Expedite lanes                     | 1 |
| Base branch                        | `main` |
| Branch per ticket                  | Linear's branch name for the ticket |
| Gate command                       | `pnpm gates`, green before a PR is marked ready |
| Change fragments                   | None yet |
| Largest code or test file          | 700 lines. Until the file-size check is part of `pnpm gates`, pm checks it in review |
| Merge rule                         | Every PR opens as a draft and waits for the owner's approving GitHub review; then pm marks it ready and squash-merges it. One exception: a PR that changes only developer and agent tooling (scripts outside the gate, session hooks, comments), and no gate, CI workflow, product code, permission or factory rule, which pm checks, ticks "Agent, tooling" and merges. Open question 10 in GENESIS.md may widen this. |
| Daily note                         | Every day at 06:00 Europe/Berlin |
| Runtime                            | Claude Code cloud environment `arc-like-chrome-extension` |
| Browsers for tests                 | Firefox (release) at `/opt/firefox/firefox`, installed by the environment's setup script; `web-ext` on the PATH |
| Language                           | English for everything durable (tickets, code, comments, docs, decisions); chat follows the owner's language (German) |
