# Lane 11 — Business-domain review (functional completeness, traced vertically)

Reviewer: lane11 · Date: 2026-11-14 · Tree: `feature/port-16-boards` @ `1f32e00705` plus the uncommitted working tree.
No finding below lives only in uncommitted work unless it says so; the files cited for this lane (routes, rules, accounting, screens named) are unmodified in `git status` except `server/src/routes/system-status.ts`, which this lane did not rely on.

---

## 1. Verdict

The workshop spine is real and well built: check-in → inspection → estimate → customer signature (staff side and public link, OTP-backed, version-bound) → staff approval → repair → QC (with technician independence) → delivery → invoice → payment → close is enforced server-side by one stage machine plus per-garage gates, and the app calls every step. Invoicing, VAT arithmetic and the ZATCA document pipeline are careful and correct up to the Fatoora port. The ledger now posts from invoices, payments, credit/debit notes, goods receipts, supplier bills, stock movements, payroll, expenses, insurance claims and opening balances, every entry balanced through one writer.

What breaks the "end to end" claim is at the seams between modules, not inside them: **parts billed on an invoice never leave stock, and parts issued to a job are never billed**; **PO-received stock gets no unit cost, so its consumption never reaches cost of sales**; **card/transfer receipts sit in 1900 Outstanding Receipts forever** because bank statements can neither be imported nor post on match; **there is no manual journal entry, no period lock and no payroll payout**; **insurance settlements pile up in 2150 while the customer's invoice stays unpaid**; and several finished APIs have no screen (debit notes, opening balances, ZATCA onboarding, staff card checkout). HR payroll has no Saudi specifics (no GOSI computation, WPS, end-of-service). Loans are seed-only. SaaS billing does not exist. My judgement: the workshop module is close to MVP-complete; finance is a sound core with four ledger holes that would make a real garage's books wrong within the first month; procurement, HR, insurance/loans and platform billing are partial.

---

## 2. Scoreboard

| Measure | Value | Source |
|---|---|---|
| Bespoke server routes (`app.<verb>('…')`) | **631** | `node audit-2026-11-14/_work/lane11/routes-vs-app.mjs` |
| …not referenced by the app by the script's heuristic | 75 | same; **heuristic has false negatives** (it missed `${root}/ai/...` style URLs) — each item below was re-checked by hand with `grep` |
| …confirmed by hand to have **no app caller** (business routes only) | debit notes (8 routes), opening balances (2), ZATCA onboarding (5) + `chain/verify` + `submissions/drain`, staff card checkout/confirm/card-refund/gateway lists (5), RBAC-matrix admin writes (3), 2FA/SSO/biometric enrol (13), maintenance templates + vehicle-type + remind (5), `POST /pdpl/consent-records`, `POST /notifications/events` | `grep -rln "<path>" app/src/{data,screens,components,providers}` → 0 for each (output in §9) |
| Route files in `server/src/routes` | 130 | `ls server/src/routes/*.ts \| wc -l` |
| Generic collections in registry | 137 | `grep -n "key: '" server/src/registry*.ts \| wc -l` |
| Business rules in `BUSINESS_RULES.json` | 128 (27 guards, 3 calculations, 17 constants) generated 2026-11-07 | `project-control/BUSINESS_RULES.json` totals |
| Contract rules with **zero server callers** (selected) | `checkReceipt`, `checkApprovalCeiling` (wrapped by `requireApproval`), `buildRepaymentPlan`/`amortisedInstalmentHalalas` (seed only), all of `labour.ts` (10 functions), `netCommissionHalalas`, `toolLoanStanding` | per-symbol `grep -rln "\b<fn>\b" server/src` loop (§9) |
| Ledger posting call sites | 17 (`postJournalEntry` ×11, `postOnce` ×6) | `grep -rn "postJournalEntry(\|postOnce(" server/src` |
| Registry ladder for my domains (non-reference) | workshop 39/44 data-backed, accounting 23/23, parts 10/10, crm 17/17, hr 1/1, procurement 1/1, portals 14/17 | node over `MASTER_REGISTRY.json.entries` (§9) |

---

## 3. What is done and working (VERIFIED from code)

### 3.1 Workshop core
- **Stage machine** `checkin→inspection→estimate→repair→qc→delivery→invoiced→closed` with the two back-edges, enforced in `POST /jobs/:id/transition` (`server/src/routes/workshop.ts:54-182`) via `checkStageTransition` (`packages/contract/src/rules/workshop.ts:12`).
- **Per-garage gates**, on by default, judged from records (`server/src/routes/stage-gates.ts:113-207`, `rules/workshop.ts:271-333`): findings reviewed before estimate; approved **and customer-signed** estimate and no open estimate before repair; no live timer, no open hold, every approved line done before QC; latest QC result `pass` before delivery / `return` before back to repair; issued invoice before `invoiced`; paid in full + delivery sign-off before `closed`.
- **Check-in policy** (photo, condition log, late arrival needs `jobcards:a`) at `workshop.ts:137-146`.
- **QC independence**: assigned tech resolved to user id and audit-trail SOD (`workshop.ts:107-124`); passing QC and closing by hand require `jobcards:a`, close restricted to owner/manager/advisor (`rules/workshop.ts:417`).
- **Automatic moves** run under a system principal so SOD is not poisoned (`stage-gates.ts:328-355`).
- **Appointment → job card** once per booking, data copied from the appointment (`workshop.ts:304-…`); app calls it (`app/src/data/repository/apis-vehicle.ts:223`). Bay double-booking refused by `checkBayFree` on appointment write and series (`server/src/writers.ts:531`, `routes/appointment-series.ts:279`).
- **Customer approval**: public link token stored as SHA-256, bound to estimate version (`services/approval-link-service.ts:6-12,273-279`); OTP verify then sign; sign writes evidence row (signature shape, IP, UA, challenge id, accepted lines) in the same transaction, refuses expired/approved/rejected estimates, retires de-selected lines into `declined_jobs` and re-prices (`routes/public-approval.ts:456-640`). Staff approval separately enforces freshness, SAR ceiling and approver ≠ submitter (`routes/estimates.ts:244-300`).
- **Estimate → invoice** once (partial unique index + route check), lines copied from DB, totals recomputed and compared, job must be at delivery (`routes/invoices.ts:481-560`, `assertJobInvoiceable` at `:1821-1833`).
- **Technician side**: job timer start/pause/resume/stop with pause approval (`routes/job-timer.ts`), work lines done/undone, assignment offer/accept/reject with reason (`routes/job-assignment.ts`, `rules/workshop.ts:47`), part requests with approver roles from org decision D-096 and issue through the stock ledger (`routes/part-requests.ts:276-389`).
- **Delivery sign-off, gate pass** with payment rule D-221 and on-account release for fleet/insurer within credit limit (`rules/workshop.ts:354-396`, `routes/gate-pass.ts`).

