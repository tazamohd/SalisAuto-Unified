# Lane 7 — Documentation, product evidence and claims audit

**What this is:** an audit of whether the written record of SalisAuto tells the truth about the code, and whether a new engineer could work from it. **Reader:** the orchestrator and the engineering owner, before the merge is committed or a release decision is taken.
**Auditor:** Lane 7, documentation and claims. **Date:** 2026-11-10. **Method:** read-only. No file, git state or `.env` was modified.

---

## 0. Scope constraint — read this before any number below

**The target tree was not readable with the tools available to this lane.** Every path tool validates against the task workspace (`C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`) and rejects anything outside it:

```
ls   C:\Users\Salisco\SalisAuto-Fix-Integration          → tool_permission_revoked
read C:/Users/Salisco/SalisAuto-Fix-Integration/docs/...  → tool_permission_revoked
ls   ../SalisAuto-Fix-Integration                        → tool_permission_revoked
grep C:/Users/Salisco/SalisAuto-Fix-Integration/server/... → tool_permission_revoked
```

There is no shell, git or exec tool in this lane, so the merged worktree (`fix/local-integration`, tree A) could not be opened directly. **Every citation in this document therefore points at the checkout that is readable: `feature/port-16-boards` @ `36ae25d80` with its 6,111 uncommitted entries (tree B).** I did not invent tree-A line numbers.

**How much this matters.** Per `SalisAuto-Integration-Report-2026-11-10.md` §2, the merge resolved `docs/**` conflicts (150 files) by **taking main's version**, added `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md`, regenerated the control files, and the merged tree has **150 migrations, tip 0149**. So tree A's docs are *not* identical to the corpus audited here. Findings are marked with provenance:

| Marker | Meaning |
|---|---|
| **[V]** | Verified directly in this checkout (doc line ↔ code line both read here). |
| **[A]** | Relies on a fact already verified on tree A by the integration run (150 migrations/0149, 6,224/6,225 app tests, 112/112 server subset). Not re-run here. |
| **[I]** | Inference from two verified facts; stated as inference, not as a finding. |

**What survives the tree difference.** Documentation defects of *reasoning* — a doc contradicting another doc generated the same day, a doc describing a file that is in front of it, an evidence file saying "does not exist" about a file that exists — are properties of the corpus, not of one merge result. Those are marked [V] and hold for tree A too unless main's version of that page was rewritten (the 150 conflicted docs are exactly where this caveat bites; I flag it per finding).

A re-run of this lane against tree A needs only: `ls`/`read` access to that path, or a shell. The check list in §9 is written to be replayed that way.

---

## 1. Doc map

### 1.1 What exists, in the sections this lane was asked to cover

Counts are what the directory listings returned in this checkout [V].

