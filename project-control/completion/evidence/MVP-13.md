# MVP-13 — Evidence: the garage-to-supplier journey, proved on the live API

**Outcome: done — GP-MVP-03 was walked end to end against a running API and a real PostgreSQL, in one scripted run and again through a real browser. 97/97 scripted checks pass, 2/2 browser specs pass, and the database reconciles: stock equals its movement ledger and the payables account nets to zero across receipt → bill → payment. The supplier and approval boundaries held in every case they were pushed.**
**Release SHA: `211a37cfea2e99df2ae6a17c6b76c044d44e8aa4` (branch `mvp-06/staging-config`; unchanged during this session — no commit was made).**
**Environment: Windows 10.0.26300, Git Bash, Node v26.2.0, npm 12.0.2. PostgreSQL 16.14 on `localhost:55432`. Shared OneDrive working tree with at least two other lanes writing to it throughout (§8).**
**Mode: LIVE. Real HTTP over a real Fastify server, real PostgreSQL, real Chromium. No government, payment or messaging provider was contacted, and none could be — see §7. No fixture or in-process `app.inject()` stands in for any step claimed here.**
**Recorded 2026-10-25.**

---

## 1. What this task had to show, and what it shows

The acceptance criterion is one sentence: *live browser records persist and
stock/payables reconcile; supplier and approval boundaries remain enforced.*
Those are three different claims, and they are evidenced separately.

| Claim | How it is evidenced | Result |
|---|---|---|
| The journey runs on the live API | `server/scripts/mvp13-supplier-journey.ts` — all eleven GP-MVP-03 steps over HTTP against a running server, six real logins | **97 checks, 0 failures** |
| Live **browser** records persist | `app/e2e-live/supplier-journey.spec.ts` — a purchase order raised through the real form in Chromium, then read back from the API | **2 specs, 0 failures** |
| Stock and payables reconcile | the same script queries the database afterwards: on-hand vs the movement ledger, and every journal line by source and account | **7 reconciliation checks, 0 failures** |
| Supplier and approval boundaries hold | 31 of the 97 checks are refusals that must happen | **all refused as specified** |

## 2. Re-check before changing anything

The brief says historical failures may already be fixed, and the prerequisite
evidence had to be read rather than inferred from queue order. It was, and the
picture is uneven:

| Prerequisite | Evidence actually in the tree | Conclusion |
|---|---|---|
| **MVP-02** (journey freeze) | `project-control/completion/evidence/MVP-02.md`, outcome `needs_human`. Its `MVP_JOURNEY_MANIFEST.md` defines GP-MVP-03 as 11 steps with named calls, roles, failure states and acceptance checks. | Present and used: the manifest is this task's runbook. §3. |
| **MVP-05 / MVP-06** | Both have evidence files, both `needs_human` (CI and staging secrets). | Present; neither blocks a local live run. |
| **MVP-07, MVP-08, MVP-09, MVP-10** | **No evidence file exists for any of them** — searched `project-control/completion/evidence/` (holds only MVP-01, 02, 05, 06), `project-control/**` and `docs/**`. MVP-09's staging UAT workflow exists but DEF-092 records its secret as absent. | **Queue order is not completion.** This task did not depend on their artefacts: it proves the journey on a local live stack it brings up itself, so the gap is recorded rather than worked around. |

The most consequential re-check was the database. **MVP-02 §5 and MVP-06 §5
both record `server npm test` refusing because PostgreSQL was unreachable.**
That is no longer true, and the reason is worth writing down because it will
recur: PostgreSQL 16.14 is running on `:55432` and the **admin** credentials in
`server/.env` work, but the **application** role's password had drifted from
the value in the same file, so every app-role connection failed
`28P01 password authentication failed`. `scripts/migrate.ts` creates that role
only when it is absent (`migrate.ts:54`) and never resets a drifted password,
so no amount of re-migrating fixes it. One `ALTER ROLE` against the local
development database, to the value already in the local `.env`, restored it.

**No secret value was read out, printed, changed or invented.** `.env` was not
edited; the role was set to the password the file already carries; nothing was
written to any `.env*`, and this applies to a local development database only.

