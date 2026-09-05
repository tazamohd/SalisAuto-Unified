# A — Architecture & repository cartography (read-only scan)

Scope: root manifests/configs, `app/`, `server/`, `packages/`, `apps-v2/`, `legacy/salis-gms`,
`legacy/gms-design-system`, `legacy/erp-scaffold`, `platform/super-app`, `sites/`, `site/`,
`project-control/`, `.github/workflows/`. Every command below is quoted from a `package.json`
or a workflow file; nothing is inferred. No installs, builds or tests were run.

---

## 1. Runnable applications

### 1.1 `app/` — SALIS AUTO client (live product line)

| Field | Value |
|---|---|
| Stack | React 18.3 + Vite 6 + TypeScript 5.7 + Tailwind 3.4, React Router 6, TanStack Query 5, Zustand 5, Zod 3; Capacitor 8 (`android/`, `ios/`) for mobile shells |
| Entry point | `app/index.html` -> `app/src/main.tsx` -> `app/src/App.tsx`; routing in `app/src/routes/index.tsx` with `SpecScreenResolver.tsx` + `RequireAccess.tsx` |
| Dev | `npm run dev` (vite) |
| Build | `npm run build` = `tsc -b && vite build` |
| Test | `npm test` = `vitest run`; `npm run coverage`; E2E via `npm run smoke`, `npm run golden`, `npx playwright test e2e/a11y.spec.ts` |
| Gates | `npm run gates` (registry, check-no-fake, check-tokens, check-i18n, check-a11y, check-headers, check-registry-ratchet, lint:css, lint:a11y), plus `check-bundle`, `certify`, `verify:api` |
| Files | `app/src` 550, `app/tests` 113, `app/e2e` 49 |
| Builds in CI? | Yes — `ci.yml` job `build` runs typecheck -> test -> build -> 8 gate steps; `e2e`, `golden` (ratcheted), `a11y` jobs depend on it. Also built by `deploy-pages.yml`, `vercel.json`, `netlify.toml`, root `Dockerfile` |
| Classification | **Live product line — the CI-governed root** |

Notable: screens are organised by surface under `app/src/screens/` (36 domains: workshop, finance,
inventory, registry, hr, crm, insurance, accounting, portals, customer-app, call-center, ...), driven by a
generated registry (`app/src/data/generated/master-registry.ts`, `app/src/screens/registry.ts`).
Data access is centralised in `app/src/data/http/{client,repository,endpoints,auth}.ts`;
`endpoints.ts` is a total `Record<CollectionKey, string | null>` mapping collections onto the REST contract.

### 1.2 `server/` — SALIS AUTO API (live product line)

| Field | Value |
|---|---|
| Stack | **Fastify 5** (not Express — `package.json` description and deps say Fastify) + Drizzle ORM 0.45 + `postgres` 3.4 on PostgreSQL with row-level security; `@fastify/{cors,helmet,rate-limit}`, `jose` JWT, `@node-rs/argon2`, `ulid`, Zod |
| Entry point | `server/src/index.ts` -> `server/src/app.ts` |
| Dev / start | `npm run dev` = `tsx watch src/index.ts`; `npm start` = `tsx src/index.ts` |
| Build | No build script — runs from TypeScript via `tsx`. Verification is `npm run typecheck` (`tsc --noEmit`) |
| Test | `npm test` = `vitest run`; CI uses `npx vitest run --reporter=verbose` |
| DB | `db:generate` (drizzle-kit), `db:migrate`, `db:seed`, `db:reset`, `check-migrations`, `rbac-lab` |
| Files | `server/src` 60, `server/tests` 35 test files, `server/drizzle` 19 (14 numbered SQL migrations `0000_init` -> `0013_money_and_quantity_invariants` + meta) |
| Builds in CI? | Yes — jobs `server-typecheck` (installs `packages/contract` then `server`, typecheck + `check-migrations`) and `server-test` (Postgres 16 service, two-role RLS setup: `DATABASE_ADMIN_URL` owner vs `DATABASE_URL` = `salis_app`) |
| Classification | **Live product line** |

