# Decision pack — the sixteen canvas boards with no app screen

Task T6, 2026-11-03. Documents only: nothing was built, installed, built-for-release or tested. Outcome
is `needs_human` by design. This pack answers `PLAN.md` §4 item 4 ("§4.4"): **put class D to the owner
before any of it is started.**

## R. Revision, 2026-11-03 — the sixteen is now ten

Source: **T5's re-read of the nine boards this pack flagged** (commit `1dd989c`; `PLAN.md` §2,
*Class D re-read*, and `WAVE-0.md`). I verified the commit and its numbers in the repo before
editing; the verdicts below are T5's, not mine.

~~Sixteen net-new: Arrivals, ClaimSettlement, CustomerEstimate, CustomerJob, DailyClose, FleetInvoice,
GoodsReceipt, PartDetail, PartsQuotes, QuoteNew, Quotes, RevenueReport, ShiftRoster, SupplierBills,
VerifyCode, WorkshopSetup.~~ *(history; the sections after this one are the original analysis of those
sixteen and are kept as written.)*

**Moved out of class D by T5**
- To **A (reskin)**: `CustomerJob` → `CustomerApp.ServiceTracking`, `PartsQuotes` → `PartsNetwork.Quotations`,
  `RevenueReport` → `SalesReports`, `ShiftRoster` → `Staff-Scheduling`, `SupplierBills` → `Accounts-Payable`.
- To **B (carve-out, a screen exists but a gap must be earned)**: `Arrivals` → `Reception-Queue`,
  `CustomerEstimate` → `EstimateApproval`, `VerifyCode` → `OTPVerification`, `WorkshopSetup` → `Onboarding`.

**Added to class D by T5 (from class C):** `FleetPlan`, `NotificationSettings`, `ReportExport`.

**Arithmetic:** 16 − 9 moved + 3 added = **10**. T5's totals: 5 ported + 40 A + 13 B + 4 C + 10 D = **72**.
T5 states that the seven original D boards I did not flag were not re-read and stay D on name evidence.

### The ten

| # | Board | What it is | Data today | Blocked on |
|---|---|---|---|---|
| 1 | `ClaimSettlement` | Match an insurer remittance to invoices, flag short payments | Insurance claims routes; no remittance table found | Data model |
| 2 | `DailyClose` | Cashier end-of-day close, float, totals, Z-report | Nothing found | Data model |
| 3 | `FleetInvoice` | Monthly fleet statement, client PO required | Fleet and invoice routes; no statement entity | Data model; ZATCA (G-06) only if it issues a new tax invoice |
| 4 | `GoodsReceipt` | Receive against a PO, barcode, invoice photo, update stock | Purchase orders; no GRN entity | Data model |
| 5 | `PartDetail` | One part: movements ledger, adjust, source, transfer | Part and branch-stock entities; no movements ledger | Data model |
| 6 | `Quotes` | Quotations list, win rate, follow-up | Nothing for customer quotes | Data model, shared with #7 |
| 7 | `QuoteNew` | Quick quote for a phone enquiry | Same as #6 | Data model, shared with #6 |
| 8 | `FleetPlan` | Bulk maintenance: due vehicles, a day with bay capacity, book N appointments | None; per T5 nothing books several vehicles against bay capacity | Appointment-booking logic |
| 9 | `NotificationSettings` | Per-event × channel (app, mail), quiet hours | `GET/PUT /notification-preferences` exists, push on/off per category (T5) | Mail and quiet-hours columns |
| 10 | `ReportExport` | Six fixed reports, xlsx/pdf/csv, scheduled and mailed | `saved_reports` stores definitions only (T5) | Scheduler and outbound mail; none exists in `server/src` |

Nothing in the ten is blocked on a government API. #6 and #7 are one build. #3 touches G-06 only in
the issue-a-new-invoice reading, as in the original analysis. #9's mail channel and #10 rely on
outbound email, which I did not check; I have not claimed it exists.

### Cost, re-figured from `PLAN.md` §5 rates (700–1,100 lines + ~200 spec, ~45 min per screen)

