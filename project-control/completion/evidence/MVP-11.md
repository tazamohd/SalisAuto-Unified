# MVP-11 — Evidence: the customer-to-garage journey, proved on the live API

**Outcome: done.** The complete journey — identity, vehicle, booking, check-in,
the stage walk, the estimate, the customer's own decision, invoicing, payment,
delivery and the gate — was walked end to end against a real API on a real
PostgreSQL, in a real browser, and every record was read back from the server
afterwards. The acceptance criteria are met by executed runs recorded below,
not by inspection. Two things are **not** claimed: no SMS was delivered (§5),
and the CI job that would re-prove this on every push cannot start while
DEF-091 is open (§8) — that is the owner's GitHub Support ticket, prepared by
MVP-05, and it is the only external action this task leaves behind.

**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4`** (branch
`mvp-06/staging-config`; unchanged during the session — this task committed
nothing, per the repository rules).

**Environment: Windows 10.0.26300, Git Bash, Node v26.2.0, npm 12.0.2,
PostgreSQL 16.14 (native, `:5432`), Chromium via Playwright 1.62.1.** The
working tree is OneDrive-synced and shared with other lanes that were writing
to it throughout the session (§7).

**Mode: LIVE, not fixture.** The journey ran against `server/src/index.ts`
serving a scratch database built from the committed migrations and seed, with
the browser talking to it through the preview proxy — the same arrangement
CI's `live-e2e` job uses. **No government, payment or messaging provider
endpoint was called, and none could be:** `ZATCA_MODE` was `off`,
`PAYMENT_GATEWAY` unset, and the OTP transport was the development one that
writes to a log and says so (§5).

**Recorded 2026-10-25.**

---

## 1. What this task changed

Nothing in the product. No route, schema, migration, screen, dependency,
`.env` value or `BASELINE.json` entry was touched, and no migration number was
needed because no schema changed. Everything added is proof:

| File | What it is |
|---|---|
| `app/scripts/verify-live-api.mjs` | +497 lines: the journey sections (§3). Was 32 contract checks; now 74, the 42 new ones walking the journey end to end with its refusals. |
| `app/e2e/live/estimate-approval.spec.ts` | New, 120 lines: the customer's decision in a real browser (§4) — the one journey leg no browser had ever walked against a live API. |
| `app/e2e/live/fixtures.ts` | +82 lines: four setup helpers (`apiCreateEstimate`, `apiIssueApprovalLink`, `apiLogOffset`, `otpCodeSince`). |
| `.github/workflows/ci.yml` | 14 lines on the existing `live-e2e` job: `OTP_TRANSPORT: log` and `API_LOG_PATH`, with the comment explaining why reading a logged code is the honest boundary. |
| `docs/gov-access/REGISTER.md` | The MVP-11 note (§6). |

Both shared files already carried other lanes' uncommitted edits before this
task opened them (`ci.yml` holds MVP-05's contract job and MVP-06's staging
guards; `REGISTER.md` holds ten other lanes' notes). Only the rows above are
this task's, and nothing else in either file was altered.

## 2. Prerequisites — checked as artefacts, not as queue position

The brief says queue order is not completion, so each was looked for in the
tree rather than assumed:

- **MVP-02** — present and substantial: `project-control/completion/evidence/MVP-02.md`,
  the journey manifest (`project-control/mvp/MVP_JOURNEY_MANIFEST.md`, 33 steps)
  and the scope ledger. This manifest is what defined the journey walked here;
  its GP-MVP-01 and GP-MVP-02 steps are the checklist §3 follows.
- **MVP-07 and MVP-09** — shipped as `3d4531d29` ("staging backup/restore drill
  + UAT tenant workflows"), and MVP-09's reference-integrity migrations (0137,
  0138) are journaled with a register note.
- **MVP-08** — present as `server/scripts/mvp08-dbprobe.ts` and
  `server/tests/loop-tables-isolation.test.ts`.
- **MVP-10** — register note dated 2026-10-25 recording that it verified the
  three journeys' endpoints and lifecycles **at the database level**. That is
  precisely the gap this task fills: MVP-10 proved the rules, MVP-11 proves a
  person can walk them through the running system.

**One prerequisite is not met and is not mine:** MVP-05 records DEF-091 — no
GitHub Actions run will start on this repository — so the `live-e2e` job has
never executed. That is why §3 and §4 were run locally against the same stack
the job defines, and why §8 carries it forward rather than closing it.

## 3. The journey on the live API — 74 checks, all passing

The runnable statement of the journey is now `app/scripts/verify-live-api.mjs`.
It walks one customer from booking to the gate and asserts the refusals a
repeat, a wrong actor or a spent token meets on the way.

**Setup (real, reproducible):**

```
# scratch database, so the dev data is untouched
createdb salis_live  (via DATABASE_ADMIN_URL)
cd server && npx tsx scripts/migrate.ts --reset   # → "migrations applied"
            npx tsx scripts/seed.ts               # → "seeded from app/src/data/generated/tables.ts"
            npx tsx scripts/set-demo-passwords.ts # → "15/15 demo account(s) can now sign in"
            NODE_ENV=test PORT=3101 OTP_TRANSPORT=log npx tsx src/index.ts
