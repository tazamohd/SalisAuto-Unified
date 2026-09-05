# EXECUTION_LEDGER

Work packages for the SalisAuto unification, in dependency order. Each is small enough to be
completed and verified on its own, states the paths it owns so two agents never edit one file,
and names the command that proves it.

Status vocabulary: `DONE` · `IN PROGRESS` · `READY` (dependencies met) · `BLOCKED` · `DEFERRED`.

---

## Completed in this run

| # | Work package | Status | Paths | Validation | Commit |
|---|---|---|---|---|---|
| WP-00a | Seed the unified tree from the 2026-09-03 consolidation; verify one root `.git`, no nested repositories | DONE | repo root | `find . -mindepth 2 -name .git` → empty | clone of `sicine` |
| WP-00b | Merge `slclne/main` (5 commits) | DONE | `app/src/screens/Dashboard.tsx`, `project-control/GOLDEN_PATHS.json` | app typecheck clean | `9431e32e` |
| WP-00c | Preserve 15 uncommitted architecture docs that existed in no repository | DONE | `docs/*.md` | files present, sources untouched | `4c5e…` |
| WP-00d | Merge `ux/page-upgrade` (17 commits of site, brand, i18n, e2e work) | DONE | `.gitignore`, `project-control/MASTER_REGISTRY.json`, `docs/enablement/glossary.md`, 2 e2e specs | see commit body | `30b96308` |
| WP-00e | Remove three committed 0-byte shell-quoting artifacts | DONE | `{const`, 2 under `sites/salisauto/` | `git ls-files` clean | — |
| WP-01a | Repair the server typecheck the merge broke — move `Stat` to a component-free module, teach `server/tsconfig.json` the `@/` alias | DONE | `app/src/components/shell/featureScreen.types.ts` (new), `FeatureScreen.tsx`, `app/src/screens/feature/types.ts`, `server/tsconfig.json` | app + server `typecheck` clean; app suite 3593/3593 | `04cd6520` |
| WP-01b | Repair the server test collection the merge broke — teach the server's vitest the `@/` alias | DONE | `server/vitest.config.ts` | `repository-swap.test.ts` 59/59 | `06f4…` |
| WP-S | Seven-agent evidence scan | DONE | `docs/unification/scan/A…G` | seven reports, all citing file:line | — |

| WP-01c | Make 13 database-invariant and OTP-privilege tests capable of passing — read the SQLSTATE off the driver's cause chain | DONE | `server/tests/db-invariants.test.ts`, `server/tests/otp-privileges.test.ts` | server suite 2495/2495 | `335c36a9` |

**Measured baseline after the above** (this machine, Node 26.2.0, PostgreSQL 16 in Docker):

| Gate | Result |
|---|---|
| `app` typecheck | clean |
| `app` unit + component suite | **3,593 / 3,593** in 112 files |
| `server` typecheck | clean |
| `server` suite against real PostgreSQL, non-superuser role | **2,495 / 2,495** in 32 files |

Not yet run here: `app` build, `npm run gates`, the Playwright e2e suite, `npm audit`.

---

## Ready to start, in dependency order

### WP-01 — Run the front end against the API (the dependency of nearly everything)

**Status:** READY · **Owner:** integration · **Blocks:** WP-02 … WP-12

`app/src/data/repository.ts:1592-1605` falls back to `mockRepository` unless `VITE_API_URL` is
set, and nothing sets it. Two proven halves have never been run against each other (ADR-004).

- **Objective.** A Playwright project that migrates and seeds a PostgreSQL, boots `server`,
  builds `app` with `VITE_API_URL` pointed at it, and runs the golden paths against real rows.
- **Owns.** `app/playwright.config.ts`, a new `app/e2e/live/` directory, a new CI job in
  `.github/workflows/ci.yml`. Touches no product source.
- **Acceptance.** At least one write per journey stage is asserted by reading the row back
  through the API, not by asserting on chrome. The run fails if `isLive` is false.
- **Validation.** `npx playwright test --project=live`
- **Rollback.** Additive; delete the project and the job.
- **Closes.** Nothing on its own — it is what lets anything else be classified `VERIFIED`.

### WP-02 — Make the front-end evidence mean something