## 3. The runbook, and where each step was proved

Every step below is GP-MVP-03 as `MVP_JOURNEY_MANIFEST.md` defines it. The
actor for each call is the role the **enforced permission matrix**
(`packages/contract/src/rbac.ts`) actually grants it to, which in two places is
not the role the manifest names — see §6.1.

| Step | What ran live | Evidence |
|---|---|---|
| SUP-01 parts requirement | `GET /inventory`, `GET /procurement/reorder/status`, `POST /procurement/reorder/evaluate` | 4 checks. The fresh seed carries **no reorder rules**, so evaluate honestly returns `rulesEvaluated=0, created=[]` rather than inventing a suggestion |
| SUP-02 request for quotation | two `POST /parts-network/members`, `POST /parts-network/requests` | 4 checks, incl. a request with no part name refused 400 |
| SUP-03 supplier quotations | `POST /parts-network/quotations` as the **supplier login** and as the garage | 2 checks |
| SUP-04 compare quotations | `GET /parts-network/requests/:id` | `quotationCount = 2` |
| SUP-05 requisition → approval → PO | create, submit, approve, `POST /procurement/purchase-orders`, approve | 17 checks, incl. SoD and ceiling (§4) |
| SUP-06 supplier order | `POST /parts-network/quotations/:id/accept` | order total `48000` computed from the quotation; the losing quote auto-rejected in the same transaction (`NQT-0005`) |
| SUP-07 delivery advice | `PATCH /parts-network/orders/:id` → `shipped`, `GET /procurement/deliveries` | 3 checks |
| SUP-08 goods receipt | `POST …/receive` ×4 + replay | 14 checks: partial, replay, over-receipt refused, approved over-receipt, complete, post-completion refusal |
| SUP-09 stock update | `POST /inventory/:id/movement`, `GET /inventory/:id/movements` | on-hand follows the ledger; both receipts present as `in` movements |
| SUP-10 supplier bill | create, three-way match, post | 7 checks incl. SoD and the over-billing refusal |
| SUP-11 AP payment | part payment, replay, settlement, `GET …/payments`, summary | 9 checks |

**Documents written by the final run:** `REQ-0002`/`REQ-0003`, `PO-0004`
(raised from the approved requisition) and `PO-0005` (the cross-party probe),
`NQT-0005`, a network order, a bill, and two payments. `PO-0001` and `PO-0002`
are the seed's own.

## 4. The boundaries — 31 refusals that had to happen

These are the acceptance criterion's "supplier and approval boundaries", each
pushed with a real request and each refused with the right status. A 403 and a
422 are different answers and the difference is asserted, because "forbidden"
where the system means "not in this state" is how a boundary quietly rots.

**Approval and segregation of duties**
- the raiser approving their own requisition → **403** (procurement holds the
  `a` grant and the amount is inside its ceiling, so this is SoD, not a missing
  permission)
- the raiser approving their own purchase order → **403**, also in the browser (§5)
- the accountant who recorded a bill posting it → **403**
- a requisition above the manager's SAR 50,000 ceiling → **403**, and the same
  requisition approved by the owner → **200** (so the refusal is the ceiling,
  not a broken route)

**Duplicate submissions** — every one of these is a second identical request
- submit a submitted requisition → **409**; approve an approved one → **409**
- approve an approved purchase order → **409**
- post a posted bill → **409**; pay a paid bill → **409**
- a goods receipt replayed under the **same `Idempotency-Key`** → **200 with
  the stored response**, and the stock verified unmoved afterwards
- a payment replayed under the same key → **201 with the stored response**,
  `paidHalalas` unchanged at 50000
- a receipt with **no** `Idempotency-Key` → **400**

**Cross-party**
- the supplier login creating a requisition → **403** (`procurement: v` only)
- the supplier accepting a quotation, including its own → **403** (`network`
  gives it `vce`, never `a`)
