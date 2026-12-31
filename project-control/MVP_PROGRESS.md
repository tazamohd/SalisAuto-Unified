# MVP progress — multi-agent programme (started 20 Dec 2026)

**Last reviewed:** 2026-12-30

Lead's tracking file for the "finish the SALIS AUTO MVP" programme: 60 of 164 audit scenarios
passing at the start, target all 164 passing on staging, each with a test. The owner alone
merges, deploys and enters provider credentials. This file records, per lane, the pull request,
its status, the migration number it will take, and the questions waiting for the owner.

Base at start: `main` @ `3e1ae523` (PR #531). Main holds migration 0182.

## Lanes

Status of main, staging, #559 and the migration numbers as checked on 2026-12-31; other rows as of 26 Dec. Main is at `dd54fb9f4`
(#702) and holds migrations up to 0228. Staging runs the same commit since 31 Dec, 02:10 UTC, with the same migrations. "Green" means every check that ran on that head passed (optional sweeps skipped).

**Lanes 1 and 2 are merged, and so are #510 and #591 of lane 3, #509, #516, #517, #557, #582 and #588 of lane 4, #566 and #560 of lane 5a,
lane 5b (#555, #556), #511 and #540 of lane 6, and #558 of lane 7.** Lane 3 (#559) is the only lane pull request still open.
Merged from 24 to 30 Dec (UTC dates). Of the pull requests merged after #620, #622, #623, #654, #664 and everything from #667
on are listed; 24 others from other sessions, up to #661, are not:

| PR | What it did |
|---|---|
| #572, #510 | date-dependent job card tests; parts and purchasing |
| #570, #573, #578 | composite tenant keys, ADR-009 (other session), and the schema notes that go with them |
| #565, #574, #571, #577 | this file; a stale module count; the runtime test in the daily documentation job; the GitHub Pages deploy removed |
| #509, #516 | VAT and statements; terms and overdue. #516 also makes a part's cost required when parts are imported |
| #581 | a new invoice's due date starts from the organization's default payment term (other session) |
| #580 | role limits can be set for `receiving` and `signonbehalf`; impersonation cannot be overridden (other session) |
| #585 | invoices and ledger postings are dated by the workshop's own day, and Receivables lists only what can be paid (other session) |
| #517 | supplier bills, expenses and bank opening balances, with six review findings fixed before the merge |
| #582 | the due date starts from the customer's own payment term when there is one |
| #588 | the payment, refund and journal forms open on the workshop's day; the receivables screen covers the whole register; a typed due date wins in the books; an invoice from an estimate takes its due date from the customer the estimate bills; an expense retry cannot record twice |
| #587, #590 | this file |
| #589 | signing in by phone asks for the authenticator code when the account has one (other session) |
| #586 | role limits reach staff in every branch, and removing every permission from a role stays removed (other session) |
| #591 | the pricing tools split out of #559: a part cannot be saved without a cost, Inventory finds and prices the parts that have none, and a script fills in costs from received purchase orders |
| #592 | this file |
| #555 | every staff login gets an employee record; an invited person is pending until they accept (merged 25 Dec) |
| #556 | a payroll run can be filled from the staff list and its lines corrected on screen. Only an account that sees every branch can draft or post a run (merged 25 Dec) |
| #557 | the accountant's dashboard gets what is owed and what is late from the server, on the workshop's own day (merged 25 Dec) |
| #540 | bookings are linked to a real bay; new organizations start with bays and message templates; the release plan (merged 25 Dec) |
| #558 | one command walks an organization through ZATCA sandbox onboarding (merged 25 Dec) |
| #594 | this file (merged 25 Dec) |
| #595 | how late money is gets counted on the workshop's own day (other session, merged 25 Dec) |
| #596 | the database driver is upgraded so that a lost connection cannot crash the API (other session, merged 25 Dec) |
| #527 | the workshop fixes: draft approval, the calendar and check-in boards, booking services and the quality check screen (other session, merged 25 Dec) |
| #560 | the parts on a job come from its issued part requests, and the technician's Assigned count comes from the server (merged 25 Dec) |
| #599, #600 | this file; a booking test that failed at random (merged 25 Dec) |
| #601 | the Salisco company website (other session, merged 25 Dec) |
| #602 | the owner's decisions of 26 Dec; pay figures, declined work values and bank opening balances hidden as decided; part request approvers (merged 26 Dec) |
| #607 | customers can pay an invoice by card in the app. No provider is connected, so customers do not see it yet (merged 26 Dec) |
| #608 | driver licence and iqama reminders reach only the staff who manage drivers (merged 26 Dec) |
| #604 | technician KPIs, shift rotation, staff certificates and training sessions (merged 26 Dec) |
| #609 | two server tests that would have failed from 1 January or at random (merged 26 Dec) |
| #603 | the iPhone and Android apps: live builds, store requirements, and account deletion that also erases a customer's phone number, PIN and trusted devices (merged 26 Dec) |
| #611, #614, #619, #621 | this file (merged 26 Dec) |
| #613 | Msegat as the SMS provider (merged 26 Dec) |
| #616 | the seven old links lead to their screens again (merged 26 Dec) |
| #342 | services can be imported with their labour fees; employee numbering fixed (merged 26 Dec) |
| #618 | driver licence and iqama details go only to roles that may change vehicles (merged 26 Dec) |
| #610 | the public estimate link no longer returns the customer's phone number (other session, merged 26 Dec) |
| #615 | accountant and technician dashboards; revenue is dated by the day an invoice was issued (other session, merged 26 Dec). See the check before deploying, below |
| #617 | card payment on each workshop's own Moyasar account (merged 26 Dec) |
| #597 | eight workshop and customer boards: BOARD-028, 038, 043, 044, 050, 063, 066 and 067 (other session, merged 26 Dec) |
| #598 | the technicians and bays board shows live state, shift, utilisation and billing figures, and a job with no technician can be assigned from it: BOARD-049 (other session, merged 26 Dec) |
| #620 | a branch's collected cash counts toward the branch of the invoice it settles, not the branch that took the money; follow-up to #615 (other session, merged 26 Dec) |
| #623 | this file (merged 26 Dec) |
| #622 | technician workloads and saving; customers see their own cars at every branch; the old booking route closed. Brought migration 0217 (other session, merged 26 Dec) |
| #664 | this file (merged 28 Dec) |
| #667 | the sign-in and code screens: BOARD-001 and 002 (other session, merged 28 Dec) |
| #654 | the app's test runner uses fewer workers, so that it does not run out of memory (other session, merged 28 Dec) |
| #669 | closes the task cards BOARD-001 and BOARD-002 (other session, merged 28 Dec) |
| #670 | this file (merged 28 Dec) |
| #671 | nine pull requests from other sessions checked and merged as one (merged 28 Dec): #636 inventory valuation and part codes; #637 HR reports, draft payroll totals and leave requests; #638 job details, technician and floor counts; #648 staff set up their own two-step sign-in and sign-in number; #652 one menu for the technician; #659 permission refusals in Arabic or English; #663 one rule for VAT and CR numbers; #665 a full credit note from the invoice's button; #668 tokens in URLs are redacted, and test SMS transports are blocked in live environments |
| #645 | the estimate approval journey, with one answer per link; outside production, SMS and WhatsApp go only to listed test numbers (other session, merged 28 Dec). No real message has been sent |
| #675 | a part request remembers its part, so a renamed part can still be issued, and an approved request can be declined until it is issued. Brought migration 0218 (other session, merged 28 Dec) |
| #673 | the workshop setup wizard against its design: BOARD-003 (other session, merged 28 Dec) |
| #676 | gaps from the staging retest of 28 Dec: payroll posting needs a second person, check-in and inspection must be complete, a job can be cancelled with a reason, role limits on prices and screens (other session, merged 28 Dec). By its own count, of 47 open scenarios 10 now pass locally, 13 are partly done, 7 depend on other pull requests and 17 wait for a decision, a data correction or an outside service |
| #674 | card payment: several Moyasar accounts per workshop, chosen by the invoice's branch. Brought migration 0219 (merged 28 Dec) |
| #672 | WhatsApp sign-in codes through Twilio, beside any SMS provider. Off by default and never used with a real Twilio account (other session, merged 28 Dec) |
| #649 | money and invoices, part 1 of the audit closure: RAC9, RAC4, FI14, FI6. A due date that has passed must be changed before an invoice is issued; an unpaid late invoice shows Overdue on the register, the payments page and the invoice; a manual journal entry can be reversed; a warning before cash goes below zero (other session, merged 28 Dec) |
| #678 | this file (merged 28 Dec) |
| #677 | the Customers list against its design: BOARD-011 (other session, merged 28 Dec) |
| #680 | the customer profile against its design, with staff notes and the customer's contact choices: BOARD-012. Brought migration 0220 (other session, merged 28 Dec) |
| #679 | a workshop's only owner can post a payroll run they prepared, until another account that can post is active (merged 28 Dec) |
| #681, #682 | the Vehicles list against its design: BOARD-013; plate search with a hyphen or Arabic digits, and cancelled jobs left out of a customer's visits (other session, merged 28 Dec) |
| #651 | approval by SMS, part 3 of the audit closure: WF3, RA6, WF10, WF1, W1, W9. Nothing has been sent through a real Msegat account (other session, merged 28 Dec) |
| #650 | customer list and plates, part 2: C2, RAC21, C6. Brought migration 0221 (other session, merged 29 Dec) |
| #684 | this file (merged 29 Dec) |
| #685, #687 | cancelled jobs left out of the profile's visit count and of a customer's last visit. #687 brought migration 0223 (other session, merged 29 Dec) |
| #662 | card payment: a charge whose reply was lost can be sent again safely (other session, merged 29 Dec). Never run against Moyasar |
| #653 | ZATCA setup, queue and warnings, part 7: S4, FI9, WF13. Brought migration 0222; nothing was sent to ZATCA (other session, merged 29 Dec) |
| #688 | the vehicle profile: BOARD-014. Brought migration 0224 (other session, merged 29 Dec) |
| #647 | bookings by day, and technicians see their own bookings: RD6. Brought migration 0225 (other session, merged 29 Dec) |
| #686 | vehicle owners and links, part 9: C7, W11 (other session, merged 29 Dec) |
| #689 | reviews, calls about low ratings and rating requests: BOARD-029. Brought migration 0226 (other session, merged 29 Dec) |
| #683 | ZATCA company and rejected invoices, part 8: WF13 (other session, merged 29 Dec) |
| #690 | a booking carries everything into the job card, part 10: WF2 (other session, merged 29 Dec) |
| #691 | the status shows the real stage, and every screen counts the same, part 11: W4, D2 (other session, merged 29 Dec) |
| #639 | a bay picker on every booking form (other session, merged 29 Dec) |
| #642 | one calendar helper, in the contract (other session, merged 29 Dec) |
| #692 | scheduled and automated campaigns: BOARD-030. Brought migration 0227 (other session, merged 30 Dec) |
| #693 | phone sign-in: a person whose number is on several accounts chooses one after the right code (other session, merged 30 Dec) |
| #694 | this file, with the staging deploy of 29 Dec |
| #695 | the customer app's home page rebuilt to its design: BOARD-037 (other session, merged 30 Dec) |
| #696 | a staging acceptance checklist for P0-1, P0-2, P0-3 and P2-1, written but not yet run (other session, merged 30 Dec) |
| #697 | this file, with the first staging deploy of 30 Dec |
| #699 | the New customer page finished: BOARD-048 (other session, merged 30 Dec) |
| #409 | the public website under `/2030`: rebuilt pages and a contact form that sends to the real intake (other session, merged 30 Dec) |
| #701 | this file, with the second staging deploy of 30 Dec |
| #698 | a script an operator runs on the server to create an account (other session, merged 30 Dec) |
| #700 | the job card page shows its Activity panel on phones too (other session, merged 30 Dec) |
| #703 | this file, with the third staging deploy of 30 Dec |
| #704 | this file, with the fourth staging deploy of 30 Dec |
| #702 | the fleet manager's portal finished: BOARD-056, and two outdated screen checks fixed and run in CI. No staff screen sets a fleet's manager, budget or limit yet (BOARD-057). Brought migration 0228 (other session, merged 30 Dec) |

#635 is not in this table because it was merged into the branch of #559 on 28 Dec, not into main. It reaches main only with #559.

Several sessions work on this repository at the same time. On 24 Dec two of them built the same thing twice
(#581 and the first version of #582, and the date fix in #585). Before starting an item, check the open pull
requests and say in the pull request which audit ID it covers.

| Lane | Work | PR | Head | Status | Migration |
|---|---|---|---|---|---|
| 1 | SMS retry | #491 | | merged 22 Dec | none |
| 1 | One live invoice per job card | #496 | | merged 22 Dec | 0184 on main |
| 1 | Unique plates, SKUs, +966 phones, vehicle links | #494 | | merged 22 Dec | 0185 on main |
| 1 | Stage clock, no delete on delivered, stuck-jobs alert | #512 | | merged 22 Dec | 0186 on main |
| 1 | Release gates RB-09 and RB-11 | #493 | | merged 22 Dec | none (RB-11 migration came from #538 as 0183) |
| 1 | ZATCA seller identity | #495 | | merged 22 Dec | none |
| 2 | Menus and permissions | #500 | | merged 22 Dec; RM1 not done (ID undefined) | none |
| 3 | Parts and purchasing (3.1.1 to 3.7.2) | #510 | | merged 24 Dec | none |
| 3 | Pricing tools: required part cost and cost backfill (3.3.1, 3.3.3) | #591 | | merged 24 Dec | none |
| 3 | Part cost required by the database, vehicles in the workshop (3.3.4, 3.8.1, 3.8.2) | #559 | `b800924d2` | open; a draft at the owner's request, so that it cannot be merged by accident (marked ready and made a draft again twice on 28 Dec). Now includes #635: the "In the workshop now" tile and the same number on the phone. This version has not had the full checks, because it conflicts with main, in generated files only; the last green version was `a488778d0`. Still to fix: that number does not update after a vehicle is deleted. **Not to be merged without a new request from the owner, and only once every existing part has a cost** | 0218 in the branch |
| 4 | VAT and statements | #509 | | merged 24 Dec | none |
| 4 | Terms and overdue | #516 | | merged 24 Dec | none |
| 4 | Bills, expenses, bank | #517 | | merged 24 Dec | 0192, 0193 and 0194 on main |
| 4 | Default due date and the customer's own term (1.5.2) | #581, #582 | | merged 24 Dec | none |
| 4 | Money dates on the workshop's day (1.5.2) | #585 | | merged 24 Dec | none |
| 4 | Workshop-day forms, the whole receivables register, due dates from the billed customer (1.5.2) | #588 | | merged 24 Dec | none |
| 4 | What is owed and what is late, on the accountant's dashboard (1.1.2, 1.2.1) | #557 | | merged 25 Dec. RAC4, 1.5.2, 1.6.1, 1.6.2 and 1.9.1 were already on main | none |
| 5a | Job card screens (4.2.2, 4.3.1) [RT2] | #566, #560 | | #566 merged 22 Dec, #560 merged 25 Dec | 0206 on main |
| 5b | Employee records for staff logins (5.1.1, 5.1.2) [RH7, T2] | #555 | | merged 25 Dec | none |
| 5b | Payroll filled from the staff list (5.2.1 to 5.2.3) [RH10, WF6] | #556 | | merged 25 Dec | none |
| 6 | Small screens | #511 | | merged 23 Dec | none |
| 6 | Bookings linked to bays, organization defaults, release plan (6.1.3, 6.1.4, 6.2.1, 6.2.2, 7.3.1) [RD6, FD3, S2] | #540 | | merged 25 Dec. G4 (remember me) merged by another session in #562 | 0196 on main |
| 7 | ZATCA sandbox onboarding command (7.1.2, 7.1.3) | #558 | | merged 25 Dec. The code is done; it has not been run against ZATCA, and the real run is the owner's | none |
| 8 | Live specs on staging | — | | staging has lane 1 since the deploys recorded under "Staging"; no run of the live specs is recorded here | none |
| 9 | Final audit of all 164 scenarios | — | | last | none |
| — | Re-label six hand-kept data files as authored | #539 | | merged 23 Dec | none |
| — | Composite tenant keys, ADR-009 (other session) | #568, #570, #573, #578 | | merged 23 and 24 Dec | 0188 to 0191 on main |
| — | Date-dependent job card tests | #572 | | merged 24 Dec | none |
| — | Permission limits that did not apply (other session) | #586 | | merged 24 Dec; replaces #569, which was closed without merging | 0195 on main |
| — | Phone sign-in asks for the authenticator code (other session) | #589 | | merged 24 Dec. #584 was the same fix and is closed as a duplicate | none |
| — | Workshop fixes, boards and the quality check screen (other session) | #527 | | merged 25 Dec | 0197 to 0205 on main |
| — | Workforce: KPI series, rotation, certifications, training sessions | #604 | | merged 26 Dec | 0209, 0210 and 0211 on main |
| — | Card payment in the customer app | #607 | | merged 26 Dec, up to the provider boundary | 0207 on main |
| — | Workshop and customer boards (other session) | #597 | | merged 26 Dec | 0213, 0214 and 0215 on main |
| — | Technicians and bays board (other session) | #598 | | merged 26 Dec | none |
| — | Collected cash counted by the invoice's branch (other session) | #620 | | merged 26 Dec | 0216 on main |
| — | Card payment: one Moyasar account per workshop (follow-up to #607) | #617 | | merged 26 Dec, built to the owner's decisions of 26 Dec. Off for every workshop until its owner turns it on. Never run against Moyasar, not even its test environment | 0212 on main |
| — | Card payment: several Moyasar accounts per workshop, one per branch (follow-up to #617) | #674 | | merged 28 Dec, built to the owner's change of 28 Dec. Still off everywhere, and never run against Moyasar. The setup screen has not been looked at in a browser | 0219 on main |
| — | Msegat as the SMS provider | #613 | | merged 26 Dec. Written from Msegat's published guide; not yet used with a real account | none |
| — | Driver licence and iqama details limited by role | #618 | | merged 26 Dec | none |
| — | Driver document reminders | #608 | | merged 26 Dec | 0208 on main |
| — | iPhone and Android apps | #603 | | merged 26 Dec. Not in the stores yet. The owner has opened the Apple and Google accounts; next are the signing keys, Firebase and the build secrets (`docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md` §11) | none |

**Two older permission faults are fixed on main by #586:** a role limit saved by someone who works in one branch now
reaches staff in other branches, and removing every permission from a role in the bulk editor no longer puts the
default back. Staging has both; production has them only once main is deployed there.

**To check before the next production step**

- The tenant keys added by migrations 0188 to 0191 are `NOT VALID`. They apply to new and changed rows; rows already in
  staging and production have not been checked for references that cross organisations. The owner has a read-only
  query for staging that covers 0188 to 0190; no result has been recorded. It does not cover 0191.
- Staging could not be read from here: two GitHub secrets holding its database addresses are cut short (DEF-092).
  The owner has to enter them again. Deploys do not use them. Earlier versions of this file said that staging deploys stop
  at the server's host key; that was out of date. The last such failure was on 15 Dec.
- Existing ledger entries keep the dates they were posted with; #585 changes new ones only.
- Since #588 a due date saved on an invoice is the one used in the books. Draft invoices that were already open for
  customers on a payment term will post with the due date they were saved with, so review them before the release.
- Parts without a cost have not been counted on staging or production. The steps are under "Migration numbers".
- Two backfills have no recorded run on staging or production. The code for both is on staging. Run them in `server/`.
  Each lists what it would do and writes nothing until it is run again with `-- --apply`:
  - `npm run db:backfill-staff-employees` gives existing staff logins an employee record (#555). A record it creates has
    a salary of 0 until HR sets it, so a payroll run filled before then gives that person a zero line.
  - `npm run db:backfill-org-defaults` gives organizations that have none the default bays and message templates (#540).
- Migration 0219 (#674) moves a Moyasar account saved under #617 to a new place, switched off and linked to no branch. The
  workshop's owner links it to branches and enters its new notice address in Moyasar. The keys move with it, so going back
  to the release before #674 leaves that workshop without card payment.
- Migration 0196 (#540) links existing bookings to bays by name and prints how many matched. The rest keep their text.
- The ZATCA sandbox run (#558) needs the owner's Fatoora portal access and a one-time code. It leaves the organization with
  an active signing unit in that database, so use a test organization. The checklist is
  `docs/gov-access/zatca-sandbox-onboarding.md`.

The daily documentation job failed on 23 and 24 Dec on one toolchain test, a stale module count. #574 fixed that count,
and the job passed on 25 Dec.

The weekly staging backup drill has no successful run on record. The 25 Dec run failed because the database address in its
GitHub secret is malformed, so no staging backup has been proved restorable. The owner has to enter that secret again.
The workflow is switched off in GitHub, so it also has to be switched on again.

## Decisions recorded

- 2026-12-20: Departments moves into the MVP and is gated by the `departments` module (#500).
  MVP screens 303 → 304.
- 2026-12-20: Declined work stays as it is.
- 2026-12-20: the six hand-kept files under `app/src/data/generated/` are labelled authored
  rather than regenerated (#539).
- 2026-12-24: the GitHub Pages deploy is removed (#577).
- 2026-12-24: a part's cost is required when parts are imported (#516).
- 2026-12-24: #582 is cut down to the customer's own payment term, because #581 had already merged the rest.
- 2026-12-24: when someone types a due date, that date is used in the books too, ahead of the customer's payment
  term (#588).
- 2026-12-24: an invoice raised from an estimate takes its due date from the customer the estimate bills (#588).
- 2026-12-25: accountants can still change the default payment term, as #516 left it (#557).
- 2026-12-25: finished jobs are left out of the technician's Assigned count (#560).
- 2026-12-25: the parts issued to a job stay visible to whoever the job is assigned to now, also when another
  technician requested them (#560). This came from a review finding, not from an owner answer.

Decided by the owner on 26 Dec 2026, for the launch on 22 Feb 2027:

- SMS goes through **Msegat**. The patch written on 23 Dec was not found, so the owner asked for a new one: #613, merged 26 Dec.
  The sender name still needs an attested letter.
- ZATCA: a pilot workshop connects first, not Salisco. The workshop is not chosen yet.
- Staffing: technician KPIs, rotation, certificates and training are all built before launch. HR records
  certificates, with no check by an outside body.
- Part requests (D-096): in a new workshop the owner, the manager and the storekeeper can approve them. Nobody approves
  their own, and each workshop can change the list.
- Card payment in the customer app is in the MVP and ready at launch. This replaces the proposal in `decisions/DEC-MVP-PAYMENT.md`.
- How card payment works, decided later on 26 Dec. The provider is **Moyasar**. Each workshop has its own Moyasar
  account and the money goes straight to that workshop's bank; Salisco never collects it.
  1. Card refunds: the owner, a manager or an accountant, within their current limits, against an issued credit note.
  2. No part payment: the full balance only.
  3. Only the workshop's owner can add or change its Moyasar keys.
  4. The first workshops are VAT-registered and have an approved Moyasar account. Card payment stays off for every other
     workshop.
  5. mada, Visa and Mastercard, plus Apple Pay if Moyasar turns it on in time.
  6. Saved cards come after launch.
  7. The workshop pays Moyasar's fee. It is not added to the customer's bill.
  8. A payment that could not be applied to an invoice is refunded by the owner, a manager or an accountant on the
     Payments screen, as #607 already does.
- 2026-12-28: a workshop can have several Moyasar accounts, because some first workshops need branches paid into different
  accounts. This replaces "each workshop has its own Moyasar account" above; the eight numbered decisions stand. Built in #674:
  - Each branch is linked to one account, and branches may share one. The account comes from the invoice's branch. With no
    branch, no link or an account that is not ready, there is no card payment and no fallback to another account.
  - A payment keeps the account it was opened with, for notices, checks and refunds, also after the branch moves.
  - Only the workshop's owner adds accounts or links branches, and every change is logged.
  - All accounts in a workshop belong to one company. A branch owned by another company is set up as its own workshop.
  - Four rules confirmed by the owner the same day: an invoice typed in with no job card or estimate takes its creator's
    branch; an older invoice whose branch differs from its job card's or estimate's is refused for card payment; a payment
    page already open when a branch moves still pays the old account, for up to 24 hours; an account saved earlier stays
    off until the owner links it to a branch.
- The iPhone and Android apps are both in the stores at launch.
- A driver's licence and iqama details are shown only to roles that may change vehicles: by default the owner, managers,
  advisors and front desk (#618).
- Pay figures are hidden from managers on staff and payroll screens (root `DECISIONS.md`, D-1).
- The value of declined work is hidden from technicians. The page itself stays.
- A bank account's opening balance is hidden from staff limited to one branch.
- Kept as they are: a retired payment term still sets due dates; ZATCA dates follow the Saudi day; the platform admin has
  no Export on the four accounting screens; choosing Unassigned clears a typed technician name; the stuck-job alert
  times stay at their defaults (D-223 to D-229).
- The "parts have no cost" warning is removed only once a part's cost is required, so not before #559, which still waits
  for its own request from the owner.
- Database backups are kept for 30 days (D-160).

## Migration numbers

`check-migrations` compares each file's number with its journal position, so a branch can only
be green in CI when its migration sits directly after main's last one. Main holds 0221 (#650), 0222 (#653), 0223 (#687),
0224 (#688), 0225 (#647), 0226 (#689), 0227 (#692) and 0228 (#702), so the next free number is **0229**. Four open pull requests carry a
number that is taken: #559 (0218), #666 (0218 and 0219), #705 (0228) and #605. #666 holds the same customer-count migration that #650
brought to main. Each must merge main in and take the next free number. #559 waits for the part costs, so expect it to move again.
#605 still carries 0192, a number main has already used.

The migration in #559 makes a part's cost required. It must not be applied to a real database until every
existing part has a cost. On each database, after a deploy of main that includes #591:

1. Run `npm run db:backfill-part-costs` in `server/`. It writes nothing and lists the parts without a cost.
2. Run `npm run db:backfill-part-costs -- --write` to fill in the costs that received purchase orders can prove. The
   separate `--` is needed: without it npm keeps `--write` to itself and nothing is written.
3. Set the remaining costs by hand on Inventory ("Show unpriced parts", then "Set cost"). Parts that belong to a
   deleted organization cannot be reached there and need a direct database fix.
4. Run step 1 again until its total line reads 0 priced, 0 without a price and 0 failed. A number above 0 under
   "priced" in this run means costs were found but not written yet. Only at three zeros is #559 safe to merge.

No run of these steps on staging or production has been recorded yet.

## Suggested merge order for the owner

1. Done on 22 Dec: #491, #496, #494, #512, #493, #495 (lane 1) and #500. Main is on staging; production is still to do
   (audit rows G2, G3).
2. Done on 24 Dec: #572, #510, #509, #516, #581, #580, #585, #517, #582, #589, #588, #586, #591.
3. Done on 25 Dec: #555, #556, #557, #540, #558, #595, #596, #527, #560, #599, #600, #601.
4. Done on 26 Dec: #602, #607, #608, #604, #609, #603, #611, #613, #614, #616, #342, #618, #619, #610, #615, #617, #597, #621,
   #598, #620.
5. Merged on 28 Dec: #664, #667, #654, #670, #669, #671, #645, #675, #673, #676, #674, #672, #649, #678,
   #677, #680, #679, #682, #681, #651. On 29 and 30 Dec: #650, #684, #685, #662, #653, #687, #688, #647, #686, #689, #683,
   #690, #691, #639, #642, #692, #693, #694, #695, #696, #697,
   #699, #409, #701, #698, #700, #703, #704, #702.
6. Before deploying main to a database with real data, count the issued invoices that have no issue date. Since #615 they
   no longer appear in today's, this month's or any other dated revenue. Its description holds a read-only query for
   this and asked for the result to be reviewed before merging; no result is recorded there. The count was not made before the
   staging deploys either.
7. Main was deployed to staging on 29 Dec and three times on 30 Dec. Next, on staging: run the two backfills, then price the parts (steps above).
8. Try a card payment and a refund on staging with a Moyasar test account, before any workshop turns card payment on.
9. #559, only after the part costs are filled in on every real database.
10. Lane 9 final audit.

After each merge every other open lane merges main in and re-runs its checks.

## Questions waiting for the owner

1. G4: wire "Remember me" to session length, or remove it? Answered by events: #562 made it keep a
   longer session (merged 22 Dec).
2. Confirm the merge order above, including where #383 lands relative to the lane 1 pull requests.
3. #527 (workshop fixes FIX-004 to FIX-012) and #532 (appointments tests) are open and touch
   lane 5a and lane 6 files. Do they merge before those lanes start? Answered by events:
   #532 merged 22 Dec and #527 merged 25 Dec, before #560.
4. Where are the audit source documents (12 Dec audit, 13 Dec gap list, 14 Dec build plan, the
   list of 164 scenarios)? They are not in the repository. RM1 and C8 have no definition anywhere.
5. Another session pushed "Merge main" commits to #493, #494, #496 and #512 on 20 Dec without a
   session trailer. Is it yours? Two sessions on one branch reject each other's pushes.
6. #510: the new refusal sentence says "choose today or a later date, then send the order", but
   only a draft can be edited and only an approved order can be sent. Make an approved order's
   expected date editable, or change the sentence? Answered 22 Dec: editable. Done in #510
   (`982c7504d`): an approved order may change its expected date and nothing else.
7. #500: superadmin loses Export on four accounting screens (tax management, bank
   reconciliation, vehicle cost report, partners current account) because the export gate now
   follows the permission matrix. Change the matrix, or accept? Answered 26 Dec: accept.
8. Technicians can open Declined work and see declined values and lost revenue, though estimate
   prices are hidden from them elsewhere (not confirmed at runtime). Check and hide? Answered 26 Dec: hide the values, keep the page.
9. Workforce work: which charter does it count against (A007 and A015 are the closest), and is
   rotation, certifications and training sessions built now on main, on a new phase-2 branch, or
   only the KPI series now? Are certificates recorded by HR only, or verified by an outside body? Answered 26 Dec: all of it now, before launch;
   recorded by HR only. The lead counts it against A007 and A015.
10. S2 says to seed "message templates" at organisation creation; no such table exists. What is meant? Answered by
    events: #540 seeds six message templates in Arabic and English.
11. #510 has no charter of its own; A015 (frontend) or A007 (backend)?
12. #539: the generator drops the `TriangleAlert` icon from the icon registry (already true on
    main). Fix the scan in a separate change, or accept the regenerated file?
13. #493 leaves one moderate `semver` advisory (GHSA-rfgr-cjwv-66j6). Accept for the MVP?
14. Some commits on #495, #500 and #510 carry a trailer naming a model. Removing it needs a
    history rewrite, which the rules forbid. Leave as is?
15. Merge lane 1 (#491, #496, #494, #512, #493, #495) before any more test-adding pull requests,
    or keep re-catching-up every lane after each merge to main (one full CI run per branch each time)? Answered by events: lane 1 merged on 22 Dec.
16. Lanes 3 to 7 now have pull requests from more than one session (#510 and #559 for parts and
    purchasing; #509, #516, #517 and #557 for money). Which session owns each lane, and which pull
    request is the one to merge? Partly settled: #510 and #559 cover different audit items; #510 merged 24 Dec
    and #559 follows it. In lane 4, #509, #516 and #517 merged 24 Dec and #557 on 25 Dec.
    Lanes 5b, 6 and 7 merged 25 Dec. #560 merged 25 Dec, so #559 is the only lane pull request left.
17. #510: the agent that fixed the expected date reports two things it did not change: audit rows
    for purchase order updates store timestamps as empty objects, and one purchase order lookup
    relies on row-level security without an explicit tenant filter. Neither is confirmed. Look
    into them in a separate change?
18. #511: the user profile screen finds a branch's name from the first page of branches only, the
    same fault fixed on the inventory screen. Fix it in #511 or separately?
19. #511: choosing Unassigned on a booking that has only a typed technician name now clears that
    name. Acceptable? Answered 26 Dec: yes.

20. #585 dates the books by the organization's own time zone, while ZATCA's issue date is always the Saudi day. For an
    organization outside Saudi time the two can differ. Keep it so? Answered 26 Dec: yes.
21. A payment term that has been retired still sets the due date while it is the default or a customer's own term. Keep? Answered 26 Dec: yes.
22. An invoice raised from an estimate bills the estimate's customer, while the suggested due date follows the job
    card's customer. Follow the customer being billed? Answered 24 Dec: yes, done in #588.
23. Staff limited to one branch can see a bank account's opening balance but not its current balance. Should they
    see the opening balance? Answered 26 Dec: no, hide it.
24. #559: the screen's "N parts have no cost" warning can never appear once its migration is applied. Keep or remove it?
    The warning is on main since #591 and is needed until every part has a cost, so this can wait for #559. Answered 26 Dec: remove it, only once the cost is
    required.
25. Should an accountant still be able to change the default payment term? Answered 25 Dec: yes, keep it.
26. Which provider takes card payments in the customer app? The app side is on main since #607. A Moyasar connection exists in the code and has never been run
    against a real account; any other provider needs a new one. Answered 26 Dec: Moyasar, with one account per workshop, opened by that workshop. Changed
    28 Dec: a workshop can have several accounts (#674).
27. Which workshop connects to ZATCA first?
28. Where is the Msegat patch written on 23 Dec? Answered 26 Dec: it was not found, and a new one is on main since #613. Still
    needed from the owner before SMS works: an active sender name, the server's IP address registered with Msegat, and
    the account settings entered on the server.
29. How is a technician's utilisation counted? #604 uses billed hours over available hours, counts them on the day the
    invoice is issued, and credits the assigned technician. Confirm or change.
    #598 added a second figure to the technicians and bays board: today's minutes on job timers over minutes clocked.
30. When will the Apple and Google store accounts be opened? Answered 26 Dec: both are open.
31. Which workshops start with card payment? Each needs a VAT number and an approved Moyasar account.
32. Card payment, before the first workshop turns it on: is any SAMA approval needed, how is Moyasar's fee booked, may only
    the owner turn card payment off as well as on, and should refunds made in Moyasar's own dashboard reach the books? The
    full list is in `docs/gov-access/online-payment.md`.
33. From #615: when a payment is taken in one branch and refunded in another, which branch should the cash count for?
    Answered 26 Dec, as recorded in #620: the invoice's branch. Built in #620.
34. From #615, for a tax adviser: how advance payments, work finished in an earlier VAT period, and late credit or debit
    notes are treated. Details in `docs/gov-access/zatca-tax-mode.md` §4a.
35. From #645: should the server refuse to start with a live message provider when its environment is not named? Does the
    list of test numbers also apply to the delivery environment, sign-in codes included? Should e-mail get the same limit?
36. From #676: do the check-in and 21-point inspection requirements stay on by default (D-230, D-231)? Who posts payroll in a
    workshop with one owner and no HR account? Answered 28 Dec: the owner, on their own, until another owner or HR account is
    active. Built in #679. Is handing out a part with no estimate blocked, or
    only flagged as now?
37. From #649: should looking up reversed journal entries get a database index now, or wait until a ledger is large enough to
    notice? That pull request suggests adding it with the next change that carries a migration.

## Staging

**Deploys.** "Deploy API" run by hand has succeeded every time since 24 Dec. The latest:

| Date (UTC) | Commit | Result |
|---|---|---|
| 28 Dec, 15:47 | `cda8463be` | succeeded |
| 29 Dec, 20:51 | `297f240fa` (#683), at the owner's request | succeeded ([run](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/52611199957)). The database was backed up, migrations 0218 to 0226 were applied, the check between workshops read no other workshop's rows, and `/ready` and the sign-in check answered as expected from outside |
| 30 Dec, 05:48 | `3969a5b33` (#694), at the owner's request | succeeded ([run](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/52689630000)). It brought #690, #691, #639, #642, #692, #693 and #694. The database was backed up, migration 0227 was applied (228 recorded), and the same checks passed |
| 30 Dec, 07:06 | `6ae70d77b` (#697), at the owner's request | succeeded ([run](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/52700072167)). It brought #695, #696 and #697. The database was backed up, there was no new migration, and the same checks passed |
| 30 Dec, 14:34 | `a1c884d00` (#409), at the owner's request | succeeded ([run](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/52771223999)). It brought #699 and #409. The database was backed up, there was no new migration, and the same checks passed. The new public website opens on staging in English and Arabic |
| 30 Dec, 15:53 | `8825c11c2` (#698), at the owner's request | succeeded ([run](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/52785424674)). It brought #701 (this file) and #698, the operator script, which has not been run there. The database was backed up, there was no new migration, and the same checks passed |
| 31 Dec, 02:06 | `dd54fb9f4` (#702), at the owner's request | succeeded ([run](https://github.com/tazamohd/SalisAuto-Unified/actions/runs/52883728060)). It brought #700, #702, #703 and #704. The database was backed up, migration 0228 was applied (229 recorded), and the same checks passed |

Nothing on main is waiting for a deploy. No test by hand of the four deploys of 30 Dec or the one of 31 Dec is recorded yet.

Each deploy rebuilds the web app at `staging.salisauto.app` as well as the server at `api.salisauto.app`. `salisauto.app` and
`app.salisauto.app` are separate: on 30 Dec they still served a build of 18 Dec, and a staging deploy does not change them.

The automatic deploy after a green CI on main is skipped every time. It runs only when the repository variable
`STAGING_AUTO_DEPLOY` is `true`; the owner sets that in GitHub if it is wanted.

**Still to do on staging**

- the two backfills and the part costs (see "To check before the next production step" and "Migration numbers");
- a look at the payroll message for a sole owner (#679) and the card payment setup screen (#674), in English and Arabic;
- a phone sign-in with a number that is on accounts at two workshops (#693);
- the customer app's new home page (#695), in English and Arabic;
- the New customer page (#699), and one message sent through the public website's contact form (#409);
- the Activity panel on the job card page, on a phone (#700);
- the fleet manager's portal (#702), in English and Arabic: a manager's question on an estimate, the workshop's answer, and the
  manager's approval. It needs a fleet that already has a manager;
- the checklist from #696 (`docs/29_OPERATIONS_DEVOPS/STAGING_ACCEPTANCE_CHECKLIST_P0_P2.md`);
- a card payment and a refund with a Moyasar test account;
- the live specs of lane 8.

**Results.** A successful deploy is not a test of the audit scenarios. No staging run of them has been recorded in this file.
#676 refers to a staging retest on 28 Dec; its own changes are now on staging and have not been retested there.