Route surface (`server/src/routes/`): workshop, workshop-reports, invoices, inventory, estimates,
estimate-otp, procurement, payroll, leave, obd, insurance-claims, history, fleets, finance-reports,
crm, collections, bank, approvals, public, health. Auth is a full module (`server/src/auth/*`:
jwt, tokens, sessions, otp, password, providers, rbac, rbac-data), plus `server/src/security/*`
(permissions, approvals, sod, principal, actions) and `server/src/audit/audit.ts`.

### 1.3 `packages/contract` — `@salis/contract` (live shared library)

| Field | Value |
|---|---|
| Stack | Pure TypeScript + Zod, source-only (`exports: "./src/index.ts"`, no build step) |
| Entry | `packages/contract/src/index.ts`; second entry `./rules` -> `src/rules/index.ts` |
| Scripts | None (no build/test) — consumed as source |
| Files | 32 (`entities/` 21: jobCard, invoice, estimate, customer, vehicle, appointment, part, payment, fleet, crm, hr, insurance, loan, procurement, savedReport, bankStatement, feedback, public, common; `rules/` 8: money, inventory, workshop, approvals, hr, loans, procurement) |
| Builds in CI? | Yes indirectly — `npm ci` in `server-typecheck`, `server-test`, and audited in `security` |
| Classification | **Live shared library** |

### 1.4 `apps-v2/` — Prisma rewrite (frozen import / parallel rewrite)

| Field | Value |
|---|---|
| Stack | npm workspaces (`packages/*`, `apps/*`), Node >=20. `@salis/api`: **Express 4** + Prisma 5.22 + bcryptjs + jsonwebtoken + pino + helmet. `@salis/web`: React 18 + Vite 5 + Tailwind. `@salis/shared`: TS types/i18n/rbac + generated screen data |
| Entry points | `apps-v2/apps/api/src/index.ts`; `apps-v2/apps/web/src/main.tsx` -> `src/app/App.tsx` |
| Dev | `npm run dev:web` / `npm run dev:api` (root: `npm run dev --workspaces`) |
| Build | root `npm run build` = shared -> api (`tsc -b`) -> web (`tsc -b --noEmit false && vite build`) |
| Test | **None.** No test script anywhere in the workspace; 0 files matching `*test*` |
| DB | Prisma: `db:generate`, `db:migrate`, `db:deploy` (`prisma migrate deploy` + `applyRls.ts`), `db:push`, `db:seed`, `db:reset`; 3 migrations (`20260901021958_init`, `..._teams_and_notification_prefs`, `..._receipt_soft_delete`), plus `prisma/rls.sql`, `prisma/roles.sql` |
| Files | web/src 328 (307 screen files — most in `X.tsx` / `XMobile.tsx` pairs), api/src 32, shared/src 8 |
| Builds in CI? | **No.** No workflow references `apps-v2` |
| Classification | **Frozen import / parallel rewrite, un-CI'd and untested** |

Also present: `apps-v2/tools/dc2tsx.mjs` (`npm run screens:generate`) — screens are generated from the
Claude-Design HTML handoff in `project/`, which explains the 307-file screen count.

### 1.5 `legacy/salis-gms/` — Replit-era GMS (frozen import, largest codebase)

| Field | Value |
|---|---|
| Stack | Express + Drizzle + Neon serverless Postgres + Vite/React client with Radix UI/shadcn, react-hook-form, Sentry, PayPal SDK; modular server (controllers/services/repositories/domain/dto/validators per module) |
| Entry points | server `legacy/salis-gms/server/index.ts`; client `legacy/salis-gms/client/` |
| Dev | `npm run dev` = `cross-env NODE_ENV=development tsx server/index.ts` |
| Build | `vite build && esbuild server/index.ts --platform=node --bundle --format=esm --outdir=dist`; `npm start` = `node dist/index.js` |
| Test | `npm test` = `vitest run`; `test:coverage`; `lint`, `lint:arch` (`scripts/check-architecture.mjs`) |
| DB | `db:push`, `db:migrate`, `db:check-drift`, `db:baseline-stamp`, `db:seed:demo`; 4 SQL migrations in `migrations/` (`0000_baseline` ... `0003_licensing_tables`) on an 11,681-line `shared/schema.ts` |
| Files | 1,195 total (server 683, client 448); 243 server test files, 1 client test; 73 route modules in `server/routes/`; 38 domain modules in `server/modules/`; 213 client pages |
| Builds in CI? | **No.** No workflow references `legacy/` |
| Classification | **Frozen import — richest feature surface, no CI, no ownership** |

