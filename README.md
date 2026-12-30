# SALIS AUTO

Multi-tenant workshop management for the Saudi automotive aftermarket.

**Start with [`docs/00_DOCUMENT_CONTROL/DOCS_INDEX.md`](docs/00_DOCUMENT_CONTROL/DOCS_INDEX.md).** It points at the nine documents that between them explain what this system is, what state it is in, and what still blocks a release.

| If you want | Read |
|---|---|
| What it is and why | [Executive summary](docs/01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md) |
| What is missing or unverified | [Gap report](docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) — read this before trusting anything else |
| How it is built | [Master architecture](docs/14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md) |
| The API | [API overview](docs/17_API_INTEGRATION/API_OVERVIEW.md) |
| Who may do what | [RBAC matrix](docs/19_SECURITY/RBAC_MATRIX.md) |

Every factual document under `docs/` is generated from the implementation — the Drizzle schema, the route files, the shared contract, the migrations, the spec files — and regenerated with `node tools/docs/generate.mjs`. `node tools/docs/check.mjs` fails when the committed documentation differs from a fresh generation, so it cannot drift from the code without breaking the build. The rules those documents are held to are in [the documentation standards](docs/00_DOCUMENT_CONTROL/DOCUMENTATION_STANDARDS.md).

## Running it locally

```
docker compose up --build        # then open http://localhost:3000
```

Without a Docker daemon, `tools/dev/local-up.sh` brings up the same stack on the host — a local PostgreSQL 16 cluster, the API on `:3001`, the Vite dev server on `:5173` — installing dependencies, applying the migrations and seeding the demo tenant on first run. Either way the demo login is `owner@salisauto.sa` / `Salis-Demo-2026`. Both are development-only: every credential in them is a public local default.

## What is in this repository

| Path | What it is |
|---|---|
| `app/` | The React single-page app, packaged for iOS and Android with Capacitor. |
| `server/` | The Fastify API and the PostgreSQL migrations (`server/drizzle`). |
| `packages/contract/` | The zod schemas, permission matrix and business rules that the app and the server share. |
| `site/` | The bilingual saleisco.com company site (static). |
| `sites/salisauto/` | The salisauto.app marketing site and its build scripts. |
| `sites/salisco-next/` | The SALISCO platform site as a Next.js app. |
| `marketing/store/` | The store catalogue that `sites/salisauto` reads at build time. |
| `project/` | The design sources (HTML prototypes, specs, screenshots) that the screen registry and the design-coverage gate read. |
| `project-control/` | Machine-readable registries: screens, permissions, golden paths, release gates. |
| `deploy/` | The API stack every environment runs (`deploy/stack/`), one `.env` template per environment (`deploy/env/`), monitoring and email configuration. |
| `tools/` | The documentation toolchain (`tools/docs`), CI helpers, security and UAT scripts, and the local dev script. |
| `docs/` | The documentation set. Factual documents are generated; see above. |

## Environments

One branch, three deployed environments; the same commit moves from one to the next:
**stage** (internal testing, deployed after green CI on `main`) → **delivery** (client
acceptance, a `vX.Y.Z-rc.N` tag) → **production** (a `vX.Y.Z` tag, after a reviewer
approves). How to set them up: [`deploy/env/README.md`](deploy/env/README.md).

There is no root workspace: run npm commands inside `app/`, `server/` and `packages/contract/`. How the code is layered is in [`ARCHITECTURE.md`](ARCHITECTURE.md); the rules every change must follow are in [`AGENTS.md`](AGENTS.md).

## What was moved out

On 2026-12-07 this repository was reduced to the product. Design media, brand and marketing material, earlier rewrites (`apps-v2/`, `platform/`, `legacy/`), dated audit and QA report folders, exported chats and zip bundles, and one-off plans at the root were removed from the tree. Nothing was deleted from history: the complete earlier state is on the branch `backup/pre-restructure`.