### 3.2 Billing and ZATCA
- **Arithmetic** (`packages/contract/src/rules/money.ts:85-104`): line = qty in thousandths × unit price (BigInt), subtotal rounded half-up **once**; discount clamped to [0, subtotal]; VAT = half-up(net × 1500 / 10 000); total = net + VAT. Correct for 15 % standard rate, discount before tax. Credit notes reverse proportional shares of the stored figures (`money.ts:108-190`).
- **Single-rate guard**: a line tax other than 15 % percent is refused rather than mis-totalled (`server/src/accounting/taxes.ts:76-95`).
- **Issue** (`routes/invoices.ts:678-905`): 409 on re-issue, lifecycle check, issuer ceiling, seller VAT frozen onto the row, org-wide locked chain head (ICV + PIH), one clock read for `issued_at` and QR tag 3. Without an active EGS unit: Phase-1 5-tag TLV QR + v1 hash. With one: UBL 2.1 + XAdES signature, standard → `pending_clearance` (posts at clearance), simplified → reported in background.
- **UBL** reconciles to stored header and carries any line-rounding difference as a "Rounding adjustment" allowance/charge, refusing a document whose lines differ by more than ½ halala per line (`server/src/zatca/ubl.ts:10-27,196-240`).
- **Immutability**: app refuses PATCH on an issued invoice (`invoices.ts:387-389`); DB trigger freezes hash/ICV/scheme and, once signed, XML/UUID/profile/QR (`server/drizzle/0047_zatca_phase2.sql:192-220`).
- **Credit notes and debit notes** server-side complete (issue, cancel, refund, debit-note payment, credit against debit) with cumulative per-invoice ceilings (`invoices.ts:1073-1100`, `routes/debit-notes.ts`). VAT return nets credit notes at their own tax point and adds debit notes (`routes/finance-reports.ts:326-461`).
- **Fatoora boundary**: modes off/mock/sandbox/simulation/production; `off` default; unconfigured → 503 (`docs/gov-access/zatca-tax-mode.md` §1, `zatca/fatoora.ts`). Stops at our client as required.