| Section | Files | Generated or authored | Freshness verdict |
|---|---|---|---|
| `docs/00_DOCUMENT_CONTROL/` | 13 (12 `.md` + 1 `.json`) | **Generated:** `README.md`, `DOCS_INDEX.md`, `DOCUMENTATION_STATUS.md`, `DOCUMENTATION_GAP_REPORT.md`, `DOCUMENTATION_TRACEABILITY_REPORT.md`, `MIGRATION_LEDGER.md`. **Authored:** `ACRONYMS.md`, `DOCUMENTATION_STANDARDS.md`, `MASTER_GLOSSARY.md`, `SOURCE_OF_TRUTH_MAP.md`, `TRACEABILITY_MODEL.md`, `DOCUMENTATION_MIGRATION_MANIFEST.md` | All six generated pages carry `Sources as of: 2026-10-27` — **14 days old** at audit date. Internally inconsistent (§5). |
| `docs/08_PRODUCT/` | 2 | Authored. `MVP_SCOPE_AND_ACCEPTANCE.md` is `Version 0.1 (Draft — proposed)`, `Status: PROPOSED — PENDING OWNER APPROVAL`, dated 2026-10-07 | Honest about its own status; **a draft presented as the product's scope**. |
| `docs/17_API_INTEGRATION/endpoints/` | 45 `.md` | **Generated** (`api.mjs` from `registry.ts` + route files) | Consistent with the routes in the rows sampled (§2 C2), but **incomplete on permissions**. Two of the 45 filenames are generator templates, not domains: `-dynamic-MODULE-FOR-KIND-input-kind-.md`, `-dynamic-MODULE-FOR-KIND-row-kind-as-BrandedKind-.md` — the generator is emitting its own prompt strings as document names [V]. |
| `docs/18_DATABASE/` | 2 | `DATABASE_DESIGN.md` **generated**; `README.md` generated section index | Counts in the opening line are wrong (§5). Migration list stops at `0139` (line 158) while tree A's tip is `0149` [A]. |
| `docs/19_SECURITY/` | 7 | `RBAC_MATRIX.md` **generated** from `packages/contract/src/rbac.ts`; `PERMISSIONS_POLICY.md`, `TENANT_ISOLATION.md`, `SECURITY_ARCHITECTURE.md`, `PENTEST_SCOPE.md`, `INCIDENT_…_PUBLIC_DB_DUMP.md` authored | Matrix matches the contract cell for cell in the rows checked; **duplicated** by a second matrix at `docs/MASTER_RBAC_MATRIX.md` (§5.6). |
| `docs/21_DOMAIN_DOCUMENTATION/` | 21 per `DOCS_INDEX`, **not opened by this lane** | Mixed | **Not audited.** Declared here so the gap is not silent. |
| `docs/29_OPERATIONS_DEVOPS/` | 11 | Authored, `Status: NORMATIVE`, owner named | **The best-written section in the corpus and the most factually wrong about the repository** (§2 C9–C11). `BACKUP_SCHEDULE.md` is absent here and exists only in tree A [A]. |
| `docs/30_RELEASE_CERTIFICATION/` | 14 `.md` + `evidence/` | `PRODUCTION_READINESS.md` and `RELEASE_GATES.md` **generated**; `GO_LIVE_RUNBOOK.md` (via 29), `CUTOVER_EXECUTION_PACK.md`, three dated `CERTIFICATION_REPORT_2026-10-0x.md`, `KNOWN_LIMITATIONS.md` authored | Two generated pages give **two different release answers** from the same tree (§5.3). |
| `docs/gov-access/` | 32 (31 `.md` + `REGISTER.md`) | Authored | **`REGISTER.md` is not UTF-8** and cannot be opened by the read tool; it also cites a doc file that does not exist (§6). |
| `project-control/completion/evidence/` | 21 `.md` | Authored per task | Five "does not exist" statements are now false (§3). |

### 1.2 The corpus as a whole

- **2082 documents, 148 generated, 1913 authored, 145 "thin"** (`docs/00_DOCUMENT_CONTROL/DOCUMENTATION_STATUS.md`, `## Coverage` table) [V]. I did **not** verify these counts; counting 2082 files is not possible with the tools in this lane, and the two derived numbers that *are* checkable are wrong (§2 C12).
- **The generated/authored split is real and well executed.** Every generated file opens with a banner naming its generator, its inputs and the regeneration command (`docs/18_DATABASE/DATABASE_DESIGN.md:1-7`, `docs/17_API_INTEGRATION/API_OVERVIEW.md:1-9`). This is the strongest structural decision in the documentation and it is why most claims below can be adjudicated at all.
- **The staleness mechanism is sound but unenforced in practice.** `README.md:15-17` claims `node tools/docs/check.mjs` "fails when the committed documentation differs from a fresh generation, so it cannot drift from the code without breaking the build". The check exists (`tools/docs/check.mjs`) and CI does run it (`.github/workflows/ci.yml:1357`, job `docs:` at line 1318). But `project-control/completion/evidence/MVP-21.md:19` records that **DEF-091 still kills every GitHub Actions workflow with `startup_failure`** [V]. The guarantee is therefore a guarantee about a job that does not run. **[I]** On tree A the same check cannot be passing: the generated database page says `140 migrations` (`DATABASE_DESIGN.md:13`) while `check-migrations` reports **150, tip 0149** [A].
- **Root-level `docs/*.md` are a parallel, unmaintained corpus.** `docs/release-blockers.md`, `docs/certification-report.md`, `docs/security-report.md` still exist, and `project-control/RELEASE_GATES.json` says of exactly those three: *"Prose status documents … are deliberately not read."* [V] They are shipped, indexed by name in no index, and hold a second answer to the release question.

### 1.3 Stale, by section

