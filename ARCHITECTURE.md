# Architecture

This page describes how SALIS AUTO is put together: what lives where, which code may call which, and how a change gets from a commit to a customer. The rules for making changes are in [`AGENTS.md`](AGENTS.md). The detailed, generated design documents are under [`docs/`](docs/00_DOCUMENT_CONTROL/DOCS_INDEX.md).

## The repository

| Folder | What it holds |
|---|---|
| `app/` | The React single-page app, also packaged for iOS and Android with Capacitor. |
| `server/` | The Fastify API. Its migrations are in `server/drizzle/`. |
| `packages/contract/` | The zod schemas, permission matrix and pure business rules that the app and the server share. |
| `site/`, `sites/` | The marketing sites. |
| `project/` | The design sources that the screen registry and the design-coverage gate read. |
| `project-control/` | Machine-readable registries: screens, permissions, golden paths, release gates. |
| `deploy/` | One API stack (`deploy/stack/`) plus one `.env` template per environment (`deploy/env/`). |
| `tools/` | The documentation generator, CI helpers, security and UAT scripts, and local dev scripts. |
| `docs/` | The documentation. Factual pages are generated from the code by `tools/docs`. |

## The server: three layers per business module

A request passes through three layers. Each layer only calls the one below it.

```
HTTP        server/src/routes/<domain>.ts                    parse, check permission, open the tenant transaction, shape the reply
  │
Rules       server/src/modules/<domain>/<domain>.service.ts  use cases, state changes, validation, audit
  │
Data        server/src/modules/<domain>/<domain>.repository.ts  the Drizzle queries, and nothing else
  │
Database    server/src/db/  (schema/<domain>.ts, tenant.ts)     PostgreSQL 16 with row-level security
```

- **To find a feature**, open `server/src/modules/<domain>/` for its rules and queries and `server/src/routes/<domain>.ts` for its endpoints. There are about 120 modules, each named after the business area it serves: `invoices`, `repair-cases`, `payments`, `procurement` and so on.
- **The tenant boundary is the database itself.** A route opens `withTenant(db, principal, tx => ...)`. That sets the organisation on the transaction, and Postgres row-level security filters every query that runs on `tx`. Services and repositories receive `tx`; they never open their own connection.
- **Permissions are checked in the route**, with `requirePermission(principal, '<module>', '<action>')`. Requests are denied by default: a route without a check does not answer.
- **Errors** are thrown as typed HTTP errors (`server/src/http/errors.ts`). One central handler in `app.ts` turns them into JSON. It uses `server/src/platform/http/db-errors.ts` to translate Postgres constraint errors into readable messages.
- **The generic collections engine** (`routes/collections.ts`, configured by `server/src/registry/`) serves the many simple list, read and edit screens from one table of definitions. Their extra write rules live in `server/src/writers/`.

Other server folders:

| Folder | What it holds |
|---|---|
| `platform/config/` | The one validated configuration, composed from the env, auth, integrations and AI loaders. |
| `platform/http/` | HTTP plumbing shared by every route. |
| `db/` | The Drizzle schema (one file per domain in `db/schema/`) and `withTenant()`. |
| `auth/`, `security/` | Sign-in, sessions, the permission check, and field encryption. |
| `audit/` | The audit log writer. |
| `accounting/`, `zatca/`, `gov/` | The ledger, Saudi e-invoicing, and the ports for government services. A government integration that is not configured says so; it never pretends. |
| `notifications/` | In-app, push and message notifications. |
| `services/` | A few use cases that span several modules. |
| `jobs/`, `retention/`, `expiry/` | Scheduled and background work. |

## The app: one way to reach the API

```
screens/        what the user sees; one folder per area
  │
data/           hooks such as useCollection, plus data/repository/ (a live HTTP backend and a demo backend)
  │
request()       data/repository/http.ts: one place for the auth header and error parsing
  │
the API
```

- `components/` holds reusable UI and `lib/` holds pure helpers. Neither ever imports from `screens/`.
- New screens are registered next to their neighbours, then `npm run registry` updates the screen registry.

## Keeping it that way

These checks run in CI. Each counts today's exceptions and fails if a count goes up.

| Check | What it guards |
|---|---|
| `server/scripts/check-layers.mjs` | Route files that query the database (only the health ping remains). Lower layers importing from `routes/`. Module files other than `*.repository.ts` that use Drizzle. |
| `app/scripts/check-layers.mjs` | Files outside `data/` that call `fetch`. Shared code importing from `screens/`. |
| `tools/docs/check.mjs` | The generated documentation still matches the code. |
| `server/scripts/check-migrations.mjs` | The migrations and the schema still agree. |

## Environments

There is one branch, `main`, and one build. The same commit is promoted through three environments, which differ only in configuration and data:

```
stage  ──────────────►  delivery  ──────────────►  production
internal testing        client acceptance          real customers
every green merge       tag vX.Y.Z-rc.N            tag vX.Y.Z + a reviewer's approval
synthetic seed data     the UAT tenant             real data, backed up before each migration
```

- `APP_ENV` (`local | test | stage | delivery | production`) tells the code which environment it is in. `NODE_ENV` only says how the code is built.
- One stack (`deploy/stack/`) and one workflow (`.github/workflows/deploy-api.yml`) deploy all three.
- How to set each environment up: [`deploy/env/README.md`](deploy/env/README.md).