### 1.6 `legacy/gms-design-system/` — design-system rebuild (scaffold)

Stack: same Replit template as salis-gms (`name: rest-express`), but **no `server/` directory** — its
`build:server` script is guarded with `test -f server/index.ts || (echo 'skipping...' && exit 0)`.
Build = `vite build`. Test = `vitest run`. 78 files, 14 client pages (login, dashboard, job-cards,
customers, vehicles, appointments, invoices, payments, parts, suppliers, users, analytics,
account-locked, advanced-settings) plus ~20 planning markdown docs. Not in CI. **Scaffold.**

### 1.7 `legacy/erp-scaffold/` — Vite ERP scaffold

Stack: React **19** + Vite 6 + wouter + recharts + react-i18next + `@google/genai`, Express 5 in a
single `server.ts`. Dev `tsx server.ts`; build `vite build && esbuild server.ts ... --outfile=dist/server.cjs`;
`lint` = `tsc --noEmit`. **No test script.** 44 files, 16 pages. Not in CI. **Scaffold.**

### 1.8 `platform/super-app/` — shared rails (scaffold / library)

`platform/super-app/platform` is `@salis/platform`: Drizzle 0.39 + `pg` + argon2/bcryptjs + otpauth.
Scripts are **DB-only** (`db:generate`, `db:migrate`, `db:push`, `db:studio`) — no dev, build, start or
test, and no HTTP entry point. Modules: `identity/` (signup, sessions, oauth, twofa, users) and
`wallet/` (accounts, holds, postTransaction, reconcile, sweeper), 7 SQL migrations including
journal-immutability and balanced-journal constraints. 61 files under `platform/super-app`
(plus `platform.bundle` and `platformexport.tar.gz` archives). Not in CI. **Scaffold / library.**

### 1.9 `sites/` and `site/` — static marketing sites

`sites/salisauto` and `sites/salisco` are plain static generators: `build.mjs` / `build-resources.mjs`
run with bare `node`, no `package.json`, no dependencies, no tests (145 files across `sites/`).
`site/` is the Salisco corporate site: 10 files, `index.html` + `assets/` + `versions/`. Not in CI.
**Scaffolds / frozen imports** — no runtime coupling to the product lines.

### 1.10 `project-control/` — governance, not an app

29 files. `release-gates.mjs` (bare `node project-control/release-gates.mjs`) evaluates fourteen
release blockers against real evidence and writes `RELEASE_GATES.json` with a PASS / FAIL /
UNCHECKABLE vocabulary. `STATUS.json`, `BASELINE.json`, `MASTER_REGISTRY.json`, `BLOCKERS.json`,
`GOLDEN_PATHS.json`, `TEST_STATUS.json`, `RISK_REGISTER.json` are the ratchet inputs consumed by the
`app/` gates and asserted fresh in CI (`git diff --exit-code -- project-control/ docs/ ...`).

### 1.11 CI summary (`.github/workflows/`)

- `ci.yml` — jobs: `build`, `e2e`, `golden`, `a11y` (all `working-directory: app`), `server-typecheck`,
  `server-test` (Postgres 16 service), `security` (gitleaks + `npm audit --audit-level=high` on
  `app`, `server`, `packages/contract`). Node 22.