| Verdict | Where | Why |
|---|---|---|
| **Stale now** | All six `00_DOCUMENT_CONTROL` generated pages; `18_DATABASE/DATABASE_DESIGN.md`; `30_RELEASE_CERTIFICATION/{PRODUCTION_READINESS,RELEASE_GATES}.md`; `project-control/{RELEASE_GATES,TEST_STATUS,STATUS}.json` | Stamped 2026-10-27; tree A moved to 0149 and added `BACKUP_SCHEDULE.md` [A]. The 150 doc files main rewrote are unknown to me; assume the same. |
| **Wrong now, not stale** | `29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md:16,23,35,37,191`; `GO_LIVE_RUNBOOK.md:9` | They describe a repository that no longer exists *in the same commit*: `server/Dockerfile` and a three-service `docker-compose.yml` are in the tree (§2 C10–C11). Staleness does not explain it; the text contradicts files it sits next to. |
| **Stale in the evidence layer** | `project-control/completion/evidence/MVP-09.md:30-31`, `MVP-17.md:25`, `MVP-18.md:25`, `MVP-21.md:44-45` | "does not exist" about files that exist (§3). |
| **Fresh** | `29_OPERATIONS_DEVOPS/RUNBOOK_INDEX.md`, `DEPLOY_ROLLBACK_REHEARSAL.md`, `ON_CALL.md`; `30_RELEASE_CERTIFICATION/CUTOVER_EXECUTION_PACK.md`; `gov-access/*.md` (except `REGISTER.md`) | Authored recently, dated, and each states what was not run. `RUNBOOK_INDEX.md:47-52` even carries a "Required but missing" table. |

---

## 2. Claim reconciliation — 12 claims, doc line vs code line

Verdict vocabulary: **CONFIRMED** (doc matches code), **STALE** (was true, no longer), **WRONG** (not true of this tree at any point I can see).

| # | Claim, with its source line | Code evidence | Verdict |
|---|---|---|---|
| C1 | "1426 endpoints under `/api/v1`" — `docs/17_API_INTEGRATION/API_OVERVIEW.md:15` | `server/src/app.ts:273` `const API_PREFIX = '/api/v1'`; public list at `app.ts:252-258` | **CONFIRMED** (prefix). The *count* 1426 is unverified — no tool here can count 1,426 route registrations. |
| C2 | `POST /api/v1/appointments/:id/job-card`, permission **`jobcards:c`** — `docs/17_API_INTEGRATION/endpoints/jobcards.md:21` | `server/src/routes/workshop.ts:321` route exists; `:325` `requirePermission(principal, 'jobcards', 'c')` **and `:326` `requirePermission(principal, 'appointments', 'e')`** | **STALE / incomplete** — the documented gate is half the real gate. A client holding `jobcards:c` but not `appointments:e` gets 403 on a route the page says it may call. |
| C3 | RBAC cell `accounting` × `owner` = `vax` — `docs/19_SECURITY/RBAC_MATRIX.md:43` | `packages/contract/src/rbac.ts:219` `'accounting': { 'owner': 'vax', … }` | **CONFIRMED** |
| C4 | "38 modules × 15 roles = 570 cells" — `docs/19_SECURITY/RBAC_MATRIX.md:12` | `rbac.ts:214-244` rows carry exactly 15 role keys; header of `RBAC_MATRIX.md:31` lists the same 15 | **CONFIRMED** (spot-checked on 9 rows, not all 38) |
| C5 | "`retention_months` is nullable with no default" — `docs/gov-access/pdpl-retention.md:43` | `server/drizzle/0104_retention.sql:59` `"retention_months" integer,` — nullable, no default | **CONFIRMED** |
| C6 | "257 tables, 4726 columns, **140 migrations**" — `docs/18_DATABASE/DATABASE_DESIGN.md:13` | `server/drizzle/` holds `0000`–`0139` with duplicated numbers (`0013` twice, `0014` three times), i.e. **more than 140 files**; the page's own list ends at `0139` (`DATABASE_DESIGN.md:158`); tree A has **150, tip 0149** [A] | **STALE** — the number is a count of *numbers*, not of migrations, and it lags three different ways. |
| C7 | "282 tables with RLS, all FORCEd; 0 uncovered" — `docs/30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md:22` (PR-05) | Same corpus, same date: `DATABASE_DESIGN.md:13` says **257 tables**; `project-control/BACKUP_RESTORE_DRILL.json` (quoted in `RELEASE_GATES.md` RB-12) says **221 tables row counts equal**; the code-side authority is `server/scripts/check-rls-coverage.ts` (`server/package.json:36`), which this lane cannot run | **WRONG** — three mutually exclusive table counts, all generated 2026-10-27. At most one can be true. |
| C8 | "`VITE_API_BASE_URL` feeds `src/data/auth.ts` alone and no screen imports it" — `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` §4 | `app/src/data/auth.ts:22` `return import.meta.env?.VITE_API_BASE_URL || undefined`; `apiBaseUrl()` used only at `auth.ts:40,50,74,95` | **CONFIRMED** |
| C9 | "`npm start` = `tsx src/index.ts` (there is no `build` script)" — `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md:22` (API row of the §1 table; the line `23` below it is the Database row) | `server/package.json:11` `"start": "tsx src/index.ts"`; no `build` key in the file; `:18` `"db:migrate:deploy": "tsx scripts/deploy-migrate.ts"` | **CONFIRMED** |
| C10 | "The repository ships no API image" — `GO_LIVE_RUNBOOK.md:9`; "There is no API Dockerfile anywhere in the repository" — `ENVIRONMENTS_AND_DEPLOYMENT.md:35` | `server/Dockerfile` exists (`find server -name 'Dockerfile*'` → `Dockerfile`); `docker-compose.yml:35` `dockerfile: server/Dockerfile` | **WRONG** |
| C11 | "`docker-compose.yml` is four lines: one service … No PostgreSQL service, no volume, no network, no environment block, no healthcheck" — `ENVIRONMENTS_AND_DEPLOYMENT.md:37`; "single service, no database" — `:16`; "API deployment — Nothing. No mechanism exists." — `:23` | `docker-compose.yml` is 3 services (`postgres`, `api`, `spa`) with `pgdata`/`apivar` volumes, `healthcheck` on postgres and `depends_on: condition: service_healthy`, a full `environment:` block, and a SPA build arg `VITE_API_URL: /api/v1` (`:71`) | **WRONG** — every clause is false in the same commit. |
| C12 | "Test suites catalogued — 652 containing 7113 cases" (`docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md:32`), "652 suites" (`DOCUMENTATION_STATUS.md:37`) | `project-control/TEST_STATUS.json:9` "312 vitest file(s) under app/tests" + `:30` "300 spec file(s) under server/tests" = **612**; `MVP-01.md:163` says "**297** spec files"; tree A ran **345** app test files and **298** server files [A] | **STALE** — four different totals for the same thing, three of them inside `project-control/`. |
| C13 | "Screens wired to the live API — 312 of 441" **and** "Product screens still to connect — 0 of 441" — `DOCUMENTATION_GAP_REPORT.md:30-31`; repeated as "0 of 441 product screens are not yet connected … so a large share of the product has never exchanged a byte with the API" — `PRODUCTION_READINESS.md:21,23` | 441 − 312 = **129 screens not wired**, which cannot coexist with "0 still to connect". The code side is the screen registry (`project-control/MASTER_REGISTRY.json`, 441 screens per `DOCUMENTATION_STATUS.md:38`) and the app's data layer, neither of which this lane can run | **WRONG** — the two rows are arithmetically incompatible, and the prose draws the opposite conclusion from its own table. |

