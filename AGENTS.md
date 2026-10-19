# AGENTS.md — working rules for SALIS AUTO

`CLAUDE.md` imports this file. It is short on purpose: the long version of each
rule lives in the skill or document it points at, and the code is authoritative
over both.

## 1. Where things are

| Package | Path | What it is |
| --- | --- | --- |
| app | `app/` | React + Vite frontend, bilingual AR/EN, guarded by ten static gates |
| server | `server/` | Fastify + Drizzle + PostgreSQL (row-level security) API |
| contract | `packages/contract/` | Shared zod schemas and the error envelope |
| docs | `docs/` | Engineering documentation; `docs/DOCS_INDEX.md` indexes it |
| ledger | `project-control/` | Registries and ratchets CI reads; numbers fall, never rise |

## 2. Checks that must pass for every package you touched

Run them yourself and read the output. Never report a check as green without
having run it; if PostgreSQL is unreachable, say so in the result.

- **`app/`**: `npm run gates && npm run typecheck && npm test`
- **`server/`**: `npm run typecheck && npm test` (the suite needs PostgreSQL;
  `tests/global-setup.ts` says how to start it)
- **`packages/contract/`**: `npm run typecheck && npm test`

Details and the reasoning: `.claude/skills/salis-verify/SKILL.md`. Frontend rules
that the gates enforce (brand hues, tokens, RTL, i18n, no placeholders):
`.claude/skills/salis-frontend/SKILL.md`.

## 3. Migrations

A new migration takes the next free number after the highest file in
`server/drizzle/` at the moment you start, re-checked just before you commit.
Then, in `server/`: `npm run db:snapshot` and `npm run check-migrations`.

## 4. Honesty rules that apply everywhere

- No fabricated results. A feature with no real backing refuses (503
  `external_dependency_unavailable`) or is absent; it never returns a plausible
  value nothing produced. `server/src/integrations/config.ts` describes the
  three-state idiom (`unconfigured` / `mock` / live).
- No placeholder markers (`TODO`, "coming soon", stub returns) in shipped code.
- Secrets come from the environment only, named by key in `server/.env.example`
  and `docs/17_API_INTEGRATION/PROVIDERS.md`, never by value anywhere.

## 5. Government or third-party access

Some of what this product is designed around sits behind a Saudi authority or a
licensed provider (accident reports, vehicle registration, damage assessment,
vehicle history, e-invoicing beyond what ZATCA already publishes). When a task
reaches one of them and the project holds no access agreement, credentials or
published interface for it, **build up to the boundary and stop**:

1. **Define our own port and types** in `server/src/integrations/gov/<authority>.ts`,
   in this product's vocabulary. Every method of the only implementation throws
   `GovAccessNotConfigured` (`server/src/integrations/gov-access.ts`); a route
   maps it with `govAccessUnavailable` to the shared 503 envelope.
2. **No real calls.** Nothing in the repository contacts the authority, and no
   test does either.
3. **No guessed endpoints or fields.** No URL, path, credential name, header,
   request or response field that the authority has not given us in writing.
   Our own types may exist; theirs may not be invented. A `mock` transport is
   not allowed for a government port, because a mock would have to invent their
   answer's shape.
4. **No fake results.** Nothing persisted, displayed or returned may look like
   an answer from the authority. The Integration Center row is `not_connected`,
   and `GET /diagnostics/integrations` reports `configured: false` with no
   environment keys claimed.
5. **Write the doc** `docs/gov-access/<authority>.md` with an `## Open questions`
   section: what we need from them, what we do not know, who decides.
6. **Update the register** `docs/gov-access/REGISTER.md`: one row per
   dependency — authority, status, the source file where the code stops, the
   port, the doc file, and the tasks that use it. Read it before you start:
   if the authority already has a row, extend it rather than adding a second.
7. **Report it.** The final report of any task that touched this section says
   "Gov access found" and lists the rows; otherwise it says "none, checked".

`server/tests/gov-access.test.ts` pins the shape: every port refuses, every
status row is honest, and the register names every port.