- `deploy-pages.yml` — builds only `app/` (Node 20) and deploys `app/dist` to GitHub Pages on `main`.
- `pr-report.yml` — non-blocking (`continue-on-error`) typecheck/test/build report for `app` and `server`.
- **Nothing in CI touches `apps-v2/`, `legacy/`, `platform/`, `sites/`, `site/`.**

---

## 2. Dependency graph

```
                       packages/contract  (@salis/contract, Zod, source-only)
                          ^                    ^
        alias "@contract" |                    | paths "@salis/contract", "@salis/contract/rules"
                          |                    |
                        app/  -- HTTP -->  server/  -->  PostgreSQL (Drizzle, 14 migrations, RLS)
                       (Vite 6)          (Fastify 5)
                          |
                          +-- Capacitor 8 --> app/android, app/ios

apps-v2/  (isolated workspace, no edge to anything above)
   @salis/web --> @salis/shared <-- @salis/api --> PostgreSQL (Prisma, 3 migrations)
   @salis/web/src/dc + tools/dc2tsx.mjs <-- project/ (Claude-Design HTML)

legacy/salis-gms         — self-contained (own client + server + shared/schema.ts). No edges.
legacy/gms-design-system — self-contained client only. No edges.
legacy/erp-scaffold      — self-contained. No edges.
platform/super-app       — self-contained DB library. No edges, no consumer.
sites/, site/            — static. No edges.
project-control/         — data consumed by app/ gate scripts and CI; produces no code.
```

Evidence:

- `packages/contract` **is** the shared contract, and it is shared asymmetrically: `server/` imports it in
  **30 files** (including 15+ test files), `app/` in only **4 files** —
  `screens/crm/{ConvertLeadModal,CrmTaskFormModal,LeadFormModal,LeadForm,OpportunityFormModal}.tsx`
  and `screens/registry/{VehicleForm,CustomerForm,FleetRenewModal,FleetAccountFormModal}.tsx`.
- Wiring: `app/vite.config.ts:12` and `app/tsconfig.json:25` alias `@contract` ->
  `../packages/contract/src/index`; `server/tsconfig.json:21-22` maps `@salis/contract` and
  `@salis/contract/rules`. Both consume **source**, not a build artefact — so `packages/contract` has no
  build script and cannot be versioned independently today.
- `rg` for `apps-v2|legacy/|salis-gms` across `app/src`, `server/src`, `packages/contract/src` returns
  **zero hits**: the three lines are completely disjoint at the code level. They collide only on the
  database and the product concept.
- Inside `apps-v2`, 19 files import `@salis/shared`; `@salis/shared` is the v2 analogue of
  `packages/contract` and duplicates its role (`rbac.ts`, `types.ts`, `i18n.ts`).

---

## 3. Duplicate / conflicting modules by capability

`A` = `app/` + `server/` (+ `packages/contract`). `G` = `legacy/salis-gms/`. `V` = `apps-v2/`.