**Score: 6 CONFIRMED, 4 STALE, 3 WRONG.** The pattern is not random: every confirmed claim is one a generator could derive mechanically from a single file. Every wrong claim is prose *about the state of the repository* that a human wrote and no generator checks.

---

## 3. Stale evidence — files whose claims the merged tree contradicts

Method: listed all 21 files in `project-control/completion/evidence/`, then searched them for existence assertions and dated status claims. I read `MVP-21.md` and `MVP-30.md` in full and the matched lines of the rest; **the remaining files were not read line by line**, so this list is a floor, not a ceiling.

| Evidence file:line | What it claims | What the tree shows | Severity |
|---|---|---|---|
| `MVP-21.md:44` | "**No `project-control/completion/evidence/MVP-07.md`**" | `MVP-07.md` exists in the same directory | Medium — a reader reconciling the queue concludes a prerequisite is missing |
| `MVP-21.md:45` | "**No `MVP-08.md`**" | `MVP-08.md` exists | Medium |
| `MVP-09.md:30` | "`project-control/completion/evidence/MVP-07.md` **does not exist**, and no file in `project-control/` or `docs/` describes an MVP-07 scope" | Same as above — file exists | Medium |
| `MVP-09.md:31` | "`MVP-08.md` **does not exist**" | File exists | Medium |
| `MVP-17.md:25` | "**No `project-control/completion/evidence/MVP-09.md` exists**" | `MVP-09.md` exists | Medium |
| `MVP-18.md:25` | "**No `project-control/completion/evidence/MVP-09.md` exists**" | File exists | Medium |
| `MVP-21.md:19` | "No CI ran for any of these SHAs: DEF-091 (P2, open) still kills every GitHub Actions workflow with `startup_failure`" | Still true as far as this lane can see, and it is the reason the `docs` CI check cannot protect anything (§1.2). **Not a defect — the single most important true statement in the evidence layer.** | — |
| `MVP-30.md:5-7` | Release SHA `211a37cf…`, "No production environment exists on this tree" | Consistent with `GO_LIVE_RUNBOOK.md:9` and `ENVIRONMENTS_AND_DEPLOYMENT.md:191`. **Confirmed, not stale.** | — |
| `project-control/RELEASE_GATES.json` RB-03 | "the golden-path record was written for release `3bb44353…`, this checkout is `5cee2b7b…`" | The record itself is not of the tree it ships with. It is honest about that, and it still means every lane reading it is reading another commit's evidence. | High (for release decisions) |
| `project-control/RELEASE_GATES.json` RB-11 | "Schema scan of `server/drizzle` (**140 migrations**)" | 150 in tree A [A]; ≥141 files here [V] | High — a gate's evidence string carries a stale input count |
| `docs/BACKUP_RESTORE.md:98` | "Restore drill result — **Not recorded** — release blocker" | `project-control/BACKUP_RESTORE_DRILL.json` exists and RB-12 is **PASS** on it (`RELEASE_GATES.md` RB-12 row) | High |
| `docs/BACKUP_RESTORE.md:100` | "Backup automation — **Not present in this repository**" | `server/package.json:22` `"ops:backup": "tsx scripts/backup-scheduled.ts"`; `server/src/ops/backup/` per `MVP-21.md:44` | High |

