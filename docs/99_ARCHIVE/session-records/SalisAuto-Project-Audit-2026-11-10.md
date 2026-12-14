# SalisAuto — full project audit (2026-11-10)

**Scope:** the whole product — server/API/domain code, database and migrations, the React app and design system, tests and CI, security and government access, the uncommitted working tree, and the documentation/evidence record.

**Audited tree:** the integration branch `fix/local-integration` in `C:\Users\Salisco\SalisAuto-Fix-Integration` — GitHub `main` (`1480111a`) merged with the 18 local commits (merge left uncommitted, 1,373 working-tree entries). The separate uncommitted checkout (`feature/port-16-boards` @ `36ae25d80`) is audited as its own lane.

---

## 1. Verdict

**The code is in better shape than the release process around it.**

The engineering core is sound and, in places, unusually careful: one ledger writer with double idempotency and immutability triggers; RLS-first tenant isolation with `FORCE ROW LEVEL SECURITY` on 239 tables plus 49 more through generated policies and **no tenant table left without it**; 527 `requirePermission` sites across 135 route files; a money layer in integer halalas with BigInt totals and a single rounding; webhooks that verify signatures over raw bodies; and a government boundary with zero guessed endpoints.

**But this tree is not releasable to a pilot today**, and not because of a bug. Nothing here has been through CI, the server suite has never run against this merge, seven of fourteen release gates are therefore uncheckable, the restore drill is overdue against a database 71 migrations behind, and the coverage gate is red and not wired into CI. Separately, the uncommitted working tree is not "work in progress" — it is a **stale October snapshot** with 209 typecheck errors, all in untracked files, and it must not be committed.

Three defects would be visible to real users on day one: a workshop screen that **fabricates floor state**, **English-only error text** in an Arabic-first product, and **16 routed screens** (including the Inbox and the new Observability page) that sit outside the accessibility sweep because they are not in the registry.

| Dimension | Grade | One line |
|---|---|---|
| Backend / domain | **A−** | No blockers; two medium rule deviations; money and tenancy verified sound. |
| Database / migrations | **B+** | Ledger clean and RLS complete; one tip-snapshot blind spot; 27 unvalidated `DROP CONSTRAINT`s and no `CONCURRENTLY`. |
| Frontend / UI | **B−** | Strong design system, but fabricated data on one screen, unregistered screens, and error/i18n/keyboard gaps. |
| Tests | **B** | 6,225 app assertions, 62 contract, 112 server reviewed-area — but no server run on this tree and a red coverage gate outside CI. |
| CI / release | **D** | Never run on this tree; 7/14 gates uncheckable; restore drill overdue; golden record stale. |
| Security | **A−** | No cross-tenant path found; three pre-pilot fixes (tokens in logs, rate-limit keying, register contradictions). |
| Documentation | **C** | 2,064 files, but 6 confirmed / 4 stale / 3 wrong claims and five "does not exist" statements that are false. |
| Working tree | **F** | A resurrected 2026-10-08 snapshot: 209 typecheck errors, 12 migration problems, 11 orphan SQLs. |

---

## 2. How this was produced

Seven specialised lanes ran in parallel, each writing its own report under `audit-2026-11-10/`:

| Lane | Report | Method |
|---|---|---|
| Backend / API / domain | `01-backend.md` | Source reading with line citations; counts from commands. |
| Database / migrations / RLS | `02-database.md` | Scripted analysis of 150 migrations, journal, snapshots; no DB mutation. |
| Frontend / UI / design system | `03-frontend-ui.md` | Inventory + rule compliance + a11y reading; gates re-run read-only. |
| Tests / CI / release | `04-testing-ci.md` | Ran app suite, contract suite, targeted server suites; read CI and gates. |
| Security / permissions / gov access | `05-security-governance.md` | Adversarial source review; 527 permission sites; RLS predicates. (Partial: §5–9 blocked — completed in §6 below.) |
| Uncommitted working tree | `06-working-tree-wip.md` | Typecheck runs, mtime forensics, cluster-by-cluster verdicts. |
| Documentation / evidence | `07-docs-evidence.md` | 12 claims reconciled doc-line vs code-line. (Read the local checkout, not the merged tree — line numbers may differ.) |