| Capability | A — app/ + server/ | G — legacy/salis-gms/ | V — apps-v2/ | More complete, and why |
|---|---|---|---|---|
| **Auth / RBAC / sessions** | `server/src/auth/` (17 files: jwt, tokens, sessions, otp, password, providers, rbac, rbac-data, context, config) + `server/src/security/` (permissions, sod, approvals, principal, actions); `packages/contract/src/rbac.ts`; `app/src/data/{auth,http/auth}.ts`, `app/src/screens/auth/`. Tests: `auth`, `authz-matrix`, `authz-sod`, `rbac-matrix`, `rbac-parity`, `rbac-lab`, `otp-privileges`, `isolation` | `server/auth.ts`, `rbac-config.ts`, `rbac-middleware.ts`, `routes/auth.ts`, `shared/rbac.ts`, `server/scripts/{create-all-roles,assign-user-roles,seed-rbac}.ts` | `apps/api/src/auth/{tokens,middleware,totp}.ts`, `routes/auth.ts`, `packages/shared/src/rbac.ts` | **A.** Only line with an RBAC parity test, an SoD model and DB-level tenant isolation proven by `isolation.test.ts` against a non-superuser role in CI (`server-test`). G has breadth but one monolithic middleware; V has no tests at all. |
| **Job cards / workshop** | `server/src/routes/workshop.ts`, `workshop-reports.ts`; `contract/entities/jobCard.ts`, `rules/workshop.ts`; `app/src/screens/workshop/` (30 files incl. JobCards, JobCardDetail/Form/Print, StageFrame). Tests: `workshop-qc`, `workshop-reports`, e2e specs | `server/modules/jobcards/` (controllers/services/repositories/domain/dto/validators/`__tests__`), `modules/garage/`, `routes/{technicians,service-bays,quality-control}.ts` | `apps/api/src/routes/workshop.ts`, `domain/jobState.ts`; web `JobCard*.tsx` | **G on breadth, A on provability.** G has a layered DDD module with its own `__tests__` plus service-bay and QC routes A lacks; A expresses the state machine as one shared Zod rule enforced on both sides, with 23 measured golden paths. |
| **Inventory / parts** | `server/src/routes/inventory.ts`; `contract/entities/part.ts`, `rules/inventory.ts`; `app/src/screens/inventory/` (17 files: ledger.ts, movementApi, movementKinds, reservations). Tests: `inventory-enforcement.test.ts`, `e2e/inventory-consumption.spec.ts` | `server/modules/inventory/` (full layered module + `__tests__`), `routes/{auto-reorder,parts-recommendations,catalogs,forecasting-demand}.ts` | `apps/api/src/routes/inventory.ts` | **G on features** (auto-reorder, demand forecasting, catalogues have no A equivalent); **A on correctness** — movement ledger + `rules/inventory.ts` + a dedicated enforcement test and a DB invariants migration (`0013_money_and_quantity_invariants.sql`). |
| **Invoicing / payments / tax** | `server/src/routes/{invoices,bank,collections,finance-reports}.ts`; `contract/entities/{invoice,payment,bankStatement}.ts`, `rules/money.ts`; `app/src/screens/finance/` (12 files) + `screens/accounting/`. Tests: `estimate-money`, `finance-reports`, `db-invariants`, `report-collections`, `e2e/accounting-reconciliation` | `server/modules/invoices/` (+`events/`, `__tests__`), `modules/payments/`, `routes/{financial,supplier-payments,payments-gateway.routes,tax-config.routes}.ts`, `shared/{vatUtils,zatcaUtils}.ts` (+ tests), PayPal/Stripe SDKs, migration `0002_invoice_number_per_garage.sql` | `apps/api/src/routes/accounting.ts`, `domain/{money,pdf}.ts` | **Split — the sharpest conflict.** G is the only line with ZATCA e-invoicing, VAT utilities and real payment-gateway integrations; A is the only line with money invariants enforced in SQL and a bank-reconciliation screen under axe/golden gates. Neither is a superset. |
| **Customers / vehicles / CRM** | `server/src/routes/{crm,fleets,history}.ts`; `contract/entities/{customer,vehicle,fleet,crm,feedback}.ts`; `app/src/screens/registry/` (17 files) + `screens/crm/`. Tests: `crm-fleet`, `crm-gaps`, `e2e/crm-lead-conversion` | `server/modules/{customers,crm,vehicles,fleet,fleet-management,fleet-tracking,feedback}/`, `routes/{customer-portal,search,vin,marketing,sms-campaigns,gamification}.ts`, `shared/vehicleCatalogs.ts` | `apps/api/src/routes/{crm,entities,portals}.ts` | **A.** The only line where customer/vehicle/lead shapes are one Zod definition serving API type, server guard and form validator (all 4 `@contract` imports in `app/` are CRM/registry forms), with lead conversion covered end to end. G is broader (VIN decode, portals, marketing) but duplicates the shapes inside an 11.7k-line schema. |
| **Appointments / scheduling** | `contract/entities/appointment.ts`; `app/src/screens/registry/Appointments.tsx`, `screens/workshop/{AppointmentCalendar,AppointmentForm,CalendarGrid,ScheduleTimeline,WorkshopCalendar,TechnicianSchedule}.tsx`. **No `server/src/routes/appointments.ts`** — served via workshop/collections | `server/modules/appointments/`, `routes/{scheduling,recurring-appointments,availability,calendar-events,service-reminders,service-reminder-templates}.ts` | `apps/web/src/screens/{Appointments,AppointmentCalendar}(+Mobile).tsx`, api `routes/misc.ts` | **G.** Only line with a first-class server appointments module plus recurrence, availability and reminder templates. A has the richest UI but no matching route file, so its scheduling surface is thinner than it looks. |
| **Suppliers** | `contract/entities/procurement.ts` covers suppliers; no `screens/suppliers`, no `routes/suppliers.ts` — folded into procurement | `server/modules/suppliers/`, `routes/{supplier-portal,supplier-payments}.ts`; also `legacy/gms-design-system/client/src/pages/suppliers.tsx` | `apps/api/src/routes/entities.ts` (generic CRUD) | **G.** Only line with a supplier portal and supplier-payment flows; A treats suppliers as an attribute of procurement; V has only generic CRUD. |
| **Purchase orders / procurement** | `server/src/routes/procurement.ts`, `contract/entities/procurement.ts` + `rules/procurement.ts`, `security/approvals.ts`, `routes/approvals.ts`; `app/src/screens/domains/procurement.ts`. Tests: `procurement.test.ts`, `approvals-queue.test.ts`; migration `0010_procurement.sql` | `server/modules/procurement/` (layered + `__tests__`) | `apps/api/src/routes/{admin,extras}.ts` — no dedicated procurement route | **A.** Only line where PO approval is a shared rule plus an SoD-checked approval queue, with its own migration and two test files. |

