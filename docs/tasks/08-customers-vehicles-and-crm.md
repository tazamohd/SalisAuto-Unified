# 08 — Customers, vehicles & CRM

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Authentication/onboarding, customer and vehicle records, fleet relationships, leads, feedback and communications.

**25 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [FIX-013](08-customers-vehicles-and-crm.md#fix-013) | P1 | Resolve onboarding submission contract |
| [BOARD-001](08-customers-vehicles-and-crm.md#board-001) | P2 | Port and verify SignIn |
| [BOARD-002](08-customers-vehicles-and-crm.md#board-002) | P2 | Port and verify VerifyCode |
| [BOARD-003](08-customers-vehicles-and-crm.md#board-003) | P2 | Port and verify WorkshopSetup |
| [BOARD-011](08-customers-vehicles-and-crm.md#board-011) | P2 | Port and verify Customers |
| [BOARD-012](08-customers-vehicles-and-crm.md#board-012) | P2 | Port and verify CustomerProfile |
| [BOARD-013](08-customers-vehicles-and-crm.md#board-013) | P2 | Port and verify Vehicles |
| [BOARD-014](08-customers-vehicles-and-crm.md#board-014) | P2 | Port and verify VehicleProfile |
| [BOARD-029](08-customers-vehicles-and-crm.md#board-029) | P2 | Port and verify Reviews |
| [BOARD-030](08-customers-vehicles-and-crm.md#board-030) | P2 | Port and verify Campaigns |
| [BOARD-037](08-customers-vehicles-and-crm.md#board-037) | P2 | Port and verify CustomerHome |
| [BOARD-048](08-customers-vehicles-and-crm.md#board-048) | P2 | Port and verify NewCustomer |
| [BOARD-056](08-customers-vehicles-and-crm.md#board-056) | P2 | Port and verify FleetPortal |
| [BOARD-057](08-customers-vehicles-and-crm.md#board-057) | P2 | Port and verify FleetAccount |
| [BOARD-058](08-customers-vehicles-and-crm.md#board-058) | P2 | Port and verify Inbox |
| [BOARD-059](08-customers-vehicles-and-crm.md#board-059) | P2 | Port and verify CallScreen |
| [BOARD-060](08-customers-vehicles-and-crm.md#board-060) | P2 | Port and verify NotificationSettings |
| [BOARD-074](08-customers-vehicles-and-crm.md#board-074) | P2 | Port and verify FleetPlan |
| [LIVE-D09](08-customers-vehicles-and-crm.md#live-d09) | P3 | CRM calendar opens on an old month |
| [API-005](08-customers-vehicles-and-crm.md#api-005) | P1 | Customer feedback save |
| [API-009](08-customers-vehicles-and-crm.md#api-009) | P1 | Manual call logging and telephony disposition |
| [SAL-02](08-customers-vehicles-and-crm.md#sal-02) | P1 | Lead creation throws after a success toast (High) |
| [SAL-03](08-customers-vehicles-and-crm.md#sal-03) | P1 | Convert to Opportunity is a silent no-op (High) |
| [SAL-05](08-customers-vehicles-and-crm.md#sal-05) | P2 | Seeded customer and vehicle edits fail with missing IDs (Medium) |
| [SAL-17](08-customers-vehicles-and-crm.md#sal-17) | P2 | Registration consent has no legal links (Medium) |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T02](03-database-migrations-and-contracts.md#rem-t02) | 03 — Database, migrations & contracts |
| [REM-T03](02-engineering-ci-and-test-foundations.md#rem-t03) | 02 — Engineering, CI & test foundations |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T07](02-engineering-ci-and-test-foundations.md#rem-t07) | 02 — Engineering, CI & test foundations |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](05-design-system-navigation-and-localization.md#set-001) | 05 — Design system, navigation & localization |
| [SET-002](05-design-system-navigation-and-localization.md#set-002) | 05 — Design system, navigation & localization |
| [SET-004](05-design-system-navigation-and-localization.md#set-004) | 05 — Design system, navigation & localization |
| [SET-006](05-design-system-navigation-and-localization.md#set-006) | 05 — Design system, navigation & localization |
| [SET-007](05-design-system-navigation-and-localization.md#set-007) | 05 — Design system, navigation & localization |
| [SET-010](05-design-system-navigation-and-localization.md#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](05-design-system-navigation-and-localization.md#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](05-design-system-navigation-and-localization.md#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](05-design-system-navigation-and-localization.md#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](05-design-system-navigation-and-localization.md#board-077) | 05 — Design system, navigation & localization |
| [SAL-PARITY](14-qa-operations-documentation-and-release.md#sal-parity) | 14 — QA, operations, documentation & release |
| [SAL-D1](06-data-provenance-and-demo-policy.md#sal-d1) | 06 — Data provenance & demo-write policy |

## Full original task cards

### FIX-013

**Resolve onboarding submission contract**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed — contract accepted (product owner, 2026-12-27)
- Workstream / phase: Design port / 5
- Dependencies: SET-006; REM-T02; REM-T03; REM-T07; REM-T00
- Source: DESIGN; OLD-TASKS FIX-013

Acceptance: Agree complete versus partial submission; collect required representative/legal/address/license fields as applicable; payload validates and persists with recoverable errors.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-27):
- **The contract: setup is partial, the legal registration is complete.**
  - The wizard at `/onboarding` (`app/src/screens/auth/Onboarding.tsx`) is a partial submission. Each step saves by itself, no field is required, and a step can be sent again.
  - The complete submission is `POST /registration` (`registrationSubmit`): legal form, national address, licences and authorized representative. Its form stays in Settings (`BusinessRegistration.tsx`) and a platform operator decides it. The wizard never sends it. Its last step says whether one was submitted and links to Settings.
- **Everything the wizard asks for is now stored.** The city, the branch name and the bay count used to be asked for and dropped. They go through `PATCH /branches/:id` and `POST /service-bays` (`app/src/screens/auth/onboarding-branch.ts`). No route, contract or migration changed.
- **Recoverable.** Each save reads what the server holds and writes the difference, so a retry after a failure adds only the missing bays, and a second visit changes nothing. Bays are never removed: registration creates five starter bays, so the count starts there, and the step says to block one that does not exist. With several branches the wizard does not count bays, because the bay list does not say which branch a bay belongs to.
- **Two ways to lose data, fixed.**
  1. When the organization could not be read, Continue sent blank commercial registration and VAT numbers as `null`, which cleared the stored ones and blocked invoicing.
  2. The working week was never read back, so opening the wizard again replaced the stored hours with the defaults. Days with their own hours keep them.
- **Tests.** `app/tests/auth-onboarding.test.tsx` (33) and `app/tests/onboarding-save.test.tsx` (5); live, `app/e2e/live/fix-013-workshop-setup.spec.ts` registers a new workshop, walks the wizard, and reads every value back.
- **Reached from sign-up.** Registering a garage opens the wizard (decided by the owner, 2026-12-27), and a commercial registration number typed at sign-up is filled in. Fleets, insurers, parts stores and suppliers still go to their own first screen, because the wizard asks about service bays.

### BOARD-001

**Port and verify SignIn**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-28)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-001

Candidate: `Login` `/login`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-28, A015, closed 2026-12-28):
- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-28.
- **Identity.** The board `SignIn` is `Login` at `/login` (`app/src/screens/auth/Login.tsx`), already ported. This card closed the gaps that were left.
- **Fixed: a new workshop saw "Create account" only under Email.** The board shows it whichever way someone signs in. It now stands under both tabs, with "Find a Garage", and steps aside only on the code step.
- **Fixed: the phone tab had none of the board's paired labels.** The two tabs, the number's label and "Send code" now carry both languages, and a well-formed number is confirmed as it is typed.
- **Fixed on a phone:** the "New workshop?" card was squeezed beside its button and is now stacked as the board draws it, and the terms line no longer spills out of the form's card. "Create account" is readable in the dark theme.
- **The code step after "Send code"** is the board `VerifyCode`; see BOARD-002.
- **Tests.** `app/tests/login-phone.test.tsx`, `app/tests/auth-login.test.tsx` and `app/e2e/quadrants/SignIn.spec.ts`; the live lane signs in through the phone tab (`app/e2e/live/board-002-phone-sign-in.spec.ts`).
- **Differences from the design, accepted.**
  - The screen opens on Email; the board opens on Mobile. A texted code needs a message provider, and a staff account holds no sign-in number until its holder adds one (below).
  - One field takes any mobile number with its country code; the board fixes +966 and counts nine digits.
  - "Remember me" starts unticked, because a front desk shares one computer.
  - The buttons stay active and say what is missing; the board greys them out.
  - On a phone the form is a card over the navy header (`C01-SignIn`), and its button is not pinned to the bottom.
  - "WhatsApp updates" is listed as not available yet. The page adds language and region, passkey sign-in and "Find a Garage", which the board does not draw.
- **Found here, since fixed: staff could not sign in by phone.** An account an administrator creates or invites starts with no `users.phone`. Its holder now adds one on the profile page ("Sign-in number"): their password, then the code sent to that number. A customer a workshop invites still has none, because customer accounts are refused there. Tests: `server/tests/sign-in-number.test.ts`, `app/tests/sign-in-number.test.tsx` and, end to end in the live lane, `app/e2e/live/staff-sign-in-number.spec.ts`.

### BOARD-002

**Port and verify VerifyCode**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-28)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-002

Candidate: `OTPVerification` `/otpverification`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-28, A015, closed 2026-12-28):
- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-28.
- **Identity.** The board is two places in the code. `OTPVerification` at `/otpverification` is the port, but nothing in the app opens it. The code a person signing in types is entered on `/login`, after "Send code", and that step had little of the board.
- **Fixed: the code step of `/login` is now the board's** (`app/src/screens/auth/PhoneCodeStep.tsx`): its own title, "Change number", six cells over one field a phone can fill from the message, the count of digits, and "We never ask for this code by phone". The tabs and the other ways to sign in step aside.
- **Fixed: a wrong code was said only in a message that disappears.** It is now under the field, the field is emptied, and the cursor goes back to it. A code the server never judged, because it could not be reached, is kept.
- **Fixed: the resend wait read "(60s)", in English letters on the Arabic page.** It is a clock now. A new code can go by SMS or WhatsApp, whichever the server can send, and is confirmed.
- **`/otpverification`** gained the paired labels, and both screens tie their message to the field for a screen reader.
- **Tests.** `app/tests/login-phone.test.tsx`, `app/tests/auth-verification.test.tsx`, and `BOARD-002-phone-sign-in-refuses-a-wrong-code-and-opens-a-session-on-the-right-one` (`app/e2e/live/board-002-phone-sign-in.spec.ts`), which registers an owner, enters a wrong code and then the right one against the real API and PostgreSQL. The code is read from the API's log: delivery by a real provider is not verified.
- **Differences from the design, accepted.**
  - No choice of branch after the code. The branch comes with the account, and the server has no route to choose one at sign-in.
  - No "tries left" on `/login`. The server gives one answer for a wrong code and an unknown number, so nobody can find out which numbers have accounts.
  - No "Last sign-in" panel: it would show it before the person has proved who they are.
  - The full number is shown on `/login`, because the person just typed it.
  - On a phone the button is not pinned to the bottom.

### BOARD-003

**Port and verify WorkshopSetup**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-28)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; FIX-013; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-003

Candidate: `Onboarding` `/onboarding`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-28, A015, closed 2026-12-28):
- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-28.
- **Identity.** `Onboarding` at `/onboarding` is the board's counterpart. A new owner is taken there after signing up, and FIX-013 made its steps save.
- **Fixed: the last step said importing customers and vehicles was not available.** It is: `/data-import-export` takes both as CSV. The step now suggests it and links to it, and the e-invoicing line links to `/zatca-settings`.
- **Fixed: a registration number was called wrong from its first digit.** The CR and VAT fields count the digits while they are typed ("7 / 10"), confirm the shape when it is right, and refuse at once only what cannot become right: too long, a VAT number not starting with 3, or 15 digits not ending with 3. Arabic digits, and numbers pasted with spaces, are taken. The message is tied to its field for a screen reader. It checks shape only, never whether the registration exists.
- **Fixed: Continue with an unfinished number** showed a message that disappears. The reason now stays beside the button, and the cursor goes to the field.
- **Fixed: a new step opened at the foot of the page.** Each step now opens at its title, which takes the focus.
- **Phone layout.** Title, step, Save and exit and four named step bars are in the navy header; the content has no card around it; the buttons are pinned to the bottom with the reason above them; the bays are one row.
- **Paired labels** on every field and button, both languages on the cities, visible labels on each team row, and no Back on the first step, where it had nothing to go back to.
- **Tests.** `app/tests/auth-onboarding.test.tsx`, `app/tests/onboarding-save.test.tsx`, `app/e2e/quadrants/WorkshopSetup.spec.ts` (both languages, both themes), and `app/e2e/live/fix-013-workshop-setup.spec.ts`, which registers an owner and saves the setup against the real API and PostgreSQL.
- **Differences from the design, accepted.**
  - No field is required. The board holds the reader until the trade name, CR and VAT are complete; here a blank one can be filled in later, and only a wrong one stops them.
  - Each step is saved when the reader continues. The board says "Saved automatically".
  - The team is invited by email, not WhatsApp, because no WhatsApp provider is configured. There is no cashier role, so the front desk role is offered.
  - The logo is PNG, JPEG or WebP. The board also takes SVG.
  - The import takes a CSV file, not Excel.
  - The opening hours can be changed here, and bays can be added but not removed.
  - The last step is headed "Review and start", marks each line Saved or Not stored, and adds a line for the business registration.

### BOARD-011

**Port and verify Customers**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-28)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-011

Candidate: `Customers` `/customers`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-28, A015, closed 2026-12-28):
- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-28.
- **Identity.** `Customers` at `/customers` is the board's counterpart.
- **New read.** `GET /customer-register` and `GET /customer-register/figures` (`customers:v`), over the existing tables and behind row-level security; no migration. A part the person's role may not read (vehicles, visits, invoices, loyalty) arrives as null and is not drawn.
- **Figures.** Customers with this month's additions, active in 90 days with their share, service due, and corporate with their vehicles. Service due opens the list narrowed to those customers.
- **Rows.** The first car by name and plate with how many more, a company's cars as a number, the real date of the last visit, the balance still owed (orange when there is one), and tags for corporate, in shop, service due and the loyalty tier. The phone cards say the same.
- **Search and views.** Search also reaches plates, with or without the space. The views are All, Individuals, Corporate, Service due and Owing a balance, each with its count, and the chosen one is kept in the address.
- **New customer.** The orange action opens the page that takes a customer and their car together, which nothing linked to before.
- **Definitions.** Balance is what is unpaid on issued invoices linked to the customer. Service due is a maintenance reminder that is due, or whose date or mileage has passed. In shop is a job card not yet delivered or cancelled. Last visit is the newest job card.
- **Tests.** `server/tests/customer-register.test.ts`, `app/tests/component/customers-register.test.tsx`, `app/tests/component/customers-port.test.tsx`, `app/e2e/quadrants/Customers.spec.ts` (both languages, both themes), and `app/e2e/live/customers-register.spec.ts` against the real API and PostgreSQL.
- **Differences from the design, accepted.**
  - The Service due figure opens the list; it does not offer to send reminders to everyone at once.
  - The workshop's own loyalty tier name is shown instead of "VIP".
  - "Add Customer" stays beside the orange action, for someone with no car yet. A role that may not add vehicles sees only that button.
  - Edit and Delete stay on each row. The board has only Call and Open. "Open" reads "Open profile", because "Open" alone is translated as a state in Arabic.
  - A company opens its customer profile, not the fleet account.
  - The import takes a CSV file, not Excel.
  - The branch name is not shown under the title.
  - The demo build has no invoices, visits or reminders, so it keeps two figures, three views and the lifetime spend.

### BOARD-012

**Port and verify CustomerProfile**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-28)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-012

Candidate: `CustomerDetail` `/customer-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-28, A015, closed 2026-12-28):
- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-28.
- **Identity.** `CustomerDetail` at `/customer-detail` is the board's counterpart.
- **New read.** `GET /customer-register/:id` (`customers:v`): the tier, visits, average invoice, balance, each car's state and next service, declined work, ratings, contact preference and marketing decisions. A part the person's role may not read arrives as null and is not drawn.
- **Staff notes.** The Notes tab, over a new table (`server/drizzle/0220_customer_notes.sql`). `GET` and `POST /customer-register/:id/notes`: whoever may open the customer reads them, whoever may edit the customer adds one. Each keeps its author and time, and none can be edited or removed. The customer reads none, in the route and in the database. The audit trail records that a note was added, not its text.
- **Erasure.** Erasing a customer clears the text of the notes about them, as it clears `customers.notes`; who wrote each and when stay. It is a retention class of its own (`customer_note`).
- **Contact and consent, read-only.** The language and channels the customer chose in their portal, and their latest marketing decision on each channel with its date. A technician is not shown the contact preference: the database lets them read only their own.
- **Actions.** WhatsApp opens a chat with the customer's mobile. A car added from the profile is the customer's, and a job card opened from it is already in their name. A service that has come due is suggested, and its reminder is sent only when somebody presses Send.
- **Tests.** `server/tests/customer-register.test.ts`, `server/tests/customer-notes.test.ts`, `server/tests/retention-coverage.test.ts`, `app/tests/component/customer-profile.test.tsx`, `app/tests/component/crm-detail-screens.test.tsx`, `app/e2e/quadrants/CustomerProfile.spec.ts` (both languages, both themes), and `app/e2e/live/customer-profile.spec.ts` against the real API and PostgreSQL.
- **Differences from the design, accepted.**
  - The marketing switch is a status. Only the customer changes it, from their own account.
  - Service updates lists the channels the customer chose, or says none was chosen. The board draws WhatsApp as always on.
  - The workshop's own loyalty tier name is shown instead of "VIP".
  - The suggestion names a service that is due or near from the car's own reminder; the board's wording assumes a predicted one.
  - The Calls and Accounting tabs, the documents, and Edit and Delete stay; the board has none of them.
  - The demo build has no server, so it shows no notes, consent, suggestion or tier.

### BOARD-013

**Port and verify Vehicles**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-28)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-013

Candidate: `Vehicles` `/vehicles`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-28, A015, closed 2026-12-28):
- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-28.
- **Identity.** `Vehicles` at `/vehicles` is the board's counterpart.
- **New read.** `GET /vehicle-register` and `GET /vehicle-register/figures` (`vehicles:v`), over the existing tables and behind row-level security; no migration. A part the person's role may not read (whose car it is, the shop, bookings) arrives as null and is not drawn.
- **Figures.** All vehicles split into individuals and fleet, in the shop now split into those in a bay and those waiting, service due, and papers ending within 30 days. The last three open the list narrowed to the vehicles they count.
- **Rows.** The real date of the last visit (a cancelled job is not one), or today's booking until the car arrives; the next service as due now, about how many kilometres are left, or when it falls; and tags for in shop, waiting for parts, service due, the paper that is ending by name, and fleet.
- **Search and views.** The views are All, In shop, Service due, Docs expiring, Fleet and Inactive, each with its count, over every vehicle rather than the page on screen. The chosen one is kept in the address. The list says how many of the total are shown. A plate is found with or without its space or hyphen, and in Arabic digits.
- **Definitions.** In shop is a job card not yet delivered or cancelled; in a bay is one of those with a bay set. Waiting for parts is an open parts hold on such a card. Service due is a maintenance reminder that is due, or whose date or mileage has passed; near is within 1,000 km or 30 days. A paper that has already ended counts with those ending within 30 days. Fleet is a vehicle owned by a corporate customer.
- **Tests.** `server/tests/vehicle-register.test.ts`, `app/tests/component/vehicles-board.test.tsx`, `app/tests/component/crm-vehicles.test.tsx`, `app/e2e/quadrants/Vehicles.spec.ts` (both languages, both themes), and `app/e2e/live/vehicles-register.spec.ts` against the real API and PostgreSQL.
- **Differences from the design, accepted.**
  - "Add New Vehicle" opens the vehicle form, for a car whose owner is already on file. The page for a new customer and their car, which the board's button opens, is offered beside it.
  - "Inactive" is added to the views, because a retired car could not be found otherwise.
  - "Scan VIN" is a camera button beside the search, in the phone app only.
  - A technician does not see the shop, fleet or booking parts. They see only their own job cards, so the answer would be wrong.
  - Edit and Delete stay on each row.
  - The demo build has no visits, reminders or papers, so it keeps two figures and the status views.

### BOARD-014

**Port and verify VehicleProfile**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-29)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-014

Candidate: `VehicleDetail` `/vehicle-detail`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-29, A015, closed 2026-12-29):

- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-29.
- **What was checked.** The page was ported on 2026-11-12. The remaining gaps were the parts the design draws and nothing held: the car's specs, Transfer owner, the reminder for declined work, telling the customer about a paper, and the mileage suggestion. The product owner decided each on 2026-12-29.
- **Specs.** Engine, gearbox, colour, fuel, engine oil and tyre size are optional fields on the vehicle form (migration `0224`). Staff type them; none is read from the VIN. The page shows only the ones filled in.
- **Transfer owner.** Staff pick an existing customer and a date. In one save the car moves to them, the old owner's role (and their role as the payer) ends that day, and the new one starts. Past job cards and invoices stay with the old owner. A future date, the same owner, and a date before the current owner's role began are refused.
- **Deferred work.** "Set reminder" on each line, filled in at 1,000 km and 30 days, both editable. One open reminder per line. When it is due the team is told; nothing is sent to the customer by itself.
- **Papers.** A paper ending within 30 days, or ended, offers "Text customer" and "WhatsApp". The text goes to the owner's number once a day at most, respects their message choices, and the page says when the last one was sent. It is marked sent only when a real provider accepted it. WhatsApp opens on the member of staff's device with the same message; nothing is recorded, because the system cannot see it.
- **Suggestion only.** The month of the next service, from the car's own odometer readings and the nearest mileage it is due at. Drawn only with readings at least 60 days apart, and never more than two years ahead.
- **New job card** opens the job card form with this car and its owner filled in.
- **Tests.** `server/tests/vehicle-profile-actions.test.ts`, `app/tests/component/vehicle-profile-actions.test.tsx`, `app/tests/component/service-forecast.test.ts`, `app/tests/component/vehicle-expiry.test.tsx`, `app/tests/component/crm-detail-screens.test.tsx`, `app/e2e/quadrants/VehicleProfile.spec.ts` (both languages, both themes), and `app/e2e/live/vehicle-profile.spec.ts` against the real API and PostgreSQL.
- **Not verified.** Delivery of a real text. The wording has to be registered with the SMS provider before Saudi networks will carry it (G-26).
- **Differences from the design, accepted.**
  - The specs are typed by staff, so the caption "decoded from VIN" is not shown.
  - The declined-work reminder is set by a button. The design words it as automatic.
  - A paper has two buttons, a text and WhatsApp, where the design has one.
  - Dates are shown in the app's usual date style. The suggestion shows its month in both calendars.
  - Kept although the design does not draw them: Book appointment, Edit, Delete, the next service due, estimates, party roles, part warranties and document verification.
  - The demo build has no papers, declined work or readings, so those parts are empty there.

### BOARD-029

**Port and verify Reviews**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-29)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-029

Candidate: `Customer-Reviews-Ratings`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-29, A015, closed 2026-12-29):

- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-29.
- **Screen.** `/customer-reviews-ratings` opens on the reviews that need a reply, with Low (3 or fewer) and All. Each shows the customer, stars, day, comment, job and car. The page, its totals and its filters are read from the server, 25 at a time.
- **Replies.** Send saves the reply in the customer's own messages, which they read in their app, and the review shows "Replied" with who answered. "Open in WhatsApp" opens the same words on the staff member's device; they send it themselves, and the page never says it was delivered. The draft is in the customer's language.
- **Low ratings.** A rating of 3 or fewer left in the customer app alerts the owner and managers at once, with the stars and the job number. "Assign call" gives one person a high-priority call due today (migration `0226`, `crm_tasks.feedback_id`), one per review. Only staff who can open a task of the visit's branch are offered. The review then shows who has it, and when it is done.
- **Asking for a rating.** When a finished visit's invoice is paid in full, or a visit already paid for is finished, the customer gets one notice in their app, which opens the rating form. Nobody is asked twice about a visit, after rating it, or after turning service messages off on every channel. No SMS is sent.
- **Figures.** Average, spread and share of customers who rated, over the last 90 days. The suggestion counts set Arabic and English words for five subjects in the last 10 written reviews below 5 stars, and appears only from 5 such reviews and 3 mentions.
- **Tests.** `server/tests/reviews.test.ts`, `server/tests/crm-feedback-summary.test.ts`, `packages/contract/test/reviews.test.ts`, `app/tests/component/customer-reviews.test.tsx`, `app/e2e/live/reviews.spec.ts` (payment to answered review, with axe), `app/e2e/quadrants/Reviews.spec.ts`.
- **Not verified.** Delivery of a WhatsApp message staff send, and the Arabic wording by a native reader.
- **Differences from the design, accepted.**
  - A WhatsApp button is added beside Send and Edit.
  - The draft for a low rating says the branch manager will call "to go over what happened". The design's draft names the invoice and the appointment, which the system cannot know from a comment.
  - "Assign call" asks who will call, and the call is due today. The design gives it to the branch manager "before 5:00 pm".
  - The low-rating card says managers are told at once, not "within an hour".
  - The suggestion states the count only. The design also advises sending a message automatically, which nothing here does.
  - The card shows the customer's own words. An older low rating has its own "Assign call" in the list.
  - A low rating that staff type in for a customer does not send the alert; it is on this page like any other.
  - The demo build stores no replies or calls, so it lists its reviews without them.

### BOARD-030

**Port and verify Campaigns**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-29)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-030

Candidate: `Campaigns` `/campaigns`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-29, A015, closed 2026-12-29):

- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-29.
- **Screen.** `/campaigns` shows the four figures, a new campaign, the automated campaigns and the list of what was scheduled and sent. The email, SMS and WhatsApp campaign pages are unchanged.
- **Scheduling.** A campaign is saved with its audience, words and time (now, Sunday 9 AM on the workshop's clock, or a chosen time up to 90 days ahead). The API sends it one message at a time, up to 200 a minute for each workshop (`server/src/jobs/campaign-sends.ts`, migration `0227`), and reads consent just before each one, so the audience is not limited to 100. It can be cancelled until it begins. Every message is written down before it leaves and is never sent twice, even after a restart.
- **Consent.** Only customers who agreed to offers on that channel are counted, listed and written to. It is asked again right before sending. With nobody agreed there is no send. The screen cannot record a consent.
- **Audiences.** Service due, not in for 6 months, owners of the workshop's most common make, and no A/C service this year. Several can be combined; a customer in any of them is included once, and one phone number gets one message.
- **Results.** A booking counts when the customer was sent a campaign and booked within 14 days; if several reached them the latest counts. Revenue is what was invoiced on those visits, less credit notes. Cancelled bookings do not count.
- **Automated campaigns.** All three start switched off. Once a day between 9 AM and noon the API sends those switched on: service due and win-back to customers who agreed, the same one at most once in 90 days, and at most one of the two in 14 days; the booking reminder the day before, once per booking.
- **Access.** Reading needs CRM view, scheduling and cancelling need CRM edit. Staff who see one branch write to that branch's customers only. The switches are for people who see every branch.
- **Tests.** `server/tests/campaign-sends.test.ts`, `packages/contract/test/campaigns.test.ts`, `app/tests/component/campaigns-board-consent.test.tsx`, `app/e2e/live/campaigns.spec.ts` (with axe), `app/e2e/quadrants/Campaigns.spec.ts`.
- **Not verified.** Delivery by a real SMS or WhatsApp provider, and the Arabic wording by a native reader. The live test stack in CI has no way to send messages, so there it checks that the page says so and offers no send; scheduling, cancelling and withdrawing consent were run on it locally with test messages.
- **Differences from the design, accepted.**
  - The form also has a campaign name and the message itself. The design shows only a template's name; here a saved template fills in the message, and the link opens the templates page.
  - It shows how many messages will go, not a price. The system holds no price for an SMS.
  - The booking reminder shows the share of reminded customers who did not come. The design's "38% fewer no-shows" needs a comparison the system does not have.
  - The booking reminder goes to every customer who has not turned booking messages off, not only to those who agreed to offers, because it is about their own booking.
  - Service due and win-back also skip a customer who has a booking coming or a car in the workshop.
  - A list of scheduled and sent campaigns is added, with Cancel and each one's results.
  - A notice says when messages are not set up, or are only being tested.
  - Opt-outs are the customers who stopped offers this month, out of those who agree now plus those who stopped.
  - Saved customer segments, and the reach, opens and clicks recorded by hand, are on the email, SMS and WhatsApp campaign pages, no longer here.
  - The text does not add how to stop offers; customers do that in their app's notification settings.
  - The demo build shows no figures and sends nothing.

### BOARD-037

**Port and verify CustomerHome**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-30)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-037

Candidate: `CustomerApp.Home` `/customer-app/home`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-30, A015, closed 2026-12-30):

- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-30.
- **Screen.** `/customer-app/home` now follows the board: greeting by time of day, the car in the workshop, what waits for the customer's answer, three shortcuts, their cars, and one suggestion. It was ported before from an older drawing, with another order and content.
- **Car in the workshop.** Five named stages. The approval stage turns orange only when an estimate for that car waits on the customer. A car that is ready stays on the page until it is collected; before, it disappeared. The time is the job timer's estimate, or else the time the customer was told, with the date when it is not today. "Track details" opens that job.
- **Approvals.** Each waiting estimate has its own card with the number of items and their names (`approval.items` in `GET /customer-app/work`, names only, no price). If approvals cannot be read, the page says so.
- **Cars.** "In the workshop" comes from the open job cards. "Service soon" and the suggestion come from the workshop's own service interval and the car's last service (`GET /portal/customer/reminders`): shown from 30 days before the date, and not suggested for a car that is already booked.
- **Bell.** The orange dot was always lit. It now shows only when there are unread notifications, and the count is read aloud.
- **Tests.** `server/tests/customer-work.test.ts`, `app/tests/component/customer-app-workshop-flow.test.tsx`, `customer-app-mobile.test.tsx`, `customer-app-home.test.tsx`, `customer-app-notifications.test.tsx`, `app/e2e/quadrants/CustomerHome.spec.ts`, `app/e2e/live/customer-tracks-job.spec.ts` (home to approval on a real server, with axe).
- **Not verified.** The Arabic wording by a native reader.
- **Differences from the design, accepted.**
  - The suggestion gives a date, not "in about 600 km". The reminders by distance are kept from customers by a rule in the database (migration `0139`). A workshop that has not set a service interval shows no suggestion.
  - The greeting uses the full name. The first word of a name such as عبد الله is not a name.
  - The next appointment is shown under the cars when there is one. The board has no place for it.
  - "My Garage" beside the list of cars leads to all of them and to adding one. The list shows five.
  - The suggestion has a "Book appointment" link; the board only asks.
  - The approval card counts the items and does not call them "additional", because a first estimate waits here too.
  - The app's header keeps the theme button beside the bell, as on every customer page.
  - Most labels are in the reader's language only, as on the other customer pages.
  - Removed with the older drawing: the "Book Service" bar, "Track my car" and "Service history". Booking is a shortcut, tracking is on the car's card, and past visits are under Bookings.

### BOARD-048

**Port and verify NewCustomer**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-30)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-048

Candidate: `Customers` (create form). Identity: `NewCustomer` at `/customers/new` (confirmed from the design file its header names). Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-30, A015, closed 2026-12-30):

- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-30.
- **What was missing and now works.** A company's VAT number is asked for and kept on its accounting record, where new invoices take it from. «Check in now» opens the new job card form with the customer and the car already chosen. The customer found under a number is shown with their cars and how often they came. The model year is asked for (filled in from the VIN) and the car is filed under its brand, series and year.
- **Caught before anything is saved.** A plate or VIN already on file is named with a link to that car, so a refused car no longer leaves a customer behind without one. The mobile number is compared as a number, however it was spaced or in whichever digits it was typed; it used to be searched by its last four digits. When the number belongs to a customer this member of staff cannot see, the page says so.
- **Found on the way.** Correcting a car's make and model through the edit form left its old brand, series and year behind. The server now forgets them.
- **Tests.** `app/tests/new-customer.test.tsx` (21), `app/e2e/quadrants/NewCustomer.spec.ts` (36 across the four theme and language combinations), `app/e2e/live/new-customer.spec.ts` on a real server as the front desk, with accessibility checks, and `server/tests/vehicle-owners.test.ts`.
- **No migration, no new route, no new dependency.** No government or outside service is called; the VIN is read offline.

**Differences from the design, accepted.**

- «Different person» asks for that person's own mobile number. The design would save two customers with one number, but a number is unique in a workshop: sign-in, calls and messages find the customer by it.
- The VIN stays optional, and the make and model are always shown. The design makes decoding the VIN a condition of saving.
- The model and the engine are not read from the VIN. Each maker codes them privately, so the panel shows the maker, the country and the year, and the model is typed.
- The company VAT number is optional. If it is refused the customer and the car are still saved, and the page says where to add it.
- The plate also takes foreign, diplomatic, temporary and custom plates.
- Visits are left out for staff who may not see every job card.

### BOARD-056

**Port and verify FleetPortal**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-30)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-056

Candidate: `FleetManagement`. Identity: `FleetPortal` at `/fleet-portal`, the fleet manager's own page (confirmed from the design file its header names). `FleetManagement` is the staff's list of fleets, a different screen. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-30, A015, closed 2026-12-30):

- **Disposition:** closed. The product owner accepted the differences from the design listed below on 2026-12-30.
- **What was missing and now works.** The approval card shows the plate, what the customer reported, the inspection photos the workshop released, each line's total and VAT. Cars in the workshop show where they stand and when they were promised. The invoices card shows the fleet's unpaid invoices with the total and days overdue, and the next days with two or more fleet bookings.
- **The other half of a question.** A fleet's approval, refusal or question used to reach nobody. Advisors and managers now get an in-app notice, the estimate page shows what the fleet said, and staff type a reply there that the manager reads in the portal. The page also says when the total changed after the fleet approved it. The fleet's approval still does not approve the estimate: that stays the workshop's own step.
- **Every branch, reading only (migration 0228, number approved by the product owner).** A manager used to see only the cars at the branch their login belongs to. The database now opens the fleet's rows at every branch, for reading, and only while the portal is being served; the same login's other pages are unchanged. Another fleet, another workshop and a customer who manages no fleet see nothing.
- **Tests.** `server/tests/fleet-portal-branches.test.ts` (67) and `fleet-portal-budget.test.ts` on a real database, `app/tests/component/fleet-portal.test.tsx`, `fleet-portal.phone.test.tsx`, `estimate-fleet-decision.test.tsx`, `app/e2e/quadrants/FleetPortal.spec.ts`, and `app/e2e/live/fleet-portal.spec.ts` on a real server (ask, answer, approve) with accessibility checks.
- **No new dependency.** No government or outside service is called.

**Differences from the design, accepted.**

- «Pay» is not a button. The workshop takes one payment for one invoice, and a statement is several, so the card says to contact the workshop.
- Videos are not shown. A video on an estimate is for staff only.
- The invoices are listed one by one under one total, not as one statement per month.
- «Your question» shows who has it as "the workshop", not a named advisor.
- After an approval the page does not promise a finish time; the time appears on the car once the workshop sets one. After a refusal it does not name a diagnosis fee.
- The date is Gregorian and the line under the greeting names the fleet, since the page covers every branch.
- The page uses the app's own header and menu instead of a separate one.

**Not in this card.** Setting a fleet's budget, limit and managers belongs to BOARD-057 (FleetAccount), which built it.

### BOARD-057

**Port and verify FleetAccount**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — ported and accepted (product owner, 2026-12-31)
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-057

Candidate: `FleetContract`. Identity: `FleetContract` at `/fleet-contract?id=`, the workshop's page for one fleet (confirmed from the design file its header names). Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-31, A015):

- **Disposition:** built and tested. The product owner accepted the differences from the design listed below on 2026-12-31.
- **What was missing and now works.** Staff choose which customers belong to the fleet and which of them manage it, set the amount approved without asking and the monthly budget, and record the agreed terms. This closes the gap BOARD-056 left: a fleet's portal no longer has to be switched on through the API.
- **True figures.** The page counted vehicles and jobs from two stored numbers that nothing kept up to date, and listed only the fleet cars that fell in the first page of all vehicles. The server now counts them, says where each car stands, and puts those that need something first.
- **Agreed terms (migration 0230, number approved by the product owner).** Labour rate, parts discount, days to pay and credit limit, with how much of the limit is used. They are a record for staff: no estimate or invoice changes from them, and no job is refused.
- **Statement.** One button puts the amount owed in the app of each manager who can sign in, in their language, at most once an hour. The other opens WhatsApp with the message ready for staff to send. The notice opens the fleet portal.
- **Taking a customer off a fleet** ends their fleet portal access. Moving a customer to another fleet no longer carries the manager role along.
- **Who sees what.** A branch's staff see and change their own branch's customers and see its vehicles, and the page says so. The balance and the budget cover every branch, because the fleet has one of each. Each part follows the role's own permission and says when it is hidden.
- **Tests.** `server/tests/fleet-account.test.ts` (17) on a real database, `app/tests/component/fleet-account-live.test.tsx` (12), `app/e2e/quadrants/FleetAccount.spec.ts`, and `app/e2e/live/fleet-account.spec.ts` on a real server (add, manager, limit, terms, statement, remove) with accessibility checks.
- **No new dependency.** No government or outside service is called; the WhatsApp link opens the app on the staff member's own device.

**Differences from the design, accepted.**

- «Auto-approve up to» compares the total including VAT, as the fleet portal does; the board says excluding VAT. It also offers "Ask every time" and an amount of your own, and has a Save button.
- «This month» is the approved work of the month against the budget, the same figure the fleet's manager sees.
- «Cost per km» covers the whole record, not the last 12 months.
- The labour rate and parts discount are shown without the workshop's usual price beside them.
- The balance names the days overdue, not a monthly statement: the fleet owes on separate invoices.
- Not shown, because nothing stores them: the fleet's VAT number, a vehicle's insurance-claim status and the contract PDF. The service promise stays in its own box.
- «Preview client portal» is not there: the portal opens for the manager's own login only.
- The page adds the customers of the fleet, the monthly budget, the price list, the contract history, and the renew and revision buttons.

### BOARD-058

**Port and verify Inbox**

- Priority / suggested owner: P2 / Unassigned
- Status: Awaiting acceptance — built and tested, 2026-12-31
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-058

Candidate: `CallCenter` `/call-center`. Identity: `Inbox` at `/inbox`, not the candidate (confirmed from the design files its header names; `/call-center` is the Agent Console). Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

Evidence (2026-12-31, A015):

- **Disposition:** built and tested. Waiting for the product owner to accept the differences from the design listed below.
- **What was missing and now works (migration 0231, number approved by the product owner).** Each member of staff has their own count of unread portal messages. The first to reply holds the conversation, and a colleague can take it over. A conversation can be closed, and opens again by itself when the customer writes. The list can show open conversations, your own, or closed ones.
- **One true list.** The page used to join three separate reads in the browser: the 25 newest calls, and the newest portal messages and chats, so an older unanswered customer could be missing. The server now returns one list of up to 200 conversations, only of the kinds the role may read, and says when there are more.
- **Quick replies.** Managers write up to 12, in Arabic and English. One tap puts the wording in the customer's language in the reply box; nothing is sent until staff press send. The list starts empty.
- **Pay link and photos.** One button puts a notice in the customer's app, in their language, at most once an hour; it opens the invoice to pay, or the inspection photos the workshop released. The other opens WhatsApp with the same words for staff to send.
- **The customer beside the conversation** is found by their record, no longer by a matching name: tier, visits, balance, preferred channel, open job cards with stage and promised time.
- **Fixed on the way.** The portal reply box accepted 4,000 characters though the server takes 2,000. A long conversation opened at its oldest message. The customer's app did not open a notice about payment.
- **Who sees what.** A branch's staff see conversations of the customers they may read. The unread mark is private to its reader. Customers and outside parties read none of the three new tables.
- **Tests.** `server/tests/inbox.test.ts` (19) on a real database, `packages/contract/test/inbox.test.ts`, `app/tests/inbox.test.tsx` (16), `app/tests/customer-app-payments-live.test.tsx`, `app/e2e/quadrants/Inbox.spec.ts`, and `app/e2e/live/inbox.spec.ts` on a real server (unread, reply, pay link, take over, close, reopen) with accessibility checks.
- **No new dependency.** No government or outside service is called; the WhatsApp link opens the app on the staff member's own device.

**Differences from the design, for the product owner to accept.**

- WhatsApp, SMS and email conversations are not there. The system sends on those channels but does not receive; the page says so. `docs/messaging/inbox-open-questions.md` lists what the provider must answer first.
- Only portal messages have an unread count. Customers cannot write in a chat, and a call is a record.
- A message a colleague has already answered no longer counts as unread for the others.
- A call is closed on the Agent Console, where its follow-up is recorded, not here.
- «Call» opens the device's own dialler.
- The pay link opens the invoice when one is owed, and the list of invoices when there are several.
- On a phone the list and the conversation are two screens.
- The page adds the follow-ups due today, and buttons to close, reopen and take over a conversation.

### BOARD-059

**Port and verify CallScreen**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-059

Candidate: `CallCenter` `/call-center`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-060

**Port and verify NotificationSettings**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-060

Candidate: `Notifications`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-074

**Port and verify FleetPlan**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 5
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-074

Candidate: fleet. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### LIVE-D09

**CRM calendar opens on an old month**

- Priority / suggested owner: P3 / Unassigned
- Status: Closed — fixed for this release (product owner, 2026-12-28)
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D09

- /crmcalendar opens on July 2026 on 11 November 2026.
- Expected: current month or an explicit indication that the demo is pinned to sample dates.
- Priority: P3. Could be intentional demo behavior; calendar navigation was not tested.

Acceptance: Confirm intended calendar date policy; default to current month or prominently disclose pinned demo period. Verify next/previous navigation and timezone boundary behavior.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-28):
- **Reproduced and fixed.** `/crmcalendar` opened on whichever month held the most tasks. It now opens on the current month by the workshop's own clock, with today marked and its tasks listed. In the demo build, whose tasks are all from July 2026, an empty month says so and offers "Go to July 2026".
- **Navigation.** Previous, Next and a Today button, also across the turn of the year. A new task is offered the selected day, which starts as today.
- **Two more faults found and fixed.**
  1. The calendar read the first 25 tasks only, oldest first, so new tasks were missing in a workshop with more. It now reads them all.
  2. On a phone, which has no grid to tap, only the first busy day of a month could be seen. The whole month is now listed day by day, and New Task is there too.
- **Tests.** `app/tests/component/crm-calendar-feedback.test.tsx` covers the current month, 21:30 UTC on 31 July opening on August in Riyadh, the turn of the year, 230 tasks, and the phone list. Live, `app/e2e/live/live-d09-crm-calendar.spec.ts` adds 26 old tasks and one for today, and reads today's back after a reload and from a fresh session.

### API-005

**Customer feedback save**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed — connected for this release (product owner, 2026-12-27)
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18; SAL-PARITY; SAL-D1
- Source: LIVE unavailable-feature table and page inventory; FOCUSED SAL-04

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /customer-feedback. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success. Focused SAL-04: Fixture mode shows an error, retains a non-success state, and never claims recording. Live success appears only after the API accepts the write and the record can be read back after reload/fresh session. Category ratings and comments retain the documented serialization.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-27):
- **Connected.** `/customer-feedback` saves through `POST /customer-feedback` into `customer_feedback`, behind the `crm` module's create right. The thank-you panel appears only after the server accepts the write.
- **Demo build.** The submit is refused in plain words, the form stays, and nothing says it was recorded.
- **What is kept.** The overall rating, the comment, and the job card. The four category ratings are written into the comment, for example `(Work Quality 4/5)`.
- **Tests.** `SAL-04-fixture-feedback-refusal-never-claims-recorded` (`app/e2e/sal-batch-1.spec.ts`) and `SAL-04-live-feedback-success-requires-reload-persistence` (`app/e2e/live/sal-write-integrity.spec.ts`), both passing. The live one reads the row back after a reload and from a fresh session. No code changed for this card.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>



### Source finding SAL-04 — Feedback claims recording but resets after reload (High)

**Observed.** A five-star submission shows “Your rating has been recorded” although reload restores an empty form and there is no writable API.

**Current-source diagnosis.** `app/src/screens/registry/CustomerFeedback.tsx` sets `submitted` only after `useCreate('feedback')` resolves. The mutable fixture repository currently resolves locally, so the durable-success copy is misleading. The screen comment says fixture submission refuses, demonstrating the same contract drift as D1.

**Implementation.**

1. Apply D1 centrally. Under the recommended policy, `useCreate('feedback')` rejects and the existing error path displays the localized no-API refusal.
2. Do not set `submitted` on refusal. Never show “recorded” for a temporary/local-only mutation.
3. If Product selects the temporary alternative, replace the success panel with explicit temporary-session wording and do not call it recorded; the recommended policy remains refusal.
4. In the writable lane, create isolated feedback tied to a generated completed job/customer where required, then prove it through an authorized readback after reload/fresh session. Do not contact a customer or send a message.

**Files.** `app/src/screens/registry/CustomerFeedback.tsx`, `app/src/screens/registry/writes.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, `app/e2e/crm-lead-conversion.spec.ts`, and the feedback route/tests if writable readback exposes a contract gap.

**Acceptance.** Fixture mode shows an error, retains a non-success state, and never claims recording. Live success appears only after the API accepts the write and the record can be read back after reload/fresh session. Category ratings and comments retain the documented serialization.

**Regression.** `SAL-04-fixture-feedback-refusal-never-claims-recorded` and `SAL-04-live-feedback-success-requires-reload-persistence`.

Regression lane mapping from source §9:

| SAL-04 | `SAL-04-fixture-feedback-refusal-never-claims-recorded`; `SAL-04-live-feedback-success-requires-reload-persistence` | Yes | Yes | Feedback API readback if needed |

</details>

### API-009

**Manual call logging and telephony disposition**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed — manual logging connected; telephony not integrated (product owner, 2026-12-27)
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /call-center. Related board tasks (coordinate; identity must be confirmed): BOARD-058, BOARD-059.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-27):
- **Disposition.** Manual call logging is connected. Telephony is not integrated: no provider has been chosen (G-17, `docs/gov-access/telephony.md`). The console says so, and draws no ringing call, answer button, timer or queue.
- **Manual logging.** `/call-center` writes `/call-logs` and works the follow-up queue; `/call-center/logs` lists, filters and exports. Only the call centre role records; the owner and manager read and export; advisors and the front desk read. In the demo build the form is disabled and records nothing.
- **Three faults found and fixed.**
  1. A caller typed as `055…` was not found, because customers' numbers are stored as `+966…` and the search compared the text. The screen then said no customer has the number. A whole number now matches however it is written, in every search that covers a phone (`server/src/query.ts`).
  2. The caller card picked "Booked today" and the last job card by customer name, so it could show another customer's with the same name. It now goes by the customer record, and the link lists leave out rows that name somebody else.
  3. The card said "Incoming call" when the agent had picked Outbound.
- **Tests.** `server/tests/call-logs.test.ts` (roles, tenant isolation, links, lifecycle, number spellings); `app/tests/component/call-center.test.tsx` and `call-center-logs.test.tsx`; live, `app/e2e/live/api-009-call-logging.spec.ts` logs a call, reads it back after a reload and from a fresh session, and resolves its follow-up.

### SAL-02

**Lead creation throws after a success toast (High)**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed (product owner, 2026-12-27)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-02

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: High.

Acceptance: A complete valid lead either returns an honest fixture refusal or renders as a coherent row; success and runtime failure never coexist; all rendered enum values are known and localized; live creation persists.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-27):
- **Not reproduced on current code.** A valid lead is saved and shown as a whole card, and is still there after a reload and from a fresh session. The demo build refuses the save, with no "Lead added" and no page error.
- **Tests, all passing.** `SAL-02-created-lead-row-has-normalized-display-values` (`app/tests/component/sal-batch-1.test.tsx`), `SAL-02-lead-create-never-combines-success-and-pageerror` (`app/e2e/sal-batch-1.spec.ts`) and `SAL-02-live-lead-create-reload` (`app/e2e/live/sal-write-integrity.spec.ts`). No code changed for this card.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** A valid lead produces “Lead added” and then “Cannot read properties of undefined (reading replace)” with the global error boundary.

**Current-source hypothesis.** `app/src/screens/crm/LeadFormModal.tsx` awaits create, shows the toast, and closes; `app/src/screens/crm/pipeline.tsx` immediately renders the created row. `app/src/screens/crm/shared.tsx` calls `value.replace` in `Tone`, so a missing or invalid display value is a plausible crash point. The deployed stack was not captured, so this remains a hypothesis until reproduced.

**Implementation.**

1. Capture the exact undefined field and determine whether it is omitted by the form, mock repository, or API presenter.
2. Normalize lead stage/status/source values at the repository boundary using the contract vocabulary. Keep display components defensive as secondary protection, with an intentional fallback rather than an exception.
3. Make success contingent on a completed accepted write. Under D1 refusal, show no “Lead added” toast and insert no row.
4. Verify English/Arabic and desktop/mobile pipeline rendering. Add live create/reload/fresh-session coverage.

**Files.** `app/src/screens/crm/LeadFormModal.tsx`, `app/src/screens/crm/pipeline.tsx`, `app/src/screens/crm/shared.tsx`, `app/src/data/repository/mock.ts`, `app/src/data/http/repository.test.ts`, and the lead presenter/route reached through `app/src/data/repository` if live normalization is implicated.

**Acceptance.** A complete valid lead either returns an honest fixture refusal or renders as a coherent row; success and runtime failure never coexist; all rendered enum values are known and localized; live creation persists.

**Regression.** `SAL-02-created-lead-row-has-normalized-display-values` (unit), `SAL-02-lead-create-never-combines-success-and-pageerror` (fixture), and `SAL-02-live-lead-create-reload` (writable).

Regression lane mapping from source §9:

| SAL-02 | `SAL-02-created-lead-row-has-normalized-display-values`; `SAL-02-lead-create-never-combines-success-and-pageerror`; `SAL-02-live-lead-create-reload` | Yes | Yes | Lead row normalization unit |

</details>

### SAL-03

**Convert to Opportunity is a silent no-op (High)**

- Priority / suggested owner: P1 / Unassigned
- Status: Closed (product owner, 2026-12-27)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-03

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: High.

Acceptance: Every click produces an observable result. Fixture mode refuses honestly; writable mode creates exactly one opportunity and persists the converted lead after reload/fresh session; repeat conversion is idempotent or returns the existing result without duplication.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-27):
- **Not reproduced on current code.** Converting opens a dialog. On a real server it creates one opportunity and the lead stays converted after a reload. Converting again does not create a second one. The demo build refuses in plain words and leaves the lead as it was.
- **Tests, all passing.** `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change` (`app/e2e/sal-batch-1.spec.ts`), `SAL-03-live-conversion-creates-one-opportunity-and-persists` and `SAL-03-conversion-repeat-does-not-duplicate` (`app/e2e/live/sal-write-integrity.spec.ts`). No code changed for this card.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** On Tariq Al-Dosari’s lead, conversion leaves stage, content, and URL unchanged and provides no status or error.

**Parity note and source direction.** Current `app/src/screens/crm/LeadDetail.tsx` opens `app/src/screens/crm/ConvertLeadModal.tsx`; `app/src/screens/crm/api.ts` posts `crm/leads/:id/convert` and refuses fixture mode. The modal invalidates lead/opportunity queries, shows success, and navigates only after the request resolves. This differs from the deployed no-op and may already be newer correct behavior.

**Implementation.**

1. Reproduce against the release SHA and current branch. If current behavior already opens a modal and reports fixture refusal, treat deployment parity as the first fix rather than replacing the modal.
2. Keep the action unavailable on converted leads. While pending, prevent duplicate submission and expose progress.
3. Fixture acceptance is an explicit localized refusal, unchanged lead stage, no success toast, and no opportunities navigation.
4. Writable acceptance is one transaction: one opportunity, converted lead, query refresh, and navigation to the new opportunity/list. Repeating the request or double-clicking must not create a duplicate.
5. Confirm the server’s idempotency behavior with an API regression; do not infer it solely from a toast.

**Files.** `app/src/screens/crm/LeadDetail.tsx`, `app/src/screens/crm/ConvertLeadModal.tsx`, `app/src/screens/crm/api.ts`, the CRM conversion route and its existing server tests (locate from the `crm/leads/:id/convert` registration during reproduction), and `app/e2e/crm-lead-conversion.spec.ts`.

**Acceptance.** Every click produces an observable result. Fixture mode refuses honestly; writable mode creates exactly one opportunity and persists the converted lead after reload/fresh session; repeat conversion is idempotent or returns the existing result without duplication.

**Regression.** `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`, `SAL-03-live-conversion-creates-one-opportunity-and-persists`, and `SAL-03-conversion-repeat-does-not-duplicate` (server/writable).

Regression lane mapping from source §9:

| SAL-03 | `SAL-03-fixture-conversion-has-visible-refusal-and-no-state-change`; `SAL-03-live-conversion-creates-one-opportunity-and-persists`; `SAL-03-conversion-repeat-does-not-duplicate` | Yes | Yes | Conversion transaction/idempotency API test |

</details>

### SAL-05

**Seeded customer and vehicle edits fail with missing IDs (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — already fixed, evidence recorded (product owner, 2026-12-28)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY; SAL-D1
- Source: FOCUSED SAL-05

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 1. Source severity: Medium.

Acceptance: Fixture users see a product-level demo refusal/disabled explanation; no implementation-only ID error. Live unchanged and changed edits succeed with a valid server ID, persist after reload, and stale versions are rejected without overwriting newer data.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-28):
- **Not reproduced on current code.** In the demo build, saving a seeded customer or vehicle says that the build shows demo data and saving needs the workshop's server. The "no id" message stays only as a guard behind it.
- **On a real server** both edits go by the server's id and survive a reload, and an edit made from an old version is refused without overwriting the newer one.
- **Tests, all passing.** `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy` (`app/e2e/sal-batch-1.spec.ts`), and `SAL-05-live-customer-edit-persists-by-server-id-and-refuses-stale-version` and its vehicle twin (`app/e2e/live/sal-write-integrity.spec.ts`). No code changed for this card.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

**Observed.** Saving unchanged Ahmed Al-Rashid and vehicle RUH 4821 records produces “This record has no id, so it cannot be saved”.

**Current-source diagnosis.** `app/src/screens/registry/CustomerForm.tsx` and `app/src/screens/registry/VehicleForm.tsx` require `rowId`; generated rows in `app/src/data/generated/tables.ts` lack usable persistence IDs. This is an honest low-level guard surfacing in the wrong vocabulary.

**Implementation.** Apply D1 before the row-ID guard leaks: disable/refuse fixture edit with “demo data; saving needs the API”, not “record has no id”. Keep the low-level guard as defence in depth. Do not invent production ULIDs for generated fixtures merely to simulate persistence. Live edit must use the server `_id`/ULID and verify version conflicts still refuse safely.

**Files.** The two forms above, `app/src/screens/registry/writes.tsx`, `app/src/data/generated/tables.ts` (read-only evidence; do not hand-edit generated output), `app/src/data/repository/mock.ts`, and existing customer/vehicle E2E specs.

**Owner/dependencies.** Frontend/data engineer; D1; Backend only for live edit/readback issues.

**Acceptance.** Fixture users see a product-level demo refusal/disabled explanation; no implementation-only ID error. Live unchanged and changed edits succeed with a valid server ID, persist after reload, and stale versions are rejected without overwriting newer data.

**Regression.** `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy` and `SAL-05-live-customer-vehicle-edit-persists-by-server-id`.

Regression lane mapping from source §9:

| SAL-05 | `SAL-05-seeded-fixture-edit-uses-demo-boundary-copy`; `SAL-05-live-customer-vehicle-edit-persists-by-server-id` | Yes | Yes | Optimistic-version edit coverage |

</details>

### SAL-17

**Registration consent has no legal links (Medium)**

- Priority / suggested owner: P2 / Unassigned
- Status: Closed — fixed for this release (product owner, 2026-12-28)
- Workstream / phase: Focused bug fix / Focused four-batch remediation
- Dependencies: SAL-PARITY
- Source: FOCUSED SAL-17

Document-derived finding; source diagnoses and proposed regressions have not been independently verified. Product recommendations are not approved decisions. Source batch 3. Source severity: Medium.

Acceptance: Both legal links are keyboard accessible and navigate to the named documents; consent remains required; clicking a link does not check the box; no nested interactive control.

- [x] Evidence and closure disposition recorded.

Evidence (2026-12-27, A015, closed 2026-12-28):
- **The links were already there.** Staff and customer registration both link to `/terms-conditions` and `/privacy-policy`, beside the consent box and not inside it. Opening a document does not tick the box, and consent stays required.
- **Fixed here.** A screen reader announced the box as "I have read and agree to the" and stopped. Its name now includes both documents.
- **Tests.** `app/tests/component/registration-legal-links.test.tsx` covers both forms; `SAL-17-staff-and-customer-registration-expose-working-legal-links` (`app/e2e/sal-batch-3.spec.ts`) covers the staff form in a browser.

<details><summary>Preserved source scope, implementation notes and regression evidence requirements</summary>

- **Evidence/source:** `app/src/screens/auth/Register.tsx` uses a single checkbox/button label containing “I agree to the Terms & Privacy Policy” without links; `app/src/screens/auth/CustomerRegister.tsx` has the same pattern.
- **Fix:** Separate the checkbox control and its accessible label from real links to `/terms-conditions` and `/privacy-policy`. Link activation must not toggle consent. Preserve required validation, keyboard order, Arabic/RTL, and both registration flows where applicable.
- **Files:** Both registration screens, localization catalogs, `app/e2e/auth.spec.ts`, and the proposed Batch 3 regression spec.
- **Owner/dependencies:** Auth/accessibility engineer; Legal only if wording changes beyond adding links.
- **Acceptance:** Both legal links are keyboard accessible and navigate to the named documents; consent remains required; clicking a link does not check the box; no nested interactive control.
- **Regression:** `SAL-17-staff-and-customer-registration-expose-working-legal-links`.

Regression lane mapping from source §9:

| SAL-17 | `SAL-17-staff-and-customer-registration-expose-working-legal-links` | Yes | Deploy smoke | Validation/keyboard unit if present |

</details>

