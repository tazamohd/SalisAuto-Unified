# SALIS AUTO — consolidated project review, 2026-11-14

Eleven specialist reviewers each examined one area and wrote a detailed report. This
file consolidates them. The detail, evidence and full defect tables are in the lane
reports; this file states the position, the findings that matter most, where lanes
disagreed and how that was settled, and what the review did not cover.

**Snapshot.** Branch `feature/port-16-boards`. HEAD moved during the review from
`1f32e00705` to `805b98d384` (the demo-login removal was committed by another session).
Other sessions were editing the same working tree throughout, so a finding on a file
they touched may already be out of date.

**How to read the confidence marks.** "Checked" means the orchestrator re-ran or
re-read the evidence after the lane reported it. Everything else is the lane's finding,
carrying the lane's own VERIFIED / INFERRED / NOT VERIFIED tag in its report.

| # | Report | Model |
|---|---|---|
| 01 | [Product scope and status](01-product-scope-status.md) | Opus |
| 02 | [Backend and API](02-backend-api.md) | Opus |
| 03 | [Database](03-database.md) | Fable |
| 04 | [Frontend code](04-frontend-code.md) | Opus |
| 05 | [UI/UX, design port, Arabic/RTL, accessibility](05-uiux-design-i18n-a11y.md) | Opus |
| 06 | [Security and tenancy](06-security-tenancy.md) | Fable |
| 07 | [Architecture and integrations](07-architecture-integrations.md) | Fable |
| 08 | [App and contract tests](08-tests-app-contract.md) | Sonnet |
| 09 | [Server tests](09-tests-server-db.md) | Sonnet |
| 10 | [DevOps, CI, release, repository](10-devops-ci-release-repo.md) | Sonnet |
| 11 | [Business domain](11-business-domain.md) | Opus |

---

## 1. The position

**The product is broadly built, its foundations are sound, and it is neither proven
nor shippable today. The branch is currently red.**

- **Built.** All 18 capabilities have routed screens; 1,516 API routes exist at
  runtime; 32 of the 33 MVP journey steps are wired in the app. The workshop spine
  (check-in → inspection → estimate → customer signature → approval → repair → QC →
  delivery → invoice → payment) works end to end and is enforced on the server.
- **Sound.** The tenancy boundary holds: all 306 tenant tables have forced row-level
  security, every route is authenticated by default, and no lane found SQL injection or
  an ordinary tenant-to-tenant read. Money is `bigint` halalas everywhere. The ledger
  has a single balanced writer with database-level guarantees. VAT arithmetic and the
  ZATCA document pipeline are correct up to the Fatoora port.
- **Not proven.** Only 101 of 403 product screens (25%) reach TESTED or above, and the
  registry's "verified" counts are derived from configuration, not from test runs. The
  full server suite did not run in this review (no database credentials). The app
  suite is red. Release gates are from 27 October.
- **Not shippable.** Server typecheck fails, the migration check fails, the migration
  journal would skip 18 migrations on an existing database, there is no production
  deployment definition, and mock payment/ZATCA transports are accepted in production
  mode.

Rough completion, by the product lane's rung-weighted method: about 69% delivered;
0% against the project's own definition of done. By module, from the domain lane:
workshop ~85%, billing ~75%, payments and accounting ~67%, inventory and procurement
~60%, HR ~50%, loans 0%, SaaS subscription billing absent. These are estimates.

## 2. Scoreboard