Cross-cutting duplication not tied to one capability:

- **Three schemas for one domain**: `legacy/salis-gms/shared/schema.ts` (11,681 lines, Drizzle),
  `server/src/db/schema.ts` (1,443 lines, Drizzle), `apps-v2/apps/api/prisma/schema.prisma`
  (1,568 lines, Prisma). Migration histories are mutually incompatible: 14 / 4 / 3 migrations.
- **Three RBAC definitions**: `packages/contract/src/rbac.ts`, `legacy/salis-gms/shared/rbac.ts`,
  `apps-v2/packages/shared/src/rbac.ts`.
- **Three RLS implementations**: `server/drizzle/0001_rls.sql` (+ `src/db/tenant.ts`),
  `apps-v2/apps/api/prisma/rls.sql` (+ `src/db/applyRls.ts`), and G's garage-scoped middleware.
- **Two package-name collisions**: both `app/package.json` and `apps-v2/package.json` declare
  `"name": "salis-auto"`; both legacy Replit apps declare `"name": "rest-express"`.

---

## 4. Recommended canonical runtime line (12 lines)

1. Canonical: **`app/` + `server/` + `packages/contract`**, exactly as the root README states.
2. Evidence — it is the only line any workflow builds: `ci.yml` has 7 jobs across it, and
   `deploy-pages.yml`, `vercel.json`, `netlify.toml` and the root `Dockerfile` all target `app/`.
3. It is the only line with enforced gates: 8 gate steps plus a stale-registry `git diff --exit-code`.
4. It is the only line with proven tenant isolation — CI runs Postgres 16 with a non-superuser
   `salis_app` role so `FORCE ROW LEVEL SECURITY` actually applies (`server-test`).
5. It has the deepest migration history that is checked for drift: 14 SQL migrations + `check-migrations`.
6. It has 35 server test files and 113 app test files against 550 client source files.
7. Its quality is measured, not asserted: `STATUS.json` records 424 capabilities, 424 e2e-covered,
   0 placeholders, 23/23 golden paths passing, 0 orphan screen files.
8. It is the only line with a shared-contract library actually consumed by both client and server.
9. `apps-v2/` should be **retired as a runtime** and mined for assets: zero tests, zero CI, and its
   307 screens are machine-generated from `project/` — regenerable, not hand-earned.