**The two annotated files (MVP-21, MVP-30).** Tree A added dated resolution notes to both (integration report §5). Note the asymmetry [V]: `MVP-30.md:13` *re-reads* its prerequisites and records "The file now exists" for MVP-29, while `MVP-21.md:44-45` still asserts absence with no re-read note. **The MVP-21/MVP-09/MVP-17/MVP-18 cluster is one defect repeated: a prerequisite check frozen at write time, never re-run.** The fix that worked in MVP-30 — a dated "re-read on <date>" line — is the one to apply to the other four.

**Root cause worth naming:** evidence files assert absence ("no file exists") rather than linking to a path and letting the link fail. Every one of the six false statements would have been caught by writing `[MVP-07](MVP-07.md)` and letting a link checker (which the repo already has — `tools/docs/check.mjs` fails on broken internal links) resolve it.

---

## 4. Onboarding usefulness

Question: could a new engineer follow `README.md` + `docs/00_DOCUMENT_CONTROL` + `docs/29_OPERATIONS_DEVOPS` to run the app, run the tests, and deploy?

**Verdict: they could deploy (badly), could not run the tests, and would be actively misled about what runs where.** Deployment is the best-documented path; local execution is the worst.

Evidence for the worst gaps, worst first:

1. **There is no way to get from a clone to a running system.** `README.md` has **zero** matches for `npm install`, `npm test`, `npm run dev` or `Postgres` [V] — its first 17 lines point at documentation, then it becomes a repository-provenance table and an archived design handoff. `server/` has **no README at all** (`find server -name 'README*'` → none) [V]. So the facts a newcomer needs — that `server/` has no root workspace and each package installs separately, that `npm run db:migrate` then `db:seed` is the order, that `npm test` in `server/` requires PostgreSQL and will fail without it — live only in the task rules, not in the repo.
2. **The deployment story contradicts itself, and the wrong version is the one marked NORMATIVE.** `GO_LIVE_RUNBOOK.md:9` and `ENVIRONMENTS_AND_DEPLOYMENT.md:23,35,37,191` say there is no API image and no mechanism; `docker-compose.yml` plus `server/Dockerfile` run postgres + API + SPA with `docker compose up --build`. A newcomer who believes the doc never tries the one command that works.
3. **The documentation entry point routes readers to numbers that are wrong.** `README.md:5` sends them to `DOCS_INDEX.md`, which sends nine documents, one of which (`PRODUCTION_READINESS.md:12,21-23`) contains a table and a paragraph that contradict each other (§5.3). The first page read is a page whose conclusion cannot be trusted.
4. **No environment-variable reference a person can act on.** `RUNBOOK_INDEX.md:44` advertises `docs/system/operations/environment-setup.md` as "the complete environment-variable reference", and `ENVIRONMENTS_AND_DEPLOYMENT.md` §4 discusses two variables by name — but nothing maps *which* variables are required to boot the API, in order, for a first run. `docker-compose.yml` is currently the only complete list, and it is not documentation.
5. **The evidence layer tells newcomers work is missing when it is present.** An engineer starting on "what is left" reads `MVP-09.md:30-31`, `MVP-17.md:25`, `MVP-18.md:25`, `MVP-21.md:44-45` and concludes MVP-07/08/09 do not exist. They do (§3). Re-deriving what is actually done costs hours per reader.

**What is genuinely good and should survive the fix:** `docs/29_OPERATIONS_DEVOPS/RUNBOOK_INDEX.md` (indexes 6 system runbooks, 3 release runbooks, 4 operations references and then a "Required but missing" table); `GO_LIVE_RUNBOOK.md`'s [H]/[D] marker discipline; `DEPLOY_ROLLBACK_REHEARSAL.md` (the one procedure that was actually rehearsed); `docs/08_PRODUCT/MVP_SCOPE_AND_ACCEPTANCE.md`, which states its own draft status in the first five lines.