- an approved purchase order addressed to this supplier is **not yet visible**
  to it, and becomes visible once receiving starts — the documented rule in
  `drizzle/0069_portal_scopes.sql` ("a `draft` or merely `approved` order is
  still the workshop's internal paperwork"); both states asserted
- the **other** supplier's purchase order (`PO-0005`) is absent from this
  supplier's portal before and after, and absent from the rendered page in the
  browser
- exactly one supplier row resolves to the login

**Lifecycle and money**
- a purchase order raised from an unapproved requisition → **422**; from an
  already-ordered one → **422**
- receiving more than ordered, unflagged → **422**; the same over-receipt with
  `overReceiptApproved` by a caller holding procurement approval → **200**, and
  the extra quantity recorded (never silent, in either direction)
- receiving against a fully received order → **422**
- a bill for more than was received → **422** at post, by the three-way match
- voiding a paid bill → **422**

## 5. The browser run

`app/e2e-live/supplier-journey.spec.ts`, under the project's existing
`playwright.live.config.ts`: Chromium, a production `vite build`, the real API
on its own port, and a real PostgreSQL rebuilt from the committed migrations
and seed. Both specs passed on the first run (2.4 min, no retries).

1. **A procurement agent raises a purchase order in the browser and it
   persists.** Signs in through the real login form, opens `/purchase-order`,
   adds the genuinely-low seeded brake pads from the Stock Alert, picks Al
   Jazira from the supplier select, fills the expected date, clicks **Raise
   Order**, sees the confirmation — and then the assertion is made *against the
   API, not the screen*: the purchase-order count rose by exactly one, the new
   order carries the chosen supplier, its line is `BP-FR-220` with
   `receivedQty: 0`, and the money is the server's (`tax = 15% of subtotal`,
   `total = subtotal + tax`, integer halalas). Then the browser's own token is
   refused when it tries to approve the order it just raised (**403**), and a
   manager's succeeds (**200**).
2. **The supplier's own portal shows its orders and no one else's.** A purchase
   order for the *other* seeded supplier is raised over the API, the supplier
   signs in, and `/vendor-supplier-portal` renders its own business with that
   order's code **nowhere on the page** — and the API the screen reads agrees.
   Every order the portal returns is in a status that means it was actually
   sent to the supplier.

This is what the task means by "live browser records persist": the row exists
in PostgreSQL after a person's click, and the proof is a read-back, not a toast.

## 6. What the live run exposed

### 6.1 The manifest names roles the enforced matrix does not grant

Two steps could not be performed by the role `MVP_JOURNEY_MANIFEST.md` lists,
and the live run is how that surfaced. Neither is a bug in the server — the
server is doing exactly what `PERMS` says — but the manifest and the matrix
disagree, and one of them should move.

| Step | Manifest says | Enforced matrix (`packages/contract/src/rbac.ts`) | Live result |
|---|---|---|---|
| SUP-05 submit requisition | `parts`, procurement | `procurement: 'vc'` for `parts` — **no `e`**, and submit requires `e` | storekeeper **403**; the procurement agent submits |
| SUP-08 goods receipt | **`parts`**, procurement | same: receiving requires `procurement:e` | storekeeper **403**; the procurement agent receives |

The storekeeper — the person physically receiving the goods — cannot book a
goods receipt. That is a real product question (widen `parts` to `vce`, or
correct the manifest), and it is **not** something this task should decide: it
changes an authorization grant. Recorded here and in §9 for the owner.

A related observation, recorded rather than acted on: **no route writes the
purchase-order status `sent`.** `POST /procurement/purchase-orders` with
`place: true` stamps `orderedAt` but leaves the status `draft`
(`routes/procurement.ts:503`), and the lifecycle table declares
`approved → sent` with nothing to perform it. Because the supplier's RLS scope
admits `sent/receiving/received/closed`, an approved order reaches its supplier
only when the garage starts receiving it. The journey still completes — the
portal shows the order from the first receipt onward — but "notify the supplier
of an approved order" has no implementation today.

### 6.2 Three defects in this task's own harness, fixed before the result was believed

Stated because an evidence file that only shows the green run is not evidence
of anything. The first runs failed, and two of the failures were mine:

1. The reconciliation read the wrong database on a side-port run, and the
   `payables reconcile to zero` check **passed against an empty ledger** —
   zero rows also sum to zero. The check now asserts that exactly three
   postings touched account 2000 *and* that they net to zero.