10. `legacy/salis-gms/` should be **frozen as a feature quarry**, not revived: 243 server tests are real
    value, but reviving it means adopting an 11.7k-line schema and 73 route files no gate covers.
11. `platform/super-app` should be treated as a **future rail**, imported into `server/` module by module.
12. `legacy/gms-design-system`, `legacy/erp-scaffold`, `sites/`, `site/` are non-runtime: design and marketing.

---

## 5. Integration risks, ranked

1. **Three incompatible database schemas and migration histories** (Drizzle 14 / Drizzle 4 / Prisma 3)
   for one business domain. Any port from G or V into `server/` is a schema-merge problem first, and
   `check-migrations` will fail loudly on any uncommitted schema drift.
2. **Regulatory capability lives only in the frozen line.** ZATCA e-invoicing and VAT utilities
   (`legacy/salis-gms/shared/{zatcaUtils,vatUtils}.ts`) exist nowhere in `app/`+`server/`. Shipping the
   canonical line into Saudi Arabia without porting them is a compliance gap, not a feature gap.
3. **Payment gateways exist only in G** (PayPal/Stripe SDKs, `payments-gateway.routes.ts`,
   `supplier-payments.ts`). The canonical line can invoice but has no proven way to collect.
4. **`apps-v2/` is ~368 files of untested, un-CI'd, un-audited code** — no test script, no workflow, and
   excluded from the `security` job's `npm audit` lockfile list.
5. **`packages/contract` is consumed as raw source with no build and no tests of its own.** A breaking
   edit typechecks against `server/` in CI but against only 4 files in `app/`, so client-side contract
   drift is nearly invisible.
6. **Contract adoption is lopsided** — 30 server files vs 4 app files. Most of `app/` still hand-rolls its
   shapes, so "one definition serves API type, server guard and form validator" holds for ~5% of the client.
7. **Appointments has UI without a server route.** `app/src/screens/workshop` has 6 scheduling screens and
   `contract/entities/appointment.ts` exists, but there is no `server/src/routes/appointments.ts` — the
   likeliest place for a mock-only screen to be mistaken for a working feature.
8. **`STATUS.json` records 174 mock-only vs 158 data-backed capabilities and `productionReady: 0`.**
   Nearly half the canonical client is not wired to the API it is credited with.
9. **Two `package.json` name collisions** (`salis-auto` x2, `rest-express` x2) will break any attempt to put
   the repo under one workspace root — and the root has no `package.json` at all today.
10. **Node version drift across CI**: `ci.yml` uses Node 22; `deploy-pages.yml` and `pr-report.yml` use
    Node 20; `apps-v2` declares `engines.node >=20`; `platform/super-app` pins `@types/node` 20.16.
    The artefact deployed to Pages is not built on the version CI gates.
11. **React major-version split**: canonical `app/` and `apps-v2` on React 18.3, `legacy/erp-scaffold` on
    React 19 — component reuse from the scaffold is not copy-paste.
12. **Vite major split** (6 in `app/`, 5 in `apps-v2/web`, 6 in erp-scaffold) plus a Tailwind config per
    tree; merging design systems means reconciling three token sources.
13. **Golden paths and axe are ratcheted, not green** — `BASELINE.json` carries non-zero contrast counts
    (e.g. `desktop /customer-portal: 14`, `desktop /job-cards: 8`). Porting screens in can only raise those
    numbers, which the ratchet rejects; budget contrast fixes into every port.
14. **`platform/super-app` has no runtime entry point and no consumer.** Its wallet and
    journal-immutability migrations are valuable but currently dead code; adopting them means a second
    Drizzle version (0.39 vs `server/`'s 0.45) and a second driver (`pg` vs `postgres`).
15. **Secret-rotation debt is stated but unverified.** The README says tracked secrets (`GMS/.env`,
    `user_credentials.csv`) were excluded and must be rotated; gitleaks runs on the current tree, so
    history on the imported branches (`import/salis-gms/*`) is not cleared by any gate here.
