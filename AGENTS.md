# SALIS AUTO — rules for every coding agent

You are working in a git worktree of SalisAuto-Unified. Work only on the task you were given.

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
