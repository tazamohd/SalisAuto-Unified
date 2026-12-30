# DECISIONS.md — Phase 5 (polish and language) and Phase 6 (re-test and clean-up)

Written 2026-11-23, on the worktree `SalisAuto-Unified` (branch base: the shared checkpoint
`c6f32ed247`, see D-2).

Section 1 is the question the owner has to answer. Section 2 records the calls this phase
made on its own, with the reasoning, so they can be reversed. Section 3 records the work that
was deliberately left alone and why.

---

## 1. For the owner to answer

### D-1 · Can the Manager role read every employee's salary?

**Status: decided by the owner on 26 December 2026 — option B.** Pay figures are hidden from managers, on staff
and payroll screens. Managers keep the staff directory. The text below is the question as it was asked.

The state at the time, read from `packages/contract/src/rbac.ts`:

- The `Employee salary` field rule (`rbac.ts:315`) hides `salaryHalalas` and every pay figure
  from nine roles — `advisor`, `technician`, `qc`, `parts`, `frontdesk`, `callcenter`,
  `procurement`, `supplier`, `customer`. The roles that still see it are `owner`, `superadmin`,
  `manager`, `accountant` and `hr`.
- The `hr` module grant (`rbac.ts:220`) gives `manager` `vx` — read and export, no create, no
  edit, no delete. `hr` itself has `vcedax`; `owner` has `vcedax`; `accountant` has `vx`.
- So a Manager can open the staff directory and the payroll screens, and every salary in them
  is shown in full.

The two options:

| | What changes | What it costs |
|---|---|---|
| **A. Keep (today)** | nothing | a Manager sees every salary in the workshop |
| **B. Restrict salaries to HR + Owner** | add `manager` to the `Employee salary` field rule's |
|  | `hidden` list, and stop `manager` reading the payroll screen's pay figures |

Option B has two parts, and they are not the same change: the field rule controls whether the
figure is *sent* (the server nulls `salaryHalalas` for a role the rule names), while the module
grant controls whether the *screen* is reachable at all. Restricting the figure without the
grant leaves a payroll screen that opens and shows blank money; restricting the grant without
the field rule leaves the figure on any screen that still reads it. Both are needed for B to
mean what it says.

**Recommendation: B.** A Manager runs the workshop; the salary of the person they manage is
the most sensitive number in the employee record, and the `hr` grant already keeps the Manager
out of creating and editing employee records. Keeping salaries for `owner`, `hr` and
`accountant` (the three who need them for payroll and for the books) covers every stated need.
This phase did not make the change: it is an RBAC change to a finished, signed-off matrix, and
the brief for this phase says not to change RBAC. The owner decides; the change is small and
localised to `packages/contract/src/rbac.ts` plus the payroll screen's read grant.

---

## 2. Calls this phase made on its own

### D-2 · The base the Phase 5 + 6 work sits on

