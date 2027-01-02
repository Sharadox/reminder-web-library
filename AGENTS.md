# reminder-web-library: agent guide

Read the workspace guide first, [`../sharadox-tool/AGENTS.md`](https://github.com/Sharadox/sharadox-tool/blob/index/AGENTS.md): its rules are never broken, and its topic files in `../sharadox-tool/agent/topic/` (`library.md` and `engineering-standard.md` here) hold the details. This file holds only what is particular to this repository.

## What it is for

Reminders for web applications: timed Communications sent once by rule unless a condition holds, recorded so each is sent only once, outside quiet hours.

- The tables (`reminder`, `reminder_sent`, `reminder_canceled`) are migrations for any schema (`createReminderMigrations`), built with database-web-library's helpers and following the workspace's Database rules; a migration once merged is never edited (its checksum is recorded), changes are new migrations.
- The engine never sends anything itself: each rule's `holds` and `send` are injected by the application (platform-web-library). Keep it free of mail, account or other domain libraries.
- Time-based behavior is tested with an injected clock (`now`), never the machine's; quiet-time tests cover Lisbon's clock changes.
- Database tests run on PGlite (`createTestReminderDatabase`), which takes a few seconds per test: the timeouts are 120 s.

## Commands

`pnpm install`, then `pnpm verify` runs every quick check (format, lint, type check, unit tests, build); `ship` runs it before pushing. Also:

- **Test:** `pnpm test:unit` (Vitest, 100% coverage), `pnpm test:benchmark`.
- **Build:** `pnpm build`.
- **Documentation:** `pnpm documentation:build` (`documentation-generate`: `documentation.json`, `llms.txt` and the README from the JSDoc and `source/guide/index.md`; never edit those three by hand, `pnpm lint` fails while they are stale).

## Specialist

An agent opened here is this repository's specialist (the workspace guide's "Agents and worktrees"): it changes only this repository, ships with `ship`, `check` and `merge`, and reports back to the orchestrator.

## License

Sharadox Open Source License (Licença de Código Aberto Sharadox), version 0.3.0 (`LICENSE.md`; see `license.md`).