| Quantity | Calculation | Result |
|---|---|---|
| Screen lines | 10 × 700 to 10 × 1,100 | **7,000 – 11,000** |
| Spec lines | 10 × 200 | **2,000** |
| Total lines | | **9,000 – 13,000** |
| Machine time | 10 × 45 min = 450 min | **7.5 hours** |
| Owed screens other than these ten | 67 − 10 = 57; 57 × 45 min = 2,565 min | 42.75 hours |
| All 67 owed | 67 × 45 min | 50.25 hours (unchanged: the same 67 are owed; only the split moved) |

Server and migration work for the data-model boards is **still not measured**. The nine moved boards
are not free: the five A rows are reskins at the same ~45 min, and the four B rows each carry a gap.
Their cost sits in the rest of the plan now, not here. Entry bundle headroom is 5.3 kB of 300 kB.

### The three options, re-figured

1. **In scope for this port.** Ten screens, ~7.5 h of machine time and 9,000–13,000 lines, with seven of
   the ten needing migrations and routes first. The finish line stays 72 of 72.
2. **Its own wave after the reskins.** Same cost; the ledger holds ten owed class-D boards until the wave
   runs. Still the lowest-risk option, and now a smaller wave.
3. **Out of scope.** The canvas then over-promises **ten** screens, not sixteen. `EXPECTED = 72` in
   `check-design-coverage.mjs` and the ledger would change in one commit, the owner's call.