**Status:** BLOCKED on WP-01 · **Owner:** quality

`app/tests/route-smoke.test.tsx:197` asserts `container.innerHTML.length > 0` across ~200
cases; `app/e2e/inventory-consumption.spec.ts:15,21,27` is a whole golden path that asserts
three heading strings and never reads a stock level; `app/e2e/axe.spec.ts:44-47` asserts
nothing because `axe-baseline.json` was never generated; `app/e2e/visual.spec.ts:11` skips in
every CI run. `project-control/TEST_STATUS.json` and `RELEASE_GATES.json` contradict
`GOLDEN_PATHS.json` and are stale.

- **Acceptance.** Every golden path asserts a state change. The stale control files are
  regenerated or deleted. `npm run test --if-present` loses `--if-present` so a renamed script
  cannot degrade to a silent pass, and `npm run coverage` becomes a gate.

### WP-03 — ZATCA corrections that are wrong today (ahead of the port)

**Status:** READY · **Owner:** finance/compliance · **Independent of WP-01**

- `server/src/routes/invoices.ts:518` writes `customerName` into TLV tag 1, where the **seller**
  name belongs. One line, plus a test that decodes the TLV.
- `invoices.ts:488-497` reads the previous-invoice hash unlocked and ignores its own `orgId`
  argument — two tenants can interleave and fork the chain. Scope and lock it.
- `server/tests/api.test.ts:410` asserts `typeof qrCode === 'string'`. Replace with a decode.
- **Validation.** `cd server && npx vitest run tests/zatca-tlv.test.ts`

### WP-04 — Port ZATCA Phase 2 into `packages/zatca`

**Status:** READY (after WP-03) · **Owner:** finance/compliance · See ADR-005

Extract `legacy/salis-gms/server/services/zatca-phase2.ts` (531 lines), `zatca-signing.ts`,
onboarding and `zatcaUtils`; convert float money to halalas; add invoice UUID, ICV counter,
`invoice_type` (simplified vs standard) and genesis PIH; call from `POST /invoices/:id/issue`.
Legacy is missing canonicalized hashing and the XAdES envelope — both must be added, not copied.

- **Acceptance.** A fixture suite validates the UBL against the schema, decodes all nine TLV
  tags, and verifies the hash chain across three consecutive invoices.

### WP-05 — Reconcile the two stock ledgers

**Status:** READY · **Owner:** parts/procurement

Root receiving increments `purchase_order_items.received_qty`
(`server/src/routes/procurement.ts:541`) and **never touches `parts.on_hand`**; nothing
reconciles them. Receiving therefore does not create stock. Also:
`POST/DELETE /inventory/:id/reservation` (`inventory.ts:245,268`) take no `Idempotency-Key`, so
a retried hold reserves twice.

- **Acceptance.** Receiving a partial PO line raises `on_hand` by exactly that quantity inside
  one transaction, writes an audit row, and is idempotent under a repeated `Idempotency-Key`.
  A concurrency test proves two simultaneous receipts do not double-count.

### WP-06 — Attach parts consumption to a job card

**Status:** BLOCKED on WP-01 · **Owner:** garage core

`inventory_movements` carries only a free-text `ref` and no workshop screen imports
`movementApi`. Add `job_card_id`, and a consume action on the technician job detail. Legacy's
`job_card_parts` (with `isDeducted`/`deductedAt`) is the model to port.

### WP-07 — Persist the digital inspection

**Status:** BLOCKED on WP-01 · **Owner:** garage core

Inspection currently lives in `localStorage` plus a 500-character transition `reason`. Add a
`job_inspections` table modelled on `legacy/salis-gms/shared/schema.ts:3854`, with `org_id`,
FORCE RLS and an audit hook per ADR-002.

### WP-08 — File storage

**Status:** READY · **Owner:** garage core

There is no file storage anywhere in the root line. This single gap blocks check-in photos,
progress photos and the handover signature — `app/src/screens/.../WorkshopSignature.tsx:24-25`
captures the strokes and discards them. One `POST /attachments` route unblocks three journey
stages.

### WP-09 — Estimate from real prices

**Status:** BLOCKED on WP-01 · **Owner:** garage core

