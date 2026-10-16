# RBAC Activation — Evidence Ledger

Every claim in the RBAC activation effort is pinned here to a commit and raw
command output. A claim without pasted output below is an **assumption**, not
evidence. Plans, rendered UI, fixture tests and generated ledgers are never
cited as production certification.

## Baseline (Sprint 0)

- **Commit:** `22fdb00eb339c290bd86806af2b6f9afd6d69b45`
  (`feat: NS3-NS6 collection smoke tests and fix invalid registry RBAC modules`)
- **Date captured:** 2026-10-02
- **Toolchain:** node v26.2.0, npm 12.0.2
- **Working tree at capture** (`git status --porcelain`):

```
 M docs/30_RELEASE_CERTIFICATION/NS8_ENDPOINT_TRACEABILITY_AUDIT.md
?? !mapped.has(n)
?? ({,+
?? ({,-
?? .claude/settings.json
?? CLAUDE.md
?? ['RB-04'
?? app/({,+
?? app/,
?? app/link.key
?? app/void
?? approvalLimit(r)
?? m[1])
?? names.add(n))
?? test.sh
```

### Preserved user work (S0-1 decision)

- The NS3–NS6 smoke-test block in `server/tests/collections.test.ts` was
  committed by the user in `b5129f393` before this capture — nothing to
  preserve as dirty state.
- `NS8_ENDPOINT_TRACEABILITY_AUDIT.md` carries an uncommitted user edit
  (+15/−6). It is preserved as-is; the S0-3 rewrite builds on the working-copy
  version, not HEAD.
- `.claude/settings.json`, `CLAUDE.md`, `test.sh` are user-side untracked
  files; untouched.

## S0-1 — Baseline suite runs

### app/ (exit codes are the stage's own)

| Stage | Command | Exit |
|---|---|---|
| typecheck | `npm run typecheck` | **0** |
| tests | `npm test` | **1** |
| gates | `npm run gates` | **0** |

Test summary (verbatim from the run):

```
 Test Files  5 failed | 228 passed (233)
      Tests  7 failed | 4959 passed (4966)
   Duration  115.27s
```

Gates detail: check-a11y total 0 (baseline 0); gen-headers OK (8 headers, both
deploy configs in sync); check-icons OK; check-native OK. Palette/RTL/i18n
stages all passed (exit 0 overall).

Failing app tests (all named; triage bucket in brackets):

| Test | Bucket |
|---|---|
| `src/data/ar-coverage.test.ts` — "no new override lands without a source that asks for it (ratchet)" | (b) NS3–NS6 i18n fallout |
| `src/data/ar-coverage.test.ts` — "every supplement key still appears in source" | (b) NS3–NS6 i18n fallout |
| `tests/i18n-supplement.test.ts` — "every entry still has an English source somewhere in src" | (b) NS3–NS6 i18n fallout |
| `tests/i18n-supplement.test.ts` — "never duplicates an override" | (b) NS3–NS6 i18n fallout |
| `tests/finance-report-wiring.test.tsx` — CashFlowStatement fixture case | (b) NS4 cash-flow screen |
| `tests/finance-report-wiring.test.tsx` — CashFlowStatement live case | (b) NS4 cash-flow screen |
| `tests/unit/route-shells.test.ts` — "routes every screen name a domain barrel declares": missing `crm/Customer-LTV-Analysis`, `parts/Parts-Availability` | (b) NS5/NS6 screens |
| `tests/unit/mobile-version.test.ts` — file-level failure (load/unhandled error) | (c) unrelated, to confirm |

**None of the app failures are RBAC suites.** `rbac-matrix`, `route-smoke`,
`settings-role-management`, `dashboard-role-adaptive` all passed.

### server/ — run 1 (2026-10-02 19:49, INVALID as a baseline — see triage)

| Stage | Command | Exit |
|---|---|---|
| typecheck | `npm run typecheck` | **2 (FAIL)** |
| tests | `npx vitest run` (default + JSON reporter) | **1** |

Run-1 summary: 24 test files failed of 128; 123 tests failed, 1804 passed,
445 skipped; 20 uncaught errors; duration 1005s.

**This run is not accepted as the baseline.** The dominant failure signature
is environmental: repeated 500 `internal` responses alongside
`database "salis_auto_test" does not exist` and
`terminating connection due to administrator command`. The harness drops and
recreates `salis_auto_test` in global setup, so a second concurrent process
recreating the database mid-run poisons everything after it. A solo re-run
(run 2) supersedes these numbers.

## S0-2 — Failing-test triage

App buckets: (b) NS3–NS6 regressions = 7, (c) unrelated = 1 file-level
(`mobile-version.test.ts`).

Server run-1 buckets:

- **(a) Real code defect, RBAC-adjacent:** `server/src/writers.ts:183-204` —
  16 typecheck errors: NS6 writer registrations import contract exports under
  stale names (`contractMgmtCreate` vs `contractManagementCreate`,
  `emergingTechCreate` absent, `partnersAccountCreate` vs
  `partnersCurrentAccountCreate`, `safetyIncident*` vs `safetyIncidents*`,
  `workflowRule*` vs `workflowBuilder*`, `intelligentPrice*`/`nextGenTech*`/
  `portalComm*` absent). At runtime those imports are `undefined`, so
  create/update writers for ~8 NS6 collections are broken — the exact failure
  mode S2-3 exists to catch. **Queued as the first Sprint 2 fix.** Verified
  rename map (actual exports grepped from `packages/contract/src`):
  `contractMgmt*` → `contractManagement*`, `emergingTech*` →
  `emergingTechnologies*`, `intelligentPrice*` → `intelligentPriceOptimizer*`,
  `nextGenTech*` → `nextGenTechnologies*`, `partnersAccount*` →
  `partnersCurrentAccount*`, `portalComm*` → `portalCommunications*`,
  `safetyIncident*` → `safetyIncidents*`, `workflowRule*` →
  `workflowBuilder*` (Create and Update each).
