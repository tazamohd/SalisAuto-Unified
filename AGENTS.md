# SALIS AUTO — rules for every coding agent

You are working in a git worktree of SalisAuto-Unified. Work only on the task you were given.

## If you are a general-purpose agent

The `agency-*` roster and every other non-`salis-*` agent is deep in its craft and knows
nothing about this repository. That combination is the main way good advice breaks this
codebase, so read this section before writing anything. The full map of which agency agent
to use for which SALIS job is `docs/orchestration/AGENCY-AGENTS.md`.

Six rules where the industry default is a CI failure here:

1. **Blue and orange only.** Success is blue, warning and error are orange, plus an icon and
   text. Green, red, yellow, teal, purple and pink are forbidden brand-wide. Every dashboard
   and design guide in existence recommends status green and error red; both fail
   `check-tokens.mjs`, which classifies each hex by hue band.
2. **Never raise a ratchet.** `project-control/BASELINE.json` pins `inlineTokens` at 3. It may
   fall, never rise. Raising it to admit new code is always the wrong fix — use the token.
3. **Logical CSS only.** `ps-`/`pe-`, `ms-`/`me-`, `start-`/`end-`. A physical `pl-` or `left-`
   silently breaks the mirrored Arabic layout, so a gate fails on it instead.
4. **Every string goes through `t()`,** `aria-label` included, and every key needs an Arabic
   translation. Two gates check this.
5. **Money is `bigint` halalas.** `SAR 18.40` is `1840`. Never `numeric`, never a float, never
   a currency in a column. Timestamps are `timestamptz`.
6. **A cross-tenant read is 404, never 403.** RLS is the security boundary; a 403 confirms the
   record exists, which is the fact isolation protects. A `WHERE` clause never replaces a policy.

Finish by routing through the specialist that owns the gate: `salis-gate-keeper` for anything
under `app/src`, `salis-db-guard` for schema, migrations, RLS or money, `salis-sweeps` and
`salis-acceptance` before a screen is called done. Their verdict beats your own.

When a guide, audit or recommendation of yours conflicts with what the code does, investigate
before complying, and say which you followed. Never weaken a test to get green.

## Goal cascade (`.salis/goals.json`)

This repo's work is organised by a goal cascade kept in `.salis/goals.json`, exported from the
SALIS Goal Control console. Read it at the start of every task. The prose version, with
departments, waves and handoffs, is `docs/orchestration/AGENCY-AGENT-PLAN.md`.

Structure: `nodes` is keyed by ID — 147 of them.
- `G` — the goal: Ship SALIS AUTO.
- `SC1`…`SC5` — ship conditions: what must be true before release.
- `O1`…`O7` — business objectives: what the product must do for a workshop.
- `D1`…`D13` — department goals. `up` lists the SC/O IDs each serves. `D13`
  (Adjacent & Off-Stack) has an empty `up` on purpose: off-stack work serves no ship
  condition and no objective. That is correct, not a gap.
- `A001`…`A121` — agent charters. `up` holds the one department ID.

Each node has `lvl`, `title`, `desc`, `owner`, `status`, `up`.
Allowed `status` values: `todo`, `active`, `risk`, `done`.

Rules:
1. Before starting work, name the agent charter (A-ID) it serves. If none fits, say so and
   stop to ask; don't invent IDs.
2. When you start work on a charter, set its `status` to `active`.
3. When its work is merged and verified (tests pass, build green), set it to `done`.
4. If you hit a blocker, set it to `risk` and append a one-line reason to its `desc`.
5. Only change `status` and `desc` of charters you worked on. Never edit `lvl`, `up`, titles,
   or any SC, O, D or G node; those are set in the console.
6. Mark an SC as met only when the human asks you to, with evidence.
7. Keep the file valid JSON, 2-space indented, and keep `"format": "salis-goals"`.
8. Leave the edited `.salis/goals.json` in the working tree alongside the work it describes.
   You do not commit it — the same rule as every other file here.

## Layout
- `app/` React 18 + Vite 6 + Capacitor 8 (own package.json)
- `server/` Fastify 5 + Drizzle + Postgres 16 (own package.json), migrations in `server/drizzle`
- `packages/contract/` zod contract shared by both (own package.json)
- There is no root workspace: run npm commands inside each package.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) has the folder map, the layer rule and the environment flow. Read it before your first change.

