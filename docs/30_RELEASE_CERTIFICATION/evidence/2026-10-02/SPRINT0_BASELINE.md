# Sprint 0 — RBAC Activation Baseline (2026-10-02)

Evidence captured by Claude Code during Sprint 0 of the RBAC activation plan.
Everything in **Verified** ran in this working tree today, with raw outputs in
this directory. **Assumed** items did not run here and remain claims.

## Environment

- Postgres 16 in Docker (`salis-postgres`, port 55432). App URL connects as
  `salis_app`; admin URL as `postgres`. The vitest harness rebuilt
  `salis_auto_test` per run.
- `app/node_modules` was stale: `@capacitor/camera` and
  `@capacitor/barcode-scanner` are declared in `app/package.json` but were not
  installed. `npm install` fixed it; `package-lock.json` unchanged. This alone
  accounted for 55 of 60 initially failing app test files.

## Verified results

### App (`app/`) — logs: `app-tests.log`, `app-tests-rerun.log`

| Check | Result |
|---|---|
| `npm run typecheck` | **PASS** (after dependency install; failed before only on the two missing Capacitor modules) |
| `npm test` | **4959 / 4966 pass** — 7 failed + 1 broken suite, all non-RBAC (below) |
| `npm run gates` | **PASS** (exit 0) |

Remaining app failures, classified — none touch authorization, guards,
tenancy, or the RBAC matrix (all `rbac-matrix`, `unit/rbac`, portal,
test-account suites passed):

1. `src/data/ar-coverage.test.ts` — Arabic override ratchet exceeded
   (1597 orphaned > limit 1576) + supplement-key drift. i18n hygiene.
2. `tests/i18n-supplement.test.ts` — 1 orphan supplement key, 89 duplicate
   overrides. i18n hygiene.
3. `tests/unit/route-shells.test.ts` — `crm/Customer-LTV-Analysis` (+1)
   declared in a domain barrel but not routed. Screen-registry drift; folds
   into Sprint 1 screen mapping.
4. `tests/finance-report-wiring.test.tsx` — CashFlowStatement "names the gap"
   ×2. Known finance wiring gap.
5. `tests/unit/mobile-version.test.ts` — suite fails to parse
   `scripts/mobile-version.mjs` (SyntaxError at import). Tooling.

### Server (`server/`) — log: `server-tests.log`

| Check | Result |
|---|---|
| `npm run typecheck` | **FAIL (exit 2)** — 12+ errors, all in `src/writers.ts:183-200` |
| `npm test` | **1942 passed / 69 failed / 361 skipped** (128 files; 43 failed) |

**Top baseline defect (genuine, committed in `30e801140` NS3–NS6):**
`server/src/writers.ts:183-200` imports contract exports that do not exist
under those names (`contractMgmtCreate` vs the real `contractManagementCreate`,
`emergingTechCreate`, `intelligentPriceCreate`, `nextGenTechCreate`,
`portalCommCreate`, `partnersAccountCreate`, …). `server/tsconfig.json` maps
`@salis/contract` straight at `packages/contract/src/index.ts`, so this is
source drift, not a stale install. At runtime esbuild interop delivers the
missing exports as `undefined`, so the affected NS3–NS6 collection writers have
`undefined` schemas: **POST/PATCH on those collections throws
`Cannot read properties of undefined (reading 'safeParse')` at
`routes/collections.ts:159` (500)**. The log holds dozens of these unhandled
errors. Reads are unaffected, which is why the GET-smoke tests in
`collections.test.ts` pass.

Consequences in the run:
- 33 suites died at setup (fixture writes hit the broken writers) and vitest
  reports their tests as *skipped* — the harness's own comment warns these
  "looked switched off rather than broken". Among them are the isolation
  proofs: `isolation.test.ts` (21 skipped), `customer-self-scope.test.ts` (11),
  `otp-privileges.test.ts` (7), `approvals-queue.test.ts` (13).
- **Release-gate evidence for the isolation/RBAC gates is therefore
  unobtainable on current HEAD until `writers.ts` is fixed.**
- Core RBAC suites that do not depend on the broken writers **passed**:
  `authz-matrix`, `authz-sod`, `rbac-parity`, `estimate-otp`,
  `security-hardening`, `collections` (including the uncommitted NS3–NS6
  GET/401 additions in the working tree).
- Secondary failure clusters, likely pre-existing/environmental, to confirm
  after the writers fix: `seed-fidelity` (42), `backup-restore-drill` (7 —
  needs `pg_dump` per the 2026-10-01 report), `delivery-signoff` (5),
  `admin-remainder` (4), `inspection-findings` (3), `workshop-ops` (3),
  `video-estimates` (2), plus singles (`zatca-qr`, `repository-swap`,
  `deploy-migrate`, `metrics`).

### Deployment-security claims (S0-4) — both VERIFIED from source

- **Non-BYPASSRLS enforcement is code, not policy:** `src/index.ts:9` calls
  `assertNotSuperuser` at boot; `src/db/client.ts:38-51` throws if the
  connected role has `rolsuper` or `rolbypassrls`. The server refuses to serve
  with isolation disabled.