| Measure | Value | Source |
|---|---|---|
| Capabilities / screens registered | 18 / 464 (403 product) | 01 |
| API routes at runtime | 1,516 (750 generated, 137 history, 629 hand-written) | 02 |
| Tables with forced RLS | 306 of 306 tenant tables; 7 tables with none | 03 |
| Migrations | 156, tip 0155; 22 journal entries out of order (checked) | 03 |
| Screens at TESTED or above | 101 of 403 (25%) | 01 |
| App typecheck | passes | 04, 08 |
| App tests | 6,507 pass, 98 fail, in 46 of 399 files (checked in logs) | 08 |
| App static gates | all 13 pass | 08 |
| App coverage | 50.5% branches vs 75% threshold; not in CI | 08 |
| Entry bundle | 315 kB vs 300 kB budget | 04, 08 |
| Contract package | typecheck clean, 201 tests pass | 08 |
| Server typecheck | fails: 1 syntax error hiding 14 more (checked) | 02, 09, 10 |
| Server `check-migrations` | fails: `0155_snapshot.json` missing (checked) | 03, 09 |
| Server tests | full suite not run; 67 files attempted: 2,864 pass, 2 fail, 547 skipped | 09 |
| Design port | 40 of 72 screens done, 13 built but uncounted, 19 not started | 05 |
| Open items from 2026-11-10 | 3 closed, 6 partial, 12 open (of 21) | 01 |
| Release gates | 4 PASS / 3 FAIL / 7 UNCHECKABLE, dated 2026-10-27 | 10 |
| Restore drill | 40 days old (30-day limit), run at 79 of 156 migrations | 03, 10 |
| Branch vs `origin/main` | 50 ahead, 13 behind (checked) | 10 |

## 3. Findings that matter most

### 3.1 The branch is red right now

1. **Server typecheck fails** — syntax error at `server/tests/ledger-invariants.test.ts:465`
   from merge `1cb5057ef4`; the file's 19 ledger tests load as zero. Behind it are 14
   more errors, some in dead prototype files committed in a bulk snapshot, two in
   accounting code. *Checked.* (02, 09, 10)
2. **`check-migrations` fails** — `server/drizzle/meta/0155_snapshot.json` is missing.
   *Checked.* (03, 09)
3. **App test suite is red** — 98 failures; per lane 08 all diagnosed ones are stale
   tests or a missing dependency: seven test files import `react-router-dom`, which is
   no longer installed (*checked*), about 23 seed through a fixture repository that now
   refuses writes, others lag the design port. (08)
4. **Bundle, coverage and `check-sw` gates fail.** (04, 08)

### 3.2 Money and accounting correctness

5. **CRITICAL — goods receipt never sets unit cost.** Receiving a purchase order raises
   on-hand and writes a movement; no cost field is touched
   (`server/src/routes/procurement.ts:781-802`, *checked*). Lane 11 concludes stock is
   overstated and cost of sales understated.
6. **Opening balances cannot be posted.** The posting call at
   `server/src/routes/opening-balances.ts:214` passes no journal (*checked*); lane 02
   traces a guaranteed 422. There is no test for it on this branch and no screen.
7. **No period lock and no manual journal entry.** `fiscal_lock_date` is stored but
   never enforced (*checked*); documents can be back-dated into a filed VAT period. (11)
8. **Parts and jobs are disconnected.** Invoice part lines never leave stock; parts
   issued through a part request are never billed; the same job can reserve twice. (11)
9. **Card and transfer receipts never clear** from the outstanding-receipts account; no
   bank-statement import; matching posts nothing. (11)
10. **VAT return is computed from documents, not the ledger,** and is not reconciled
    with the ledger's tax lines. (11)

### 3.3 Deployability

11. **Migration journal runs backwards.** Migrations 0138–0155 carry timestamps earlier
    than 0137. The repository's own deploy script applies only entries newer than the
    database's latest (`server/scripts/deploy-migrate.ts:220`, *checked*), so those 18
    would be skipped on any database already at 0137. Recorded as DEF-094, still open.
12. **No production deployment definition.** `server/Dockerfile` sets
    `NODE_ENV=development` and runs through `tsx` (*checked*); only a one-VPS staging
    stack exists, unexecuted. (07, 10)
13. **Mock transports accepted in production** — payment, messaging, email, ZATCA. (02, 07)
14. **Single-process by construction** — caches without expiry, in-process schedulers
    (*checked*: three `setInterval` jobs), in-memory ZATCA retry timers, local-disk
    documents. A second API replica is unsafe. (07)