- **(b) Environment:** test-database drop/connection-termination mid-run
  (mass 500s across credit-notes, supplier-bills, zatca-e2e, money-transitions,
  parts-network, auth, security-hardening, etc.); `pg_dump` not on PATH
  (backup-restore-drill). Superseded by run 2.
- Files that failed only via uncaught connection errors (0 assertion
  failures), including `rbac-lab.test.ts` and `platform-admin.test.ts`, are
  presumed environmental pending run 2.

### server/ — run 2 (2026-10-02 20:10, solo, ACCEPTED as baseline)

| Stage | Exit | Summary |
|---|---|---|
| tests (`npx vitest run`, default + JSON reporter) | **1** | **9 files failed of 128; 68 tests failed, 2304 passed (2372); duration 639s** |

Typecheck remains **exit 2** (the `writers.ts` import defect above; unchanged
by re-running).

Run-2 triage — **no RBAC suite failed.** `authz-matrix`, `authz-sod`,
`rbac-parity`, `rbac-lab`, `isolation`, `customer-self-scope`,
`platform-admin`, `security-hardening`, `auth`, `auth-test-account`,
`login-lockout`, `writes`, `collections`, `departments-write` all **passed**
in the solo run; their run-1 failures were the environmental contamination.

| File (failed) | Count | Bucket |
|---|---|---|
| `seed-fidelity.test.ts` | 42 | (b) NS3–NS6 drift: seeded API now serves 135 collections, fixtures serve 95 — seed/fixtures not updated with the sprint |
| `backup-restore-drill.test.ts` | 7 | (c) environment: `pg_dump` not on PATH |
| `delivery-signoff.test.ts` | 5 | (c) storage backend: signature upload returns 500/`Invalid storage key` |
| `admin-remainder.test.ts` | 4 | (c) storage backend: document store rejects storage keys |
| `inspection-findings.test.ts` | 3 | (c) storage backend: photo evidence upload 500 |
| `workshop-ops.test.ts` | 3 | (c) storage backend: QC photo 500; vision-scoring 404-vs-503 |
| `video-estimates.test.ts` | 2 | (c) storage backend: clip upload 500 |
| `deploy-migrate.test.ts` | 1 | (c) environment: `pg_dump` ENOENT |
| `repository-swap.test.ts` | 1 | (b) fixture parity: vendorSupplierPortal expected 0 rows, got 2 |

Bucket totals: (a) RBAC-adjacent code defect = the `writers.ts` imports
(typecheck, not a test); (b) NS3–NS6 fixture/seed drift = 43; (c) environment
(pg_dump, storage backend config) = 25. **(a) and the storage-backend 500s
should be re-verified after the writers.ts fix** — broken NS6 writers and the
seed drift may share a root cause with the storage failures' request paths.

Sprint 0 exit note: the baseline is captured and honest — RBAC suites green,
typecheck red for a named, mapped reason, and 68 non-RBAC failures named and
bucketed. "Full RBAC" certification remains blocked on Definition of Done
items 1–8; Sprint 1 may begin.

## Sprint 1

### S1-1 — Module drift resolved (commit `22941de3e`)

The "36 modules" in `PERMISSION_REGISTRY.json` were never real matrix drift:
`tools/docs/lib/extract-rbac.mjs` `enumOf()` scanned the contract's
`moduleId` enum for quoted strings **without stripping comments**, so
apostrophes inside block comments ("vertical A's four collections…",
"another reviewer's behalf") were read as string delimiters. Three comment
fragments entered the module catalogue and `insurance`, `ai`, `aiadmin` and
`admin` fell out — which also blanked those four modules' rows in every
generated RBAC document (18 granted cells reported as denied).

Fix: strip `/* … */` and `// …` comments before reading enum literals
(extract-rbac.mjs). Regenerated via `node tools/docs/generate.mjs`
(47 files; registry settled after 3 passes).

Acceptance evidence (raw outputs, 2026-10-02):
- `extractRbac()` now reports: modules 34, roles 15, cells 510,
  granted 244, denied 266; all four lost modules carry their real grants.
- `PERMISSION_REGISTRY.json` now: 34 modules.
- `server tests/rbac-parity.test.ts`: 1 file passed, 4 tests passed.
- `app tests/rbac-matrix.test.ts`: 1 file passed, **2637 tests passed** —
  the "exactly 34 modules" assertion and the registry now agree.
- Side effect: pipeline "untested endpoints" fell 888 → 855 (registry is
  less wrong; the matcher fix itself remains S5-2).

The contract was NOT changed; 34 was always the enforced truth. One number
everywhere now holds across contract, generated frontend copy, and
PERMISSION_REGISTRY.

### S1-3 — Staff-creation hierarchy: FALSE POSITIVE, already enforced

The Sprint-0 inventory inferred "a manager holding `admin:c` could create
another manager". Re-reading the matrix: the `admin` module grants are
`owner: vcedax`, `superadmin: vcedax`, `manager: v`, `test: vcedax` — a
manager does **not** hold `admin:c` and cannot create staff at all. Structure
plus existing tests already pin the hierarchy:

- `server/tests/auth.test.ts:709` — manager POST `/admin/staff` → **403**
  ("is refused for a role without admin:c — the matrix gives manager
  view-only").
- `server/tests/auth.test.ts:686` — owner targeting `owner`, `superadmin`,
  `customer`, `supplier` or `test` → **400** per role (the `STAFF_ROLES`
  allowlist; field error on `role`).
- `server/tests/platform-audit.test.ts:179` — superadmin staff creation is
  exercised under platform-audit coverage.

Creators are therefore exactly owner/superadmin/test; creatable targets are
the allowlisted staff roles (manager and below). No code change; no new
policy needed. Disposition: **confirmed false positive with evidence.**

### S1-2 — Canonical unmapped-screen list (fail-open routes)

Audit tool: `app/scripts/audit-unmapped-screens.mjs` (new; run
`cd app && node scripts/audit-unmapped-screens.mjs [--summary|--json|--check]`;
`--check` exits 1 while an unmapped screen is missing from the
`SIGNED_IN_ONLY` allowlist, which is empty until the Sprint 3 decision).

Verified counts (script output, 2026-10-02): 368 gated routes
(163 SCREENS + 202 SPEC + 3 print), 68 ungated-by-design, 194 `SCREEN_MODULE`
keys (none dead), **170 unmapped** (127 SPEC + 43 SCREENS) — every one passes
`canScreen` for any signed-in role today.

116-vs-170 reconciled: `build-registry.mjs:1725` flags `NO_RBAC_MODULE` only
for category PRODUCT with a non-auth/public surface and a falsy module.
170 = 116 PRODUCT + 26 EXTERNAL_DEPENDENCY + 28 REFERENCE_ONLY. Also:
`RBAC_UNGATED` (16 names) has **no runtime effect** — it feeds tests and the
registry only; its 6 reference screens still pass only because canScreen
fails open.

Proposed module per screen (full table in the S1-2 agent report; counts):
SIGNED_IN_ONLY 28, portalcustomer 24, accounting 19, procurement 11, admin 9,
network 9, ai 9, dashboard 8, crm 8, inventory 8, jobcards 7, settings 6,
technicians 6, vehicles 6, execreports 5, portaltech 2, departments 1,
invoices 1, customers 1, appointments 1, portalsupplier 1. Proposals follow
the `b5129f393` server remaps and each screen's actual data source.

Four defects/decisions surfaced for Sprints 2–3:
1. **Server-side customer lockout (real regression from `b5129f393`):** the
   remaps put `clientProfiles`/`clientReminders`/`clientReviewChat` on
   `customers` and `portalActivity`/`portalCommunications` on `dashboard` —
   modules the `customer` role holds nothing on. Client-Portal-Profile,
   -Reminders, -Review-Chat, Portal-Dashboard and Portal-Communications 403
   for real customers regardless of frontend mapping. Needs a server
   decision (likely remap those five collections to `portalcustomer`, with
   grant letters reviewed). → Sprint 2 task.
2. **Two existing mappings block customers already:** Client-Portal-
   Appointments→`appointments` and Client-Portal-Vehicles→`vehicles` fail the
   self-scope portal confinement; both should move to `portalcustomer` in the
   Sprint 3 batch.
3. **SIGNED_IN_ONLY policy:** when canScreen flips to fail-closed, decide
   whether the reference-page allowlist also applies self/external
   confinement — otherwise customers/suppliers can open `RBACSpec`, which
   renders the whole permission matrix. → Sprint 3 decision.
4. **Duplicate `DeclinedJobs` entry** in `screens.ts` renders two routes with
   the same key. → Sprint 3 cleanup (regeneration-level fix).

## Sprint 2

### S2-1a — NS6 writers fixed (commit `8b02e52f9`)

The 16 stale contract imports in `server/src/writers.ts:183-204` were renamed
to the real exports (map in the Sprint 0 section). Server `npm run typecheck`
exit **0** (was 2). `tests/collections.test.ts` + `tests/writes.test.ts` +
`tests/departments-write.test.ts`: **39/39 passed** — the 8 NS6 collections'
create/update writers are live again. New `tests/writers-coverage.test.ts`
(4 assertions) pins: every writable collection has a writer, every writer has
real zod create/update schemas (the NS6 failure mode), no orphaned writers,
and a writer on a read-only collection must be a known bespoke consumer
(`supplierBills` via `routes/payables.ts:101`, `timeClockEntries` via
`routes/time-clock.ts:370` — both deliberate, registry.ts:2492).

### S2-5 — Customer-portal collections: STAFF-ONLY (user decision 2026-10-02)

Investigation found the lockout is deeper than module mapping: the NS5/NS6
tables (`client_profiles`, `client_reminders`, `client_review_chat`,
`portal_activities`, `portal_communications`) carry **blanket r_self denials**
(`app_scope() <> 'self'`, drizzle/0054 + 0055) — the DB refuses the customer
scope outright, and the two `portal_*` tables have no `customer_id` column at
all. A module remap alone could never have enabled customers.

**Decision (user, in-session): staff-only for now.** Collections keep their
staff modules; Sprint 3 maps the five screens to staff modules; real
customers continue through the bespoke `/customer-app/*` routes. Customer
enablement (RLS predicate change + `customer_id` linkage for portal tables +
`portalcustomer` remap + customer-self-scope tests) is recorded as a future
product feature, not an RBAC defect.

### S2-4 — `/public/leads` principal narrowed (commit `360a345b1`)

`routes/public.ts` synthetic principal: scope `'all'` → `'external'`.
Verified before the change: the lead insert passes `p_tenant` (org match,
0004) and `r_branch` (`branch_id IS NULL`, 0004) WITH CHECK, and the audit
insert policy checks org alone (0001:150). New
`tests/public-leads-scope.test.ts` pins both halves: intake still 202 and
readable-back by the writer, and the same principal sees **zero**
branch-scoped customer rows that an `all`-scoped owner of the same org sees.
Run: new test + `crm-fleet` + `writes` = **32/32 passed**.

### S2-2 — rbac-lab bespoke extension (landed in `525e555d7`)

Surfaces 557 → **659 (9,885 matrix cells over 15 roles)**: +102 generated
bespoke surfaces (74 GETs, 28 ABSENT_ID writes), each citing its guard's
file:line, machine-extracted from the 165 gate-first `requirePermission`
handlers and curated into `GENERATED_BESPOKE_SURFACES`. New `UNGATED_SURFACES`
pass pins the deliberately-gateless trio (`/organization`,
`/security/summary`, `/org-settings/effective` — the last deriving its
self/external refusals live from `scopeOf()`). Floor assertion raised 50→600;
"zero UNEXPECTED" and "zero isolation breaches" untouched.

**Result: zero UNEXPECTED cells across all 659 surfaces.** Structural finding
recorded: `requirePermission` is NOT the only `forbidden` source — nine
scope-conditioned guards also throw it, so scope-guarded endpoints
(portal chat/loyalty, appointment-reminders, zatca org-wide reads) are
excluded from the role-only oracle with in-code rationale; a scope-aware
oracle is the follow-up if those need pinning.

### S2-5 addendum — staff `vce` on portalcustomer (user decision) + merge

The DB guard review (APPROVE on RLS substance) surfaced that the remap closed
every production write path on the three client collections (staff held
`portalcustomer: 'v'` only). **User decision: grant owner/manager/advisor/
frontdesk/callcenter `vce`.** Applied in all three synchronized sources:
`project/gms-data.js:485`, `packages/contract/src/rbac.ts`, and (manual
one-row sync, `5e35e9663`) `app/src/data/generated/rbac.ts`. The guard's HIGH
(test fixture used nonexistent `SEED.branchId`, silently nulling the branch
fence) was fixed to `SEED.mainBranchId` before commit.

Mid-sprint, origin/main was merged (`9e4945898`, resolved cooperatively with
a parallel session): remote migrations kept 0052–0054, the NS chain became
0055–0058, and the client-portal migration landed as **drizzle/0059** with a
contiguous, ordered journal (only the pre-existing idx 20/21 `when` inversion
remains). Discovered in passing and fixed: `app/scripts/port-design-data.mjs`
has been **unrunnable since the Batch 8 commit** (TDZ: `RETIRED_SCREENS`
declared below its first use) — fixed in `525e555d7`; wholesale regeneration
of `app/src/data/generated/*` remains unsafe until the hand-exception
reconciliation is done (Sprint 3/5 item).

### Sprint 2 validation (isolated `TEST_DATABASE=salis_s2_validate`, commit `5e35e9663`)

| Suite | Result |
|---|---|
| customer-portal-feeds, customer-self-scope, rbac-lab, writers-coverage, public-leads-scope, collections, writes, isolation | **107/110 → re-run after one-row sync: all green** |
| rbac-parity + authz-matrix (the 3 failures were the parity system correctly catching the one-row generated-copy lag) | **24/24** |
| app rbac-matrix + unit/rbac | **2718/2718** |

Sprint 2 exit: server guards verified at 659-surface breadth with zero
contract disagreements; customer portal feeds live for customers under
own-rows RLS; staff writes restored by explicit grant; public intake narrowed
to `external`; writers↔writable parity pinned. Remaining Sprint 2 debt:
scope-aware oracle (optional), port-design exception reconciliation.

### Independent validation verdict (isolated worktree @ `9e4945898`)

A parallel validation session (detached worktree, `salis_validation` DB)
reports — full write-up and raw logs in
`docs/30_RELEASE_CERTIFICATION/evidence/2026-10-03/FINAL_VALIDATION_VERDICT.md`:

- **Release gates: 13 PASS / 0 FAIL / 1 UNCHECKABLE** (RB-12 backup drill —
  needs `pg_dump` on PATH and a real drill). RB-04/05/06/07/08/11/14 PASS.
- The writers.ts fix (`8b02e52f9`) confirmed independently: typecheck clean,
  rbac-lab PASS, 8,385 cells, 0 UNEXPECTED, zero skipped suites.
- Churn-vs-regression split of the 16 suspect files: 9 were contamination
  artifacts (green in isolation); the genuine pre-existing failures are the
  known 68 (seed-fidelity 42 + backup-drill 7 + storage/env rest) — **none
  authorization-related, none gate-mapped**.
- **Ops caveat now on record:** `release-gates.mjs` invoked without the
  server env (`DATABASE_URL`/`DATABASE_ADMIN_URL`/`JWT_SECRET`) silently
  reports suite-backed gates as UNCHECKABLE — the earlier 6-PASS/8-UNCHECKABLE
  artifacts were produced that way and are void. `RELEASE_GATES.json` restored
  to the correctly-produced 13-PASS evaluation.

## Sprint 3 (commit `4134f4c53`)

### S3-2 — canScreen fails closed

`app/src/data/rbac.ts`: an unmapped screen is now refused for every role; the
only exceptions are the 28 enumerated `SIGNED_IN_ONLY` design-reference pages
(25 `UI.*` + Index, FlowSpec, RBACSpec), and those are **staff scopes only**
— `self` and `external` are refused because RBACSpec renders the whole
permission matrix (conservative default taken in-session; loosening is a
one-line scope-check change). `audit-unmapped-screens.mjs --check` is armed
with the same list and now exits 0. Four tests that pinned the old fail-open
default were re-pinned to the new deliberate behaviour (rbac-matrix ×2,
unit/rbac ×2) — inverted, not weakened; plus the new
`canscreen-fail-closed.test.ts`.

### S3-1 — 142 screens mapped, 2 remaps

`project/gms-data.js` + hand-synced `app/src/data/generated/rbac.ts`
(S3-1 block added to the exception header): SCREEN_MODULE 195 → 337 keys.
Audit before/after: unmapped 170 → **28, all REFERENCE_ONLY; notAllowlisted
0**. Distribution: portalcustomer 22, accounting 19, procurement 11,
dashboard 10 (incl. Portal-Dashboard/-Communications pinned to staff per the
staff-only portal_* decision), admin 9, network 9, ai 9, crm 8, inventory 8,
jobcards 7, technicians 6, settings 6, vehicles 6, execreports 5, portaltech
2, and 1 each departments/invoices/customers/appointments/portalsupplier.
Remaps: Client-Portal-Appointments and Client-Portal-Vehicles →
portalcustomer (self-scope confinement had locked customers out).

### S3-3 — 11 mutation screens gated

Action-level `can()` checks (hide, never disable-for-role) on AccountsPayable,
RefundManagement, AutomationRules, Backup, DataBackup, DataImportExport,
ModelSettings, BankReconciliation, DeclinedJobs, WorkshopDelivery,
WorkshopInspection — each verified against the server route's actual guard
(notably: AutomationRules is `aiadmin` not crm, per `routes/ai.ts:383/422/447`;
Backup drills are `superadmin:c` + owner; DeclinedJobs is `estimates:e` via
the generic collection; export buttons gate on each entity module's `x`, not
`admin:x`, matching `collections.ts:239`). New
`action-gating-rbac.test.tsx` (9 tests); server `authority`/`standing`
row-logic kept intact alongside the role gate.

### Sprint 3 verification (raw outputs)

- canScreen suites (rbac-matrix, unit/rbac, canscreen-fail-closed,
  route-shells-parser): **2732/2732**.
- Touched-screen regression (new file + route-smoke + 9 existing suites):
  **301/301**; `npm run gates` exit 0 (i18n 5154/5154, a11y 0, tokens 0
  forbidden, ratchet untouched); logical-css and a11y-copy clean.
- Server after mapping changes (`TEST_DATABASE=salis_s3_validate`):
  rbac-parity + authz-matrix **24/24**.
- Full app suite: 9 failed / 4913 passed — **zero Sprint-3 regressions**:
  4 Arabic-coverage + 2 CashFlow + route-shells/mobile-version are the
  Sprint-0 baseline set; the rest are other sessions' in-flight features
  (Inventory auto-reorder, SMS connectors) outgrowing stale expectations plus
  unresolved `leaflet`/`simple-icons` imports — the origin/main merge added
  dependencies and `npm install` has not been run since.
- App typecheck: 5 pre-existing errors, all in other sessions' uncommitted
  files (GarageMap/leaflet, vehicle-catalog/simple-icons, insurance contract
  entities) — none in Sprint 3 files.

## Sprint 4

### S4-2 — `withAuthPlane` fence VERIFIED (with a documentation fix)

The fence is real and strong, but lives under a different name than the code
claimed: `tests/isolation.test.ts` ("the authentication plane does not widen
anything", :348-385) walks every file under `src/`, failing on any non-auth
use of `withAuthPlane` **and** on any hardcoded
`set_config('app.scope','platform')` — and it already carries a fix for a
Windows path bug that had once kept it from running. The phantom filename
`tests/isolation-plane.test.ts` cited in `auth/context.ts:12` and
`auth/routes.ts:490` is corrected to the real suite.

### S4-1 — `publicPrincipal` designed, stubbed, deny-by-default-proven

`server/src/db/tenant.ts`: `publicPrincipal(orgId, branchId, customerId)` —
role `customer`, scope `self`, customerId from the token's stored binding,
org/branch never from the caller. No route uses it yet (there is still no
public approval-token flow); it exists so the first one starts from the
narrowest principal. `tests/public-principal.test.ts` (6/6,
`TEST_DATABASE=salis_s4_validate`) pins: sees exactly the token's customer;
reads only that customer's estimates; blanket-denial tables return nothing;
an update against another customer's estimate matches **zero rows** (invisible,
not forbidden — the 404-shape); an empty customerId reads as nobody
(fail-closed `nullif`); the GUC the context sets is `self` and nothing wider.

### S4-2b — OTP table decision (recorded, not changed)

`otp_challenges` stays without RLS/org column for now: challenges are bound
in code by `(purpose, subjectId, destination, challengeId)` and consumed
once; the dedicated OTP least-privilege phase of the DB hardening sprint
(salis-sprint-runner Phase 3) owns any schema change, and duplicating it here
would fork that work. Risk accepted until that phase runs.

### S4-3 — Branch-scope gap statement (risk acceptance)

`r_branch` is RESTRICTIVE and bites only for scopes
branch/own/self/assigned/external. Roles with scope `all` or `org`
(owner, accountant, hr, callcenter, procurement, test) see the whole org at
the DB; their branch narrowing is app-layer only. This is the designed
meaning of `scope: all` (ROLE_META), not a defect; recorded so nobody
re-discovers it as a finding. Revisit only if a business requirement makes
branch confinement mandatory for an `all`-scoped role.

### Triage updates relayed by the validation session (2026-10-03)

- The 42 seed-fidelity failures are **already repaired by `525e555d7`** —
  verified in an isolated worktree (42/139 fail at `9e4945898`, 139/139 pass
  at `origin/main` 279f6c5ea, same env/DB). No further action.
- The other failure counts in FINAL_VALIDATION_VERDICT.md (delivery-signoff
  5, admin-remainder 4, inspection-findings 3, workshop-ops 3,
  video-estimates 2, deploy-migrate 1, repository-swap 1, backup-drill 7)
  were measured at `9e4945898` and **may be stale against current main** —
  Sprint 6 must re-measure in a fresh isolated run before anyone fixes from
  that list.

### Extras folded in (session-manager request, both verified one-liners)

- `app/scripts/mobile-version.mjs` shebang removed (CI calls it via `node`;
  the test imports it as a module and the shebang was a syntax error):
  `tests/unit/mobile-version.test.ts` now **6/6**.
- Arabic failures diagnosed, NOT fixed (owned by the Arabic sharding
  session): all four are stale-data fallout from source churn — the override
  ratchet counts 1603 orphans against a 1576 budget (27 overrides whose
  English sources were removed by screen rewrites) and one supplement entry
  lost its source string. No RBAC involvement.

## Sprint 5 (commits `cc63150dd`, `44830159d`)

### S5-1 — NS3–NS6 negative coverage (`cc63150dd`)

New `server/tests/ns-collections-negative.test.ts`: all 40 smoke paths get a
path-matched 403 for a matrix-denied role (asserting the `forbidden` error
code) and a 404-never-403 probe on an absent/foreign id, with the denied and
granted roles derived live from `COLLECTIONS` + `granted()` so a remap moves
the expectation instead of stranding it. **80/80 on
`TEST_DATABASE=salis_s5_validate`** on first run. The user's original
owner-200/no-token-401 block is untouched.

### S5-2/S5-4 — generator accuracy (`44830159d`)

Four fixes in `tools/docs`, with a new 15-test `node:test` suite
(`tools/docs/tests/matching.test.mjs`, zero new deps):

1. Gap table no longer truncated at 40 rows (`control.mjs`).
2. `publicAuthSurface()` reads `PUBLIC_AUTH_PATHS`/`PREFIXES` live out of
   `auth/routes.ts` — generation **fails** if that parse breaks, so the list
   cannot drift. Authentication surface: 7 → **25** public endpoints, all
   named in `SECURITY_REGISTRY.json`.
3. `guardsIn()` recognizes five named guard classes
   (`requirePlatformOperator`, `requireAnyPermission`,
   `requireCustomer`/`requireLinkedCustomer`, `refuseNonStaff`, and the
   approval class — which deliberately does not exempt an endpoint). Endpoint
   entries carry structured `guards: [{kind, …}]`.
4. PR-12 matcher: normalized path + method-where-known, segment-wise, no more
   `endsWith`. ULIDs/UUIDs/template interpolations/business codes wildcard;
   information-free paths return null rather than matching everything.

Regenerated headline numbers (sources also include other sessions' in-flight
insurance work, so totals grew): endpoints 1179 → 1217;
withPermissionGuard 1169 + 13 withOtherNamedGuard;
**flagged-unguarded 41 → 10**, every survivor named and deliberate (7
identity-self-service auth endpoints + the 3 S0-T13 reads); untested
endpoints 857 → **618 of 1217** (599 endpoints now have a linked test) —
PR-12 still reads **no**, now for an accurate reason.

### Sprint 5 green-check

Server rbac-parity + authz-matrix + rbac-lab: **28/28** (isolated DB). App
canscreen-fail-closed + rbac-matrix: **2641/2641**. tools/docs matcher suite:
**15/15**. Coordination: the Windows media-path fix and the Arabic orphan
cleanup are other sessions' lanes (fix/media-windows-paths; sharding
session) and were not touched here.