---

## 5. Duplicated and contradictory documents

### 5.1 Backup retention: 30 days vs 90 days — unreconciled, and self-documented
- `docs/system/business-continuity.md:146` — "Full database dump | Daily (2 AM AST) | **30 days** | `pg_dump` to encrypted S3 bucket".
- `docs/system/operations/backup-recovery.md:56` — "Production | Full `pg_dump` | Daily | **90 days**".
- `docs/BACKUP_RESTORE.md:99` names the conflict and refuses to resolve it: "**Contradictory** — `business-continuity.md` §4.1 says 30 days … `backup-recovery.md` §3.2 says 90 days. One of them is wrong and neither is authoritative until reconciled."

### 5.2 Backup drill: "not recorded" vs "PASS"
- `docs/BACKUP_RESTORE.md:98` — drill result "**Not recorded** — release blocker"; `:100` — "Backup automation — **Not present in this repository**".
- `project-control/RELEASE_GATES.json` RB-12 — **PASS**, "ran 2026-10-05T14:25:47.447Z … 221 tables row counts equal, FORCE RLS on every tenant table …"; the artefact is `project-control/BACKUP_RESTORE_DRILL.json`. `server/package.json:22` ships `ops:backup`.

### 5.3 Release readiness: 13 of 15 vs 4 of 14
- `docs/30_RELEASE_CERTIFICATION/PRODUCTION_READINESS.md:12` — "**13 of 15 criteria met**" (PR-12 and PR-14 fail).
- `docs/30_RELEASE_CERTIFICATION/RELEASE_GATES.md:12` — "**14 gates: 4 passing, 3 failing, 7 uncheckable**"; `project-control/RELEASE_GATES.json` `"certifiable": false`.
Both generated, both `Sources as of: 2026-10-27`, both describing the same product. One says the product is nearly certifiable; the other says 10 of 14 gates carry no evidence. A release decision taken on the first is wrong.

### 5.4 Table counts: 257 / 282 / 221
`DATABASE_DESIGN.md:13` (257) vs `PRODUCTION_READINESS.md:22` (282 with RLS) vs the drill record quoted in `RELEASE_GATES.md` RB-12 (221). See C7.

### 5.5 Migration counts: 64 / 140 / 150
`GO_LIVE_RUNBOOK.md:23` ("64 forward-only migrations at the 2026-10-03 drill") vs `DATABASE_DESIGN.md:13` ("140 migrations") vs tree A's verified 150 [A]. Each was true at a different moment; **none of the three is labelled with the moment it was true**, which is the actual defect.

### 5.6 RBAC: two matrices, two generators
- `docs/19_SECURITY/RBAC_MATRIX.md` — generated from `packages/contract/src/rbac.ts`, stamped 2026-10-27, "38 modules × 15 roles = 570 cells".
- `docs/MASTER_RBAC_MATRIX.md:1` — "GENERATED by `app/scripts/build-registry.mjs` on **2026-10-19**", "15 roles × 38 modules … read from `PERMS` in the generated data layer".
In the nine rows I compared (`accounting`, `appointments`, `dashboard`, `jobcards`, `estimates`, `invoices`, `payments`, `hr`, `technicians`) they are **identical** — so this is redundancy, not contradiction. But they are two independently generated statements of the same rule with different dates and different sources, and the older one describes itself as "the matrix the app enforces". When they diverge, nothing detects it; `server/tests/rbac-parity.test.ts` (cited by `PRODUCTION_READINESS.md` PR-06) asserts server↔contract parity, not contract↔this-page parity.

### 5.7 API base URL: relative proxy vs "no API origin"
- `docker-compose.yml:71` — SPA built with `VITE_API_URL: /api/v1` and nginx proxying `/api/` to the API service (same origin).
- `GO_LIVE_RUNBOOK.md:10` — "`app/.env.example` records that the deployed bundle has **no API origin**, so every screen currently reads design fixtures."
Both are current statements about the SPA; they describe two different artefacts (compose-built vs Vercel-built) and neither document says which artefact it is talking about. **Operational consequence [I, not executed]:** `app/src/data/auth.ts:22` keys login off `VITE_API_BASE_URL`, which `docker-compose.yml` never sets, and `ENVIRONMENTS_AND_DEPLOYMENT.md` §4 says is read by nothing else. A compose stack therefore boots with the data layer pointed at `/api/v1` and authentication still on the demo path. I did not run it; the two code facts are [V], the consequence is [I].

---

## 6. The gov-access register as documentation