`WorkshopEstimate.tsx:19-30` prices from hardcoded `PARTS`/`LABOUR` constants and never calls
the complete `POST /estimates`. Agent C rates this the highest-value single edit in the journey.

### WP-10 — Retire the mock-only screens

**Status:** BLOCKED on WP-01 · **Owner:** garage core / customer

174 screens are mock-only against 158 data-backed (`project-control/STATUS.json`). Start with
the ones that fabricate data a real table already holds: `VehicleHistory.tsx:20-32` invents six
services while `jobs` and `invoices` hold the truth; `JobDetail.tsx:70-80` mixes
`demoAttachments`/`demoComments` into an otherwise real screen;
`ClientPortalReminders.tsx:18` is five fake rows and hardcoded KPIs.

### WP-11 — `/login` has no mobile layout

**Status:** READY · **Owner:** UI/localization

Flagged `MOBILE_MISSING` + `DESKTOP_ONLY`. A phone cannot sign in. Four workshop-floor screens
(check-in, inspection, delivery, QC) are desktop-only on a shop floor that is phone-first.

### WP-12 — Bilingual invoice output and Hijri

**Status:** READY · **Owner:** UI/localization

`PrintLayout.tsx` renders one language and `InvoicePreview.tsx:222` shows Arabic only when the
*viewer's* locale is Arabic — a ZATCA gap, not only a UX one. A Hijri formatter exists at
`legacy/salis-gms/client/src/lib/hijriDateFormatter.ts` and is the thing to port.

---

## Risks and open items

**RISK-1 — RESOLVED and fixed (`335c36a9`). Kept here because the cause generalises.**

13 tests guarding the database's money, quantity and OTP-privilege invariants had **never
passed anywhere**. Both suites decide what happened by reading `error.code`, but drizzle-orm
0.45 wraps query failures in a `DrizzleQueryError` and hangs the `PostgresError` — the object
that carries `code` and `constraint_name` — off `.cause`. A probe printed it exactly:

```
PROBE ctor    = DrizzleQueryError
PROBE code    = undefined
PROBE ownKeys = query,params,cause
PROBE cause   = PostgresError | cause.code = "23514" | cause.constraint_name = "parts_price_non_negative"
```

Ruled out first, by measurement rather than assumption: not the database (`psql` returns
`23514` with the right constraint name, and `salis_app` holds only INSERT and SELECT on
`otp_challenges` and is neither superuser nor `BYPASSRLS`); not the dependency versions
(`drizzle-orm@0.45.2` in both trees, `npm ci` from the committed lockfile); not the Node
version (re-run under Node 22.20.0, which CI pins — same 13 failures); not the merge.

**Why nobody noticed:** these two suites exist only on the consolidated line and not on
`SlClNe@main`, which is the branch CI builds. CI was green because it never ran them.

**The generalisable lesson:** a suite is only evidence if something runs it. Two of the
strongest guards in this repository — the ones asserting that storage itself refuses negative
money and that the app role cannot rewrite an OTP challenge — sat outside every workflow. WP-02
should check the whole tree for other suites in the same position, and the root CI should
enumerate test files rather than trust a directory glob.

**RISK-2 — Secrets in git history.** `.env` and `user_credentials.csv` are absent from the
working tree but still reachable through `git log --all`. They must be purged from history and
the credentials rotated. This is a prerequisite for making the repository anything but private.

**RISK-3 — The gates are ratcheted, not green.** `project-control/BASELINE.json` carries live
axe contrast debt (57 nodes, 27 of them on `/customer-portal`). Any ported screen has to fit
under the ratchet, so screen work carries an accessibility cost that is easy to under-plan.

**RISK-4 — Toolchain drift.** No root `package.json` and no root `.nvmrc`; CI is Node 22 and
the Pages deploy is Node 20; React 18 in `app/` against React 19 in `legacy/erp-scaffold`; two
packages named `salis-auto` and two named `rest-express`.

**RISK-5 — Deployment is front-end only.** `deploy-pages.yml` does not depend on `ci.yml`, so a
red build can ship. `/health` and `/ready` exist in the server and nothing probes them. There
is no migration-on-deploy, no rollback and no backup configuration anywhere in the repo.