- **The 3 orphan non-RLS tables** (`garage_applications`,
  `supplier_applications`, `system_health`) are referenced nowhere in
  `server/src` outside `db/schema.ts` — no route can reach them.
  `otp_challenges` is auth-plane only, protected by column grants and pinned by
  `otp-privileges.test.ts` (which itself skipped in this run — re-run after the
  writers fix).

### NS8 traceability audit (S0-2) — corrected (rev 2)

Two rows in `NS8_ENDPOINT_TRACEABILITY_AUDIT.md` cited guard lines that belong
to the `/admin/staff` handlers:

- `POST /auth/switch-role` (`auth/routes.ts:663-677`) has **no**
  `requirePermission`; it is gated inside `service.switchRole`
  (`RoleSwitchRefused`: base role `test` only, disabled in production), pinned
  by `security-hardening.test.ts`. Reclassified **GUARDED (service layer)**.
- `POST /auth/invite/:token/accept` (`auth/routes.ts:419-429`) is
  unauthenticated by design, invite-token-validated. Reclassified **BY DESIGN**.

A regex parser cannot distinguish these; Sprint 5 replaces the manual ledger
with a route-table completeness test.

### RBAC lab (S0-3)

- Role census: `scripts/rbac-lab.ts:557` mints a token for every contract role
  — **15**, including `test`. The header comment at `rbac-lab.ts:4` saying
  "fourteen roles" is stale (recorded here; not edited in Sprint 0).
- Lab run: **could not boot** (`rbac-lab.log`). Under tsx (strict ESM),
  `writers.ts:183` is a hard
  `SyntaxError: The requested module '@salis/contract' does not provide an
  export named 'contractMgmtCreate'` — the process dies at import. Because
  `npm run dev` and `npm start` also run through tsx, **the server on current
  HEAD cannot boot at all outside vitest** (vitest's esbuild interop converts
  the missing exports to `undefined` instead of throwing, which is the only
  reason the test suite ran as far as it did). This upgrades the writers.ts
  drift from "broken NS3–NS6 writes" to "unbootable server".

### Release gates (re-evaluated 2026-10-02T17:04Z) — log: `release-gates.log`

`node project-control/release-gates.mjs` on this tree: **6 PASS · 0 FAIL ·
8 UNCHECKABLE** (RB-04/05/06/07/08/11/12/14 UNCHECKABLE). The morning ledger
(`RELEASE_GATES.pre-sprint0.json`, generated 07:35Z, 13 PASS) does not
reflect this tree: the gates whose mapped tests now skip (because suite setup
dies on the writers.ts drift) correctly come back UNCHECKABLE. Not
certifiable; the evaluator says so itself.

## Assumed / still unverified

- The 2026-10-01 certification numbers do not reflect this tree (confirmed
  stale by today's run).
- `r_branch` policies letting NULL-`branch_id` rows through is intended per
  table (Sprint 4 review).
- The 888-endpoints-without-test and 41-parser-flag figures are dated
  2026-09-27 and shrink only after Sprints 2–5.

## Provenance notes

- Two commits landed on `main` while this baseline ran: `b5129f393` (19:42 —
  NS3–NS6 smoke tests; remapped registry collections whose module ids were
  absent from the matrix, so owner stopped receiving 403 on their lists) and
  `b541af3a1` (20:00 — `RBAC_ACTIVATION_EVIDENCE.md`, whose §"corrections"
  section independently records the same two NS8 misattributions fixed in
  rev 2 here). The `server-tests.log` run started 19:41 and overlapped the
  first commit; `rbac-lab.log` (20:02) and `release-gates.log` (20:04) ran on
  the post-commit tree.
- `b5129f393` remapped `bi/customer/workshop/quality/compliance/parts/
  emerging/portals` collections onto modules owner already holds
  (`execreports`, `customers`, `technicians`, `jobcards`, `admin`,
  `inventory`, `ai`, `dashboard`). That unbroke owner reads without moving
  PERMS cells, but several remaps are semantically loose (e.g. compliance
  records under `admin`, portal collections under `dashboard`) — Sprint 1's
  matrix work should revisit each remap as a deliberate module decision, not
  leave them as the pragmatic nearest-fit.

## Sprint 0 verdict

The RBAC enforcement core (contract matrix, server guards, FORCE RLS,
OTP-signature boundary) is **healthy where it ran**. The tree is **not
certifiable today** for two reasons that precede any RBAC work:

1. `server/src/writers.ts` import-name drift makes the server **unbootable
   under tsx** (`npm run dev`/`start`/`rbac-lab` all die at import), breaks
   NS3–NS6 collection writes under vitest, and silences the isolation suites.
   Fix first, in Sprint 1's contract-cleanup lane — it is a
   rename-to-real-exports change plus a re-run of the suite, the lab, and the
   gate evaluator.
2. Release-gate evidence must be regenerated after that fix; today's gate
   state cannot be trusted from either the stale `RELEASE_GATES.md` or a run
   with 361 skipped tests.
