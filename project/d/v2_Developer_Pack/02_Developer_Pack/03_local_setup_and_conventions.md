# Local Setup and Conventions

| | |
|---|---|
| **Audience** | Engineers setting up a development environment for the first time |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_developer_onboarding.md`, `02_codebase_tour.md`, `../Developer_Pack/02_module_development_guide.md` |

## Summary

How to get the platform running locally and the conventions to follow once it is. Every configuration value is referred to by its environment variable name; no values appear in this document or in any other document in this workspace.

## Prerequisites

| Requirement | Note |
|---|---|
| Node.js | Version matching the project's engine constraint in the package manifest |
| Package manager | The one the repository's lockfile was produced with; do not mix |
| PostgreSQL | Local instance or a managed development database |
| Redis | Local instance for sessions and caching |
| Docker | Optional locally, required to reproduce the production stack |
| Git | With the repository's hooks enabled |

## Environment variables

Configuration is entirely environment-driven. Copy the example environment file the repository provides and fill it from the team's secret store. Never commit a filled file, never paste a value into an issue or a document, and never log one.

| Variable name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `REDIS_URL` | Redis connection for sessions and cache |
| `SESSION_SECRET` | Signs the session cookie |
| `PORT` | Application port |
| `NODE_ENV` | Runtime mode |
| `ZATCA_API_URL` | E-invoicing endpoint for the target environment |
| `ZATCA_CSID` | E-invoicing credential identifier |
| `OPENAI_API_KEY` | Model provider access, consumed through the internal abstraction |

Additional integration variables exist for payments, messaging, email, and calendar. The authoritative list is the example environment file in the repository, not this table.

Use the sandbox endpoint for e-invoicing during development. Submitting development invoices to a production clearance endpoint is the single most damaging local-setup mistake available.

## First run

1. Install dependencies with the repository's package manager, using the lockfile as committed.
2. Create the database and apply the schema. The migration runner lives in the server scripts directory.
3. Seed development data if the repository provides a seed path. A system with no tenant, no user, and no vehicle is difficult to develop against.
4. Start the development server. The client and API are served from one origin, so there is no separate client process to start and no cross-origin configuration to fight.
5. Sign in with a seeded account and confirm a job card can be created end to end.

## Known setup issue

The container image and the Compose stack invoke a migrate script that the package manifest does not currently define, although a runner exists in the server scripts directory. Add the script entry before building a production image. Locally this surfaces as a missing-script error rather than a broken database.

## Conventions

### TypeScript

| Convention | Rule |
|---|---|
| Strictness | Strict mode; the build target is zero type errors |
| Any | Not used. If a type is genuinely unknown, model it as unknown and narrow |
| Shared types | Schema-derived types are shared between client and server rather than duplicated |
| Validation | Zod at every boundary; the schema is the source of the type, not a duplicate of it |

### Naming

| Thing | Convention |
|---|---|
| Variables and functions | camelCase, descriptive over short |
| Booleans | Prefixed with is, has, should, or can |
| Types, interfaces, components | PascalCase |
| Constants | UPPER_SNAKE_CASE |
| Hooks | camelCase with a use prefix |
| Files | Match the primary export |

### Files and structure

Many small files rather than few large ones. Typical file length 200 to 400 lines, 500 as a working ceiling. Organise by feature or domain rather than by file type. When a file grows past the ceiling, extract rather than tolerate.

### Immutability

Create new objects rather than mutating existing ones. This is not stylistic preference: mutation across the client state and server response boundary is where the hardest bugs in this codebase have lived.

### Error handling

Handle errors explicitly at every level. User-facing messages are useful and non-technical; server-side logs carry the detail. Never swallow an error silently, and never surface internal detail to a client.

### Tenancy, always

Every query goes through the storage layer, which requires the tenant identifier. Never build a query in a route handler. Never take a tenant identifier from client input. This is enforced by the layer, but the habit matters because the enforcement is a safety net rather than a substitute for thinking.

## Before you push

| Check | Why |
|---|---|
| Type check passes with zero errors | The build target |
| Lint and format applied | Repository tooling, not personal preference |
| Tests for new behaviour | Coverage target is 80 percent |
| No secrets in the diff | Including in test fixtures and comments |
| No console or debug statements | They reach production otherwise |
| Migration included if the schema changed | A schema change without a migration breaks everyone |

## Open items

- The authoritative environment variable list is the repository's example file; this table is a summary `[to confirm]`.
- Confirm whether a seed script exists and what it produces `[to confirm]`.