**Recommendation stands: option 2.** The identity pass I recommended in front of it has been done by T5.
Questions that still matter: customer quotations and cash-drawer close (#2, #6, #7) have no precedent in
the app; `FleetInvoice` statement versus new tax invoice; `ReportExport` needs a decision on scheduled
outbound email.

## S. Revision, 2026-11-21 — three boards this pack never listed, and one it had no reason to

The ten in §R were the class-D set as T5 left it. Three of the twenty-six boards still owed are not
in that table and are not in any earlier class: they have **no registry entry at all**, so neither
the identity pass nor the re-read ever gave them a verdict. A fourth is here only to correct this
session's own misreading of it. Each was read off its board in `project/workshop-flow/` and checked
against `server/src` before being put to the owner.

| Board | What the board actually draws | What exists in the server today | What it is blocked on |
|---|---|---|---|
| `FleetPortal` | A signed-in fleet manager's home: greeting by name and company, one quote awaiting their approval with photo and video attachments, an ask-a-question box, vehicles in the workshop now, a monthly budget bar with spent/remaining, and an overdue statement | `fleets`, `fleetContractVersions`, `fleetSlaTargets`, `fleetContractVersionDecisions`; `routes/fleets.ts`; `routes/portal.ts` already carries customer, technician and supplier portal identities with the exact shape a fleet one would follow | **A fleet-contact identity** — `portal.ts` has no `/portal/fleet/*`, so there is no authenticated fleet reader. Also no monthly-budget figure anywhere; the contract tiers are prices, not a budget |
| `InspectionTemplates` | A checklist-template author: template list, sections with item counts, a per-item editor with a mandatory-photo flag, add item, save, and a Repair guides tab | `checklist_templates` exists with `name`, `nameAr`, `items` (jsonb), `itemCount`, `active` — **the table is already there, no migration needed** | **Template CRUD routes.** `routes/workshop-ops/vehicle-checklists.ts` only creates a walked checklist, posts answers and returns a summary; nothing lists, creates, edits or retires a template |
| `SettingsRoles` | A module × view/create/edit/approve permission matrix over 7 roles, plus a per-role discount-limit-without-approval | `app/src/screens/admin/RolesPermissions.tsx` (356 lines) already draws a Permission Matrix with an Approve action, over `ROLES`/`PERMS` from `data/rbac` | Nothing structural. It was ambiguous only because **two** screens could own it |

### The owner's decisions, 2026-11-21

1. **`FleetPortal` — build it.** In scope as a feature, not a port. The fleet-contact identity comes
   first and follows `portal.ts`'s existing three; the monthly budget needs a source before the bar
   can be drawn, and must not be invented.
2. **`InspectionTemplates` — build it.** In scope. The cheaper of the two: the table exists, so the
   work is template CRUD routes plus the screen. The Repair guides tab links out to the existing
   technician knowledge base rather than re-drawing it.
3. **`SettingsRoles` — `admin/RolesPermissions` carries it.** That screen already has the matrix and
   the Approve column, so it will carry **two** boards: `project/RolesPermissions.dc.html` (the older
   flat bundle) and `project/workshop-flow/SettingsRoles.dc.html`. Which regions come from which is
   recorded in the screen itself. The per-role discount limit is the one region neither board's
   implementation has, and it is owed. `settings/RoleManagement.tsx` keeps its roles table and claims
   no board; building the matrix there a second time was rejected as duplication.

### A correction this session owes

`Inbox` was put to the owner in the same batch as a scope question — reskin `Chat`, or hold as
net-new until inbound messaging exists. **That was wrong on the facts.** `app/src/screens/call-center/Inbox.tsx`
already carries both `// Design: project/workshop-flow/Inbox.dc.html` headers, and
`app/src/screens/call-center/inbox/` holds `ConversationList.tsx`, `ThreadView.tsx`, `CustomerAside.tsx`
and `FollowUps.tsx` — the board's three regions and its follow-up rail — wired to `chatApi`,
`portalInboxApi` and `callCenterApi`. It is not net-new and it is not a decision; it is a built screen
that has never been design-reviewed against its board, which is why `PORTED.json` does not list it.
It belongs in the review queue, not in this pack.

None of the four is blocked on a government API. `FleetPortal` and `InspectionTemplates` each need
server routes before their screen, so neither is the ~45 minutes of `PLAN.md` §5; that rate assumes
the data is already reachable.

---

## Original analysis of the sixteen (superseded by §R where they differ)

## 0. The question for the owner

> Sixteen design boards have no screen in the app. Each one, if built, must be a complete screen —
> component, route, RBAC module, four states, and Arabic / tablet / accessibility sweeps — because the
> repo's ratchets forbid anything less. Do we (1) build them inside this port, (2) build them as a
> separate wave after the other 51, or (3) leave them out and say so?

My recommendation is at the end (§5). It is a recommendation; the decision is the owner's.

## 1. The count, with arithmetic

The number sixteen is **confirmed as a list, not as a claim about the app.** What I could and could not
establish:

| Step | Figure | How measured |
|---|---|---|
| Screens on the canvas | **72** | `node app/scripts/check-design-coverage.mjs --verbose` → "screens on the canvas : 72" |
| Ported and swept | **5** | same run: CheckIn, Estimate, Inspection, JobCardDetail, JobCards |
| Owed | **67** | same run: "67 owed (ledger 67)" |
| Owed screens with **no registry entry by name** | **58** of the 67 | same run, lines ending "no registry entry" (the other 9 have an entry whose `designSource` does not yet point at the board) |
| Of those, the sixteen in `PLAN.md` §2 class D | **16** | each of the 16 names appears in the "no registry entry" list |
| Remainder, class A + B + C | 67 − 16 = **51** | arithmetic |

Cross-check against the plan: `PLAN.md` said 69 owed = ~34 A + 4 B + ~15 C + ~16 D. Two screens have
been ported since (ledger 69 → 67), so the non-D part is 67 − 16 = 51, i.e. 53 → 51. That is consistent.

For each of the sixteen I searched `app/src`, `server/src`, `packages/contract/src` and both registry
files for the board's name as a whole word. **Thirteen return zero hits** (ClaimSettlement,
CustomerEstimate, CustomerJob, DailyClose, FleetInvoice, GoodsReceipt, PartDetail, QuoteNew,
RevenueReport, ShiftRoster, SupplierBills, VerifyCode, WorkshopSetup). The other three (`Arrivals`, `PartsQuotes`, `Quotes`) hit only unrelated prose ("Late Arrivals", a
comment in `MobileShell.tsx`, Arabic dictionary strings), not a screen.

