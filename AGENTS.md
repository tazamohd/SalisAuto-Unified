# SALIS AUTO — rules for every coding agent

You are working in a git worktree of SalisAuto-Unified. Work only on the task you were given.

## Layout
- `app/` React 18 + Vite 6 + Capacitor 8 (own package.json)
- `server/` Fastify 5 + Drizzle + Postgres 16 (own package.json), migrations in `server/drizzle`
- `packages/contract/` zod contract shared by both (own package.json)
- There is no root workspace: run npm commands inside each package.

## Server rules
- Every route uses `requirePermission(...)`. Every tenant table gets row-level security and is read/written through `withTenant()`. Copy the policy style of the latest migrations (0085, 0086).
- Migrations are hand-written SQL. After writing one and its journal entry run `npm run db:snapshot`, then `npm run check-migrations`. Use the migration number range given in your task brief.
- Add or extend the zod entity in `packages/contract` first, then the route, then the screen.
- Tests: `npm test` in `server/` needs Postgres. If no database is reachable, say so; never claim it passed.

## Frontend rules (CI enforces these)
- Colors: only blue and orange hues from the tokens in `app/src/styles/tokens/*.css`. No green, red, yellow, purple. Success = blue, warning/error = orange, plus icon and text.
- No hex literals; use tokens. Logical CSS only (`margin-inline-start`, never `margin-left`).
- Arabic and English for every string. aria-labels are translated strings.
- No TODO, FIXME, lorem, fake data, stub returns, or "coming soon".
- Register new screens the way neighbouring screens are registered, then `npm run registry`.

## Always
- Before finishing, from `app/`: `npm run gates && npm run typecheck && npm test`. From `server/` and `packages/contract/`: `npm run typecheck && npm test`. Fix red; report real output.
- Do not run `git add`, `git commit` or `git push`. Leave changes in the working tree for the orchestrator.
- Do not add dependencies. Do not edit `project-control/BASELINE.json`. Do not touch `.env*` or secrets; the only exception is adding variable NAMES (no values) to `.env.example`.

## Government and third-party access
- Never call a real government or payment endpoint, never guess an endpoint, field name or signing scheme, and never return a made-up 'verified' result.
- Build our own port (interface and types), the tables, the screens and the tests up to the boundary. An unconfigured integration returns an explicit `GovAccessNotConfigured` error with a localized message.
- All such code lives under `server/src/gov/` (`ports/` for our interfaces, `adapters/` for provider code). Before building anything that talks to a government or regulated authority, read `docs/gov-access/REGISTER.md` and reuse an existing port instead of making a new one. The integration-status tables are `integrations` and `integration_events` (`server/drizzle/0108_integration_center.sql`, reached through `server/src/integrations/center/service.ts` — row G-02 in the register). There is **no** `gov_integrations` table; this line used to name one and three separate agents each lost time looking for it. Note that those tables hold a *configured* provider's status, so an integration that has no provider yet has nothing to put in them: it raises `GovAccessNotConfigured` from its port and the route turns that into a 503. `server/src/gov/ports/online-payment.ts` (G-16) and `server/src/gov/ports/bank-feed.ts` (G-17) are the two worked examples.
- When you finish, add or update rows in `docs/gov-access/REGISTER.md` for every government dependency you found or touched, including ones you only discovered on the way: the authority, the exact source file where our code stops, the port it implements, the doc file with the open questions, and which other tasks or screens use or would reuse it (search the code and `docs/` for similar needs and list them). Do this even when the answer is 'none found' (write one line saying you checked).
- Test servers exist only inside test files. Write what is still needed to `docs/gov-access/<name>.md` as open questions, not as TODO comments in code.
- Do not change files outside your task's scope. If you need a shared file (contract index, route registration, i18n catalog), add the smallest possible edit.
- If something blocks you, stop and report exactly what and why. Do not guess.
- Final report: outcome (done | blocked | needs_human), files changed, commands run with results, anything not verified.