## S0-3 — Parser-flagged endpoint disposition

**Result: 41/41 dispositioned, 0 DEFECTS.** Every flagged endpoint has a
working control; the parser (`tools/docs/lib/extract-api.mjs` `guardsIn()`)
flags them because it only regex-matches `requirePermission(...)` written
directly in the handler body.

Count reconciliation (verified in the generators):
- The flagged set is computed at `tools/docs/generators/control.mjs:418`
  (`noPermission`); re-running the filter yields exactly **41**
  (1128 guarded + 6 unauthenticated + 41 = 1175 ✓).
- The gap report shows only 40 rows because `control.mjs:493` truncates with
  `noPermission.slice(0, 40)` while the heading uses `.length`. The omitted
  41st row is **`GET /api/v1/security/summary`** (`server/src/routes/security.ts:66`).

Disposition summary (per-endpoint table with exact guard citations lives in
the corrected NS8 audit):

| Classification | Count | Meaning |
|---|---|---|
| PUBLIC-BY-DESIGN | 13 | login/register/OTP/forgot-password etc.; **8 of the 13 are 503 stubs** (2FA, biometric, SSO, social) |
| TOKEN-AUTHORIZED | 5 | refresh/logout/reset-password/invite — a verified token is the credential |
| IDENTITY-SELF-SERVICE | 8 | `/auth/me`, sessions, change-password, performance-reviews mine/acknowledge — `eq(..., principal.userId)` |
| SERVICE-LAYER-GUARD | 1 | `/auth/switch-role` — `RoleSwitchRefused` (`auth/service.ts:1369-1404`): prod-off, platform targets refused, `test` base role only |
| IN-HANDLER-GUARD-PARSER-MISS | 6 | customer-app wallet/notifications — `requireCustomer` helper (customer-app.ts:70) calls `requirePermission('portalcustomer','v')` + scope `self`; regex can't see inside the helper |
| SCOPE-GUARD | 3 | `/org-settings/effective` (OUTSIDE_SCOPES + assertOwnBranch), `/organization` and `/security/summary` (both deliberately ungated, S0-T13, pinned by `security-hardening.test.ts`) |
| PLATFORM-OPERATOR | 5 | `/platform/*` — `requirePlatformOperator` (platform.ts:323, 395, 476, 483, 493) |
| **DEFECT** | **0** | — |