curl /health → {"status":"ok"}   curl /ready → {"status":"ready"}
```

**Run:**

```
cd app && API_LOG_PATH=<api.log> node scripts/verify-live-api.mjs http://127.0.0.1:3101/api/v1
→ ALL CHECKS PASSED   (74 checks: 32 pre-existing contract checks + 42 new)
```

What the journey section proves, in order, each against a persistent row:

| Leg | Proved | The refusal proved beside it |
|---|---|---|
| Identity | customer created with the phone the OTP later needs | — |
| Booking | `POST /appointments` books the slot | — |
| Check-in | the booking opens a job card at `checkin`; the booking reads back `completed` | a second job card from the same booking is **409**, naming the first |
| Stage walk | `checkin → inspection → estimate → repair → qc → delivery` across **three actors**, ending `delivery`/`completed` | the actor who performed the repair passing their own QC is **403** — read from the audit trail, not the role table |
| Estimate | raised as `draft`, total **34 500 halalas** computed server-side from the lines | — |
| Approval link | one-time token issued | — |
| **Customer decision** | code requested (202, destination masked), the real code verifies, the customer signs | a wrong code is **401 with attempts left**; signing the spent link again is **410 `link_used`** |
| Consent boundary | the signature lands as the customer's acceptance and the estimate stays `draft` | — |
| Shop approval | the **manager** approves | the **submitter** approving their own estimate is **403**; approving twice is **409** |
| Invoice | raised from the estimate, total matching what was approved | invoicing again is **409**, naming the invoice |
| Payment | settles the invoice to `paid`, balance 0; reads back `paid` by its code | **replaying the same `Idempotency-Key` returns the first payment, not a second** |
| Delivery | sign-off captured with the customer as signer; the PNG reads back through its gated route | a second sign-off is **409** |
| Gate | pass issued; scanned out | asking again returns the **same** pass (200); a second scan is **409** |
| **Ownership** | — | another customer reading the journey invoice gets **404 `not_found`** (RLS answers not found, not forbidden); the job card is likewise invisible |
| Persistence | the estimate reads back `approved` **with the customer signature on it** | — |

### 3.1 The run is falsifiable — proved, not asserted

A green suite proves nothing until it has been made to go red. A copy of the
script was run with the customer's one-time code replaced by a wrong one and
everything else identical:

```
 FAIL  the real code verifies the customer — status 401
 FAIL  the customer signs: acceptance recorded … — status 400
 FAIL  signing the spent link again is refused 410 link_used — status 400
 FAIL  the estimate reads back approved with the customer signature on it — approved signed false
4 CHECK(S) FAILED
```

Worth recording what still **passed** in that run: the manager's approval. That
is the design, not a hole — the customer's consent and the shop's authority are
separate decisions, and the control run shows the suite distinguishes them. The
copy was deleted after the run.

## 4. The customer's decision in a real browser

`app/e2e/live/estimate-approval.spec.ts` is the leg that had no live browser
coverage anywhere: the mock lane asserts the honest "not connected" state of a
fixture build, and the server suite drives the routes through `app.inject()`.
Neither does what a customer does — open a link with no account and no session,
prove the phone, sign, and watch the answer stick.

```
cd app && SALIS_E2E_LIVE=1 LIVE_API_URL=http://127.0.0.1:3101 \
  LIVE_PREVIEW_PORT=4283 API_LOG_PATH=<api.log> \
  npx playwright test --project=live --workers=1 e2e/live/estimate-approval.spec.ts
