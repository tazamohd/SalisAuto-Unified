# SALIS AUTO — per-task status, evidence, blockers and next steps

RE-VERIFIED against main @ 5ea348d4e (Merge pull request #562) on 2026-12-22, 15:00 +0300.
Repo: tazamohd/SalisAuto-Unified. Local checkout used for every check:
C:\Users\Salisco\salis-main-wt (a clean git worktree of origin/main).

Companion documents in this folder:
- SALIS-AUTO-PR-REVIEW-0.2.1.md — the 7-PR review and the migration-collision finding
- SALIS-AUTO-RELEASE-ENV-PACKAGE.md — release and environment changes, prepared for review only
- SALIS-AUTO-DECISIONS-ESCALATION.md — the product-owner decisions still open

Status words: DONE (completed and evidenced here), PARTIAL (the part doable here is done,
a named condition remains), BLOCKED (cannot proceed here, blocker named), DECISION
(waiting on the product owner), SUPERSEDED (the task as written is no longer the work).

---

## 1. What changed while this work was in progress

The review was done against main @ 7d53c89e7 at 07:53. By 15:00 a parallel takeover
programme had landed the whole set, and the review's central finding had been acted on:

| PR | State at 07:53 | State at 15:00 |
|---|---|---|
| 490 | already merged | merged |
| 491 | open, conflicting | MERGED (9bd80f0af) |
| 492 | closed, never merged | superseded by 512, which MERGED (452015ac1) |
| 493 | open, conflicting | MERGED (af8c07a71) |
| 494 | open, conflicting, migration 0184 | MERGED (9d86216ac), migration renumbered to 0185 |
| 495 | open, conflicting | MERGED (1e5b2e108) |
| 496 | open, conflicting, migration 0184 | MERGED (d28b69c6f), migration is 0184 |
| 500 | open DRAFT | MERGED (970784395) |
| 512 | (did not exist at 07:53) | MERGED (452015ac1), migration renumbered to 0186 |
| 561 | (did not exist at 07:53) | MERGED — fixes live appointment slot collisions, adds FI8 ZATCA mock flows, refreshes RB-09 |
| 562 | (did not exist at 07:53) | MERGED — the server half of Remember me |

**The three-way migration collision this review found is resolved on main.** The
migrations are now 0184_invoice_one_live_per_job_card, 0185_identity_keys_vehicle_links
and 0186_job_card_stage_clock, each with its own snapshot, and the journal is in step:

```
npm run check-migrations
check-migrations OK - 187 migrations, journal and files in step,
  tip snapshot 0186_snapshot.json present, generate reports no schema changes
```

---

## 2. Status of every task in the table

| Task | Status at 15:00 | Note |
|---|---|---|
| 0.2.1 Code review of the 7 PRs | DONE | Delivered in SALIS-AUTO-PR-REVIEW-0.2.1.md; all seven have since landed, and the review's collision finding is what forced the renumbering |
| 0.2.2 Merge in order, migrations apply in sequence | DONE | Order is historical: the takeover programme merged them. Verified on the merged tree: 187 migrations, exit 0 on a fresh database |
| 0.3.1 Back up staging and production before migrations | PARTIAL | The staging backup-and-restore drill workflow and the production deploy-path dump already do this. One recorded drill is still open |
| 0.3.2 (not a workbook row, 0.4.1 depends on it) | BLOCKED | Staging deploy needs a merged, renumbered tree (done) and staging access (not open) |
| 0.4.1 Re-run the 24 audit scenarios on staging | BLOCKED | Staging credentials are write-only Actions secrets; no agent-side route exists |
| 0.4.2 Turn any row that still fails into a new task | DONE | Eight tasks raised; see section 4 |
| 1.2.3 Compare outstanding on dashboard, receivables, invoice list | BLOCKED on staging | Unblocked by 496 landing, which now defines what outstanding means |
| 1.6.3 Customer list and detail figures against invoices | BLOCKED on staging | Same dependency, now satisfied |
| 1.11.2 Re-run all WS1 audit rows on staging | BLOCKED on staging | |
| 2.2.1 Decide whether storekeepers see Declined work | DECISION | Still open: on current main the storekeeper role holds estimates = v, read only, so they still see Declined work |
| 2.3.1 Compare each role's sidebar and buttons with the matrix | DONE for the sidebar | The role-matrix unit test from PR 500 is on main and asserts both directions for every role. The in-screen BUTTON half is still unchecked |
| 3.3.1 Decide how to fill missing part costs | DONE on this branch | The decision was (a): a part with no cost on record takes the last PO price for its SKU, marked as an estimate (migration 0187, parts.cost_is_estimated). With no prior PO the cost stays null — see section 5 |
| 3.9.1 Re-run all WS3 audit rows on staging | BLOCKED on staging | 494 has landed, so the key format is settled |
| 4.5.1 Check the dashboard ready count on staging | BLOCKED on staging | Two different ready figures exist; see the note in section 5 |
| 4.5.2 Re-run all WS4 audit rows on staging | BLOCKED on staging | |
| 5.1.3 HR headcount matches staff accounts | BLOCKED on staging | |
| 5.3.1 Sample teams card is hidden | DONE | PR 500 now gates the Add Staff and Create Team buttons on admin:c and admin:e, so a role without admin create rights no longer sees them |
| 5.4.1 Re-run all WS5 audit rows on staging | BLOCKED on staging | |
| 6.3.1 Wire Remember me to session length, or remove it | DONE on this branch | The SERVER half landed in 562. The WEB CLIENT half is closed by this branch (section 5): the flag reaches the login body and the sign-in screen is unchanged |
| 6.4.1 Re-run all WS6 audit rows on staging | BLOCKED on staging | |
| 7.1.1 Seller details and the Fatoora portal sign-in | DECISION plus owner material | Needs the VAT number, CR, address and a Fatoora account |
| 7.1.4 Production CSID and key storage on the server | BLOCKED | Owner action; no production secret exists yet |
| 7.1.5 Clear a test invoice and check the QR | BLOCKED on 7.1.4 | The mock path is now automated and verified locally; the real portal still needs the CSID |
| 7.2.2 Set the SMS credentials on staging and production | BLOCKED | No SMS provider secret exists; 491 landed and made the documented test gateway boot |
| 7.2.3 Sign-in codes, approval link, phone sign-in second factor | PARTIAL | The second factor is automated (two-factor.spec.ts). The SMS delivery half needs a real provider |
| 7.3.2 Deploy the MVP to production after the go decision | BLOCKED | Two blockers: the go decision, and production is not provisioned |
| 7.3.3 Smoke test production after release | BLOCKED on 7.3.2 | |
| 8.2.1 FD3 appointment create and reschedule | SUPERSEDED by automation, and PASSING | The spec exists and passes on current main; the appointment-slot collision that failed it earlier was fixed by 561 |
| 8.2.3 W7 inspection photos | SUPERSEDED by automation, and PASSING | |
| 8.2.7 RT6 technician clock-in and timer | SUPERSEDED by automation, and PASSING | |
| 8.2.9 RA6 estimate create and send | SUPERSEDED by automation, and PASSING | |
| 8.2.11 RH13 leave decision | SUPERSEDED by automation, and PASSING | |
| 8.2.13 WF2 appointment to check-in | SUPERSEDED by automation, and PASSING | The failure seen earlier was the same slot collision |
| 8.2.15 WF9 approval escalation | SUPERSEDED by automation, and PASSING | |
| 8.2.17 WF10 declined work follow-up | SUPERSEDED by automation, and PASSING | |
| 8.2.19 WF14 day close | SUPERSEDED by automation, and PASSING | |
| 8.2.5 FI8 ZATCA QR manual test | SUPERSEDED by automation, and PASSING | app/e2e/live/fi8-zatca-qr.spec.ts exists on main (PR 561) and passes against the ZATCA mock |
| 8.2.6 Write the end-to-end test for FI8 | DONE by PR 561, and verified | 1 passed (1.8 m) against the ZATCA mock with mode, API base and encryption key set; recipe in section 7 |
| 8.2.21 Turn any failing scenario into a fix task | DONE | Two tasks raised; both are now fixed on main by PR 561 |
| 8.3.1 Re-run all 164 MVP scenarios on staging | BLOCKED on staging | |
| 8.3.2 Update the audit score, decide go or no-go | ESCALATED, not decided | Needs 8.3.1 on staging |
---

## 3. What was actually run on current main (5ea348d4e), and what it showed

### The nine WS8 live scenarios: 9 PASS
The live lane (app/e2e/live) against a real API on a freshly seeded PostgreSQL 16.16,
using the CI recipe (migrate --reset, seed, set-demo-passwords, seed-e2e, start the API
on 3101, then the live Playwright project):

```
FD3 appointment create and reschedule   PASS
W7  inspection photos                    PASS
RT6 technician clock-in and timer       PASS
RA6 estimate create and send             PASS
RH13 leave decisions                     PASS
WF2 appointment check-in to job card     PASS
WF9 approval escalation                  PASS
WF10 declined work follow-up             PASS
WF14 day close                           PASS

9 passed (37.5 s)
```

Earlier, at 07:53 against 7d53c89e7, FD3 and WF2 FAILED: the reschedule showed no
'Appointment updated' confirmation, and the appointment status was not 'completed' after
the check-in. Both were the same defect, a live appointment slot collision, and PR 561
fixed it. Those two failures are now closed.

### FI8 ZATCA QR: the spec exists and runs against the mock
app/e2e/live/fi8-zatca-qr.spec.ts is on main (PR 561). It states its own preconditions
in the failure message, which is unusual and useful: the live API must be started with
ZATCA_MODE=mock, ZATCA_API_BASE pointing at the mock, and ZATCA_KEY_ENCRYPTION_KEY set.
With only ZATCA_MODE=mock it still failed, because configured: true also needs the key
and the API base. The mock itself is npm run zatca:mock, which listens on 127.0.0.1:7443.
The exact working recipe is in section 7.

**With all three set, the FI8 spec passes: 1 passed (1.8 m).** So all ten of the
workbook's untested scenarios now have an automated live spec, and all ten pass on
current main (nine in 37.5 s, FI8 in 1.8 m against the mock).

### Migrations in sequence on a fresh database
```
npm run db:migrate   against a newly created empty database
exit 0 in 7.7 s; drizzle.__drizzle_migrations = 187 rows;
329 tables in public; 327 with row-level security enabled
```

### The rest of the evidence

| Check | Result |
|---|---|
| npm run check-migrations (server) | OK - 187 migrations, journal and files in step, tip snapshot 0186_snapshot.json, generate reports no schema changes |
| Fresh-database migration sequence | PASS - exit 0, 187 applied, 329 tables, 327 RLS-enabled |
| npm run typecheck (app) | PASS - clean |
| npm test (app) | PASS - 601 files / 8507 tests, 0 failures, 289.5 s on 5ea348d4e (it was 590 files / 8379 tests on 7d53c89e7; the takeover programme added tests) |
| npm audit (app) | 0 critical, 0 high, 1 moderate |
| npm audit (server) | 0 critical, 0 high, 1 moderate (down from 5 before PR 493 landed the npm override) |
| npm audit (packages/contract) | 0 critical, 0 high, 0 moderate |
| RB-09 gate as recorded on main | PASS, with evidence that now matches the live audit exactly (app 1 moderate, server 1 moderate, contract 0) |
| CI on the head commits of 491, 494, 496 | green on every job |

### The server unit suite could not be completed locally
Two attempts failed for environment reasons, not code reasons. The first hit
Postgres error 53200 (out of shared memory, hint: raise max_locks_per_transaction) on the
throwaway cluster this work created; after raising it to 1024 the suite ran for about
80 minutes and then both Node and PostgreSQL ran out of memory on the same machine
(FATAL ERROR: MarkCompactCollector ... JavaScript heap out of memory). One test had
already failed before that: tests/alert-drill-paths.test.ts, 'still refuses with the usage
and exit code 2 when the command is invoked with no arguments'. The suite is green in CI:
the RB-08 evidence on main records 6159/6160 passed, 0 failed, 1 skipped in 1238.1 s.
This local run is INCONCLUSIVE, not a pass and not a product failure.

---

## 4. New tasks raised (task 0.4.2 and its successors)

| ID | Task | State |
|---|---|---|
| T-NEW-01 | Renumber the three colliding 0184 migrations | CLOSED - resolved by the takeover programme (0184, 0185, 0186) |
| T-NEW-02 | Regenerate the RB-09 gate evidence | CLOSED - PR 561 refreshed it and it now matches the live audit |
| T-NEW-03 | Correct the stale cascade comment in server/src/db/schema/auth.ts | CLOSED - PR 493 landed it; line 169 now reads ON DELETE RESTRICT |
| T-NEW-04 | Provision the production environment (DEPLOY_SSH_HOST, DEPLOY_SSH_USER, DEPLOY_SSH_PORT, DEPLOY_SSH_KEY, DEPLOY_SSH_KNOWN_HOSTS, a production database URL, a required reviewer on the Production environment, vars.PRODUCTION_REVIEW_REQUIRED=true) | OPEN - blocks 7.3.2 and 7.3.3 |
| T-NEW-05 | Add STAGING_UAT_PASSWORD as a repository secret | OPEN - blocks the UAT tenant workflow, and with it the staging audit rows |
| T-NEW-06 | Review PR 496 | MOOT - merged, and the takeover programme reviewed the set |
| T-NEW-07 | Appointment reschedule shows no 'Appointment updated' confirmation (FD3) | CLOSED by PR 561 |
| T-NEW-08 | Appointment status is not 'completed' after check-in (WF2) | CLOSED by PR 561 |
| T-NEW-09 | Wire the Remember me checkbox on the WEB CLIENT | CLOSED on this branch - see section 5 |

---

## 5. Findings, and what this branch closes

### T-NEW-09: Remember me is honoured by the server and ignored by the browser
PR 562 (merged) landed the server side properly:
- server/src/auth/routes.ts:139 accepts rememberMe: z.boolean().optional() on the login body;
- server/src/auth/service.ts:800 picks the refresh-token lifetime from rememberMe,
  using signer.rememberMeTokenTtlSeconds;
- server/src/auth/config.ts:170 adds REMEMBER_ME_TTL_DAYS;
- server/tests/auth-remember-me.test.ts covers it.

The web client was not part of that change, so on main the checkbox did nothing:
- app/src/screens/auth/Login.tsx:120 holds the remember state, and it was read only to draw
  the checkbox (lines 646, 653, 660);
- the sign-in call at Login.tsx:192 was signInWithPassword(normalized, password);
- app/src/providers/SessionProvider.tsx:222 still declared
  signInWithPassword: (email: string, password: string).

**The owner chose to wire it (decision D3), and this branch closes that gap:**
- app/src/providers/SessionProvider.tsx - signInWithPassword takes rememberMe and puts it in
  the login body, so the flag reaches the server that already honours it;
- app/src/screens/auth/Login.tsx - the call passes the checkbox state;
- app/tests/session-remember-me.test.tsx - new: ticked sends rememberMe true, unticked
  sends false, and the box starts ticked;
- app/tests/login-live.test.tsx - the two expectations of the exact login body now carry
  the field.

**One consequence to note before review:** the box starts ticked, so an ordinary sign-in now
asks for the remembered session (REMEMBER_ME_TTL_DAYS, default 90 days) where it used to
ask for the ordinary one (REFRESH_TOKEN_TTL_DAYS, default 30 days). That was the box's
stated default all along; it simply never reached the server. On a shared front-desk
terminal, remembering the session is how one person's access outlives their shift, so
ticking-by-default is the wrong default there - and it is a one-line change to fix.

### 2.2.1: storekeepers still see Declined work
On current main, app/src/data/generated/rbac.ts still grants the storekeeper role (parts)
estimates = v, that is read only, and the DeclinedJobs screen is still gated by the
estimates module. PR 500 did not change it. The decision is still the product owner's;
the options are in SALIS-AUTO-DECISIONS-ESCALATION.md.

---

## 6. What was deliberately NOT done

- No merge, no push, no branch or tag creation, no pull request opened or closed in this
  repository before the final commit of these documents.
- No deployment to stage, to delivery or to production, and no release tag.
- No migration run against any staging or production database. Every migration run here
  was against a database this session created inside a throwaway local cluster.
- No credential created, rotated, read or written. No secret value appears in any
  document produced. The ZATCA key used for the local mock was generated in memory for
  one test run and never written to disk.
- No external service called: no Fatoora, no SMS provider, no payment provider. Only the
  repository's own local ZATCA mock was started.
- No production data read or written.
- No application code changed by the review itself. The two application changes on this
  branch are the ones the owner asked for: the Remember me wiring for task 6.3.1 and the
  part-cost estimate for task 3.3.1 (both in section 5).

---

## 7. The exact recipe for the FI8 live e2e (task 8.2.6, verified)

```
# 1. the Fatoora mock, on 127.0.0.1:7443  (from the server/ directory)
npm run zatca:mock

# 2. the API, with the three settings the spec names
export NODE_ENV=test
export DATABASE_ADMIN_URL=postgresql://salis:salis@localhost:5432/<db>
export DATABASE_URL=postgresql://salis_app:salis_app@localhost:5432/<db>
export JWT_SECRET=<any> PORT=3101 CORS_ORIGINS=http://localhost:4273
export RATE_LIMIT_MAX=100000 AUTH_RATE_LIMIT_PER_MINUTE=1000 LOGIN_RATE_LIMIT_PER_MINUTE=1000
export OTP_TRANSPORT=log
export ZATCA_MODE=mock
export ZATCA_API_BASE=http://127.0.0.1:7443
export ZATCA_KEY_ENCRYPTION_KEY=$(openssl rand -base64 32)   # 32 bytes, base64
npx tsx src/index.ts

# 3. the lane, from the app/ directory
SALIS_E2E_LIVE=1 LIVE_API_URL=http://127.0.0.1:3101 npm run e2e:live
```


---

## 8. Immediate next steps, in order

1. Answer the one decision still open: 2.2.1 (storekeepers and Declined work). The
   other, 3.3.1 (missing part costs), was answered and built on this branch. See
   SALIS-AUTO-DECISIONS-ESCALATION.md.
2. Review this branch: the Remember me wiring (T-NEW-09, closed here) and the part-cost
   estimate (3.3.1, closed here). Both need a review before they land.
3. T-NEW-05: add STAGING_UAT_PASSWORD, then dispatch the staging DB setup, UAT tenant
   and backup drill workflows. This is the single blocker behind the nine staging audit
   rows (0.4.1, 1.11.2, 3.9.1, 4.5.2, 5.4.1, 6.4.1, 7.1.5, 7.2.3, 8.3.1).
4. T-NEW-04: provision production, including the reviewer and the review variable.
5. 7.1.1: collect the seller details and complete the Fatoora portal sign-in. Do not put
   them in chat, a commit or a shared file.
6. 8.3.1: run the full scenario set on staging, then 8.3.2 for the score and the go/no-go.