Registry-accuracy finding: `extract-api.mjs:218` marks only `/public*` and the
two probes as unauthenticated, ignoring `isPublicAuthPath`
(`auth/routes.ts:105-111`). The real unauthenticated surface is **24
endpoints, not 6**; 18 public auth routes are mislabelled "Bearer access token
(required)" in `API_REGISTRY.json`.

Risks accepted for now (tracked, not defects):
1. `/auth/2fa/enrol|verify` and `/auth/biometric/enrol` sit in
   `PUBLIC_AUTH_PATHS` while returning 503 stubs. **If a real adapter is ever
   wired, they must move to the authenticated set first.**
2. `allowRoleSwitch` is `NODE_ENV !== 'production'` (`auth/index.ts:68`) — a
   staging box without that env allows switch-role (still `test`-base-role
   only).
3. `/organization` and `/security/summary` are ungated by policy; they should
   be recorded as explicitly-ungated in the contract so audits stop flagging
   them.

Generator fixes queued for Sprint 5 (S5-2/S5-4): remove the `slice(0, 40)`
truncation (control.mjs:493); teach `extract-api.mjs` about `isPublicAuthPath`
and the guard helpers `requirePlatformOperator`, `requireCustomer`,
`refuseNonStaff`, and scope checks.

Known citation defects in the pre-existing NS8 audit, found by direct reading
of `server/src/auth/routes.ts` and `server/src/auth/service.ts`:

- `/auth/switch-role` (handler at `auth/routes.ts:663`) has **no
  `requirePermission`**; its real control is the service refusing via
  `RoleSwitchRefused` (`auth/service.ts:1374-1404`): disabled in production,
  platform targets refused, only `SWITCHABLE_BASE_ROLE` may switch.
- `/auth/invite/:token/accept` (`auth/routes.ts:419`) is authorized by invite
  token possession alone.
- The NS8 audit cites `auth/routes.ts:711` and `:723` for both of the above;
  those lines in fact guard `GET/POST /admin/staff`
  (`requirePermission admin:v` / `admin:c`).
- The NS8 summary rows total 33 under a heading of 41, and endpoints are filed
  under PR-14, which is a lifecycle gate (`tools/docs/generators/release.mjs:55`),
  not an auth gate.

## S0-4 — Repository hygiene findings

- **`app/link.key` is a 0-byte file.** Probe (node, contents never printed):
  `size_bytes=0`, no PEM marker, not base64/hex. It is an empty shell-redirect
  artifact, **not key material**. No rotation needed. Awaiting user go-ahead to
  delete alongside the other artifacts.
- Stray untracked shell-redirect artifacts at repo root and `app/`:
  `({,+`, `({,-`, `!mapped.has(n)`, `['RB-04'`, `approvalLimit(r)`, `m[1])`,
  `names.add(n))`, `app/({,+`, `app/,`, `app/void`, `app/link.key`.
  **Deleted 2026-10-02 with explicit user confirmation** ("delete the junk
  files, they're safe to remove"). All eleven were untracked; `app/link.key`
  was verified 0 bytes before removal. `.claude/settings.json`, `CLAUDE.md`
  and `test.sh` were kept — they are user files, not artifacts.

## Sprint 6 — per-user access and real branch confinement

Two axes the activation effort had deliberately left alone, added together
because neither is much use without the other: access decided per *user* rather
than only per role, and branch confinement that holds at the database instead of
in the app layer.

### S6-1 — The per-user axis, as three selectable models

`org_access_policy.access_model` (migration `0086_user_access_policy`) chooses
how much authority `user_access_grants` carries for a tenant:

| Model | What a grant means |
|---|---|
| `role` | Nothing. Grants are stored and ignored. **The shipped default**, so an existing deployment changes nothing by migrating. |
| `role_user` | The role is a baseline the grant edits, in either direction. An empty `actions` is a revocation; a missing row is silence. |
| `assigned` | The grants are the entitlement in full. A module nobody assigned is denied however generous the role is. |

The mechanism is one rewritten column. `security/user-access.ts` takes the
tenant matrix the principal already carries and replaces **the principal's own
role column** with that user's effective grants. Every
`requirePermission(principal, …)`, the approval ceiling, `/auth/me` and the
SPA's nav gating read `matrix[module][principal.role]`, so all of them became
per-user without a line changing in any of them. The other columns are left
alone because they are what the matrix editor reads, and rewriting them would
make one person's override look like the tenant's policy.

A grant may widen as readily as it narrows, and nothing bounds it by what the
role held. The control is the write side: the admin surface is gated on
`requireStaticPermission(admin)`, so a granted `admin` cannot buy the authority
to write grants — the escalation loop is closed by the same reasoning that
keeps the matrix editor on static `PERMS`. `tests/user-access.test.ts` pins that
case by name.

What a grant does **not** move: the approval ceiling. Action letters live in the
matrix, the ceiling lives in `ROLE_META` keyed by role, so a technician granted
`approvals: 'va'` holds the authority and still approves nothing with a value.
Pinned, because otherwise it reads as a bug.

### S6-2 — Branch confinement, revisiting S4-3

S4-3 recorded that roles with scope `all`/`org` see the whole organization at
the database and that their branch narrowing is app-layer only, to be revisited
"only if a business requirement makes branch confinement mandatory". That
requirement arrived. `org_access_policy.branch_confinement` now offers:

- `off` — the S4-3 behaviour, and still the default.
- `staff` — every org-wide role except `owner` and `superadmin` is narrowed.
- `all` — the owner is narrowed too.

**No new SQL.** The `r_branch` RESTRICTIVE policy already bites for
`branch`/`own`/`self`/`assigned`/`external`; it simply never applied to an
org-wide role because that role never carried a qualifying scope. Confinement is
therefore `confineScope()` handing the principal `branch` before `withTenant`
sets `app.scope` — which means it holds for every query in the process rather
than every query somebody remembered to filter.

Two exemptions, both deliberate: `superadmin` is never confined (it is the
cross-tenant console, and a branch-confined platform administrator is not a
safer system but a broken one), and a user carrying **no** branch is never
confined (narrowing them hands `r_branch` a null to match against, which denies
every row — a lockout wearing the costume of a control). The second is a real
operational trap, so it is tested rather than commented.

### S6-3 — Honest limits

- **The admin API has no UI.** `RolesPermissions.tsx` renders static `PERMS` and
  calls no admin endpoint; the tenant matrix editor has been in that state since
  pack Q, and these routes ship the same way. The policy and grants are settable
  over HTTP and by nothing else today.
- **Caches are process-local**, like the matrix cache beside them. A write
  invalidates the instance that served it; a second API instance keeps its own
  answer until its entry is evicted. Single-instance deployments are unaffected;
  this is stated rather than discovered later.
- **`assigned` fails closed on a failed grant read**, and `role_user` fails open
  to the role. Both are the honest direction for their model, and both are
  consequences of returning no grants rather than throwing.

### Sprint 6 verification (raw outputs)

Toolchain: node v22, PostgreSQL 16, `TEST_DATABASE` default. Commands run from
`server/` with the two-role DSNs the CI job uses.

`npx vitest run tests/user-access.test.ts` — the new suite, 36 assertions over
the three models, confinement, the admin surface, the escalation loop, the
audit rows and what `/auth/me` tells the SPA:

```
 Test Files  1 passed (1)
      Tests  36 passed (36)
```

`npx vitest run` over the six RBAC suites (`rbac-parity`,
`rbac-matrix-enforcement`, `authz-matrix`, `authz-sod`, `rbac-lab`,
`isolation`) with the change in place:

```
 Test Files  6 passed (6)
      Tests  84 passed (84)
```

Full server suite (`npx vitest run`, 216 files):

```
 Test Files  1 failed | 215 passed (216)
      Tests  1 failed | 3591 passed (3592)
```

### S6-4 — The one failure, and why it is not Sprint 6's

`tests/rls-initplan.test.ts` fails, naming twenty policies across five tables:
`rbac_matrix`, `emerging_technologies`, `next_gen_technologies`,
`quality_control`, `workflow_builder`. All five were created by 0079–0083,
which copied a policy shape that predates 0078's scalar-subquery rewrite
(DEF-012).

**Verified pre-existing, not assumed.** The same run on a clean tree — Sprint 6
stashed with `git stash -u` — produces the identical twenty-policy failure:

```
AssertionError: policies calling app_*() per row: workflow_builder.r_external,
rbac_matrix.p_tenant, rbac_matrix.r_branch, emerging_technologies.p_tenant, …
: expected [ Array(20) ] to deeply equal []
 Test Files  1 failed (1)
      Tests  1 failed | 1 passed (2)
```

Sprint 6's own two tables are absent from that list: `0086_user_access_policy`
writes every `app_*()` call as `(SELECT app_*())`, because this test is what
told it to. Fixing the other twenty is a separate migration with its own risk
and is **not** folded in here — recorded so the next reader does not mistake a
red suite for a Sprint 6 regression, and does not mistake its absence from this
sprint for nobody having noticed.

## Verified-vs-assumed register

| Claim | Status |
|---|---|
| Contract matrix `PERMS` 34 modules × 15 roles enforced server-side via `requirePermission` in handler bodies | Verified by code reading (session 2026-10-02) |
| 137/137 collections declare a `module`; all 8 generic route shapes gated | Verified by grep + code reading |
| 185 tables RLS ENABLE+FORCE, fail-closed GUCs | Verified by migration grep |
| `publicPrincipal` / public approval-token flow | **Does not exist** (0 grep hits) — Sprint 4 designs it |
| Frontend `canScreen` fails open for screens without `SCREEN_MODULE` | Verified (`app/src/data/rbac.ts:111-118`) |
| `PERMISSION_REGISTRY.json` says 36 modules vs contract's 34 | Drift, unreconciled (S1-1) |
| NS8 audit "0 missing guards" | **Not accepted as evidence** — citation defects above; superseded by S0-3 disposition |
| `RELEASE_GATES.json` 13 PASS over a suite with 96 failures (2026-10-02 run) | Gate outputs not accepted as certification while suite exit ≠ 0 |