→ 1 passed (1.2m)
```

It opens `/estimate-approval?token=…` with an empty storage state, reads the
server-computed **SAR 345.00** off the page, requests the code, reads it from
the API log, verifies it, signs with the typed signature and consent checkbox,
and sees "Estimate accepted". Then the three proofs that matter:

1. **the server's record, not the page's claim** — `GET /estimates/:id` shows
   `customerSignedAt` set and `status` still `draft`;
2. **coherent failure recovery** — reloading the consumed link says "This
   approval link has already been used" rather than offering a second
   signature or a blank page;
3. **a fresh browser context** that shares nothing with the first but the
   server sees the same thing.

**The whole live suite was run, not just the new spec**, so the additions are
not resting on a regression elsewhere:

```
npx playwright test --project=live --workers=1   → 11 passed (2.9m)
```

(customer-persistence, deep-page ×2, estimate-approval, invoice-paid,
role-scope ×3, session-reload ×2, workshop-stage.)

## 5. The one-time code — exactly what is and is not claimed

The journey cannot be walked without a one-time code, and the repository
forbids calling a real provider. The server's default transport refuses rather
than pretending, so the API was started with `OTP_TRANSPORT=log`, whose every
line reads:

```
[development OTP transport] no messaging provider is configured; code ###### for
sms:+966 5######## was written to this log and sent nowhere else
```

The spec and the verifier read the code from that log, from the bytes written
**after** the request they made, so an earlier run's code for another phone
cannot sign this estimate. This proves the challenge is issued, bound to one
estimate, rate-limited and verified. **It does not prove an SMS was delivered,
and this file claims no such thing.** Delivering a real code needs a configured
provider, which is an operator decision.

## 6. Government and third-party access

`docs/gov-access/REGISTER.md` carries the MVP-11 note: **none found, checked**,
with three existing rows read and left unconfigured — **G-06 (ZATCA)**, read
with `ZATCA_MODE=off` so the issued invoice is a Phase-1 document and no
clearance is claimed; **G-16 (Moyasar)**, deliberately not reached because the
journey's payment is the counter path with no gateway configured; and **G-01
(identity)**, stated precisely because an OTP proves possession of a phone
number, not who a person is, and nothing here marks anyone verified. G-07,
G-03, G-05 and G-15 were checked as neighbours and left alone.

## 7. Required checks — real output, including what is red

From `packages/contract/`:

```
npm run typecheck   → clean
npm test            → 2 files, 22 tests passed
```

From `app/`:

```
npm run gates       → exit 0  (golden paths 23 passing · 0 failing · 0 unwritten;
                      i18n 6552/6552 keys; a11y 0 findings; tokens, headers,
                      permissions, icons, native and store checks all OK)
npm run typecheck   → exit 0  (the new spec and fixtures compile)
npm test            → 2 failed | 5940 passed | 1 expected fail (5943), 1 file failed
```

**The two failures are not this task's and were not introduced by it.** Both
are in `app/tests/mvp-scope-reconciliation.test.ts`, which is **untracked** —
MVP-02's deliverable sitting in the shared tree — and both are registry drift:

```
expected 1278 to be 1425                     (endpoints in the matrix)
CAP-WORKSHOP endpoints: expected 225 to be 275
```

MVP-02 froze the ledger at 1278 endpoints; other lanes have since added routes,
so the registry now holds 1425. Fixing that means regenerating another lane's
in-flight artefact, which the repository rules forbid. Vitest's own config
(`include: ['tests/**', 'src/**']`) does not scan `e2e/`, so the files this
task added cannot be implicated, and `npm run typecheck` passing confirms they
compile.

One further observation worth recording rather than hiding:
`tests/component/customer-segments.test.tsx` failed in one full run with a
duplicate-text query and **passed in isolation (6/6) and in the authoritative
re-run** — it is flaky under parallel load, not broken.

From `server/`:

```
npm run typecheck   → 2 errors, both outside this task:
    tests/hr.test.ts(284,7): 'hrToken' is declared but its value is never read
    tests/obd-live-bridge.test.ts(17,10): no exported member named 'liveObdBridge'