The brief asks for a branch from `fix/phase-2-4-data-ksa`, "or from `main` once both are
merged". **Neither branch exists** — not locally, not on `origin` (checked with
`git branch -a --list '*phase*'` and `git ls-remote --heads origin`). The Phase 0-4 work exists
only as uncommitted changes in this shared worktree, on top of an in-progress merge of
`origin/main` (`MERGE_HEAD` = `14bab275`, "Add script to create a staff team in an existing
workshop (#313)").

Decision: the Phase 5 + 6 work is on top of that shared tree — the only place the Phase 0-4
changes actually exist — and the `origin/main` merge that was already in progress was carried
to completion rather than abandoned (D-3). The branch `fix/phase-5-6-polish-retest` is created
from the checkpoint commit `c6f32ed247`, which contains `main` as an ancestor.

### D-3 · How the `origin/main` merge conflicts were resolved

The merge was in progress with 50 unmerged files: 46 in `docs/` and `project-control/` (every
one of them generated) and 5 in `app/` (4 source files, 1 test) plus `docs/gov-access/REGISTER.md`
(hand-written). Resolutions:

| File | Resolution | Why |
|---|---|---|
| `app/src/screens/portals/SupplierPortalOrders.tsx` | took `main`'s live `GET /portal/supplier/overview` |
|  |  implementation, then **re-added the phone composition** the checkpoint lane had built | |
|  |  (filter rail, cards, «Export» in the action bar) on top of it | `main` fixed a crash (the |
|  |  | old version called `toLocaleString()` on a field the staff collection does not serve) and |
|  |  | added the missing CSV export handler; the phone layout was the checkpoint lane's own work. |
|  |  | The checkpoint lane's phone test was rewritten against the live model. |
| `app/src/screens/customer-app/CustomerApp.tsx` | kept the checkpoint lane's mobile-complete | |
|  |  version, took `main`'s live loans screen (`customerLoansApi`, `LiveOnlyNotice`), and | |
|  |  split the loans screen into its own `CustomerAppLoans.tsx` | `main`'s version reads the |
|  |  | endpoint that exists (`GET /customer-app/loans`); the old one read a staff collection the |
|  |  | customer role has no grant for, so every real customer saw a 403. The split keeps the |
|  |  | file under the repo's own 1000-line ceiling. |
| `app/src/screens/portals/TechnicianPortal.tsx` | union: `main`'s `can('appointments','v')` gating | |
|  |  **and** the checkpoint lane's phone cards | the QC inspector holds `portaltech` but not |
|  |  | `appointments`, so without the gate the screen paints an error over a working portal. |
| `app/tests/component/crm-customers.test.tsx` | took the checkpoint lane's version | `main`'s was a |
|  |  strict subset (it lacked the two registry-state tests); the raw diff looked total only |
|  |  because the two sides differ in line endings. |
| `docs/gov-access/REGISTER.md` | union: kept the checkpoint lane's 2026-11-22 row and added | |
|  |  `main`'s 2026-11-16 design-canvas rows | both sides recorded real, separate findings. |
| `docs/**`, `project-control/**` (46 files) | regenerated, not hand-merged | they are outputs of |
|  |  `node tools/docs/generate.mjs`, `npm run registry` and |
|  |  `node project-control/mvp/scripts/build-capability-matrix.mjs`; hand-merging generated files |
|  |  would have been a second source of truth. |

### D-4 · Commits and the pull request

`AGENTS.md` forbids `git add`, `git commit` and `git push` and says to leave the changes in the
working tree for the orchestrator. The brief asks for one commit per task ID and a pull request.
Decision, as it turned out: **the owner authorised the commit and the push after this phase had
finished its work.** By then the orchestrator had already committed the Phase 5-6 work into its
own checkpoint (`e2ea2b4a10`) and finished the `origin/main` merge (`6c44cda6be`), so the code
changes are inside that commit rather than in one commit per task ID — splitting them out would
have meant rewriting history that is not this phase's to rewrite.

What this phase then added: the branch `fix/phase-5-6-polish-retest`, two commits on top of that
checkpoint (the orchestrator's own `conductor-state` bookkeeping, and `origin/main` merged in),
and the pull request **#318** (<https://github.com/tazamohd/SalisAuto-Unified/pull/318>), which
is **open and MERGEABLE** and is not to be merged without reading `RETEST_REPORT.md`.

### D-5 · The Node version and one local repair

The repo pins Node 22 (`.nvmrc`); this machine has Node 26.2.0. With Node 26, the app suite
could not start at all: `SyntaxError: The requested module 'lru-cache' does not provide an
export named 'LRUCache'` — `lru-cache@5.1.1` is hoisted to the top of `app/node_modules` and
the ESM importer wants the v11 named export. Repair: one line added to
`app/node_modules/lru-cache/index.js` (`module.exports.LRUCache = LRUCache`).

`node_modules` is not tracked by git, so this is an environment repair and not a repo change;
but **the suite cannot run on Node 26 without it**, and CI should pin the Node version the
repo declares. The proper fix is `npm ci` on Node 22, not a patched dependency.

---

## 3. Left alone on purpose

### D-6 · Feature flags for the unfinished features (M11)

The brief asks for the invoice collector, the debtor notification, and the parts barcode /
back-order / supplier-invoice-photo to be hidden behind feature flags instead of showing
"not available yet". Not done in this phase, because hiding a control needs a flag with an
owner and a default, and the repo has no flag registry: a per-tenant flag needs a table and a
migration, a build-time flag needs a build variant, and neither is a polish decision. The
recommendation for the owner is a **build-time flag list** in `app/src/config/flags.ts`
(default-off per feature, an env override per deployment), because the features are unfinished
in the product, not per workshop.

### D-7 · Which date and locale is the source of truth (P5-2)

The brief asks for dates formatted with the tenant locale in the Asia/Riyadh time zone, and
for Latin digits in English mode and the user's setting in Arabic. The repo has two candidate
sources — the tenant's `locale` and the signed-in user's `language` — and no rule that says which
wins when they differ. Not changed, because the rule is the owner's: recommended is
**the user's language chooses the digits and the calendar, the tenant's locale chooses the
currency and the date order**, and the time zone is fixed to `Asia/Riyadh` for every tenant
because the product is for one country.

---

# DECISIONS — Phase 0 + Phase 1 (safety and the core journey)

*Appended 2026-11-23 by the Phase 0/1 pass (`GLM_PROMPT_Phase0-1_Safety_and_Core_Journey`);
the sections above belong to the Phase 5/6 pass and are untouched.*

Decisions made autonomously under the brief's "pick the safest option, write it here, and
continue" rule. Each is also stated in a code comment or test header where it lives.

## Scope and process

- **No branch, no commits.** The brief asked for a `fix/phase-0-1-core-journey` branch, one
  commit per task and a PR. This checkout is a **shared worktree** mid-merge with several
  other lanes' uncommitted work (417 changed files at the start; a concurrent agent resolved
  the merge conflicts and kept editing app files while this pass ran), and the repo's own
  `AGENTS.md` — which overrides — forbids `git add`/`commit`/`push` and leaves changes in the
  tree for the orchestrator. Committing here would have swallowed other lanes' in-flight work
  under the wrong task ids. Everything is left in the working tree.
- **Migration numbers: none used.** The brief gave no migration-number range and `AGENTS.md`
  says to use the task brief's range. The one migration this phase began with (0171, own-scope
  RLS) was **withdrawn** (see P0-2) — the shipped fix is code, not schema. The next migration
  starts at 0171 again.
- **Stale brief.** Several P0/P1 symptoms were already fixed on `main` before this pass (the
  approval-link OTP transport, the consent evidence table, the sent-only approval rule,
  stage-button gating, the approval inbox listing estimates). Those were **audited and left as
  shipped**, not rewritten; this pass closed the gaps that remained and pinned them with
  tests.

## P0-1 · Odoo import flag (O1)

- `ODOO_IMPORT_ENABLED`, default **off**: absent/empty/anything but `true` refuses a real run
  with a bilingual 403. The dry run stays open — it writes nothing and is how the rework is
  judged.
- The dry-run response carries `commitAvailable`, so the screen states the refusal before the
  owner clicks Import rather than discovering it on the click.

## P0-2 · Technician scope

- **Which rows**: customers, vehicles and estimates of the technician's **assigned job cards**
  only, on list, detail and export alike. Implemented as query-layer narrowing in the
  collection routes, riding `job_cards`' own `r_own` through a subquery — the pattern the
  technician portal routes already use.
  - *Why not RLS policies on those tables:* the first attempt WAS a migration (0171) with
    `r_own` policies. It is impossible here: `job_cards.r_self` contains
    `customer_id IN (SELECT id FROM customers)`, so a customers policy that queries job_cards
    closes an infinite-recursion cycle PostgreSQL refuses to plan — and `FORCE ROW LEVEL
    SECURITY` is on, so a `SECURITY DEFINER` helper cannot break the cycle either. The
    migration was withdrawn; this is recorded in the route's comment and the test header.
- **Which columns**: two new FIELD_RULES — "Customer spend" (hidden from `technician`) and
  "Estimate prices" (hidden from `technician`) — wired to REDACTIONS for
  `customers.spent/totalSpentHalalas` and the estimate row's
  `amount/subtotal/tax/discount/total`, plus the bespoke `GET /estimates/:id/lines` nulling
  each line's `unitPriceHalalas`. Hidden from the technician only — the brief names that
  role; a customer reading their own spend is a portal feature, not a leak.
- An estimate with no job card at all is not the technician's (NULL matches nothing); a
  colleague's estimate is a 404, not a pricing.

## P0-3 · Invoice draft starts empty (C1)

- `/invoice-create` opens with **one empty line**; the design's seven demo lines are gone from
  the product (they remain as arithmetic fixtures inside tests, which test math, not seeding).
- `?job=<code|id>` pulls that card's **approved** estimate's lines as the starting draft
  (linked by `jobCardId`, customer prefilled and id-linked). A card with no approved estimate
  starts empty, linked to the card; the screen says which of the two happened.
- The design-reference gallery (`/reference/*`) and the public marketing portal's static price
  list stay: one is a deliberate staff-only design gallery, the other is marketing content.
  Neither is transactional data. Dead exports that mention demo parts (`NOTIFICATIONS_SEED`,
  `PART_REQUESTS`, `PART_ORDERS`) render nowhere and were left alone.

## P0-4 · AI prompt body (L5)

- The prompt **body** is configuration content; the catalogue (keys, titles, versions,
  badges) is not. `GET /ai/templates` omits `body` for any role without `aiadmin:v` — owner,
  platform superadmin and the all-access test account, which is the brief's "Owner" in
  capability terms. The screen shows the catalogue with a note ("visible to the Owner only")
  instead of the text.

## P1-1 · Draft estimate editing (C2)

- The editor lives **only while the estimate is a draft**; sent or later, the tables are the
  read-only record. The server already held that line (409 on approved, edit-whitelist), so
  the UI now agrees instead of trusting.
- Parts lines pick from inventory **by SKU** (`parts.sku` is unique per org and is what
  `estimateLine` already carries) — a `part_id` FK would need a schema migration to buy
  nothing over the org-unique SKU. Stock shows in the picker; a part line with no SKU wears a
  «Non-stock» badge on its face.
- "Add recommended from inspection" raises every open failed finding as a line; a raised line
  starts unpriced (the finding says WHAT, the desk prices it) and cannot be saved unpriced.

## P1-2 · Customer approval (C3)

- **The rule stays sent-only (SAL-11): an estimate must be `sent` before it can be approved.**
  In-shop approval from draft happens the way the shipped design already allows: issuing the
  approval link (or sending) moves a draft to `sent`, and the OTP signing works from there.
  Nothing new was invented; the UI now states it (P1-3's reason line).
- The preview link was broken by the **preview button navigating without the estimate id** —
  `/customer-approval` bare renders the honest «لا يوجد عرض سعر مرفق» missing-link state,
  which is correct for a link with no estimate and wrong for a button sitting on an estimate
  screen. Fixed: the button carries `?estimate=<ref>`.
- Remote approval, the OTP transports and the consent evidence store were audited and are as
  shipped (`OTP_TRANSPORT=log|memory|live`, Unifonic env names in
  `server/src/integrations/config.ts`, `approval_evidence` rows). No provider is configured
  here and none may be; the unconfigured transport's explicit 503 is the honest answer the
  brief asked for.

## P1-3 · Manager approval and the inbox

- The inbox already lists **sent** estimates (never drafts) — audited, left as shipped. The
  422-on-draft button was the estimate screen's own Approve; it is now disabled with a
  one-line reason until the estimate is sent.
- The advisor's Approve is not hidden but **never fires a doomed call**: a role without the
  grant (or over its ceiling) is routed to the approval inbox with the reason — the server's
  403 is unreachable from this screen. Routing was judged better than hiding: the inbox is
  where that role's decision actually lives.

## P1-4 · Stage buttons and the check-in picker

- Stage-button gating, the status projection and the rail already follow the server's stage
  (audited; pinned by the live specs) — left as shipped.
- `/workshop-check-in` with no card keeps the design's first-card fallback (pinned by the
  mock-lane specs), and gains a **job card picker** — the cards waiting at check-in, each
  opening its own check-in — plus a "New job card" button to the screen that raises cards. An
  empty shop shows the picker instead of «بطاقة العمل غير موجودة» over a dead form.

## P1-5 · Role permissions

- **Reception (`frontdesk`)**: `checkin → inspection` now rides `jobcards:c`. The stage graph
  allows `inspection` from `checkin` alone, so the carve-out cannot reach any other move;
  everything else still needs `e`/`a`. The receptionist's intake (odometer, fuel, belongings —
  CC-09's fields) is priced by no one.
- **Warehouse (`parts`)**: granted `procurement:e` so the storekeeper can receive goods (the
  receive route's own gate). Receiving *is* an edit of the PO's lifecycle; the stock it moves
  is inventory, where parts already holds the full grant.
  *Superseded 2026-11-29:* `procurement:e` also opened every other procurement edit
  (purchase-order lines and supplier, requisitions and their submission, suppliers,
  part-warranty claims). Receiving moved to its own module, `receiving`: `parts` holds `ve`
  there and is back to `vc` on `procurement`. The receive route accepts `procurement:e` or
  `receiving:e`, so owner, procurement and test receive as before; the manager approves and
  does not receive, as before.
- **Purchasing (`procurement`) keeps its full grant** — that an ordering agent may also
  receive is the matrix's *existing* business rule (the brief: keep it only if it is the
  existing rule — it is; removing it would be a new restriction with a wider blast radius
  than the fix). The raiser-may-not-approve SOD rule still separates ordering from approving.
- **QC**: the delivery screen's capture/complete controls are hidden (not disabled) for a
  role without `jobcards:e`, and every mount-time read it makes is a `v` the QC inspector
  holds — audited as shipped; no fix needed.
- **Accountant**: invoice creation is allowed exactly when the job reaches delivery (DF-002
  as shipped); the refusal is the rule's own sentence, now reached only after the screen's
  own validation passes.

## P1-6 · The journey spec

- `journey.full.spec.ts` lives in the live lane (`app/e2e/live/`), which CI's `live-e2e` job
  runs against a real API + Postgres with every gate on. It drives the golden path and the
  Phase-1 pieces through their shipped UI (receptionist check-in, draft line editor, in-shop
  OTP approval, invoice pulled from the job card, payment, gate pass).

## R-7 · Content-only auth pages skip the data rung (2026-11-29)

**Status: pending owner approval.** Prepared on `claude/registry-content-only-057d44`; not merged.

The registry ladder (`app/scripts/build-registry.mjs`, `ladderRungOf`) puts every screen that is
not `dataBacked` on `IMPLEMENTED` and stops there. The auth pages flagged `CONTENT_ONLY` read
no collection by design — a 404, a logout confirmation, a role explainer — so they could never
pass that rung, and their loading, empty and error states were `MISSING` for a read that does
not exist. They were held at the floor by construction, not by anything left to build.

The change:

- **Rule.** For a `CONTENT_ONLY` entry on the `auth` surface, the data rung counts as
  satisfied, and an owed `loadingState` / `emptyState` / `errorState` is recorded as `'N/A'`
  (one the page genuinely renders stays `DONE`). Every other rung is unchanged: content
  assertion, component test, desktop/tablet/mobile, Arabic, RTL, axe, success state.
- **Guard.** `CONTENT_ONLY` is earned by the source, not the surface: a screen whose own body,
  or a file-local helper it calls, uses `useList`, `useGet`, `useCreate`, `useCollection`,
  `Collection<T>` or `fetch(` can never carry it, and carries `DIRECT_FETCH` instead. The
  predicates are in `app/scripts/lib/content-only.mjs`, pinned both ways by
  `app/tests/unit/content-only.test.ts`.
- **Scope.** The 36 public marketing pages (`PublicPortal.*`) also carry `CONTENT_ONLY`;
  applying the rule to them would move 36 screens this change was not reviewed for, so the rule
  is limited to the `auth` surface. Widening it is a separate decision.

Effect at `origin/main` `1426f021`: 19 of the 22 auth/info pages reach `PRODUCTION_READY`; no
other screen changes rung or status. `ForgotPassword`, `ResetPassword` (`postAuth` → `fetch`)
and `InviteAcceptance` (`fetchInvite` → `fetch`, a real read on open) fail the guard and stay
`IMPLEMENTED` with `DIRECT_FETCH` — they need real loading/error states, or their calls moved
behind the repository seam, before they can climb. `OrganizationSelection` reaches the top rung
while showing an honest "no data source yet" empty state; the owner may prefer to hold it.

To reverse: drop the `contentOnlyLadder` clause from `ladderRungOf` and rerun `npm run registry`.

## R-8 · The registry credits the password-recovery and invite routes (2026-11-29)

**Status: pending owner approval.** Prepared on `claude/registry-content-only-057d44` (PR #332) at
the owner's request; not merged.

R-7 left `ForgotPassword`, `ResetPassword` and `InviteAcceptance` at `IMPLEMENTED`: each calls the
server with `fetch`, so the guard rightly keeps them off `CONTENT_ONLY`, but the builder's
`AUTH_ENDPOINT_CALLS` table knew none of their routes, so `dataBacked` stayed false and no state
the screens rendered could move them. They were held by a gap in the detector, not by missing work
in the screens — except Invite Acceptance, which genuinely had no error state.

The change:

- **Endpoints.** `AUTH_ENDPOINT_CALLS` (now `app/scripts/lib/auth-endpoints.mjs`) credits
  `auth/forgot-password` and `auth/reset-password` (the route literal, or `postAuth('/…')`) and
  `auth/invite` (the route literal, or `fetchInvite(`). A link to the page (`<Link
  to="/forgot-password">` in Login) credits nothing. Pinned by `app/tests/unit/auth-endpoints.test.ts`.
- **Write-only.** Forgot and Reset post a form and load nothing on open, so they join `login` and
  the OTP routes in `WRITE_ONLY_SOURCES`: their loading, empty and error states are `N/A`.
  `auth/invite` is a read and is **not** write-only — it still owes all three states.
- **Screen.** `InviteAcceptance` now shows the shared `Loading` while the invite is read, an
  `ErrorState` with retry when it cannot be read at all (previously folded into "invalid"), and the
  "invalid or expired invite" message as the `EmptyState` of that read. Request and response logic
  are unchanged. Phone-width (390px) component tests for all three cover loading, success and
  failure (`app/tests/component/auth-recovery-pages.test.tsx`).
- **Unchanged.** The `CONTENT_ONLY` guard and the R-7 ladder rule.

Effect: the three screens reach `PRODUCTION_READY` (22 of 22 Section 7 pages); no other entry
changes rung, status, data backing, load state or flags.

To reverse: drop the three rows from `AUTH_ENDPOINT_CALLS` and the two labels from
`AUTH_WRITE_ONLY_SOURCES`, then rerun `npm run registry`.

## Customer passkey/PIN signing and staff on-behalf signing (owner request 2026-12-05)

The owner asked to keep the OTP exactly as planned and add other ways to give the customer's
signature. What was added, and the choices made:

- **The OTP is untouched.** Same routes, same binding (DEF-004), same 503 with no provider. The
  only edit on that path clears the three on-behalf columns when a customer's own code restamps
  a signature, so the new CHECK holds.
- **Passkey and PIN are for the signed-in customer only.** The public approval link stays
  OTP-only: it identifies an estimate, not a person, so a PIN there could be guessed by whoever
  holds the link, and a passkey there needs a credential-to-customer binding and a change to the
  link's single-consume sign step. Left for a later change if the owner wants it.
- **PIN sign-in is device-bound.** A 4–6 digit PIN alone is not a sign-in secret for a phone
  number anyone can type. PIN sign-in needs a device token issued only to a device that has
  just answered a texted code (sign-up with a PIN, setting the PIN, or trusting a device). One
  code per new device, then the PIN. Passkey sign-in needs nothing extra.
- **Setting or changing a PIN needs a fresh code**, so a stolen session cannot plant a PIN and
  sign with it. At sign-up the code just verified is that proof. Changing the PIN revokes every
  trusted device.
- **Sign-up can open the session.** `/public/customers/verify-otp` accepts optional `signIn`
  and `pin`. Without them the answer is `{ verified: true }` as before; with either, the
  verified code (the proof `/auth/verify-otp` accepts for sign-in) opens the session in the same
  answer. Enrolling a passkey from it still takes a fresh code (below).
- **Staff on-behalf is a new RBAC module, `signonbehalf`, letter `c`**, held by owner, manager and
  advisor. The grant alphabet is fixed at six letters, so `estimates:sign_on_behalf` could not
  be a letter, and `estimates:e` is held by roles the owner did not name. The note (10–500
  characters, trimmed) is required and is the audit row's reason. It never sets the shop's
  approval, and the different-approver rule on `/approve` is unchanged. "Passing" the customer
  approval is this same recorded action; there is no silent skip.
- **Alternatives refuse a signed estimate (409)**, unlike the OTP path, which restamps. A
  signature that stands is not overwritten by another channel.

Security review follow-up (same day):

- **A customer's passkey enrolment needs a fresh code.** A customer passkey signs estimates, so
  adding one is a credential change like setting a PIN. `/auth/biometric/enrol/verify` takes
  `otpChallengeId` and `otpCode` from `/auth/customer/pin/request-otp` (the `customer_pin`
  purpose, reused rather than a new purpose and endpoint: both are "change how this account
  proves consent", bound to the same account and phone). Staff enrolment is unchanged.
- **Segregation of duties both ways.** `/approve` refuses the person who signed on the
  customer's behalf; `/sign-on-behalf` refuses the person who approved. On-behalf also refuses
  a `draft`, and its audit row records the `version` and `totalHalalas` signed.
- **PIN escalation.** `lock_count` counts locks since the PIN was set and is not cleared by a
  correct PIN, so the owner's next good PIN cannot buy a guesser three more locks. The third
  lock sets `reset_required`, revokes every device, and the PIN does nothing until set again
  with a code. Tries while locked never reach the hash; they are counted (`locked_attempts`) and
  audited. Trivial PINs (one digit repeated, plain ascending or descending runs) are refused
  when set, in the contract and again at the store.
- **A wrong PIN on `/sign-with-pin` is 422, not 401.** The session is valid; a 401 would make a
  client refresh or sign the customer out. The body now also carries `version`.
- **The estimate passkey challenge is looked up by user**, so another account presenting it
  neither finds nor spends it.
- **The on-behalf signer is a tenant-composite FK** to `users(org_id, id)`, as every other user
  reference since 0142.

Migration `0173_customer_signing_alternatives.sql`; routes in
`server/src/routes/estimate-signing.ts` and `server/src/auth/customer-pin*.ts`; contract in
`packages/contract/src/entities/customer-signature.ts`; API for the app in
`docs/gov-access/otp-alternatives-api.md`.
