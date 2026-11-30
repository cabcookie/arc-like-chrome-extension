# DECISIONS.md — where the decision log lives

The decision log is the folder [`factory/decisions/`](decisions/), one file per decision. Nobody writes entries into this file; it only says how the folder works.

## Reading it

```sh
pnpm decisions                      # every current decision in full, in date order
pnpm decisions --index              # one line each: date, ticket, title
pnpm decisions --all                # superseded decisions too, each marked with what superseded it
pnpm decisions --ticket ARC-22      # only this ticket's decisions
pnpm decisions --topic spaces       # only this topic's decisions
pnpm decisions --since 2026-11-01   # only decisions made on or after this date
```

The filters combine with each other and with `--index` and `--all`. `--ticket` and `--topic` are searches, so they show superseded decisions too, marked; the default output, `--index` and `--since` leave them out. `ls factory/decisions/` lists them by date too.

## Writing one

Add a new file, `factory/decisions/YYYY-MM-DD-<ticket>-<slug>.md`, for example `2026-11-08-ARC-22-spaces-live-in-one-bookmark-folder-each.md`, or `2026-11-30-no-ticket-tickets-live-in-linear.md` when there is no ticket. When the heading names several tickets, the file name takes the first. The slug is the title in lowercase words joined by `-`.

```markdown
# 2026-11-08 · ARC-22 · Each Space keeps its pinned entries in one bookmark folder

- Decided by: Carsten
- Why: one line
- Instead of: the option not taken, one line
- Topics: spaces, bookmarks
- Supersedes: 2026-11-07-ARC-6-an-older-decision.md
```

- **Topics** is required: one or more lowercase tags, separated by commas, so a reader can find every decision on a subject.
- **Supersedes** is optional: the file names of earlier decisions this one replaces, separated by commas. Nobody edits or deletes the old entry; it stays, and `pnpm decisions` leaves it out unless asked.

Only decisions that still bind work after their ticket is done belong here; the title states the decision itself, and a choice that matters only for one ticket goes on that ticket (see "The decision log" in FACTORY.md).

`pnpm gates` checks every file (`node scripts/decisions.mjs --check`): the name pattern, the heading's date and first ticket against the file name, the four required fields, that a current entry's title names a decision rather than a review's outcome, who decided or an answer to questions, and that each `Supersedes:` file exists.
