# 105 MVP screens — working checklist and continuation record (2026-11-17)

Source list: the 105 screens pasted for this task. All 105 resolve to registry ids in
`app/src/data/generated/master-registry.ts`; they are exactly the
IMPLEMENTED / TESTED / PRODUCTION_READY entries minus 72 not on the list (public
marketing pages, AuditLog, Profile, Reports, etc.). Registry labels were treated as
labels, not evidence.

## Counting rule

- **complete**: the required action is wired to a real server operation (or the screen is
  content-only by nature), no correctness/security gap was found reading the code, test
  evidence exists, and no test touching the screen fails on the current tree.
- **incomplete**: a known gap remains, or a test touching the screen fails on the current
  tree (in most cases because another agent's uncommitted edits are in flight).
- **blocked**: needs an external provider or an owner decision before it can be finished.
- **not re-verified**: no gap review was done this session; existing tests are listed but
  the screen is not counted complete.

Test runs referenced below are from 2026-11-17 23:24–23:50 on the dirty shared tree.
Full app suite: 97 failed / 7050 passed (33 files failing). Server: see the final report.

## Changed this session

| Area | Change | Evidence |
|---|---|---|
| Create PIN (D-CreatePIN) | Enter + confirm; mismatch refused; a matched PIN is reported **not saved** (server has no PIN credential) instead of advancing as if set | `app/tests/device-security.test.tsx` (4 tests) |
| Biometric Setup (D-BiometricSetup) | Real WebAuthn enrolment: `POST /auth/biometric/enrol` → `navigator.credentials.create` → `/enrol/verify`; server 503 reason shown bilingually; no-API and unsupported-device states; skippable | `app/src/lib/passkeyEnrolment.ts`, `device-security.test.tsx` (5 tests) |
| Customer booking (D-CustomerPortal.Booking, F-118) | Server: a self-scoped caller's appointment starts `awaiting`, technician fields dropped; bay clash checked org-wide (timing columns only) so a customer cannot take another customer's slot | `server/src/writers.ts`, `server/tests/customer-self-scope.test.ts` (+2, 13/13 pass on Postgres) |
| Job Card Detail (D-JobCardDetail) | Server job presenter now returns `customerId`/`vehicleId`; screen fetches customer/vehicle by id, name match only when unambiguous | `server/src/registry.ts`, `JobCardDetail.tsx` |
| Kiosk Check-In (D-KioskCheckIn) | Public terminal masks owner name (initials) and plate (last 3); explicit no-server notice; idle reset with countdown restored | `kiosk-identify.test.tsx`, `portal-kiosk.test.tsx` (12/12) |
| Technician Schedule (D-TechnicianSchedule) | "Today" is now filtered to today server-side | `workshop-schedule.test.tsx` (test rewritten to prove other days are excluded) |
| Client/Portal invoices (F-111, F-124) | Amount Due / Outstanding from `GET /portal/customer/summary` (server sum) instead of a permanent dash | `portal-invoices-outstanding.test.tsx` (4) |
| Appointment Calendar, Technician My Jobs | Read at the page ceiling (200) instead of the 25-row default | existing tests |
| Registry labels | Detector now credits `POST /public/leads` and passkey enrolment as write-only endpoints | Book Demo, Contact, Request Demo, Biometric Setup no longer CONTENT_ONLY |
| Inventory valuation (D-Inventory, F-054) | New server endpoints: `GET /inventory/reports/valuation` (stock value, low/out counts, reserved units — all in integer halalas, summed in SQL over every part the caller can see) and `GET /inventory/reports/low-stock` (the low-stock list, paginated). The boards print the server's figures; the browser sum survives only on a build with no server, where the collection holds the whole dataset | `server/src/routes/inventory.ts`, `app/src/data/stock-reports.ts`, `inventory-valuation.test.tsx` (15), server `inventory-valuation.test.ts` (15) |
| Purchase Agent Payments (F-082) | New server endpoint `GET /procurement/reports/open-payables`: the committed open-order total and the captured-payment total as two separate figures, never subtracted from each other. A capture goes through the existing `POST /accounting/supplier-bills/:id/payments` boundary; where that boundary cannot be used (no bill, a bill not yet on the books, a bill already paid, a role that may not move cash) the action is shown disabled and says which of the four reasons applies | `server/src/routes/procurement-reports.ts`, `app/src/screens/portals/purchase/PurchaseAgentPayments.tsx`, `purchase-agent-payments.test.tsx` (13), server `procurement-open-payables.test.ts` (11) |

## Checklist

Columns: screenId · screen · required MVP behaviour · existing behaviour · test evidence · actual gap · owner files · status

### Accounting (5)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| F-154 | Bank Account Management | balances per account | groups statement lines in browser, page 1 only | bank-account-management.test | money summed client-side from 25 rows; needs server aggregate | accounting/BankAccountManagement.tsx | incomplete |
| F-161 | Cost Centers | directory | real `departments` list, all states | cost-centers.test | KPIs/search page 1 only (minor) | accounting/CostCenters.tsx | complete |
| F-165 | Expenses Management | expense claims + status | paged list, server total | screen-seam-wiring.test | approve/pay routes not reachable; counts page 1 | ExpensesManagement.tsx | incomplete |
| F-167 | Accounting Integration | honest connector state | integrations filtered to ERP | integration-status-honesty (server) | no accounting adapter exists | AccountingIntegration.tsx | blocked (provider) |
| F-169 | Warranty Management | create/edit/claim | real CRUD | warranty-management.test (2 failing on tree) | no Claim/Edit on phone; KPIs page 1 | WarrantyManagement.tsx | incomplete |

### Customer app (2)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-CustomerApp.Appointments | Customer Appointments | own bookings | r_self scoped, all states | customer-app-booking-entry, customer-app-workflow | first 4 only, mixed past (low) | customer-app/CustomerApp.tsx | incomplete (customer-app-home.test failing on tree) |
| D-CustomerApp.Garage | Customer Garage | own vehicles | scoped, all states | customer-app-home.test (failing on tree) | stale "workshop only" note; data through t() | CustomerApp.tsx | incomplete |

### Governance (1)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-ApprovalInbox | Approval Inbox | approve/reject within limit | live `/approvals`, server standing, reasons | e2e Approvals, 5 component tests, server approvals-queue | none found | workshop/ApprovalInbox.tsx | complete |

### HR and technicians (6)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-TechnicianKB | Technician Knowledge Base | search procedures | real kbProcedures | workshop-technician-kb.test | page 1 only — procedures past 25 unfindable | TechnicianKB.tsx | incomplete |
| D-TechnicianSchedule | Technician Schedule | today's work | **fixed**: today filter | workshop-schedule.test | links by name, not id (low) | TechnicianSchedule.tsx | complete |
| F-099 | Technician Management | list/create/edit | real | technician-management, ux-states | averages page 1 (minor) | hr/TechnicianManagement.tsx | complete |
| F-100 | Technician Leaderboards | server ranking | live server leaderboard | technician-leaderboards + server test | none found | hr/TechnicianLeaderboards.tsx | complete |
| F-137 | Staff Scheduling | create/publish shifts | real CRUD | staff-scheduling + server test; hr-fixture.test failing on tree | none found | hr/StaffScheduling.tsx | incomplete (hr-fixture failing) |
| F-139 | Timesheet Management | review + approve/reject | read-only list | hr-timesheets | no approve/reject; totals page 1; untranslatable caption | hr/Timesheets.tsx | incomplete |

### Identity and access (27)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-AccountLocked | Account Locked | explain lock | countdown screen | auth-status.test (failing on tree) | not reviewed | auth/StatusScreens.tsx | incomplete |
| D-BiometricSetup | Biometric Setup | enrol | **fixed** | device-security.test | WEBAUTHN_RP_ID/ORIGIN must be configured per deployment | auth/DeviceSecurityScreens.tsx | complete |
| D-CookiePolicy | Cookie Policy | content | content | public-pages.test | content only | — | complete |
| D-CreatePIN | Create PIN | set PIN | **fixed**: confirm + honest "not saved" | device-security.test | no server PIN credential exists | auth/DeviceSecurityScreens.tsx | blocked (owner decision: build PIN credential or drop screen) |
| D-Error404 | Error 404 | unknown page | content | route-smoke only | not reviewed | auth/Error404.tsx | not re-verified |
| D-ForgotPassword | Forgot Password | start recovery | — | force-password-change / auth-status | not reviewed | auth/PasswordScreens.tsx | not re-verified |
| D-InviteAcceptance | Invite Acceptance | accept invite | — | invite-acceptance.test | not reviewed | auth/InviteAcceptance.tsx | not re-verified |
| D-LanguageSelection | Language Selection | choose language | — | auth-chain.test (failing on tree) | not reviewed | auth/LanguageSelection.tsx | incomplete |
| D-Login | Login | sign in | signInWithPassword | auth-login, auth-chain (failing on tree) | not reviewed | auth/Login.tsx | incomplete |
| D-LogoutConfirmation | Logout Confirmation | confirm sign-out | — | route-smoke only | not reviewed | auth/StatusScreens.tsx | not re-verified |
| D-Maintenance | Maintenance | explain state | content | route-smoke | content only | auth/Maintenance.tsx | not re-verified |
| D-Onboarding | Onboarding | initial setup | — | auth-onboarding.test | not reviewed | auth/Onboarding.tsx | not re-verified |
| D-OrganizationSelection | Organization Selection | choose org | — | route-smoke only | not reviewed | auth/OrganizationSelection.tsx | not re-verified |
| D-OTPVerification | OTP Verification | verify code | `/auth/verify-otp` | auth-verification (pass), e2e VerifyCode | none found | auth/VerificationScreens.tsx | complete |
| D-PrivacyPolicy | Privacy Policy | content | content | public-legal, public-pages | content only | — | complete |
| D-RegionSelection | Region Selection | choose region | — | auth-chain.test (failing on tree) | not reviewed | auth/RegionSelection.tsx | incomplete |
| D-Register | Register | create account | — | route-smoke | not reviewed | auth/Register.tsx | not re-verified |
| D-ResetPassword | Reset Password | set new password | — | force-password-change | not reviewed | auth/PasswordScreens.tsx | not re-verified |
| D-RoleSelection | Role Selection | choose role | — | route-smoke | not reviewed | auth/RoleSelection.tsx | not re-verified |
| D-SessionExpired | Session Expired | handle expiry | — | auth-status.test (failing on tree) | not reviewed | auth/StatusScreens.tsx | incomplete |
| D-SocialLogin | Social Login | social sign-in | honestly unavailable | route-smoke | no social provider on the server | auth/SocialLogin.tsx | blocked (owner/provider decision) |
| D-Splash | Splash | loading | — | auth-status.test (failing on tree) | not reviewed | auth/Splash.tsx | incomplete |
| D-SSOLogin | SSO Login | enterprise SSO | **wired**: `POST /auth/sso/start` → IdP → back to `/ssologin` → `POST /auth/sso/callback` → session adopted like a password sign-in | sso-login.test (9), unit/sso-start.test (3) | deployment must register `<origin>/ssologin` in `SSO_REDIRECT_URIS` and configure an IdP; not run against a real IdP | auth/SSOLogin.tsx, lib/ssoSignIn.ts, providers/SessionProvider.tsx | complete |
| D-TermsConditions | Terms and Conditions | content | content | public-legal, public-pages | content only | — | complete |
| D-TwoFactorVerification | Two-Factor Verification | verify 2nd factor | live mode refuses (no `/auth/2fa/verify` call) | auth-verification (pass) | live path does not call the server's 2FA verify route | auth/VerificationScreens.tsx | incomplete |
| D-Unauthorized | Unauthorized | explain denial | — | route-smoke only | not reviewed | auth/StatusScreens.tsx | not re-verified |
| D-Welcome | Welcome | intro | — | auth-chain (failing on tree) | not reviewed | auth/Welcome.tsx | incomplete |

### Inventory (3)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-Inventory | Inventory | stock list, movements | whole collection for the list; the **server's** valuation for the figures (low/out counts and stock value in halalas) and the server's open-order total | many component + e2e + server tests; inventory-valuation.test.tsx (15) + server inventory-valuation.test.ts (15) | none found | feature/Inventory.tsx, feature/inventory/stock-list.tsx | complete |
| F-054 | Inventory Management | KPIs, low stock | **server** valuation KPIs and the **server's** paginated low-stock list | inventory-management.test; inventory-valuation.test.tsx (15) | none found | inventory/InventoryManagement.tsx | complete |
| F-063 | Internal Warehouse | zones | real zones + PATCH | internal-warehouse + server test | zones page 1 (minor) | inventory/InternalWarehouse.tsx | complete |

### Platform and administration (18)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-Dashboard | Dashboard | role overview | owner board server-backed; role boards count page 1 | dashboard tests | role dashboards wrong past 25 rows | Dashboard.tsx | incomplete |
| D-NotificationCenter | Notification Center | review notifications | real CRUD | notification-center + server test | read state is org-wide (schema); counts page 1 | admin/NotificationCenter.tsx, schema | incomplete (needs migration + owner decision on per-user read) |
| D-OEMIntegrations | OEM Integrations | licensed tools, honest | read-only, honest | oem tests | raw rgba colour (minor) | admin/OEMIntegrations.tsx | complete |
| D-PartsNetwork | Parts Network | KPIs | page-1 KPIs | parts-network.test | KPIs client-filtered page 1 | network/parts-network/requests.tsx | incomplete |
| D-PartsNetwork.Incoming | Parts Network Incoming | incoming + quote | client direction filter page 1 | parts-network.test | incoming rows can vanish; needs server direction filter | requests.tsx | incomplete |
| D-PartsNetwork.Members | Members | directory | real CRUD | parts-network.test | page 1 search (minor) | members.tsx | complete |
| D-PartsNetwork.Orders | Orders | ship/receive | real updates | parts-network.test | stats page 1 | trading.tsx | incomplete |
| D-PartsNetwork.Quotations | Quotations | compare/accept | server accept (`network:a`) | quotations tests + server regression | none found | quotations.tsx | complete |
| D-PartsNetwork.Requests | Requests | outgoing | client filter page 1 | parts-network.test | as Incoming | requests.tsx | incomplete |
| D-PartsNetwork.SendRequest | Send Request | create | real create | PartsRequest e2e | member picker 25 (minor) | send-request.tsx | complete |
| D-PartsSupplyNetwork | Parts Supply Network | partners | client filtered page 1 | parts-network.test | minor | members.tsx | incomplete |
| D-SystemIntegrations | System Integrations | honest status | server-decided status | integration tests | real adapters external | admin/SystemIntegrations.tsx | blocked (providers) |
| F-065 | Parts Marketplace | browse | server filters/totals | procurement-insights | minor | parts/PartsMarketplace.tsx | complete |
| F-071 | Parts Network Dashboard | summary | as D-PartsNetwork | parts-network.test | page-1 KPIs | requests.tsx | incomplete |
| F-073 | Parts Network My Requests | own requests | as Requests | parts-network.test | page 1 | requests.tsx | incomplete |
| F-074 | Parts Network Incoming Requests | received | as Incoming | parts-network.test | page 1 | requests.tsx | incomplete |
| F-138 | Staff Performance Review | reviews | real CRUD | staff-performance-review + server | 2 self-service routes use identity checks not requirePermission (policy note) | hr/StaffPerformanceReview.tsx | complete (policy note) |
| F-181 | Notifications | records | real | notifications-list | as Notification Center | notifications/NotificationsList.tsx | incomplete |

### Portals (16)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-CustomerPortal | Customer Portal | self-service home | 5 scoped collections | portal-customer, e2e CustomerBooking | fixture-only parseSar fallback | portals/CustomerPortal.tsx | complete |
| D-CustomerPortal.Booking | Customer Portal Booking | book service | real POST; **server fixes** | portal-booking-live, server customer-self-scope (13 pass) | slot times hard-coded, not business hours | CustomerPortalBooking.tsx, writers.ts | complete |
| D-KioskCheckIn | Kiosk Check-In | check in | **fixed** masking, idle reset, no-server notice | kiosk tests 12/12 | always creates a walk-in rather than checking in an existing booking | KioskCheckIn.tsx | incomplete |
| D-ProcurementPortal.Requisitions | Requisitions | list/submit/approve | live procurementApi | procurement-screens, e2e | fixture shown with no API (actions disabled) | procurement/requisitions.tsx | complete |
| D-TechnicianPortal | Technician Portal | own jobs | r_own scoped | portal-technician; portal-surfaces failing on tree | counts page 1 | TechnicianPortal.tsx | incomplete (portal-surfaces failing) |
| D-TechnicianPortal.JobDetail | Technician Job Detail | job + stage | real stage advance | portal-technician, e2e | none found | TechnicianPortalJobDetail.tsx | complete |
| F-097 | Technician Portal Guides | procedures | real kbProcedures | technician-portal-guides | none found | TechnicianPortalGuides.tsx | complete |
| F-109 | Client Portal Vehicles | own vehicles | scoped | portal-seam-wiring | none found | ClientPortalVehicles.tsx | complete |
| F-110 | Client Portal Appointments | own appointments | scoped | portal-seam-wiring | none found | ClientPortalAppointments.tsx | complete |
| F-111 | Client Portal Invoices | own invoices | **fixed** outstanding from server | portal-invoices-outstanding | Overdue counts page 1 | ClientPortalInvoices.tsx | complete |
| F-118 | Customer App Booking | booking entry | links to real booking | customer-app-booking | none (inherits booking fixes) | CustomerAppBooking.tsx | complete |
| F-119 | Customer App Vehicles | own vehicles | scoped, paged | portal-seam-wiring | none found | CustomerAppVehicles.tsx | complete |
| F-120 | Customer App Payments | payments | invoice cards | portal-seam-wiring | Total Paid summed in browser from one page | CustomerAppPayments.tsx | incomplete |
| F-123 | Portal Appointments | list | scoped, paged | portal-seam-wiring | empty state promises a filter/booking that don't exist | PortalAppointments.tsx | incomplete |
| F-124 | Portal Invoices | list | **fixed** outstanding from server | portal-invoices-outstanding | Overdue counts page 1 | PortalInvoices.tsx | complete |
| F-125 | Portal Vehicles | list | scoped | portal-seam-wiring | counts page 1 (low) | PortalVehicles.tsx | complete |

### Procurement (3)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-PurchaseOrder | Purchase Order | raise PO | real POST, server total | purchase-order-port, procurement + server tests | none found | network/ProcurementPurchaseOrder.tsx | complete |
| F-081 | Purchase Agent Quotations | review quotes | read-only list | purchase-agent-quotations | counts page 1 (minor) | PurchaseAgentQuotations.tsx | complete |
| F-082 | Purchase Agent Payments | procurement payments | the **server's** open-payables report: the committed open-order total and the captured-payment total as two separate figures; a capture goes through the existing supplier-bill payment boundary, and where that boundary cannot be used the action is shown disabled with the reason | portal-seam-wiring; purchase-agent-payments.test.tsx (13) + server procurement-open-payables.test.ts (11) | none found | PurchaseAgentPayments.tsx | complete |

### Vehicles (1)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| F-020 | Vehicles List | list/create | server paging + counts | portal-seam-wiring | thin tests | workshop/VehiclesList.tsx | complete |

### Website (3)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-PublicPortal.BookDemo | Book Demo | submit demo booking | real `POST /public/leads` | public tests + server public-leads-scope | label was stale (now corrected) | public/BookDemo.tsx | complete |
| D-PublicPortal.Contact | Contact | contact flow | real `POST /public/leads` | public-contact-form, public-contact-live | label corrected | public/Contact.tsx | complete |
| D-PublicPortal.RequestDemo | Request Demo | submit request | real `POST /public/leads` | public-request-demo-form | label corrected | public/RequestDemo.tsx | complete |

### Workshop (20)
| screenId | screen | required MVP behaviour | existing behaviour | test evidence | actual gap | owner files | status |
|---|---|---|---|---|---|---|---|
| D-AppointmentCalendar | Appointment Calendar | schedule | real, **read at ceiling** | AppointmentsCalendar e2e, workshop-schedule | week view still capped at 200 rows (no range filter) | AppointmentCalendar.tsx | complete |
| D-DeclinedJobs | Declined Jobs | review + follow-up | server report | finance-quotes-board, server declined-jobs | none found | DeclinedJobs.tsx | complete |
| D-CannedJobs | Canned Jobs | priced packages | server totals | server canned-jobs | none | CannedJobs.tsx | complete |
| D-HealthCheckReport | Health Check Report | findings | server report | server inspection tests | none found | CustomerHealthCheckReport.tsx | complete |
| D-CustomerApproval | Customer Approval | OTP e-sign | server totals + OTP | client-portal-approvals, e2e, server | none found | CustomerApproval.tsx | complete |
| D-DiagnosticReport | Diagnostic Report | per-job report | reads org-wide diag_* | none direct | diag tables have no job/vehicle key (schema change) | DiagnosticReport.tsx, schema | incomplete |
| D-EstimateDetail | Estimate Detail | server totals, approve/reject | yes | e2e estimates, server | none found | EstimateDetail.tsx | complete |
| D-JobCardDetail | Job Card Detail | right customer/vehicle | **fixed** id lookup | JobCardDetail e2e, workshop tests | none after fix | JobCardDetail.tsx | complete |
| D-JobCards | Job Cards | board + create | real | e2e, server; workshop-job-cards.test failing on tree | — | JobCards.tsx | incomplete (failing test) |
| D-JobDetail | Job Detail | job + costs | server totals | route-smoke only | thin tests | JobDetail.tsx | not re-verified |
| D-OBDDiagnostics | OBD Diagnostics | readings | real; bridge not configured notice | server obd tests | real bridge external | OBDDiagnostics.tsx | blocked (OBD bridge) |
| D-WorkshopCheckIn | Workshop Check-In | record intake | free-text reason only | check-in tests; workshop-stage-frame failing on tree | odometer/fuel/belongings not structured; mileage not written; name-matched lookup in StageFrame | WorkshopCheckIn.tsx, StageFrame.tsx | incomplete |
| D-WorkshopDelivery | Workshop Delivery | handover | real | workshop-delivery (3 failing on tree) | — | WorkshopDelivery.tsx | incomplete (failing test) |
| D-WorkshopEstimate | Workshop Estimate | lines, totals, approval | server totals | workshop-estimate-approval | 0.00 fallback; "Approve" only moves stage (server gate refuses without signature) | WorkshopEstimate.tsx (other agent editing) | incomplete |
| D-WorkshopInspection | Workshop Inspection | findings | real | e2e, server | none found | WorkshopInspection.tsx | complete |
| D-WorkshopQC | Workshop QC | checklist, SoD | real + server SoD | workshop-qc-recorded, server | minor | WorkshopQC.tsx | complete |
| D-WorkshopSignature | Workshop Signature | capture signature | real upload | server delivery-signoff | none found | WorkshopSignature.tsx | complete |
| D-BookAppointment | Book Appointment | create | real | workshop-schedule (1 failing on tree; file has other agent's edits) | — | BookAppointment.tsx, AppointmentForm.tsx | incomplete (failing test) |
| F-021 | Vehicle Inspections | list/review | server summary | server inspection-finding-review | none found | VehicleInspections.tsx | complete |
| F-091 | Technician My Jobs | own queue | **read at ceiling** | technician tests (pass alone) | "not offered yet" pause notice | TechnicianPortalMyJobs.tsx | complete |

## Tally

complete 51 · incomplete 37 · blocked 5 · not re-verified 12 = 105.
Remaining (not complete) = **54 / 105**.

## Next steps for a following session

1. SSO Login: done 2026-11-18 (unit/component tested; needs a real IdP run).
2. Server aggregates for client-summed money: bank balances (F-154), customer Total Paid (F-120). Done in this session: open PO total and captured payments (F-082), stock value and low-stock counts (F-054, D-Inventory).
3. Parts network: server `direction` filter + paging (requests.tsx).
4. Notifications: per-user read state (migration) — owner decision.
5. Two-Factor Verification live path → `POST /auth/2fa/verify`.
6. Re-run the app suite once other agents' shell/settings/auth work lands; 33 files failing today.

---

## Independent acceptance audit, 2026-11-18 (observed results only)

Full audit: `audit-2026-11-18/00-MVP-ACCEPTANCE-AUDIT.md`. Every status below was re-derived
from commands run on 2026-11-18; the statuses in the tables above are this file's 2026-11-17
labels and are superseded here where they differ.

Recalculated tally: **56 PASS · 43 FAIL · 4 BLOCKED · 2 NOT VERIFIED = 105 (53.3% PASS)**.
(Six screens that pass their component tests were downgraded to FAIL because their primary
golden-path browser journeys are red: D-CustomerPortal, D-CustomerPortal.Booking, F-118,
D-PurchaseOrder, D-ProcurementPortal.Requisitions, D-TechnicianPortal.JobDetail.)

Label corrections vs the 2026-11-17 tables (all verified at committed HEAD `cb9e3149a1`):

- Now PASS (2026-11-17 said incomplete because the *dirty tree* failed, not the screen):
  F-137 (hr-fixture green), D-JobCards, D-WorkshopDelivery, D-BookAppointment,
  D-CustomerApp.Appointments/Garage, D-Inventory's inventory-search test.
- Now FAIL (2026-11-17 said complete): F-111 family shells' portal-surfaces is partly red but
  F-111/F-124's own tests pass — the complete→fail corrections are: D-TechnicianPortal was already
  incomplete (portal-surfaces red), and **F-167 Accounting Integration** (2 seam cases red),
  **D-TechnicianSchedule stays complete**, **F-091 Technician My Jobs** (technician-jobs-redirect
  3/3 red), **D-OrganizationSelection → NOT VERIFIED** (auth-chain contains no case for it).
- Newly found this session, independent of the checklist: the committed **production build is
  broken** (`app/src/styles/index.css:219` `.print\\:hidden` → `vite build` fails; no CI caught it
  because every GitHub workflow is in startup_failure), and the working tree is an **unresolved
  merge** whose 19 conflicted files stop the app suite from loading even one test file.


---

## Final pass addendum — 2026-12-01 (branch `otpcode` @ `6c5e47deb4`, working tree)

The three PARTIAL and the dead-end Organization Selection are closed; the full
reconciliation with per-screen verdicts is
`project-control/mvp/MVP_105_FINAL_RECONCILIATION_2026-12-01.md`.

| Screen | What changed | Evidence |
|---|---|---|
| D-InviteAcceptance | Preview and acceptance now carry the membership (`InviteMembership`: organization display name in both scripts + assigned role, read off `users`⨝`organizations`; strict, nothing else about the org). Acceptance is `UPDATE … WHERE status='pending' RETURNING` in one transaction with the audit row; repeat/race/expired write nothing. Screen shows both before and after, bilingual, and turns the spent-link refusal into the translated invalid state | contract `invite-membership` (3); server `auth-invite-lifecycle` (10); app `invite-acceptance` (11) + `auth-invite-acceptance` phone (5); live lane `invite-acceptance` (2) with the row read from PostgreSQL |
| D-WorkshopCheckIn | Intake travels as `intake` on `checkin→inspection` (0173: `fuel_eighths`, `belongings`, `addons_accepted`, `reported_issues` on `job_cards`, CHECK-constrained, no back-fill). Odometer goes through the one CC-04 writer against the card's `vehicle_id` — never a caller-named vehicle; blank ≠ zero; rollback refuses the whole transition; repeat refused by the stage machine. Customer/vehicle resolve by id first (`jobLinks.ts`), name only when unambiguous; front desk may complete with `jobcards:c` | contract `job-check-in-intake` (5); server `workshop-check-in-intake` (9) + odometer/stage-gate/check-in-policy neighbours (33); app `workshop-check-in-intake` (13, incl. the Rules-of-Hooks regression) + 32 existing; live lane `workshop-check-in` (1) with both vehicles and the reading read back |
| D-DiagnosticReport | `job_card_id` on all five `diag_*` tables (0174) with the composite tenant FK and an index; `jobCardId` filterable and presented on each; the screen sends `filter[jobCardId]` and keeps the client guard. A concurrent session added the write path (`POST /job-cards/:id/diagnostic-…`); its two type errors in test files were fixed here, its work otherwise untouched | server `diagnostic-report-scope` (10) + `diagnostics-write` (13, concurrent session's, typing repaired); app `workshop-diagnostic-report` (6) + `workshop-approval-gaps` (8); schema parity + rls-initplan green |
| D-OrganizationSelection | Single-organization is the shipped model (`users.org_id`, sign-in refuses ambiguous addresses, no membership API), so the screen shows the session's one organization from a new `GET /auth/me` → `organization` key and its Continue leads somewhere real (sign-in when signed out, `destinationFor(role)` when signed in) — no dead end, no invented list | server `auth-me-organization` (3); app `auth-organization-selection` (10) + `auth-selection-screens` (6) + `auth-content-pages` (20) |
| Customer-app / portal screens | Vehicle and job labels no longer pass through `t()` (5 screens) — a car's own name was being renamed in Arabic | portal spec 26/26 desktop+mobile incl. the Arabic/RTL test; 87 related component tests |

The 5 BLOCKED screens are unchanged in cause: D-CreatePIN and D-SocialLogin (no
owner decision — see the decision list in the reconciliation), F-167 (no ERP
vendor/access), D-OBDDiagnostics (no deployed bridge), D-SystemIntegrations
(no provider credentials). Each keeps its honest refusal, boundary-verified at
this revision.