## Server rules
- Every route uses `requirePermission(...)`. Every tenant table gets row-level security and is read/written through `withTenant()`. Copy the policy style of the latest migrations (0085, 0086).
- Migrations are hand-written SQL. After writing one and its journal entry run `npm run db:snapshot`, then `npm run check-migrations`. Use the migration number range given in your task brief.
- Add or extend the zod entity in `packages/contract` first, then the route, then the screen.
- Configuration: read settings from the validated config (`server/src/platform/config`, which composes `env.ts` and the auth, integrations and AI loaders), never from `process.env` in a route or service. A new variable goes into the owning loader's zod schema and its NAME into `server/.env.example`. `APP_ENV` (`local | test | stage | delivery | production`) says which environment this is; `NODE_ENV` only says how the code behaves.
- Layers: a new route file calls a service instead of importing `drizzle-orm`, and nothing outside `src/routes/` imports from it. Every business module follows `src/modules/payments/`: HTTP stays in `src/routes/<domain>.ts`, rules go in `src/modules/<domain>/<domain>.service.ts`, and queries only in `<domain>.repository.ts`. When a service needs something a route file owns, the route passes it in as a small interface (see `PaymentsLedger`, `JobFlow`). `npm run check-layers` counts today's exceptions against `server/scripts/layers-baseline.json`; the counts may fall, never rise. After moving code out, record the lower number with `node scripts/check-layers.mjs --update-baseline`.
- Where things live: tables in `src/db/schema/<domain>.ts` (re-exported by `src/db/schema/index.ts`, so keep importing from `db/schema`); generic collection definitions in `src/registry/domains/<domain>.ts`; their write rules in `src/writers/<topic>-writers.ts`; notifications in `src/notifications/`. A service export must not share a name with a `@salis/contract` export, or the documentation generator lists a contract that is not there.
- Deploy: one stack (`deploy/stack/`) and one deploy workflow (`.github/workflows/deploy-api.yml`) serve stage, delivery and production. Never copy the stack per environment or spell an environment's paths in a script: add the difference to `deploy/stack/env.sh`, and add new variable NAMES to each `deploy/env/*/.env.example`.
- Tests: `npm test` in `server/` needs Postgres. If no database is reachable, say so; never claim it passed.

## Frontend rules (CI enforces these)
- Colors: only blue and orange hues from the tokens in `app/src/styles/tokens/*.css`. No green, red, yellow, purple. Success = blue, warning/error = orange, plus icon and text.
- No hex literals; use tokens. Logical CSS only (`margin-inline-start`, never `margin-left`).
- Arabic and English for every string. aria-labels are translated strings.
- No TODO, FIXME, lorem, fake data, stub returns, or "coming soon".
- Layers: screens reach the API through the hooks and repository in `app/src/data/`, not with their own `fetch()`; `components/`, `lib/` and `data/` never import from `screens/`. `npm run check-layers` (part of `gates`) holds today's exceptions in `app/scripts/layers-baseline.json` as a ceiling that may only go down.
- Register new screens the way neighbouring screens are registered, then `npm run registry`.

## Always
- Before finishing, from `app/`: `npm run gates && npm run typecheck && npm test`. From `server/` and `packages/contract/`: `npm run typecheck && npm test`. Fix red; report real output.
- Then, from the repo root: `node tools/docs/generate.mjs` and `node tools/docs/check.mjs` (must print PASSED). Leave the regenerated `docs/` and `project-control/` files in the working tree with your change. If your change alters something an authored document states (executive summary, master or security architecture, an ADR), update that document and its `**Last reviewed:**` date. Never hand-edit a file whose first line says GENERATED FILE.
- Do not run `git add`, `git commit` or `git push`. Leave changes in the working tree for the orchestrator.
- Do not add dependencies. Do not edit `project-control/BASELINE.json`. Do not touch `.env*` or secrets; the only exception is adding variable NAMES (no values) to `.env.example`.

## Government and third-party access
- Never call a real government or payment endpoint, never guess an endpoint, field name or signing scheme, and never return a made-up 'verified' result.
- Build our own port (interface and types), the tables, the screens and the tests up to the boundary. An unconfigured integration returns an explicit `GovAccessNotConfigured` error with a localized message.
- All such code lives under `server/src/gov/` (`ports/` for our interfaces, `adapters/` for provider code). Before building anything that talks to a government or regulated authority, read `docs/gov-access/REGISTER.md` and reuse an existing port and the `gov_integrations` table instead of making a new one.
- When you finish, add or update rows in `docs/gov-access/REGISTER.md` for every government dependency you found or touched, including ones you only discovered on the way: the authority, the exact source file where our code stops, the port it implements, the doc file with the open questions, and which other tasks or screens use or would reuse it (search the code and `docs/` for similar needs and list them). Do this even when the answer is 'none found' (write one line saying you checked).
- Test servers exist only inside test files. Write what is still needed to `docs/gov-access/<name>.md` as open questions, not as TODO comments in code.
- Do not change files outside your task's scope. If you need a shared file (contract index, route registration, i18n catalog), add the smallest possible edit.
- If something blocks you, stop and report exactly what and why. Do not guess.
- Final report: outcome (done | blocked | needs_human), files changed, commands run with results, anything not verified.