15. **Mobile is not wired** — native builds are fixture builds and the only API address
    is a relative path. With demo logins removed, the Pages demo and mobile builds show
    a sign-in that cannot succeed. (04, 07, 10)

### 3.4 Security

16. **HIGH — cross-tenant password reset by a platform superadmin.**
    `resetStaffPassword` (`server/src/auth/service.ts:2612`) has no organization
    predicate and relies on RLS, which admits every organization under platform scope
    (*checked*: code and `0036_platform_admin.sql`). The temporary password is returned
    to the caller. (06)
17. **HIGH — reset and invite links carry a six-digit code;** the public invite preview
    does not count attempts. (06)
18. **HIGH — email is unique per organization only;** a tenant owner can block another
    tenant's user from signing in. (06)
19. **HIGH — `audits/slsdb.sql` (369 password hashes, 371 emails per lane 06) is still
    in git history** (*checked*: two commits) and on disk in a OneDrive-synced folder.
20. **Seven tables have no RLS;** four are in no decision record. The draft migration
    `0156` is incomplete. (03)
21. **Demo removal is incomplete** — root `.env.example` still sets
    `SALIS_SEED_DEMO=true` (*checked*), README and 14 training pages print the login,
    staging still seeds demo identities, and the revoke script leaves sessions,
    passkeys and TOTP alive. (06)

### 3.5 Honesty of the record

22. **The status ladder measures configuration, not results.** A screen is counted
    Arabic/RTL/tablet "verified" when `ci.yml` mentions the job, and e2e-covered because
    the smoke script imports the registry (`app/scripts/build-registry.mjs`). The
    dark/Arabic quadrant sweeps never run in CI. (01, 05, 08)
23. **Invented data in screens.** Control Tracker hard-codes bays, approvals and a "+1"
    on active jobs (`app/src/screens/workshop/ControlTracker.tsx:60-92`, *checked*).
    Lane 04 names ten more routed screens showing invented data. `check-no-fake` only
    looks for markers such as TODO.
24. **Documents contradict the code** — architecture docs describe a system with no
    server or with Express; `CONTRACT_REGISTRY.json` lists 24 files against 176;
    README says `apps-v2/` was removed while 400 files are tracked (*checked*);
    two recorded blockers (BLK-004, BLK-013) are false. (01, 07)
25. **MVP scope and requirements baseline are unsigned.** (01)

### 3.6 Experience layer

26. **Contrast failures computed from tokens** — orange error text 2.80:1 on white,
    blue text 2.93:1 on the dark card, input borders 1.29:1. The existing axe run
    covers light English only. (05)
27. **English server errors reach Arabic sessions** — at least 1,209 server error sites
    with no locale handling. (02, 05)
28. **Arabic terminology is inconsistent** — check-in has three renderings, one reading
    as "log in"; "Delivery" is rendered as shipping; 148 entries use Arabic-Indic
    digits against the rule. Based on a 100-string sample. (05)

### 3.7 Repository

29. **Concurrent sessions share one worktree,** `.git` is 2.8 GB, 53 zero-byte junk
    files exist (24 tracked) and more appear while agents run, dead prototype code and
    the previously discarded stale tree were committed in bulk snapshots, 17 of 34
    worktrees are prunable. (10)

## 4. Where lanes disagreed

| Question | Lanes | Settled |
|---|---|---|
| Is DEF-094 (journal ordering) fixed? | 01 said fixed; 03 said not | Not fixed. 22 entries out of order and `DEFECTS.json` lists it open (checked). |
| Is Control Tracker reachable? | 01 said no route reaches it; 04 listed it as routed | It has a lazy import (`app/src/routes/index.tsx:146`) and no registry entry. Whether a URL reaches it was not demonstrated; the fabricated data is real either way. |
| How far is the branch from main? | Briefing said 241 ahead | 50 ahead, 13 behind `origin/main`; local `main` is stale (checked). |
| Rate limiter keyed per IP? | 2026-11-10 audit said one bucket per IP | Lane 06: keyed by organization and IP for authenticated requests — still one bucket per office. Inferred from hook order, not observed. |
| Routes: 1,362 vs 1,456 | old audit | 1,516 at runtime; registry has 1,511 and omits 5. (02) |