**Verified by execution on the merged tree:** contract typecheck + 62/62 tests; server typecheck; `check-migrations` (150 migrations, tip 0149, no schema drift); app gates (13 checks, i18n 7,036/7,036, a11y 0, tokens 0); app suite 6,225 assertions; reviewed-area server suite 112/112.

**Read, not executed:** the full server suite (298 files, single-file DB config, ~82 min on a runner — not run here); Playwright/E2E; any live database; any government or payment endpoint (by design).

**Known measurement conflicts, resolved:** lane 4 saw 6,225/6,225 app tests pass; an earlier run saw one failure. Re-checked directly: `tests/technician-jobs-redirect.test.tsx` **passes in isolation (4/4)** and **failed in two full runs** (including on `main` alone). It is **order-dependent/flaky**, not a red — and it is the only test in the suite that behaves that way.

---

## 3. P0 — blocks a pilot release

### P0-1 The tree has never been through CI
1,373 entries are uncommitted (the merge). Every green in this audit is a laptop result. `ci.yml` has 20 jobs and 1,544 lines; not one of them has seen this tree.
**Do:** commit the merge, push the branch, let CI run, and only then quote a status.

### P0-2 The server suite has never run against this merge
298 test files, 4,291 cases. Because it is not run, **7 of 14 release gates are UNCHECKABLE** (`project-control/RELEASE_GATES.json`). This is the highest-value hour in the whole plan: point `DATABASE_URL`/`DATABASE_ADMIN_URL` at a disposable PostgreSQL 16 and run it (~82 min on 4 cores, per the workflow's own measurement).
*Mitigation already in hand:* the reviewed-area subset (backup ×4, alert-drill, monitoring, observability, schema-compat, opening-balances, obd-live) is 112/112 green.

### P0-3 RB-12 fails: the restore drill is overdue and stale
Last recorded drill: **35 days old** against a 30-day cadence, and its database was at **79 of 150** migrations. A restore that has never been performed at the current schema is a hypothesis.
**Do:** `npm run ops:restore-drill` against a 150-migration database; record it; re-run the gate.

### P0-4 The uncommitted working tree must not be committed
It is a **restored 2026-10-08 snapshot** (5,035 of 5,357 untracked files share that mtime) copied onto a 2026-11-09 commit:

- `app` typecheck: **197 errors, all 197 in untracked files, 0 in tracked**.
- `server` typecheck: **12 errors in 4 untracked files** (`jsonwebtoken`/`bcryptjs` are not dependencies; `env.ts` has no `ACCESS_TOKEN_TTL`).
- `check-migrations`: **12 problems** — 11 orphan SQL files (8 are text-identical renumberings of committed migrations) and a **forked snapshot chain**.
- The `http/` layer is a resurrected duplicate of the live seam; the committed code even says the directory was deleted (`app/tests/unit/http-repository.test.ts:8-11`).
**Do:** `git checkout .` restores the 686 deletions and 5 snapshots and clears all 12 migration problems. Port only the inventory screens (3,153 lines, the one substantive cluster) and 11 tests that cover shipped screens; archive `project/visuals/` outside the repo.

---

## 4. P1 — fix before the pilot

| # | Defect | Evidence | Fix |
|---|---|---|---|
| 1 | **Control Tracker fabricates floor state.** Hardcoded bays and approval queue, then folded into live KPIs with `+ 1` fudges (3 live jobs read as 4; 4 techs read "4/5"). `check-no-fake` cannot see invented records. | `workshop/ControlTracker.tsx:60-72,85,89-92` | Bind to `useCollection('jobs'\|'technicians'\|'parts')` or render an honest empty state; delete `BAY_DATA`/`APPROVAL_QUEUE`. ~½ day. |
| 2 | **16 routed screens are outside the registry** (Inbox, Quotes, Observability, Daily-Close, Floor-Board…), so they are outside the axe sweep and the route smoke. | `routes/index.tsx:658-715`; `e2e/a11y-inventory.spec.ts:44`; `tests/route-smoke.test.tsx:190` | Add registry rows (preferred) or explicit aliases; unblocks 37 of the 53 design-port rows too. |
| 3 | **Server errors are English-only** and printed verbatim into `<ErrorState>` at 347 sites; 4 duplicated `actionFailureMessage` helpers add 8 more strings. | `server/src/app.ts:1006,1019,1028`; 231 app files | Return `code` + optional `{en,ar}` and translate at the edge; fold the four helpers into one. |
| 4 | **Bearer tokens are written to the request log** because they sit in URL *paths*. | `server/src/logger.ts` (path logging) | Redact `/public/…/:token`-shaped paths, or move tokens to headers. |
| 5 | **The rate limiter is keyed `anon:<ip>` for every request** (it runs before the auth hook), so an office shares one bucket. | rate-limit plugin registration in `app.ts` | Key on the resolved principal when present; keep IP for anonymous. |
| 6 | **`GET /organization` is ungated** — any authenticated principal, including portal customers, reads the tenant's VAT/CR numbers — and nothing calls it. | `routes/organization.ts:74-100` | Delete it, or gate on `admin:v` and move portal fields to `/auth/me`. |
| 7 | **Two `publicPrincipal` functions with different scopes** (`self` vs `external`), one dead, and a comment asserting no approval flow exists (it does). | `db/tenant.ts:138` vs `services/approval-link-service.ts:387` | Delete the dead one; correct the comment; rename to `publicSelfPrincipal` if kept. |
| 8 | **The coverage gate is red and not in CI**: 62.3 lines / 51.3 branches / 52.5 functions against 25/75/60; `ci.yml` never runs `npm run coverage`. | lane 4 measurement | Either raise coverage or re-baseline with an owner; a gate outside CI is a script. |
| 9 | **26 bespoke endpoints untested**, including 2FA recovery codes, biometric credential deletion, invoice discount release, and the insurance consent/sign-off OTP trio. | `project-control/API_REGISTRY.json` vs tests | Start with those four; each is a security-relevant write. |
| 10 | **The 0149 partial unique index is in no snapshot and not in `schema.ts`**, so `db:snapshot` and `check-migrations` both stay green while the model lacks it (`schema-parity` compares tables/columns only). | `drizzle/0149:30-32`; lane 2 §1.5 | Declare it in `schema.ts` if drizzle can model a partial index; otherwise record the exception in the migration and add an index-presence check to `schema-parity`. |
| 11 | **The gov register contradicts itself and cites a missing file**: `zatca-discount-treatment.md` (cited, absent), `labour-systems.md` (planned, unwritten), `docs/gov-access/README.md` (absent). 18 rows; 0 `http(s)://` in `server/src/gov`; unconfigured ports raise `GovAccessNotConfigured` → 503 bilingual. | `docs/gov-access/REGISTER.md`; `server/src/gov/adapters/registry.ts:43` | Write or de-cite the two docs; add the missing README; mark PLANNED rows as such in the table. |
| 12 | **PDPL taxonomy gaps**: driver licence/iqama numbers, inspection photos, signatures and uploads are personal data outside `DATA_CLASSES`; per-user grants fail open on a read error. | lane 5 §6 | Add classes for driver identifiers and stored files; make the grant lookup fail closed. |

---

## 5. P2 — quality and latent risk

**UI / UX**
- 131 type classes emit no CSS (`text-label` 95, `text-copy` 26, `text-title-xl` 10) — labels render 15px/400 instead of 14px/600. *(static inference, no build)*
- No scroll reset, focus move or `document.title` on navigation; every tab reads "SALIS AUTO"; job lists open mid-page.
- Photo annotation is a keyboard dead end (`InspectionEvidence.tsx:249-253`).
- `WorkshopCheckIn` loading/error states drop the page frame (no title, no rail, no job identity).
- Dual labels on 32% of page headings; the two stage screens have none while stage 1 does.
- 120 `rgba()` brand literals bypass the token gate and dark mode (`auth/*`, `PushBridge`).
- Radio groups without `radiogroup`/roving tabindex (`AccessPolicyPanel`, `CustomerPortalBooking`).

**Backend / DB**
- `p_tenant`'s `app_scope() = 'platform' OR org_id = app_org()` is a non-sargable disjunct — likely a sequential scan on every tenant table under normal scopes. *(inference; `EXPLAIN ANALYZE` on a multi-tenant table is the honest next step.)*
- A concurrent second opening balance returns the generic 409 "That value is already in use" instead of the route's explanatory message (`opening-balances.ts:198` + `app.ts:889`).
- The AI estimate summary sums per-line rounded amounts, against the documented money rule (`ai/tools.ts:219`).
- Four functions named `requireStaff` with three predicates; the exported one is the weakest (`crm-loyalty-common.ts:43`).
- `GET /feature-flags` carries no permission check (`feature-flags.ts:112-121`).
- 27 `DROP CONSTRAINT` statements, 542 index statements and **0 `CONCURRENTLY`**; snapshot `0090` has a dangling `prevId` (not checked by any gate).

**Docs / evidence**
- Claim reconciliation: **6 confirmed, 4 stale, 3 wrong**; 5 "does not exist" statements are false (MVP-07/08/09 exist).
- Backup retention is 30 days in one published doc and 90 in another, self-documented as unresolved.
- Release readiness is recorded as "13 of 15" in one place and "4 of 14" in another.
- `ENVIRONMENTS_AND_DEPLOYMENT.md` says no API Dockerfile and no compose file exist; both exist.
- The integration decision is not recorded: `BiLabel` and three ported screens were superseded by `main`'s `tPair`/`#247`, and no document says so. **Add one line to `DESIGN-PORT-PLAN.md`.**

---

## 6. Government and regulated access — register reconciliation

Completed here because lane 5's later sections were blocked.

- **18 rows** (G-01…G-18), including G-17 inbound telephony and G-18 inbound messaging (third parties using the same refusal envelope).
- **8 files** under `server/src/gov/`: 4 ports (`commercial-registry`, `document-verifier`, `identity-verifier`, `online-payment`), 3 adapters (2 manual + registry), 1 callback module.
- **0 `http(s)://` literals** in `server/src/gov` — no endpoint, field name or signing scheme is guessed.
- Unconfigured access raises `GovAccessNotConfigured` (`adapters/registry.ts:43`) and the routes answer **503 with a bilingual message** (verified by the erasure-request and tax-mode boundary tests).
- **Missing documents the register cites:** `docs/gov-access/zatca-discount-treatment.md`, `docs/gov-access/labour-systems.md` (PLANNED), `docs/gov-access/README.md`.
- The register's own note (G-02) correctly records that `gov_integrations` was never created and why; the house rule that names that table is out of date.

**No new government dependency was introduced by the local work**, and nothing in this audit found a code path that returns a "verified" result without a source behind it.

---

## 7. Cross-cutting themes

1. **The gates measure the easy half.** Colour tokens catch `#hex` but not `rgba()`; i18n counts literal `t()` keys but not dynamic strings or server messages; `check-migrations` compares `schema.ts` to itself and cannot see a partial index; `schema-parity` compares tables and columns only. Every one of the P1s above lives in the gap.
2. **"Honest empty state" is the product's spine — and one screen breaks it.** The codebase is unusually strict about not inventing data (no TODOs, no fake rows, explicit `mock:` flags). `ControlTracker` is the single violation and it is load-bearing because it looks live.
3. **Generated artifacts drift silently.** The registry, the coverage file, the control JSONs and the snapshots are all generated and all committed; three separate findings are "the file says X, the tree says Y". The fix is procedural: regenerate in the same commit, and add a dirty-tree check to CI.
4. **Arabic is treated as a translation, not as a first-class locale.** Dictionary coverage is 100% of literals, but server errors, some aria labels and 68% of page headings have no Arabic path.
5. **The documentation is a second codebase that nobody compiles.** 2,064 files, a control registry, a gap report and a traceability matrix — and still five false "does not exist" claims and two contradictory retention policies. Generated docs should be regenerated or deleted, not hand-edited.

---

## 8. Remediation plan

**Phase 0 — this week (release hygiene, no product code)**
1. Commit the merge (`git add -A && git commit`), push the branch, let CI run.
2. Run the full server suite against a disposable PG16 (≈82 min) and clear the 7 uncheckable gates.
3. Re-run the restore drill at 150 migrations; record it.
4. Clear RB-10 (key-shaped strings in two `docs/_WRITING` files) and decide RB-09 (zod advisory: upgrade or documented acceptance).
5. Re-baseline or fix the coverage gate and add `npm run coverage` to CI.
6. Restore the working tree (`git checkout .`), then port only the inventory screens and 11 tests.
7. Record in `DESIGN-PORT-PLAN.md` that `main` supersedes `BiLabel` and the three ported boards.

**Phase 1 — before a pilot (1–2 weeks)**
8. Control Tracker: real data or an honest empty state (P1-1).
9. Register the 16 screens (P1-2) — also unblocks 37 design-port rows.
10. Localise server errors at the edge (P1-3).
11. Redact tokens from logs; key the rate limiter by principal (P1-4/5).
12. Gate or delete `/organization`; dedupe `publicPrincipal`; unify `requireStaff` (P1-6/7 + P2).
13. Declare the 0149 index in the model or add an index check (P1-10).
14. Write the three missing gov docs; add PDPL classes for driver IDs and stored files (P1-11/12).

**Phase 2 — first month**
15. Type scale, scroll/focus/title on navigation, keyboard annotation, dual headings, `rgba()` → tokens (P2 UI batch).
16. `EXPLAIN ANALYZE` the `p_tenant` predicate; if confirmed, split it into two permissive policies.
17. Test the 26 untested endpoints, starting with the four security-relevant writes.
18. Reconcile the contradictory docs (retention, drill, readiness) and add a docs CI check for "does not exist" claims.

---

## 9. Numbers

| Metric | Value |
|---|---|
| App source | 854 files · 212,038 lines |
| Server source | 294 files · 101,292 lines |
| Contract | 134 files · 22,515 lines |
| App tests | 340 files · 45,922 lines |
| Server tests | 324 files · 90,221 lines |
| Screens / routes | 555 screen files · ~1,362 routes (567 literal + 747 factory + 48 auth) |
| Database | 150 migrations · 263 `pgTable`s · 41 snapshots · 295 tables (284 tenant) |
| Permissions | 38 modules × 15 roles = 570 cells, 260 granted · 527 `requirePermission` sites |
| Tenancy | 681 `withTenant` sites · 239 static `ENABLE+FORCE RLS` + 49 generated · 0 tenant tables without RLS |
| Docs | 2,064 markdown files |
| Dependencies | app 23 + 20 dev · server 17 + 8 dev |
| Repo size | ~562 MB excluding `node_modules` |

---

## 10. What was not verified

- The full server suite, Playwright/E2E, any live browser session, any real database, any restore, any government/payment call.
- Lane 7 read the local checkout, not the merged tree; its line numbers may be off by the merge.
- Lane 5's §5–9 were blocked by file-write approval; §6 above covers the government reconciliation, but its PDPL and per-severity tables are partial.
- The `p_tenant` index claim is inference, not measured.
- The dead-type-class finding is static inference, not a build.

---

## 11. Lane reports

| Lane | File |
|---|---|
| Backend | [01-backend.md](../../../audit-2026-11-10/01-backend.md) |
| Database | [02-database.md](../../../audit-2026-11-10/02-database.md) |
| Frontend / UI | [03-frontend-ui.md](../../../audit-2026-11-10/03-frontend-ui.md) |
| Tests / CI / release | [04-testing-ci.md](../../../audit-2026-11-10/04-testing-ci.md) |
| Security / gov access | [05-security-governance.md](../../../audit-2026-11-10/05-security-governance.md) |
| Working tree | [06-working-tree-wip.md](../../../audit-2026-11-10/06-working-tree-wip.md) |
| Docs / evidence | [07-docs-evidence.md](../../../audit-2026-11-10/07-docs-evidence.md) |

*Synthesis prepared by the coordinator from the seven reports plus the runs in §2. Every number above traces to a command or a cited line in a lane report; nothing was inferred where a measurement was possible.*