### 3.3 Payments
- `POST /invoices/:id/payments` and `POST /receipts` require `Idempotency-Key`, refuse impersonation, go through one `settleInvoice`, post through `recordAccountPayment` (Dr liquidity per tender's payment-method line / Cr the receivable the invoice debited) and match against the invoice's receivable line, then sync payment state (`invoices.ts:943-1071,1991-2025`; `accounting/account-payments.ts:90-157`). `checkPayment`/`checkRefund` called.
- Moyasar card checkout: gateway row first, webhook HMAC-verified, capture re-read from gateway, single locked transition (`routes/payments.ts:1-25`, `integrations/payments.ts:212-356`). Card refund three-step ledger.
- Accounting payment wizard + cancel (`routes/accounting-payments.ts:266,295`), Odoo-style oldest-first matching (`rules/matching.ts`, migration 0153).
- Daily close: server-computed expected by tender, open/close, variance needs note (`routes/daily-close.ts:1-21`); screen `app/src/screens/finance/DailyClose.tsx` uses `apis-daily-close.ts`.
- AP ageing (`rules/payables.ts apAgingBucket`), `GET /accounting/payables/summary`.

### 3.4 Accounting — posting rules read from code (debit / credit)

| Event | Code | Dr | Cr | Correct? |
|---|---|---|---|---|
| Invoice issued | `invoices.ts:859-890`, `document-postings.ts:71-151` | receivable (partner's, by kind) = total; `discountAllowed` = discount | income per line (labour/parts role or line account) = gross line amounts; tax account(s) = VAT | **Yes** (gross income + contra discount = net). **No COGS** — see D-02. |
| Standard invoice cleared / debit note issued | `zatca/service.ts:78-110,573` | receivable | income + VAT | Yes |
| Credit note issued | `credit-effects.ts:105,253` | income, tax (refund account if set) | receivable; discount | Yes (mirror on `out_refund`) |
| Customer payment / receipt | `account-payments.ts:125-150` | cash journal account, or **1900 Outstanding Receipts** for card/transfer | receivable | Yes at posting; **1900 never clears** (D-03) |
| Goods receipt vs PO | `procurement.ts:857-888` | `inventory` (stocked value), `expense` (unstocked value) | partner payable (AP 2000) | Acceptable policy (documented); uses AP not 2400 GRNB (D-09) |
| Supplier bill posted | `payables.ts:447-490` | bill's expense account for net − accrual cleared; `inputVat` | payable for VAT + uncleared net | Yes; amount-level match against received value |
| Supplier bill paid / voided | `payables.ts:507+, 777+` | AP / mirror | cash / mirror | Yes |
| Stock movement | `accounting/stock-posting.ts:70-122`, `rules/inventory.ts:194-258` | in: 1200 / out: 5000 / return: 1200 / damage, adjust_down: 6000 / adjust: 1200 | in: **2000 AP** / out: 1200 / return: 5000 / damage, adjust_down: 1200 / adjust: 6000 | out/return/damage/adjust correct; **manual `in` credits AP with no supplier** (D-08); **literal codes** (D-10) |
| Payroll run posted | `payroll.ts:136-149` | 6100 = gross + allowances | 2200 = net; 2210 = deductions | Correct for what it covers; no employer GOSI, no payout (D-06) |
| Expense approved / paid | `expenses.ts:152,197` | 6000 / 2000 | 2000 / 1000 | Yes, but no input-VAT split (documented) |
| Insurance claim approved / settled | `insurance-claims.ts:334-350,419-434` | 1150 / 1000 | 2150 / 1150 | Balanced but **2150 never released** (D-05, documented gap) |
| Opening balances | `opening-balances.ts:214` | per line | per line | Yes; one per tenant |

Every posting passes `checkJournalBalanced` (≥2 non-zero lines, Σdr = Σcr) before writing; entry is draft while lines are written then posted; account balances move by natural side (`accounting/posting.ts:131-390`). Archived accounts and group headings refused. Statements, general ledger and trial-balance-by-period read `journal_lines` (`routes/finance-statements.ts:1-33`, `routes/ledger-reports.ts:70,204`). Budgets CRUD + transition exist (`routes/budgets.ts`). Saudi garage chart template of 41 accounts incl. 3100 Retained Earnings, 1900/2900 outstanding, 2400 GRNB (`accounting/templates/sa-garage.ts:76-116`).

**Documents that do not post** (VERIFIED): parts-network order received (`writers.ts` `partsNetworkOrders` only sets timestamps); bank-statement match (`routes/bank.ts:10-21`, by design); commission accrual (no GL line — INFERRED from `commissions.ts` having no `postOnce`/`postJournalEntry`, grep in §9); payroll payout (no route); insurance settlement application (no route); loan contracts/repayments (no writer at all); daily close variance (no posting found — `grep postOnce routes/daily-close.ts` empty).

### 3.5 Inventory
- On-hand changes only through `bookMovement` (row lock FOR UPDATE, SOD "Issue stock"/"Adjust stock count", `checkMovement`, branch shelf split, ledger row(s), stock posting, audit) — `routes/inventory.ts:388-590`. Idempotency-Key mandatory on movements.
- **Reservation** `POST/DELETE /inventory/:id/reservation` under the same row lock, `reserved + qty ≤ onHand` (`inventory.ts:157-197`, `rules/inventory.ts:73-86`); consumption of unreserved stock bounded by `onHand − reserved`.
- Transfers write paired rows and move branch shelves; cross-branch stock view (`inventory.ts:206-249`).
- Moving-average cost on stated-cost inbound movements (`rules/inventory.ts:162-174`, `inventory.ts:483-490`). Reorder evaluate/status (`routes/reorder.ts`). Predictive margin pricing (`routes/predictive.ts`).

### 3.6 Procurement
Requisition create/submit/approve/reject (raiser ≠ approver), PO create/approve (draft only, ceiling, raiser ≠ approver), receive with mandatory idempotency, per-line over-receipt check and over-receipt only with `procurement:a`, status follows lines, receipt posts (`routes/procurement.ts:112-928`). Supplier bill post with three checks of SOD (recorder, last editor, audit-trail editors) and an amount-level match to received-not-billed value (`payables.ts:383-431`). PO document screen `app/src/screens/accounting/PurchaseOrderDetail.tsx`.

### 3.7 Platform
Self sign-up creates org (`plan: 'starter'`), main branch, owner (`server/src/auth/service.ts:1124-1150`); chart provisioned lazily on first posting (`accounting/chart.ts:80`). Business registration with platform verification states (`routes/registration.ts`, screen `screens/admin/BusinessRegistration.tsx`). Approvals inbox, audit log, feature flags, platform console (suspend/activate, impersonation) exist as routes.

### 3.8 AI
`/ai/recommend/*` and `/ai/predict/*` are deterministic/statistical from tenant data; a real model (Anthropic SDK, `server/src/ai/model-client.ts:56`, wired at `app.ts:816`) is called only by assistant threads, `/ai/explain` and damage assessments, and refuses with 503 when no key. The app calls all of them (`app/src/data/repository/ai.ts:322-407`).

---

## 4. Incomplete, missing or unproven — module by module

Completion = workflow steps working end to end through screen → route → table ÷ total steps in the stated workflow. Steps counted from the requirement cited.

### M1 Workshop core — **≈ 13/15 (≈ 85 %)**
Workflow (`docs/STATE_MACHINES.md` §2; `IDEA.md`): book · arrive · open job card · check-in walkaround · inspection findings + supervisor check · estimate · send link / OTP · customer sign · staff approve · assign + accept · timers + work lines · part request/issue · QC · delivery sign-off + gate pass · invoice/close. All wired except:
- **Parts on the job are disconnected from stock and from the bill** (D-01, D-02): estimate/invoice part lines create no movement and no reservation; a part request issued mid-repair creates an `out` movement but adds no line to any estimate or invoice (`routes/part-requests.ts:334-389` — "No prices"). Reservations are a bare per-part counter with no job/line link and no idempotency key (`inventory.ts:157-178`), and nothing in the workflow creates one.
- **Control tracker (B1) still fabricates** (D-04): `app/src/screens/workshop/ControlTracker.tsx:60-73` hard-codes `BAY_DATA` (six bays with plates and names) and `APPROVAL_QUEUE`; `:84-86` adds `+1` to active jobs and to technicians on floor.
- **Labour economics (v5.0 WS1)**: `packages/contract/src/rules/labour.ts` — 10 functions, zero server and zero app callers (grep §9); `docs/SALIS_V5_HANDOFF.md:50` agrees: "no database tables, no API, no UI".
- Job cards, inspection findings and **delivery sign-offs are soft-deletable** through the generic router by owner/manager at any stage, with no `beforeDelete` guard and no restore route (D-07).
- Bays, tools, calibration: collections and `routes/workshop-tools.ts` exist; `toolLoanStanding` has no server caller (sampled only; NOT VERIFIED end to end).
Most important missing piece: **link parts to the job — reserve on approval, consume on issue, bill what was issued**.

### M2 Billing and ZATCA — **≈ 9/12 (75 %)**
Steps: draft · lines/tax · discount · issue/number · QR/hash/chain · UBL/sign · clearance/reporting · credit note · debit note · immutability · VAT return · onboarding. Missing end to end:
- **ZATCA onboarding has no screen**: `POST /zatca/onboarding/{csr,compliance-csid,compliance-checks,production-csid,revoke}` have no app caller; `ZATCASettings.tsx:47-53` says it deliberately omits them. A garage cannot move to Phase 2 without an API client.
- **Debit notes have no screen** (8 routes, 0 app callers).
- **Zero-rated / exempt / out-of-scope lines refused** (`taxes.ts:90-95`) — export parts, exempt services impossible. Documented as a limit.
- Deployment default `ZATCA_MODE=off` → Phase-1 QR only; nothing cleared or reported anywhere (`zatca-tax-mode.md` "nothing decided"). External (D).
Arithmetic: matches the stated rules exactly; the one deviation from `MASTER_BUSINESS_RULES.md` ("rounding applied once at the total") is that code rounds at subtotal and again at VAT — correct practice, stale doc (R-03).

### M3 Payments — **≈ 6/9 (67 %)**
Steps: record · methods · partial · refund (counter) · refund (card) · online checkout · matching · ageing · bank clearing. Missing:
- **Card/transfer money never reaches the bank account** (D-03).
- **Online payment works nowhere in the UI**: staff `POST /invoices/:id/checkout`, confirm, card-refund, gateway lists — 0 app callers; the customer app's `POST /customer-app/invoices/:id/pay-online` goes through `gov/ports/online-payment.ts:53-55`, which **always throws** `GovAccessNotConfigured` — it does not use the live Moyasar adapter the staff route uses (D-11).
- AR ageing: invoice summary and payables summary exist; a receivables ageing route was not found by name (NOT VERIFIED — `grep -rn "aging\|ageing" server/src/routes` not exhaustively traced).

### M4 Accounting — **≈ 12/18 (67 %)**
Steps (F1-01…F1-09 + brief): COA/types · journals · JE balance · auto-posting (12 sources) · opening balances · trial balance · P&L · balance sheet · cash flow · GL · VAT return · budgets · bank reconciliation · daily close · period lock · manual JE · payroll payout · multi-branch. Missing:
- **No manual journal entry**: `accounting/journal-entries` is read-only (`opening-balances.ts:16-21`; not in `WRITERS`), yet `app/src/screens/accounting/JournalEntryFormModal.tsx:65-72` calls `useCreate`/`useUpdate`/`useDelete` on it — a screen whose endpoint does not exist (D-12). No accruals, depreciation (6900 exists, nothing posts to it), corrections or year-end close.
- **No period locking**: `fiscal_lock_date` column exists (`db/schema.ts:2943`), "unused until F2-07" (`drizzle/0149…sql:26`); `postJournalEntry` never reads it (D-13). Back-dated postings into a filed VAT period are possible (supplier bill uses `billDate`, payment uses `paidOn`).
- **Bank reconciliation not operable**: no route inserts `bank_statements` (grep §9); match posts nothing (D-03).
- **Opening balances: API only** (B8 still open — 0 app callers).
- **VAT return is computed from documents, not the ledger** (`finance-reports.ts:337-461`); the ledger's tax lines and `taxGrids` are not read by any report (grep §9). Values should agree; nothing checks that they do.
- Trial balance `/accounting/reports/trial-balance` sums the running `chart_of_accounts.balance_halalas`, not lines, has no as-of date (`finance-reports.ts:480-498`), and its comment explains imbalance by "no period-close entries", which is not how a TB works (R-05).
Most important missing piece: **manual/adjusting journal entry with period lock** — without it no accountant can close a month.

### M5 Inventory and parts — **≈ 6/10 (60 %)**
Steps: master · per-branch stock · movements · reservations · reorder · valuation · stocktake · transfers · pricing · link to jobs/invoices. Missing: no stocktake/count workflow (only `adjust`/`adjust_down` movements — `grep -rli stocktake server/src` none); valuation broken for PO stock (D-02); jobs link absent (M1). Double reservation: see §8.

### M6 Procurement — **≈ 6/10 (60 %)**
Steps: requisition · RFQ/quotes · PO · approve · receive (incl. over-receipt) · bill · three-way match · pay · supplier portal · parts network. Missing:
- **No RFQ** on the procurement side (`grep rfq|quotation routes/procurement.ts` none); quotes exist only in the parts network.
- **Parts-network order does not become a PO, stock or a payable**: accept creates `parts_network_orders` (`routes/parts-network.ts:1-31`); `received` only stamps `receivedAt` (`writers.ts` partsNetworkOrders). GP-MVP-03 garage→supplier therefore ends without stock or AP.
- Three-way match is at **amount level per PO**, not per line/qty/price; a bill billing less than received leaves a residual accrual (documented, `CHART_OF_ACCOUNTS_MAPPING.md:112`).
- Supplier "portal" is a `supplier` role inside the garage's own tenant (`rbac.ts:250` `network: supplier 'vce'`) — a real supplier serving many garages needs an account in each (INFERRED from tenancy model).

### M7 Customers, vehicles, CRM — **≈ 8/10 (sampled)**
Customer/vehicle CRUD, vehicle parties, documents + expiry sweep (`routes/document-expiry.ts`), fleets + contracts with `checkContractUsable` enforced on invoicing (`invoices.ts:531`), loyalty, referrals, segments, campaigns via Unifonic transport (`integrations/messaging.ts`), reviews, call-centre follow-ups, PDPL consent register and requests. `POST /pdpl/consent-records` and `POST /crm/customer-segments/preview` have no app caller. Call centre has one GET route (`routes/call-center.ts`). Sampled, not traced line by line.

### M8 Insurance, loans, warranty — **insurance ≈ 6/8, loans 0/4, warranty sampled**
- Insurance: policies, incidents, parties, claims submit/approve/reject/pay, authorizations, supplements, repair cases with consent OTP and sign-off (`routes/insurance-claims.ts`, `insurance-incidents.ts`, `repair-cases.ts`). **Settlement is never applied to the repair invoice** (D-05): the insurer's money lands in cash, 2150 accumulates, and the customer's invoice stays unpaid, so the `paidAndSignedOff` gate demands the customer pay too.
- **Loans: read-only, seed-only.** `loanContracts`/`loanRepayments` have no writer; `buildRepaymentPlan` is called only by `server/scripts/seed.ts` (grep §9). The registry comment "amortised by the server at origination" (`registry.ts:2122-2124`) describes no route (R-06).
- Part warranties and claims routes exist (`routes/part-warranties.ts`); not traced.

### M9 HR and payroll — **≈ 5/10**
Present: employees, time clock with policy/lateness/overtime and manager correction, schedules with `checkShiftFree`, leave approve/reject, timesheets, payroll run post, performance reviews, commissions accrual, technician KPIs/leaderboard. Absent (VERIFIED by `grep -rni "gosi|wps|end.of.service|eosb|gratuity|mudad"` → only a chart label and a comment):
- **GOSI**: no contribution computation (employee 9 %/10 %, employer 9 %+2 % SANED+2 % hazards are not modelled); payroll lines are typed in by hand (`payroll.ts:63-75` sums stored lines).
- **WPS / Mudad** salary file: none.
- **End-of-service benefit** accrual: none.
- **Payroll payout**: none (status stops at `posted`; 2200 accumulates — `payroll.ts:125-127`).
- **Leave overlap and balance**: not enforced (no overlap check in `routes/leave.ts`, writers or migrations — grep §9). Commission never flows into payroll (`netCommissionHalalas` has no caller).

### M10 Portals and outward surfaces
| Surface | End to end against API? | Evidence |
|---|---|---|
| Public estimate approval link | **Yes** | `screens/public/EstimateApproval.tsx` → `apis-core.ts:741` → `public-approval.ts` |
| Customer portal / app (vehicles, booking, reminders, messages, reviews, work, approval link, notifications, privacy) | Yes, except **pay online (always 503)** | `routes/portal.ts`, `customer-work.ts:247-295` |
| Technician portal (jobs, timers, work lines, part requests, assignment answer) | Yes | `routes/job-timer.ts`, `part-requests.ts`, `job-assignment.ts` |
| Supplier portal | Partial — overview + parts-network quoting inside the garage tenant | `portal.ts:1034`, `parts-network.ts` |
| Kiosk | Creates an appointment with whatever staff session the device holds — no kiosk identity | `screens/portals/KioskCheckIn.tsx:141` |
| Waiting room display | Yes (token display) | `routes/public-waiting-room.ts`, `workshop-floor.ts:680-734` |
| Public website booking | **No** — public site only posts a lead to one configured org | `routes/public.ts:1-60` |

### M11 Platform — **≈ 5/9**
- **WorkshopSetup `/onboarding` is still static** (`app/src/screens/auth/Onboarding.tsx:113` only navigates; `:231` tells the user nothing was stored). Blocked because the wizard collects workshop/branch/hours/review while `registrationSubmit` is `.strict()` and needs representative identity, authorization, legal entity type, VAT flag, national address, activities, licences (`NET-NEW-SCREENS-DECISION.md:47-75`, `DESIGN-PORT-PLAN.md:239-244`). A human decision is owed; meanwhile **branches, bays and hours set up through the wizard are lost**.
- **SaaS billing absent**: `plans` holds only `limits` JSON, no price (`db/schema.ts:131-146`); **`checkLimit` has no caller** (grep §9) so plan limits are not enforced; tenants can file `subscription_requests` but **the review route the comment names, `POST /platform/subscription-requests/:id/review`, does not exist** (`routes/subscription.ts:26` vs grep §9). A garage signs up free on `starter` and is never billed.
- RBAC matrix admin writes (`POST /admin/rbac-matrix`, `/bulk`) and SSO/2FA/biometric enrolment have no screen; `D-RolesPermissions` is `CONTENT_ONLY` in the registry.
- Approvals engine, audit log, feature flags, notifications: routes exist (sampled).

### M12 Reporting, BI and AI
Finance statements, TB by period, GL, VAT return, invoice summary, procurement/workshop/HR/CRM/BI reports are SQL over tenant tables (sampled: `finance-reports.ts`, `finance-statements.ts`, `ledger-reports.ts`). AI recommenders/predictors are deterministic; a real model is used for assistant, explain and damage assessment only, keyed by `ANTHROPIC_API_KEY` (§3.8). The 4 BLOCKED admin AI screens (ML fraud, neural prediction, voice ×2) are presentational/external. BI reports not traced line by line (NOT VERIFIED beyond sampling).

---

## 5. Defects and risks

| ID | Sev | Finding | Evidence | Tag | Suggested fix |
|---|---|---|---|---|---|
| D-01 | HIGH | Parts sold on an invoice never leave stock; parts issued on a part request are never billed. Stock and revenue both drift on every repair. | `invoices.ts` issue (`:678-905`) writes no movement; `part-requests.ts:29` "No prices", `:351-356` books `out` only | VERIFIED | Reserve on estimate approval, consume from reservation on issue, and require every issued part to sit on an approved estimate/supplement line before invoicing |
| D-02 | CRITICAL (money wrong) | PO goods receipt updates `parts.on_hand` directly and never sets `cost_halalas`; later `out` movements of that stock post nothing (`no_cost`) or post at a stale cost. Inventory 1200 is debited at receipt and not credited at consumption → balance sheet overstates stock, P&L understates cost of sales. | `procurement.ts:781-802` (no cost update, bypasses `bookMovement`); `stock-posting.ts:93-99`; `inventory.ts:483-490,560` | VERIFIED | Route receipts through `bookMovement` with `unitCostHalalas = line.unitPriceHalalas` (or apply `nextMovingAverageCost` in the receive route) |
| D-03 | HIGH | Card/transfer receipts post Dr 1900 Outstanding Receipts; nothing ever clears 1900 to bank: bank statements cannot be imported (no insert route) and a match posts nothing. Bank balance never shows card takings; 1900 grows forever. `bank.ts` comment ("Dr 1000 / Cr 1100 whatever the method") is stale since F1-07. | `account-payments.ts:133-139`; `payment-methods.ts:97-98`; `bank.ts:10-21`; `grep insert(bankStatements)` → none | VERIFIED | Statement import route; on match, post Dr bank / Cr 1900 (Odoo's behaviour) |
| D-04 | HIGH | Control Tracker shows fabricated bays, approvals and `+1` counts (B1 open). | `ControlTracker.tsx:60-73,84-87` | VERIFIED | Read `serviceBays`, estimates awaiting signature; drop the `+1`s |
| D-05 | HIGH | Insurance settlement is never applied to the repair invoice: 2150 accumulates, the invoice stays open, the close gate demands the customer pay a sum the insurer already paid. | `insurance-claims.ts:334-350,419-434`; `CHART_OF_ACCOUNTS_MAPPING.md:62,108` (documented gap) | VERIFIED (documented) | Link claim → invoice; settlement posts Dr 2150 / Cr receivable and records a payment on the invoice |
| D-06 | HIGH | Payroll has no Saudi specifics and no payout: lines are typed totals; no GOSI computation, no employer contribution expense, no WPS/Mudad file, no EOSB accrual; 2200 never cleared. | `payroll.ts:63-75,125-127`; grep for gosi/wps/eosb → comment only | VERIFIED | Payroll calculation from contracts; GOSI rules; payout transition Dr 2200/2210 Cr bank; EOSB monthly accrual |
| D-07 | HIGH | Job cards, inspection findings and delivery sign-offs can be soft-deleted by owner/manager at any stage (incl. invoiced/closed) with no guard and no restore route; deleting a sign-off removes delivery evidence from every view. | `collections.ts:540-567` (generic delete, `beforeDelete` optional); only payroll/coa/partner/payment/tax writers define `beforeDelete` (grep §9); `rbac.ts:205` jobcards `owner vcedax, manager vcedax` | VERIFIED | `deletable: false` on jobs/deliverySignoffs/inspectionFindings, or a `beforeDelete` refusing past `checkin`; add restore |
| D-08 | MEDIUM | A manual `in` movement credits 2000 Accounts Payable with no supplier/partner and no bill — an unattributable liability nobody can pay or reconcile. | `rules/inventory.ts:218-222`; `stock-posting.ts:110-114` (no partner) | VERIFIED | Post manual receipts to 2400 GRNB or require a supplier |
| D-09 | MEDIUM | Goods receipt accrues to AP, not 2400 Goods Received Not Billed which the template carries; AP mixes bills with accruals (the AP screen already has to report "bills outstanding" instead of the 2000 balance). | `procurement.ts:876-886`; `sa-garage.ts:98`; mapping doc :112 | VERIFIED | Use GRNB for receipts; clear it on bill |
| D-10 | MEDIUM | Stock postings use literal codes 1200/2000/5000/6000 while every other posting resolves roles; an org that changes its default inventory/payable account will have receipts and consumption on different accounts. Also contradicts F1-03's "no account code literal" rule. | `rules/inventory.ts:131-140`; `posting.ts:77-86` | VERIFIED | Map to roles `inventory`, `payable`, `costOfSales`, `expense` |
| D-11 | HIGH | Two inconsistent card-payment paths: staff `/invoices/:id/checkout` uses the live Moyasar adapter in `integrations/payments.ts` (outside `gov/` — conflicts with the briefing's boundary rule) and has no screen; the customer app's pay-online uses `gov/ports/online-payment.ts`, which always refuses. No UI can take a card payment. | `payments.ts:326`; `customer-work.ts:278-292`; `online-payment.ts:53-55`; app grep 0 | VERIFIED | One port, one adapter; wire the customer app to it; screen for staff checkout |
| D-12 | HIGH | Manual journal entry: screen exists and calls create/update/delete; server collection is read-only. Accountants cannot post adjustments, depreciation, accruals or corrections. | `JournalEntryFormModal.tsx:14,65-72,108`; `registry.ts:1394`; not in `WRITERS` | VERIFIED | Bespoke balanced-entry route through `postJournalEntry`, with reversal |
| D-13 | HIGH | No period/fiscal lock: `fiscal_lock_date` never read; back-dated documents can post into a VAT period already filed. | `schema.ts:2943`; `0149…sql:26`; `posting.ts` has no date check | VERIFIED | Refuse `entryDate ≤ lock` in `postJournalEntry`; settings screen |
| D-14 | MEDIUM | Reservation endpoint has no idempotency key and no job link — a retried request reserves twice; reservations are never consumed by part-request issue (issued as unreserved `out`). | `inventory.ts:157-178`; `part-requests.ts:351-356` | VERIFIED | Reservation rows per job line, keyed |
| D-15 | MEDIUM | Plan limits not enforced (`checkLimit` has no caller); no plan price; subscription requests can never be reviewed (named route absent). | `billing/plans.ts`; grep; `subscription.ts:26` | VERIFIED | Wire limits on user/branch creation; build review route |
| D-16 | MEDIUM | Leave requests: no overlap or balance check. | `routes/leave.ts`; grep | VERIFIED | Exclusion constraint + entitlement model |
| D-17 | MEDIUM | Parts-network order "received" neither stocks nor creates a payable. | `writers.ts` partsNetworkOrders status block | VERIFIED | Convert accepted quotation to PO, receive through procurement |
| D-18 | LOW | Zero-rated/exempt lines impossible. | `taxes.ts:90-95` | VERIFIED (documented) | Per-line rate totals |
| D-19 | LOW | DB immutability trigger covers chain/signature fields but not totals/customer of a v1 issued invoice; protection is app-level plus v1 hash detection. | `0047_zatca_phase2.sql:192-215` | VERIFIED | Extend trigger to money columns once `issued_at` set |
| D-20 | MEDIUM | Kiosk runs on a staff session (no device identity). | `KioskCheckIn.tsx:141` | INFERRED (no kiosk route) | Kiosk device principal |

---

## 6. Record versus code

| # | Record says | Code says |
|---|---|---|
| R-01 | `docs/MASTER_BUSINESS_RULES.md` marks payment ≤ balance, refund ≤ collected, JE balanced, VAT server-side, inventory invariants, over-receipt approval, expired-estimate, bay double-booking, invoice needs completed job card, PO ceiling as **planned** | All enforced: `checkPayment` (`invoices.ts`), `checkRefund`, `checkJournalBalanced` (`posting.ts:151`), `checkMovement`/`checkReservation` (`inventory.ts:170,416`), `checkReceive` (`procurement.ts:721-729`), `checkEstimateFresh` (`estimates.ts:260`), `checkBayFree` (`writers.ts:531`), `checkInvoiceable` (`invoices.ts:1833`), `requireApproval` on PO (`procurement.ts:615`). The doc is stale. |
| R-02 | Same doc: leave overlap "planned" | Still absent — accurate |
| R-03 | "Rounding is half-up at two decimals, applied once at the total" | Rounded at subtotal and at VAT (`money.ts:92,97`) — correct practice, wrong sentence |
| R-04 | `MASTER_SRS.md` SRS-FIN-1 "Partial — derived in InvoiceCreate client-side" | Server computes and stores totals on create/patch/issue (`invoices.ts:296,402,556`) — now Met |
| R-05 | `finance-reports.ts:465-471`: TB "legitimately stays false… no period-close entries" | A trial balance balances without closing entries; imbalance comes only from seed rows lacking lines (comment at `:523-528` admits seeded entries have no lines) |
| R-06 | `registry.ts:2122-2124` loans "amortised by the server at origination" | No origination route; `buildRepaymentPlan` only in `scripts/seed.ts` |
| R-07 | `routes/subscription.ts:26` "That review is `POST /platform/subscription-requests/:id/review`" | Route does not exist; also says "There is no plan catalogue" while `plans` (0096) exists |
| R-08 | `routes/bank.ts:12-14` "receipt's payment already debited 1000 whatever the method" | Since F1-07 card/transfer debit 1900 (`account-payments.ts:133`) |
| R-09 | `MASTER_REGISTRY.json` D-Daily-Close and D-Accounting-Config `IMPLEMENTED`, `MOCK_ONLY` | `DailyClose.tsx` uses `apis-daily-close.ts`; `DefaultAccountsConfig.tsx` uses `apis-accounting-settings.ts` — registry understates |
| R-10 | `VERIFIED_CLAIMS.md` approved fact "The customer signs the estimate before work starts" | True only while the garage leaves `workshop.gateCustomerApproval` on; a stored `false` disables it (`stage-gates.ts:65-77`). The claim needs "by default" |
| R-11 | `docs/STATE_MACHINES.md` §1 "Only the job card currently has an explicit transition table" | `assertTransition` lifecycles exist for invoice, estimate, purchaseOrder, supplierBill, payrollRun, insuranceClaim, jobStatus (`invoices.ts:691`, `procurement.ts:609,673`, `payables.ts:367`, `payroll.ts:84`, `insurance-claims.ts:312`) — doc §5 gap closed but not updated |
| R-12 | `NET-NEW-SCREENS-DECISION.md` cites the wizard as "Organization / Branch / Profile / Preferences / Complete" | Wizard now has Workshop / Branch and bays / Working days and hours / Review (`Onboarding.tsx:16-21`) — still saves nothing |
| R-13 | `payroll.ts:122` / chart label "Payroll Deductions Payable (GOSI)" | No GOSI exists anywhere else in code |

---

## 7. Status of previously listed open items (lane-relevant)

| Item | Status | Evidence |
|---|---|---|
| B1 Control Tracker real data | **Open** | `ControlTracker.tsx:60-73,84-87` |
| B8 Opening-balances screen | **Open** | `grep -rln "opening-balances" app/src/{data,screens,…}` → 0 |
| C2 Three journeys on staging with real data | **Not verifiable here** — no database/staging touched | NOT VERIFIED |
| C4 Owner sign-off on MVP scope | Not examined (governance) | NOT VERIFIED |
| D: ZATCA, Moyasar, Unifonic | Unchanged: ZATCA `off`; Moyasar adapter present but unreachable from UI (D-11); Unifonic adapter present | `zatca-tax-mode.md`; `integrations/payments.ts`, `messaging.ts` |
| WorkshopSetup blocked (DESIGN-PORT-PLAN §5) | **Still blocked**, reason unchanged (schema mismatch needs a human decision) | §4 M11 |
| Finance F1-01…F1-09 "accepted" | Code present for each package's posting/matching surface; but the ledger holes D-02, D-03, D-12, D-13 are outside those packages and remain | `project-control/finance/PROGRESS.md`; §5 |

---

## 8. Founding-problem checks (answered from code)

1. **Can a job card be lost?** Not silently destroyed — every write is audited and deletion is soft. But **yes, it can disappear from operation**: owner/manager may soft-delete any job card (or its delivery sign-off) at any stage, including invoiced/closed, and there is no restore route (D-07). Concurrent edits are version-checked (`stage-gates.ts:240`).
2. **Can a part be reserved twice?** Over-commitment is impossible: reservation and consumption run under `SELECT … FOR UPDATE` and `reserved + qty ≤ onHand`, consumption of unreserved stock ≤ `onHand − reserved` (`inventory.ts:169-176,399-424`; `rules/inventory.ts:59-85`). **But** the same job can reserve the same part twice (no job/line link, no idempotency key), reservations are not created by the workflow, and the counter is org-wide, not per branch shelf (D-14). The founding problem is only half solved.
3. **Is an approval provable at collection?** **Yes, largely.** The signature evidence row (OTP challenge id, signature shape/path or typed name, IP, UA, accepted line ids, estimate version binding) is written atomically with the estimate change (`public-approval.ts:525-538`, `approval-link-service.ts:273-279`); repair cannot start without an approved **and** signed estimate while the gate is on (`rules/workshop.ts:288-300`); the invoice copies the approved lines and refuses a total mismatch (`invoices.ts:554-559`). Caveats: the gate can be switched off per garage; work found mid-repair through a part request is not forced through a supplementary estimate (D-01).
4. **Is the VAT return produced from the ledger?** **No.** It is computed from documents — issued invoices by `issued_at`, issued credit/debit notes by their own tax point, posted supplier bills by `bill_date` (`finance-reports.ts:337-461`). The ledger carries the same VAT on tax lines (`document-postings.ts:137-149`) but no report reads them or reconciles the two, and no period lock prevents a later document from changing a filed period (D-13). Expenses contribute no input VAT.

---

## 9. What remains (ordered)

1. Value PO receipts at line cost through `bookMovement` (D-02) — **S**; blocks a correct balance sheet and COGS.
2. Link parts to jobs: reserve on approval, consume on issue, bill issued parts / force supplement (D-01, D-14) — **L**; blocks inventory accuracy and revenue completeness.
3. Bank statement import + clearing of 1900 on match (D-03) — **M**; blocks bank reconciliation and true cash.
4. Manual journal entry route + period lock (D-12, D-13) — **M**; blocks month-end close and filed-VAT integrity.
5. Insurance settlement applied to the invoice (D-05) — **M**; blocks insurance jobs closing correctly.
6. Screens for debit notes, opening balances (B8), ZATCA onboarding — **M**; blocks self-service go-live.
7. One online-payment path wired to the customer app and staff checkout (D-11) — **M**.
8. Guard deletes of job cards / sign-offs / findings (D-07) — **S**.
9. Control Tracker on real data (D-04/B1) — **S**.
10. Saudi payroll: GOSI, payout, WPS file, EOSB (D-06) — **L**; blocks HR go-live.
11. WorkshopSetup decision and wiring — **S** decision + **M** build.
12. Plan limits, plan review route, SaaS billing (D-15) — **L**; blocks commercial launch.
13. Procurement RFQ and parts-network → PO/receipt (D-17) — **M**; blocks GP-MVP-03 completeness.
14. Loans origination (writer + `buildRepaymentPlan`) — **M**.
15. Labour economics WS1 tables/API/UI — **L** (planned).
16. Correct stale records R-01…R-13 — **S**.

---

## 10. Coverage statement

**Examined in full or in the parts cited:** the briefing; `IDEA.md`; `docs/MASTER_SRS.md`; `docs/MASTER_BUSINESS_RULES.md`; `docs/STATE_MACHINES.md`; `project-control/BUSINESS_RULES.json` (all 128 rule names/statements); `project-control/finance/PROGRESS.md` (the only file in that directory); `docs/gov-access/zatca-tax-mode.md` §1-4; `VERIFIED_CLAIMS.md` §1-2; `docs/21_DOMAIN_DOCUMENTATION/CHART_OF_ACCOUNTS_MAPPING.md` (posting table, gaps); the index listing of `docs/21_DOMAIN_DOCUMENTATION/`; `NET-NEW-SCREENS-DECISION.md` §WorkshopSetup; `DESIGN-PORT-PLAN.md` §5; position-paper item list. Code read: `accounting/{posting,document-postings,stock-posting,chart,account-payments (60-240)}.ts`, `accounting/templates/sa-garage.ts` (accounts), `rules/{money (1-135), inventory, workshop}.ts`, `routes/{workshop (1-340), stage-gates, inventory, procurement (595-928), payables (354-505), payroll, invoices (367-400, 460-560, 678-1114, 1960-2040), estimates (244-300), public-approval (440-690), part-requests, insurance-claims (300-447), opening-balances (1-240), finance-reports (255-625), bank (1-40), daily-close (1-60), subscription (1-80), customer-work (255-295), public (1-60), parts-network (1-79)}.ts`, `zatca/{fatoora (1-80), ubl (10-240), service (60-120)}.ts`, `gov/ports/online-payment.ts`, `integrations/payments.ts` (header), `ai/model-client.ts`, `billing/plans.ts`, `auth/service.ts:1100-1150`, `db/schema.ts` plans, `drizzle/0047` trigger; app: `ControlTracker.tsx`, `Onboarding.tsx`, `JournalEntryFormModal.tsx`, `ZATCASettings.tsx` header, `VerificationScreens.tsx` 2FA note, `screens/ai/Recommenders.tsx` header, `data/repository/ai.ts` URLs.

**Commands run (selected outputs):** `routes-vs-app.mjs` → "bespoke routes 631 referenced-in-app (heuristic) 556 not referenced 75"; per-path app grep → `debit-notes=0 opening-balances=0 card-refund=0 maintenance-templates=0 chain/verify=0 submissions/drain=0 consent-records=0 notifications/events=0`; rule-caller loop → `checkReceipt server=0`, `buildRepaymentPlan server=0`, `labourCostHalalas server=0 app=0` (all 10 labour functions 0, `utilisationBps` 1 is the technician-kpis namesake), `netCommissionHalalas server=0`; `grep checkLimit|hasFeature(` → only `registration/service.ts` uses `hasFeature`, `checkLimit` none; `grep insert(bankStatements)` → none; `grep fiscalLockDate` → schema + settings presenter only; `grep -rni gosi|wps|eosb…` → chart label + comment; `grep subscription-requests` → comment only; registry domain roll-up as in §2.

**Not examined, and why:** test suites (not run, per briefing); any database, staging or external endpoint (none available/allowed); `routes/repair-cases.ts` (1,565 lines), `insurance-incidents.ts`, `fleets.ts`, `loyalty.ts`, `marketing-automation.ts`, `bi-reports.ts`, `procurement-reports.ts`, `workshop-tools.ts`, `time-clock.ts`, `job-timer.ts`, `budgets.ts`, `approvals.ts`, `platform.ts`, `portal.ts` internals — routes enumerated and sampled only, not traced line by line (time); `docs/MASTER_SRS` sections outside §3-4 skimmed; `project/# SALIS AUTO — Software Requirement.txt`, `SALIS_GMS_SCREEN_TRANSCRIPTION.md`, `salis-workshop-labor-and-job-guide.html`, `docs/domains.md` and `docs/gov-access/store-tax-invoices.md` — **not read** within this run's budget; findings do not depend on them, but requirement citations from those sources are therefore absent. Concurrency of `checkBayFree` (whether the appointment write locks competing rows) NOT VERIFIED. AR ageing route NOT VERIFIED by name. The heuristic route script has false negatives (template-string URLs); every "no screen" claim above was re-checked manually, but the remaining ~45 "not referenced" auth/admin items were not individually re-checked beyond the families named.