npm test            → Test Files 242 failed | 50 passed (292)   ← NOT a trustworthy result
```

`server/tests/obd-live-bridge.test.ts` is **untracked** and imports
`liveObdBridge`, which exists nowhere in `server/src` — another lane committed
a test ahead of its implementation. `server/tests/hr.test.ts` is **modified**
in the working tree by another lane. This task changed no file under `server/`,
so neither error is attributable to it, and neither was repaired: the rules
say preserve unrelated work and stay inside the task's scope.

**The 242 failing files are an environment failure, not 242 regressions, and
this file does not report the suite as either passed or genuinely failed.**
Collapsing the errors to their causes gives three, none of them a test
assertion:

```
PostgresError: database "salis_auto_test" does not exist
PostgresError: duplicate key value violates unique constraint "pg_database_datname_index"
Error: write CONNECTION_CLOSED localhost:55432
```

That is the harness's per-file database reset racing itself across workers —
files dropping and recreating the one test database concurrently — against a
PostgreSQL on `:55432` that closes connections under the load. (This machine
runs two servers: the live journey above used the healthy one on `:5432`.) It
is the same instability MVP-06 recorded when `:55432` answered nothing at all.

Run without the race, the suite is healthy. Three measurements, all real:

```
npx vitest run tests/auth.test.ts                      → 1 file,  47 tests passed
npx vitest run --no-file-parallelism \
    estimate-lifecycle, customer-approval-flow,
    invoice-payment-flow, delivery-signoff,
    authz-sod, payment-idempotency                     → 6 files, 48 tests passed
npx vitest run tests/inspection-finding-review.test.ts → 1 file,  15 tests passed
```

The middle one is deliberate: those six suites are the server-side owners of
exactly the legs §3 walks — the estimate lifecycle, the customer approval
flow, invoice payment, the delivery sign-off, segregation of duties and
payment idempotency. They pass.

The third resolves the only error in the log that looked like a real defect: a
`technicians_user_fk` violation inserting a `GL-06 Technician` fixture. Its
file is `tests/inspection-finding-review.test.ts` (modified by another lane),
and it passes in isolation — the violation appears only when a racing worker
has dropped the seeded `users` row the fixture references.

**What a reader should take from this:** a full-suite `npm test` in `server/`
cannot currently be trusted on this machine, and a green one here would not
have meant much either. CI runs it against its own disposable PostgreSQL
service, which is where that signal belongs — and which DEF-091 is also
holding shut (§8).

## 8. What is still owed, and by whom

1. **DEF-091 — CI cannot run this (owner).** The `live-e2e` job now carries
   everything it needs, but no GitHub Actions run starts on this repository.
   Until the owner files the support ticket MVP-05 prepared, the journey is
   proved by the recorded local runs above and not by a green check. The
   evidence that closes it is the first `live-e2e` run URL.
2. **A staging or production journey needs an authorized operator.** This run
   used a throwaway local database. Walking it against staging needs the
   DEF-092 secrets MVP-06 prepared; walking it in production is a cutover
   decision (MVP-30's pack), and an agent may neither authorise nor perform it.
3. **Real code delivery is untested.** §5 is the boundary; a configured SMS
   provider is an operator decision and would change what the register note may
   claim.
4. **The two red lanes in §7** belong to the lanes that own them: the scope
   ledger needs regenerating against the current registries, and the OBD test
   needs its implementation (or removal).

**Nothing in this file is an owner signature, an approval, or permission to
deploy, publish or message anyone.**

## 9. New gaps found

- **The MVP-02 scope ledger is stale by 147 endpoints** (1278 → 1425) and fails
  as soon as it is run. It is untracked, so nothing in CI would have caught it.
- **`app/e2e/live/role-scope.spec.ts` is untracked** — a live spec from another
  lane, which passes, but which no committed CI run exercises.
- **`tests/component/customer-segments.test.tsx` is flaky under parallel load**
  (passes alone and on re-run, failed once on a duplicate-text query).
- **The live lane has no committed way to read an OTP** before this task; any
  future customer-facing OTP journey should reuse `otpCodeSince` rather than
  inventing a second log parser.
- **A full `npm test` in `server/` is unusable on a developer machine** (§7):
  the per-file database reset races itself across workers on one shared test
  database, so 242 of 292 files fail on `database "salis_auto_test" does not
  exist` and a `pg_database_datname_index` duplicate rather than on anything
  they assert. Any agent or developer reading that output at face value would
  report a catastrophe that is not there — or, worse, learn to ignore a red
  server suite. The fix is a database per worker (or `--no-file-parallelism`
  documented as the local default); it belongs to whoever owns the harness.

## 10. Next eligible task

**MVP-12.** MVP-11's dependencies are discharged in the tree, and the journey
it proves is the precondition the later verification and release tasks assume.
The one blocker it hands on — DEF-091 — is already owned by MVP-05 and needs
the owner, not the next lane.