2. The reconciliation first connected as the application role, which is
   non-superuser under FORCE-d RLS, so an out-of-band read correctly returned
   nothing. It now reads as the owner and scopes by `org_id` in the query.
3. Money columns are bigints and arrive as strings, so `gross === net + vat`
   was comparing `"178250"` with `"15500023250"`. Compared as numbers now.

### 6.3 Not proved by this task

- **No provider, authority or payment endpoint was contacted** (§7). The
  payments here are ledger entries with `method: 'Cash'`; no gateway exists in
  this tree to call.
- **This is a local live stack, not staging.** The database is a local
  PostgreSQL rebuilt from the committed migrations and seed. DEF-091 (Actions
  cannot start) and DEF-092 (staging secrets) are both still open, so nothing
  here was run on a deployed environment, and this file claims no staging pass.
- **Single-tenant.** Cross-party isolation was proved between two *suppliers*
  inside one organization, which is what GP-MVP-03 asks. Cross-*tenant* RLS is
  covered by the server suite, not re-proved here.
- **Concurrency is untested.** The receive path takes `SELECT … FOR UPDATE` and
  the code says why; no two-client race was run.

## 7. Government and third-party access

**None found, checked — and nothing in this task could reach one.** The journey
writes only this system's own tables. The register
(`docs/gov-access/REGISTER.md`) gains an MVP-13 note recording:

- **G-06 (ZATCA)** — read and left off. A *supplier* bill is the supplier's own
  tax invoice recorded against the workshop; it is not a document this system
  issues, clears or signs. The run posts input VAT to account 1400 as a
  bookkeeping entry only. `ZATCA_MODE` stayed at its default `off`; no
  submission row was written.
- **G-16 (Moyasar)** — not reached. The two payments settle a payable through
  the ledger (`method: 'Cash'`); `PAYMENT_GATEWAY` is unset, so the refusing
  gateway is what exists, and no checkout, refund or webhook was called.
- **G-02 (shared integration status)** — the nearest row; checked and
  deliberately not widened.
- **G-01/G-03/G-05/G-07/G-15** — not reachable from any step walked here. The
  supplier is a row in the workshop's own directory, verified by nobody, and
  nothing in this run marks any party verified.

Searched `server/src/gov/`, `server/src/integrations/`, the procurement,
parts-network, payables, inventory and portal routes, and `docs/gov-access/`
for a call to an authority or provider on this journey: none found.

## 8. Shared-tree conditions

At least two other lanes wrote to this worktree during the session, which
changes how the check results below should be read.

- **MVP-11's lane is live in the same files.** Its register note describes a
  journey verifier at `app/scripts/verify-live-api.mjs` (+497 uncommitted
  lines), `app/e2e/live/fixtures.ts` (+82) and provenance metadata added to
  `app/playwright.live.config.ts` (+15). Its note says a later journey "adds a
  leg rather than writing a second script". **This task deliberately did not
  edit that file**: it is mid-flight and uncommitted, and writing into it would
  risk destroying another lane's work. The supplier journey therefore lives in
  `server/scripts/mvp13-supplier-journey.ts`, and the browser spec was added as
  a *new file* in `app/e2e-live/`, the directory their config already scans —
  so it ran under their metadata without conflict. Consolidating the two
  verifiers is a worthwhile follow-up once MVP-11 lands (§9).
- Another lane added migrations **0137–0139**, `server/src/routes/opening-balances.ts`
  and a contract entity. This is why `project-control/API_REGISTRY.json` now
  holds **1425** endpoints against **1234** at HEAD.
- A leftover live-API server from another lane was found listening on `:4101`
  (62 minutes uptime). **It was left running**; this task moved to a free port
  and its own database rather than reclaiming theirs.

## 9. Commands run, with real output

