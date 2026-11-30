# AGENTS.md

This repository builds a Firefox extension (Chrome later) that brings Arc's sidebar workflow to Firefox. It runs a software factory: tickets live in Linear (team `ARC`), one agent (pm) hands them out, coding agents build them.

## The software factory

Before any work, read these three files in `factory/`:

- `GENESIS.md`: what we build and what you must protect. It wins on what to build.
- `FACTORY.md`: how work moves from ticket to merged code, and what pm and coding agents do.
- `CONFIG.md`: this repository's values: the tracker, the owner, the gate command, the merge rule.

Then read your role: `factory/roles/pm.md` or `factory/roles/coder.md`.

Read the decision log's index with `pnpm decisions --index`, and in full only what touches your ticket (`pnpm decisions --ticket <id>`, `pnpm decisions --topic <tag>`). Record your decisions as new files in `factory/decisions/`, one file per decision, in the format `FACTORY.md` gives.

## Language

Everything durable is in English: tickets, code, code comments, documentation, commit messages, PR text and decisions. Chat with the owner follows the owner's language.

## Commands

- `pnpm gates`: the gate; green before a PR is marked ready.
- `pnpm decisions --index`: the decision log, one line per decision.
- `pnpm test`: the unit tests.
- `pnpm test:firefox`: the tests in a headless Firefox (`docs/testing.md`).