The register is the artefact the repository rules require every agent to update. As documentation it fails on four counts, three of them mechanical.

1. **It is not UTF-8.** `read docs/gov-access/REGISTER.md` returns `filesystem_not_utf8 … convert it with exec to read it`. The 31 other files in the same directory read cleanly [V]. Any UTF-8 tool — the read path, a docs link checker, an editor default, the `tools/docs` extractors — either fails or mangles it. **The one document that mandates its own maintenance is the one that cannot be opened by the toolchain.**
2. **It names a doc file that does not exist.** `REGISTER.md:53` (MM-11 row): "Recorded in `docs/gov-access/zatca-discount-treatment.md`." `find docs -name 'zatca-discount*'` → **no files**; `find docs/gov-access -name 'zatca*'` → only `zatca-tax-mode.md` [V]. The row's open question is therefore filed nowhere.
3. **Rows are unreadable at the row level.** `REGISTER.md:14` (G-06, ZATCA) is a single table line well over a thousand characters, carrying status, the source file where our code stops, the port, four consumer tasks, and a legal caveat in one cell. A reader cannot scan the register to answer "which authority does screen X touch?" — the question the register exists to answer. Compare the sibling doc `docs/gov-access/pdpl-retention.md`, which is structured, short and answers questions.
4. **Coverage is real where it is legible.** Independently of the register, the directory carries 31 per-topic docs including `zatca-tax-mode.md`, `mojaz-inspection-records.md`, `moroor-traffic-records.md`, `najm-accident-reports.md`, `taqdeer-damage-estimates.md`, `tam-unidentified-service.md`, `payment-acceptance.md`, `pdpl-*`. The authority coverage looks broad; **the index into it is the broken part.** I did not verify each row's "source file where our code stops" against the code — that is Lane 3/5 territory and would need one read per row.

**Minimum repair:** convert to UTF-8, one row per authority with columns `ID | Authority | Our boundary (file:line) | Port | Doc file | Consumers`, and make the doc-file column a relative link so the existing link checker enforces it.

---

## 7. Top 10 documentation defects, by impact

| # | Defect | Where | One-line fix |
|---|---|---|---|
| D-01 | Operations docs assert the API has no container and compose has no database, in the same commit that ships `server/Dockerfile` and a 3-service compose. This single false premise propagates into the go-live runbook and the onboarding path. | `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md:16,23,35,37,191`; `docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md:9`; contradicted by `server/Dockerfile`, `docker-compose.yml:35,71` | Replace both sections with a description generated from `docker-compose.yml`; delete the "no API image" clause from the runbook's opening list. |
| D-02 | The release question has two generated answers from one tree: "13 of 15 criteria met" and "4 passing / 3 failing / 7 uncheckable, certifiable: false". | `PRODUCTION_READINESS.md:12` vs `RELEASE_GATES.md:12` + `project-control/RELEASE_GATES.json` (`certifiable: false`) | Make `PRODUCTION_READINESS.md` state that its 15 criteria are not the release gates, and cite the gate summary line at the top of the page. |
| D-03 | Screen-coverage arithmetic is impossible: 312 of 441 wired, 0 still to connect, and prose concluding "a large share … never exchanged a byte". | `docs/00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md:30-31`; `PRODUCTION_READINESS.md:21-23` | Compute "still to connect" as `total − wired`; delete the prose paragraph until the number is single-sourced. |
| D-04 | The documentation-drift guarantee is void because every workflow dies at startup (DEF-091), so nothing regenerates or fails. | `README.md:15-17` + `.github/workflows/ci.yml:1357` vs `project-control/completion/evidence/MVP-21.md:19` | Add the DEF-091 caveat next to the claim in `README.md`; until CI is green, run `node tools/docs/check.mjs` in the merge checklist. |
| D-05 | Four evidence files declare prerequisites missing that exist (MVP-07, MVP-08, MVP-09 ×2). | `MVP-21.md:44-45`, `MVP-09.md:30-31`, `MVP-17.md:25`, `MVP-18.md:25` | Apply the MVP-30 pattern: a dated "re-read on 2026-11-10: file now exists" line, never a silent edit. |
| D-06 | Backup docs say the drill is unrecorded and automation absent, while the gate file passes the drill and `server/package.json` ships the backup script. | `docs/BACKUP_RESTORE.md:98,100` vs `RELEASE_GATES.md` RB-12 + `project-control/BACKUP_RESTORE_DRILL.json`; `server/package.json:22` | Mark `BACKUP_RESTORE.md` superseded by the drill record and link it; delete the "not present" row. |
| D-07 | Backup retention is 30 days in one doc and 90 in another, and the conflict is acknowledged but unresolved. | `docs/system/business-continuity.md:146` vs `docs/system/operations/backup-recovery.md:56`; acknowledged at `docs/BACKUP_RESTORE.md:99` | Pick one number, put it in `BACKUP_SCHEDULE.md` (tree A) and make both pages point at it. |
| D-08 | Table counts disagree three ways (257 / 282 / 221); migration counts three ways (140 / 64 / 150). | `DATABASE_DESIGN.md:13`; `PRODUCTION_READINESS.md:22`; `RELEASE_GATES.md` RB-12; `GO_LIVE_RUNBOOK.md:23` | Emit one `schema-facts.json` and have every page read it; keep the dated count only inside a "as of <date>" clause. |
| D-09 | The gov-access register is not UTF-8 and cites a doc file that does not exist. | `docs/gov-access/REGISTER.md` (whole file), `:53` | Re-encode UTF-8; add `zatca-discount-treatment.md` (the question is recorded in the row) or drop the reference and point at `zatca-tax-mode.md`. |
| D-10 | Test counts disagree four ways (652 / 7113 cases / 312+300 / 297 / 345+298). | `DOCUMENTATION_GAP_REPORT.md:32`; `DOCUMENTATION_STATUS.md:37`; `TEST_STATUS.json:9,30`; `MVP-01.md:163`; tree A [A] | One counted field in `TEST_STATUS.json`, every page quoting it by field name. |