**The caveat that matters.** "No registry entry by name" is the same test that produced the *fifteen* in
class C, and for class C the fix was to look for the screen under a different name. I did the same
keyword search against `MASTER_REGISTRY.json` routes for all sixteen (§2, column "Possible home under
another name"). **Nine of the sixteen (#1, #3, #4, #9, #12–#16 in §2) have a plausible existing screen or route elsewhere** — I did not
open those components, so "plausible" is unverified. If those are the same screens, the real
no-home count is nearer seven. This is a cheaper pass than any build and should settle the number
before the owner's decision (see option 2 / §5). I am not claiming it is seven; I am saying sixteen
has not been proved either.

## 2. The sixteen, one by one

"Data" is what already exists, by search of `packages/contract/src/entities`, `server/src/routes`
and `server/src/db/schema.ts`. It is not a claim that the existing thing fits the board; the lesson
in `WAVE-0.md` ("a field absent from `useCollection` is not a field absent from the app") cuts both
ways. "Gov" is from `docs/gov-access/REGISTER.md`, which has **no row naming any of the sixteen**.

| # | Board | What it is (title / primary action) | Data that could serve it | Possible home under another name (unverified) | Blocked on a dependency? |
|---|---|---|---|---|---|
| 1 | `Arrivals` | "Today's arrivals" with Arrived / Expected / Late / No-show chips and an "Online requests" tab with Accept / Suggest time. Action: `+ Book`. | `appointment` entity and 13 route files; an `arrival` hit in contract and schema. | `/appointments`, `/appointment-calendar` | No. Effort. The online-request accept/suggest flow needs checking against appointments. |
| 2 | `ClaimSettlement` | "Insurer settlements": match an insurer's remittance (REM-A-26-0418) against our invoices; flags short payments. Actions: Post remittance, Send reminder. | `insurance-claims.ts`, `insurance-incidents.ts`; 3 contract hits for settlement. **No remittance table found.** | `/insurance-claims` (feature-map only) | **Data model, not a government API.** G-09/10/11 (Najm, Taqdeer, Moroor) are about accident and damage reports, not payment remittance, and the board does not need them. The reminder is outbound messaging. |
| 3 | `CustomerEstimate` | "Approve item": customer approves one additional item with the inspection photo. Action: Send decision. Phone-only (no Mobile board). | Public estimate routes exist: `GET /public/estimates/:token`, `/request-otp`, `/verify-otp`, `/sign`, `/quote` (`public-approval.ts`). | `app/src/screens/public/EstimateApproval.tsx` | No. Likely already a screen; **needs an identity check, not a build.** |
| 4 | `CustomerJob` | "Service tracking": the customer's view of their job card with ETA and advisor; one action, Review item. Phone-only. | `portal.ts` has `/portal/customer/summary` and related; job-card entities exist. | customer-app / portal screens | No. Effort. |
| 5 | `DailyClose` | "Daily close": cashier's end-of-day with float, cash/card totals, Z-report number, "Close the day". | **Nothing found** — zero hits for daily close, Z report, cash session. Payments exist (`payment.ts`). | `Cash-Flow-Statement` is a different report | **Data model** (no cash-session / close record). Not a government dependency; a Z-report here is internal, **not** the ZATCA flow (G-06). |
| 6 | `FleetInvoice` | "Fleet statement": monthly consolidated statement for a fleet customer; requires the client PO number; Issue & send. | `fleet.ts`, `fleets.ts`, `invoices.ts`. **No statement entity.** | `FleetContract`, `FleetManagement` | Touches **G-06 (ZATCA)** if it issues tax invoices: the register says the existing issue path must not be altered. A consolidated statement of already-issued invoices does not touch it; issuing a new consolidated *invoice* would. That is an owner question. |
| 7 | `GoodsReceipt` | "Goods receipt GRN-26-00088": receive against a PO, scan barcodes, photograph the supplier invoice, confirm and update stock. | `purchase_order` (3 contract hits, 6 route hits); `branch-stock.ts`. **No GRN entity found.** | `Receipts` is *payment* receipts, **not** a match | **Data model** and a camera / barcode capability. Not a government dependency. |
| 8 | `PartDetail` | "Part BP-RR-221": stock movements ledger, adjust stock, source from network, request transfer. | `part.ts`, `branch-stock.ts`, `part-requests.ts`, `parts-network.ts`. **No stock-movement ledger found.** | none | **Data model** (the movements table). |
| 9 | `PartsQuotes` | "Supplier quotes" for an RFQ: compare replies, Create PO, Counter-offer. | `parts-network.ts` contract says it carries "the quotations that come back" and the orders an accepted one becomes. | `PartsNetwork.Quotations` (`/parts-network/quotations`) | No. Plausibly the same screen; **identity check.** The board's "3 of 5 replied" needs the quotation entity to carry per-supplier replies — unverified. |
| 10 | `QuoteNew` | "Quick quote" for a phone enquiry (maybe a prospect): items from the price list, send by WhatsApp, PDF, convert to booking. | Nothing for a *customer* quote — "quote" hits are the estimate-approval quote and the parts network. | none | **Data model** (a pre-job-card quote entity). WhatsApp send is outbound messaging, which exists. |
| 11 | `Quotes` | "Quotations": list with open count, win rate, decision time; New quote; WhatsApp follow-up. | Same as `QuoteNew`. | none | **Data model**, shared with #10. Build these two together or not at all. |
| 12 | `RevenueReport` | "Revenue analysis" by service with job count, average, margin; Export to Excel. | `finance-reports.ts` has revenue; 11 route hits. | `/reports`-type screens | No. Effort. Margin needs cost data — unverified. |
| 13 | `ShiftRoster` | "Shift rota": weekly grid, copy last week, publish, approve/decline swap requests. | `shift` has 15 contract hits and a schema table; `roster` 6 contract hits. | `Staff-Scheduling`, `TechnicianSchedule` | No gov dependency. Labour obligations (G-04, Qiwa/GOSI) are PLANNED and not needed for a rota. Effort, after an identity check. |
| 14 | `SupplierBills` | "Supplier bills & payments": bills due, 3-way match (PO + receipt + bill), payment run, owner approval over 10,000. | `supplierBill.ts` entity, `payables.ts` route, `rules/payables.ts`. | `Accounts-Payable` | No. **But the 3-way match needs #7 (GoodsReceipt) to exist** — a dependency between boards. |
| 15 | `VerifyCode` | "Verify code": 6-digit staff sign-in code, resend via WhatsApp, then pick a branch. | OTP: 8 route files, 4 contract hits; outbound one-time codes already exist via the messaging provider (G-18 notes it is outbound-only). | `OTPVerification` (`/otpverification`), `ForgotPassword` | No on delivery. **Not a government identity check:** the board verifies a code we sent, not a person against Nafath/Yakeen (G-01). Identity check, not a build. |
| 16 | `WorkshopSetup` | "Workshop setup" wizard: trade name (Ar/En), 10-digit CR number, 15-digit VAT number, branch and bays, team, ready. | `branch.ts`, `organization.ts` route. | `Onboarding` (`/onboarding`) | **Touches G-05 (commercial registry), G-08 (activity licence) and G-06 (ZATCA registration).** The board validates **format only** (`/^\d{10}$/` for CR, `/^3\d{13}3$/` for VAT). Built as format-only it hits no authority. Building it to say a CR or VAT number is *verified* is exactly what AGENTS.md forbids (no made-up "verified"; return `GovAccessNotConfigured`). So: buildable, with a stated limit. |

### What the sixteen split into

By the table above (searches only, not component reads):

- **No data model found, so new tables, contract entities and server routes come first** (**seven
  boards in six groups**): `ClaimSettlement` (#2, the remittance), `DailyClose` (#5),
  `FleetInvoice` (#6, a statement entity), `GoodsReceipt` (#7), `PartDetail` (#8, the movements
  ledger), and `Quotes` + `QuoteNew` (#10, #11, one shared entity). AGENTS.md requires a migration,
  `requirePermission`, RLS and `withTenant()` for each, and `server/` tests need Postgres.
- **Likely already a screen under another name — identity check first** (**nine boards**): #1, #3,
  #4, #9, #12, #13, #14, #15, #16. See the §1 caveat. 7 + 9 = 16.
- **Government or regulated boundary touched:** only `WorkshopSetup` (G-05/G-06/G-08, avoidable by
  staying format-only) and possibly `FleetInvoice` (G-06). **None of the sixteen is blocked on a
  government API.** Which are blocked on a *dependency* rather than effort: `SupplierBills` on
  `GoodsReceipt` (the 3-way match), and `Quotes` on `QuoteNew` (shared entity). The rest of the
  blocking is a missing table, which is effort of a larger kind, not an external dependency.

The `REGISTER.md` row for this task records that none of the sixteen reaches an authority.

## 3. Cost, from measured figures only

`PLAN.md` §5 records: **700–1,100 lines** for both compositions, **~200** for the spec, **~45 minutes**
of machine time per screen across two or three verification passes, with reading and decisions "longer
than the typing". Entry bundle: **294.7 kB of 300 kB — 5.3 kB of headroom** (`PLAN.md` §1).

| Quantity | Calculation | Result |
|---|---|---|
| Screen lines, 16 screens | 16 × 700 to 16 × 1,100 | **11,200 – 17,600** |
| Spec lines | 16 × 200 | **3,200** |
| Front-end total | | **14,400 – 20,800 lines** |
| Machine time, 16 screens | 16 × 45 min = 720 min | **12 hours** |
| Machine time, the other 51 | 51 × 45 min = 2,295 min | **38.25 hours** |
| Machine time, all 67 owed | 67 × 45 min | **50.25 hours** |

Not measured, and so not estimated: the server and contract work for the data-model boards (#2, #5,
#6, #7, #8, #10, #11). No migration was timed in any ledger I read. `HANDOVER-Inspection.md` records
the server suite at ~50 minutes for 294 files, and the harness uses one fixed database name, so any
server-touching screen serialises on that. Each of these also adds to the entry bundle's 5.3 kB of
headroom unless it is lazy-loaded, which I did not check.

## 4. The three options

**Option 1 — In scope for this port.**
The port's finish line becomes 72 of 72, and the remaining work is 67 screens, about **50 hours of
machine time** instead of ~38. Everything the canvas draws exists in the app. Consequences: the seven
data-model boards need migrations and server routes before the screens, so the schedule is dominated
by server work I could not measure; the bundle headroom (5.3 kB) is shared with all of it; and the
sixteen are interleaved with the fan-out rather than done last, which delays the sections that are
entirely reskins. Highest cost, highest completeness.

**Option 2 — Its own wave after the reskins.**
The fifty-one reskins and identity settlements finish first. The ledger stands at 16 owed until the
wave starts, and `check-design-coverage` keeps passing with that ledger (it passes at 67 today).
Cost is the same ~12 hours, but it is scheduled after the reskin recipe is proven, after T4's
bundle work, and after an identity pass has shrunk the list. Consequences: the port is "done except
sixteen" for a while, and that has to be said plainly in any status. Lowest risk of the three.

**Option 3 — Out of scope.**
The canvas stays at 72 boards and the app ships 56. Consequences: the canvas **over-promises sixteen
screens** — among them customer-visible ones (`CustomerEstimate`, `CustomerJob`, `VerifyCode`) and the
whole quotations flow — to anyone who treats the canvas as the spec. The mechanism to be honest about
it exists: `check-design-coverage.mjs` asserts `EXPECTED = 72` and its error text says to change
`EXPECTED` and the `WAVE-0.md` ledger in the same commit, saying which screens and why. That edit
changes a number the ratchet pins, so it is the owner's call. Zero build cost; permanent gap between design
and product.

## 5. Recommendation

**Option 2, with one step in front of it:** a single identity pass over the nine boards in §2 that
may already have a screen under another name (the same pass T5 is doing for class C). It costs
reading, not building, and it changes the number the owner is deciding about. If nine collapse, the
wave is about seven screens, of which the data-model boards (#5, #7, #8, #10/#11, #2, #6) are the real
cost and `Quotes` + `QuoteNew` should stay together.

Questions that only the owner can answer, in order of how much they change:

1. Is the canvas the product spec, or an exploration? (Decides option 3.)
2. Do you want a cash-drawer close (`DailyClose`) and a customer quotations flow (`Quotes`,
   `QuoteNew`)? They are the two with no precedent anywhere in the app or server.
3. `FleetInvoice`: a consolidated statement of invoices already issued, or a new consolidated tax
   invoice? The second reaches ZATCA (G-06) and the answer changes the risk.
4. `WorkshopSetup`: is format-only validation of CR and VAT numbers acceptable, with no "verified"
   status until the commercial-registry port has an adapter (G-05)?

## 6. What was not verified

- No component under `app/src/screens` was opened for the "possible home" column; those are names from
  `MASTER_REGISTRY.json` routes and file lists.
- Whether any registry entry marked `source: ['design']` or `['feature-map']` is a real screen or a
  placeholder was not checked.
- `docs/gov-access/REGISTER.md` was searched for each board name and has no row for any of them; the
  authority dependencies above are my reading of the boards' fields, not a register finding.
- No code, test, gate, build or database was run. Only `check-design-coverage.mjs --verbose` (reads
  files, no install) was executed, for the 72 / 5 / 67 / 58 figures.