## 5. What remains, in order

**First — get the branch green (days).**
1. Fix the syntax error in `ledger-invariants.test.ts`, then the 14 errors behind it;
   remove the dead prototype files.
2. Generate the 0155 snapshot; re-stamp the journal so `when` values are monotonic.
3. Repair the 98 app tests (router import, fixture seeding, design-port drift).
4. Merge the 13 commits from `origin/main`; refresh local `main`.
5. Run the full server suite against a disposable PostgreSQL 16.

**Second — fix what is wrong, not just unproven (1–2 weeks).**
6. Goods-receipt costing; opening-balances posting; period lock; manual journal entry.
7. Security: organization predicate on staff password reset; long reset/invite tokens;
   the duplicate-email problem; remove the database dump from history and disk; RLS on
   the seven tables; finish the demo removal.
8. Refuse mock transports in production; a real production image and topology.
9. Control Tracker and the ten invented-data screens: real data or an honest state.

**Third — make it provable (weeks).**
10. Make the ladder measure runs, not configuration; run the dark/Arabic sweeps in CI;
    put coverage in CI.
11. Tests for the 31 untested explicit endpoints, starting with the four
    security-relevant ones.
12. Re-run the restore drill at the current migration tip; regenerate release gates.
13. Connect parts to jobs and stock; bank clearing; VAT return from the ledger.
14. Finish the design port (19 not started, 13 uncounted); contrast tokens; Arabic
    terminology; localise server errors.
15. Sign the MVP scope and requirements baseline.

**External, owner decisions:** ZATCA, Moyasar and Unifonic credentials; ports that do
not yet exist (Najm, Taqdeer, Moroor, SASO, telephony, telematics); retention policy.

## 6. What this review did not cover

This review is not complete, and its findings are not guaranteed correct.

- **Nothing ran against a database.** A PostgreSQL 16 service was listening but
  rejected the repository's documented local credentials. The full server suite, RLS
  behaviour, grants, query plans and every traced-not-observed defect (including the
  opening-balances 422) are unverified at runtime.
- **CI history, open PRs and branch protection** — `gh` is not authenticated.
- **Live systems** — Vercel, Hostinger, staging, any provider. Not contacted.
- **Browser and device behaviour** — nothing was rendered; 108 of 109 Playwright specs,
  smoke and golden paths were not run.
- **Security:** about two-thirds of `auth/service.ts`, the impersonation, sessions and
  field-encryption modules, and per-route IDOR review of bespoke routes were not read.
  No git-history secret scan.
- **Domain:** repair cases, BI reports, fleets, loyalty, time clock and platform routes
  were sampled; four requirement sources were not read.
- **Frontend:** 43 website screens and about 40 multi-screen files were not checked
  screen by screen; of 464 screens, product lane opened 67 and frontend lane 50.
- **UI/UX:** Arabic copy judged on 100 of 15,806 strings; fidelity on 12 of 40 ported
  screens, desktop board text only.
- **Orchestrator verification** covered about twenty headline claims (marked
  "checked"). The remaining findings rest on each lane's own evidence.

## 7. Side effects of the review

- Lane 08 ran `npm run registry` once, as its brief allowed. It regenerated nine tracked
  files (`project-control/STATUS.json`, `MASTER_REGISTRY.json`, `BLOCKERS.json`,
  `TEST_STATUS.json`, `tracker/tracker-data.json`, `app/src/data/generated/master-registry.ts`,
  `docs/MASTER_GAP_REPORT.md`, `docs/MASTER_SCOPE_REGISTRY.md`,
  `docs/SALIS_AUTO_MASTER_MATRIX.md`). They are uncommitted and not reverted.
- Ignored build output (`app/dist`, `coverage`, `test-results`) was refreshed.
- Lane 07 created six zero-byte junk files through shell redirection and removed them.
- Everything else the review wrote is under `audit-2026-11-14/`.