| Package | Command | Result |
|---|---|---|
| server | `npx tsx scripts/mvp13-supplier-journey.ts` (final run, pristine `salis_auto_mvp13`) | **exit 0 — 97 checks, 0 failures**, including the 7 reconciliation checks |
| app | `npx playwright test -c playwright.live.config.ts supplier-journey` | **2 passed (2.4 m)**, Chromium, no retries |
| app | `npm run gates` | **exit 0** — registry, expand-assertions, no-fake, tokens, ux-ratchet, i18n, a11y (0 findings), headers, permissions, icons, native, store all OK |
| app | `npm run typecheck` | **exit 0** |
| app | `npm test` | **exit 1 — 299 of 300 files passed; 5940 passed, 1 expected fail, 2 failed.** Both failures are in `tests/mvp-scope-reconciliation.test.ts`, which is **untracked** (MVP-02's uncommitted work) and compares MVP-02's checked-in count of **1278** endpoints with the registry. **It cannot pass on this tree and could not pass at HEAD either** — HEAD holds 1234 and the working tree 1425, neither of which is 1278. This task added no route, contract entity or migration, so it cannot be the cause (§8) |
| packages/contract | `npm run typecheck` | **exit 0** |
| packages/contract | `npm test` | **exit 0 — 11/11 passed** |
| server | `npm run typecheck` | **exit 2 — one error, pre-existing and not this task's**: `tests/obd-live-bridge.test.ts(17,10): TS2724 '"../src/integrations/obd"' has no exported member named 'liveObdBridge'` — the orphaned OBD lane MVP-01 §4.3 recorded and MVP-02/MVP-06 both carried. MVP-06 saw six errors here; the other five have since been fixed by their lanes. **The two files this task adds typecheck clean.** |
| server | `npm run check-migrations` | **exit 0 — 139 migrations, journal and files in step, tip snapshot `0138_snapshot.json`, generate reports no schema changes.** This task writes no migration and allocates no number |
| server | `npm test` | **exit 1 — 289 of 293 files passed; 4788 tests passed, 1 expected fail, 30 skipped, 7 failed in 4 files.** None is in this journey's path, and none is this task's (§10) |

## 10. The server suite — and a false result this task produced and threw away

**This suite runs against a real database for the first time in this evidence
series.** MVP-02 §5 and MVP-06 §5 both had to record it refusing to run. The
clean result:

```
Test Files  4 failed | 289 passed (293)
     Tests  7 failed | 4788 passed | 1 expected fail | 30 skipped (4826)
```

**Every suite that covers this journey passes**, which is the part that bears
on the acceptance criterion:

`procurement.test.ts` (11), `procurement-writes.test.ts` (20),
`procurement-receive-regression.test.ts` (1), `reorder-procurement.test.ts` (27),
`parts-network.test.ts` (34), `parts-network-bulk.test.ts` (12),
`parts-network-accepted-quotation-regression.test.ts` (2),
`portal-supplier.test.ts` (10), `supplier-bills.test.ts` (40),
`inventory-stock-writes.test.ts` (17), `inventory-enforcement.test.ts` (21)
— **195 tests, all green.**

### The four failing files, and why none of them is this task's

| File | Why it fails | Whose |
|---|---|---|
| `tests/obd-live-bridge.test.ts` | **Untracked.** The orphan of the lost OBD lane — the same file that makes `server npm run typecheck` red (MVP-01 §4.3, MVP-02 §5, MVP-06 §5) | pre-existing |
| `tests/push-notifications.test.ts` | `insert or update on table "users" violates foreign key constraint "users_customer_fk"` — the fixture inserts a user carrying a `customer_id` with no customer row. That constraint is **new**, from another lane's uncommitted migration 0138 (`ownership_reference_integrity`) | another lane's migration vs. an existing fixture |
| `tests/migrate-guard.test.ts` | Expects the production `--reset` refusal, but env validation trips first: `APPROVAL_LINK_URL_BASE points at localhost`. The test stubs `NODE_ENV=production` against a local `.env` whose URLs are localhost, so a different, equally correct refusal arrives | environmental (local `.env`) |
| `tests/backup-restore-drill.test.ts` | The drill reports one problem where the test expects none, and `refuses a dump role that cannot bypass RLS` also fails. It shells out to `pg_dump`/`pg_restore` via `PG_BIN` against a local 16.14 server | environmental / drill-level |

None of the four imports or exercises anything this task added, and this task
added no route, schema, migration or contract entity (§11).

### The result I threw away

An earlier run of this suite reported **236 of 292 files failing**, with
`database "salis_auto_test" does not exist — It seems to have just been dropped
or renamed`. That was **my own mistake, not a product failure**: I started a
second `npm test` while the first was still running, and the harness drops and
recreates `salis_auto_test` per run, so the two destroyed each other's
database. The run above is a single, exclusive re-run with no other process
touching that database, and it is the only server-suite result this file
claims.

A related trap worth recording: an attempt before that reported **every** test
as *skipped* while `globalSetup` passed — the exact failure mode
`vitest.config.ts` says it exists to prevent ("instead of letting every suite's
beforeAll throw and reporting the result as a couple of hundred skips"), and
**a suite that skips everything still exits 0**. Anyone reading a green exit
code from this suite should check the file count first.

## 11. Files changed

**New (this task's only additions)**

- `server/scripts/mvp13-supplier-journey.ts` — the live journey runner and the
  database reconciliation. Re-runnable: idempotency keys and supplier bill
  numbers are scoped per run, and the stock check is scoped to the movements
  the run itself wrote, so it does not depend on a pristine database.
- `app/e2e-live/supplier-journey.spec.ts` — the two browser specs (§5).
- `project-control/completion/evidence/MVP-13.md` — this file.

**Edited**

- `docs/gov-access/REGISTER.md` — **one appended MVP-13 note at the end of the
  file** (§7), added by append only. Note for whoever commits: this file's diff
  also carries **another lane's uncommitted edit to the G-06 row** (MVP-17's
  tax-mode pack), which was already in the working tree and was not touched
  here. Commit the MVP-13 paragraphs only and leave the G-06 hunk for its
  owner.

**Not changed by this task:** any route, schema, migration, contract entity,
screen, i18n catalog, dependency, `project-control/BASELINE.json`, `.env*` or
secret. No `git add`, `git commit` or `git push` was run. The local development
database's application-role password was synchronised to the value already in
`server/.env` (§2) — a database operation, not a file or secret change.

## 12. External action still needed, new gaps, next task

**Owner / operator**

1. **The `parts` role cannot receive goods** (§6.1). Widening `procurement` to
   `vce` for `parts`, or correcting the manifest, is an authorization decision.
   **No agent should make it; no signature is recorded here.**
2. **No route moves a purchase order to `sent`** (§6.1), so an approved order
   reaches its supplier's portal only once receiving begins. Decide whether
   "issue to supplier" is a real step for the pilot.
3. **Staging remains unproven.** DEF-091 and DEF-092 are open (MVP-06 §7); this
   run is local. A staging run of this same script is one command once a
   reachable staging database exists.

**New gaps**

- **No evidence exists for MVP-07, MVP-08, MVP-09 or MVP-10** (§2). The queue
  implies they are done; the tree does not show it.
- **Another lane's migration 0138 breaks an existing test.** The new
  `users_customer_fk` constraint rejects `tests/push-notifications.test.ts`'s
  fixture, which inserts a user with a `customer_id` and no customer row
  (§10). The fixture needs a customer row, or the constraint needs to be
  deferrable — that lane's call, not this one's.
- `tests/migrate-guard.test.ts` and `tests/backup-restore-drill.test.ts` fail
  against a local `.env` and a local `pg_dump` (§10). Both deserve a check on
  CI, where the environment differs, before anyone treats them as broken.
- `tests/mvp-scope-reconciliation.test.ts` and
  `project-control/mvp/MVP_SCREEN_CLASSIFICATION.json` are **untracked** and now
  contradict the regenerated registry (1278 vs 1425). Either MVP-02's lane
  commits and regenerates them, or the test is removed; today it makes
  `app npm test` red for every lane.
- The seed carries **no reorder rules**, so SUP-01's evaluation is structurally
  empty. Honest, but it means the reorder leg is proved only as "returns
  nothing when there is nothing", not as "raises the right suggestion".
- Two live-journey verifiers now exist (§8). They should become one after
  MVP-11 lands.

**Next eligible task:** the owner decisions above are the only blockers for
GP-MVP-03 itself. For an agent: consolidating the two journey verifiers, or
running this script against staging once DEF-092 clears. Anything claiming a
staging or provider pass stays blocked.