Two more that did not make the ten but should be in the same change set: the generator emitting its own template string as a document name (`docs/17_API_INTEGRATION/endpoints/-dynamic-MODULE-FOR-KIND-input-kind-.md`), and route docs that under-report compound permission gates (C2, `endpoints/jobcards.md:21` vs `workshop.ts:325-326`).

---

## 8. What I could not verify, and why

| Item | Status |
|---|---|
| Every claim against **tree A** | **Not verified** — tree A unreachable (§0). All citations are tree B. |
| The 12 claim *counts* (1426 endpoints, 257 tables, 570 RBAC cells, 652 suites, 441 screens, 2082 docs) | **Not counted.** No tool in this lane can count beyond 100 matches or 1,000 paths; counting route registrations needs the code to run. Presence and structure were verified instead. |
| `docs/21_DOMAIN_DOCUMENTATION/` (21 files) | **Not opened.** Declared gap. |
| 15 of the 21 evidence files | Read only at matched lines, not in full. §3 is a floor. |
| The two RBAC matrices on every one of 38 modules | Compared on 9 rows; identical where compared. |
| `tools/docs/check.mjs` actually failing | **Not run** (no shell). I inferred it must fail on tree A from the 140-vs-150 migration mismatch [I]. |
| The compose/auth interaction in §5.7 | **Not executed.** Two code facts are [V]; the consequence is [I]. |
| Whether main's rewritten versions (the 150 conflicted docs) still carry these defects | **Cannot tell from here.** D-02, D-03, D-07, D-09 and D-10 are doc-vs-doc or doc-vs-register defects and are very likely to survive; D-01, D-05, D-06 are doc-vs-file and would survive only if main did not touch those files. |

---

## 9. Replay on tree A (for the orchestrator)

1. `ls`/`read` under `C:\Users\Salisco\SalisAuto-Fix-Integration` — `server/package.json`, `docker-compose.yml`, `server/Dockerfile` — to re-confirm D-01/C10–C11 there.
2. `find server/drizzle -name '*.sql' | wc -l` and `grep -n '140 migrations' docs/18_DATABASE/DATABASE_DESIGN.md` — confirm D-08 on the merged tree.
3. `node tools/docs/check.mjs` in tree A — settles whether §1.2's inferred failure is real.
4. `grep -c 'no API origin' docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md` and diff `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` against main — the 150 rewritten docs are where my citations must be re-pointed.
5. `file docs/gov-access/REGISTER.md` — confirm the encoding defect (D-09) survived the merge; the merge took main's `docs/**`, and this file may have been rewritten.

---

### Summary in one paragraph

The generated half of the documentation is trustworthy in the narrow sense that it matches its source file, cell for cell (C1, C3, C4, C5, C8, C9 all CONFIRMED) — but everything the generators cannot derive is wrong: the operations section denies the existence of a Dockerfile that sits next to it (C10, C11), the release pages give two answers from one tree (§5.3), the coverage arithmetic does not add up (C13), and five evidence files declare prerequisites missing that are present (§3). The most consequential single fact is that the mechanism meant to prevent all of this — `tools/docs/check.mjs` in CI — cannot run, because DEF-091 kills every workflow (`MVP-21.md:19`).
