# SALIS AUTO — Live Site QA Report

## Executive result

The deployed site is a **demo/fixture build, not a writable production environment**. The UI repeatedly states that `VITE_API_URL` is required. This audit attempts the visible flows but does not count a disabled or refused write as a pass.

The matrix contains **177 route/page entries**: 163 from the owner sidebar and discovered links, plus 14 direct root, workflow, print and token-boundary pages. The generic pass recorded **418 main-button interaction records**, **72 dialog passes**, **7 standalone form passes**, and **17 tab-state visits**. **17 targeted workflow scenarios** were then run separately. **45** discovered routes explicitly exposed an API/no-data-source notice.

The highest-priority product defects are the template-editor crash, lead-creation exception, silent lead conversion, and feedback success that does not survive reload. Core workshop, invoicing, payment, procurement, kiosk and call-center persistence remains blocked by the deployment rather than verified end to end.

## Scope and method

- Target: `https://www.salisauto.app`.
- Desktop Chromium at 1440 × 1000; mobile retest at 390 × 844.
- English and Arabic/RTL; light and dark themes.
- Roles exercised: Owner / CEO, Accountant, Receptionist (kiosk), Technician, and anonymous visitor.
- 97 owner-sidebar routes, 66 discovered detail/workflow/authentication/public routes, and 14 additional direct/root/workflow entries.
- Visible main buttons, tabs, links, dialogs, fields, empty validation, demo input, signature canvases and reachable submissions were exercised by the generic scanner. Important workflows were then tested with purpose-built selectors.
- External non-GET requests were blocked. No real government, payment, SMS, WhatsApp, email or messaging submission was made.
- No application source code was changed. Only QA scripts and evidence under `qa-reports/` were created.

### Coverage caveat

“Rendered” is not a claim that a live backend workflow passed. The generic crawler is label-based and cannot prove every nested menu item or every possible role/permission combination. It does cover every discovered route and visible main control state recorded in the evidence; dynamic dialog-internal actions and the critical multi-step flows were supplemented by the targeted suite. Server authorization, real persistence, external delivery and native-device behavior remain unverified where explicitly listed below.

## Severity-ranked findings

| ID | Severity | Finding | Evidence and impact |
|---|---|---|---|
| SAL-01 | **High** | Template creation crashes the screen | On /templates, a completed New template form and Create template produce an error boundary: “Cannot read properties of undefined (reading length)”. This reproduced in two generic passes. [Evidence](live-audit-sidebar-71.json) |
| SAL-02 | **High** | Lead creation throws after a success toast | Adding a valid lead shows “Lead added” but the pipeline also raises “Cannot read properties of undefined (reading replace)” and displays the global error boundary. Success and runtime failure are shown together. [Evidence](targeted-flow-8.json) |
| SAL-03 | **High** | Convert to Opportunity is a silent no-op | On Tariq Al-Dosari’s lead, Convert to Opportunity leaves the stage, content and URL unchanged and produces no alert/status message. The user cannot tell whether anything happened. [Evidence](targeted-flow-8.json) |
| SAL-04 | **High** | Feedback claims it was recorded but resets after reload | The feedback page says saving needs the API, yet a five-star submission shows “Your rating has been recorded”. Reloading restores the empty form. This is a misleading success/data-loss state, not a persisted submission. [Evidence](targeted-flow-11.json) |
| SAL-05 | **Medium** | Seeded customer and vehicle edits fail with missing IDs | Saving unchanged seeded records produces “This record has no id, so it cannot be saved” for Ahmed Al-Rashid and vehicle RUH 4821. The error exposes an implementation problem instead of the expected demo/API boundary. [Evidence](SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json) |
| SAL-06 | **Medium** | Create success is temporary for customers and vehicles | Add Customer and Add Vehicle show success and insert rows, but both rows disappear after reload. The dialogs disclose demo mode, but the success wording still implies persistence. [Evidence](SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json) |
| SAL-07 | **Medium** | Paid invoices expose payment and cancellation actions | INV-2026-0140 and INV-2026-0138 are Paid but each still has Record payment and Cancel invoice. Server-side enforcement could not be tested; the UI action gating is incorrect or at least misleading. [Evidence](targeted-flow-6.json) |
| SAL-08 | **Medium** | Operational status data disagrees across pages | Dashboard active jobs were shown at Check-In while Job Cards showed In Progress, Pending, Completed and Delivered states. A single operational source of truth is needed. [Evidence](SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json) |
| SAL-09 | **Medium** | BI service values appear to use the wrong unit | Every Jobs by Service value on /bidashboard is SAR 1.00, which appears to be a count rendered as currency. [Evidence](live-audit-sidebar-60.json) |
| SAL-10 | **Medium** | Integration status is contradictory | OEM Integrations claims three connected manufacturers with active licences; Integrations reports zero connected; Integration Center says status cannot be established without the API. [Evidence](SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json) |
| SAL-11 | **Medium** | Draft estimates can expose an Approve action | Approval Inbox includes draft EST-0231 with Approve. Estimate Detail also exposes Approve/Decline for a Draft; the fixture refusal prevents a write, but workflow eligibility needs review. [Evidence](targeted-flow-4.json) |
| SAL-12 | **Medium** | Customer approval shows work without an estimate | /customer-approval without an estimate ID presents detailed recommended work while correctly saying no estimate is attached. The page should use a clear missing-link state instead of unrelated fixture detail. [Evidence](live-audit-sidebar-3.json) |
| SAL-13 | **Medium** | Public capability claims exceed the deployed experience | Public Features promotes AI diagnostics, real-time dashboards and native iOS/Android apps while corresponding deployed surfaces are unavailable or API-blocked. These claims need qualification or feature gating. [Evidence](live-audit-extra-35.json) |
| SAL-14 | **Medium** | Audit-trail claims conflict | FAQ claims a comprehensive audit trail; Security describes audit coverage as still in testing; the app Audit Log requires the API. Public compliance wording should match actual coverage. [Evidence](SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json) |
| SAL-15 | **Medium** | Bare domain opens a future-concept page | The bare origin redirects to /2030/, a concept page with illustrative figures, rather than the normal product landing page. Confirm this is an intentional campaign and not a deployment routing error. [Evidence](targeted-flow-0.json) |
| SAL-16 | **Medium** | Find a Garage has duplicate main landmarks and IDs | The rendered page contains two <main> elements and two id="main-content" values. This is invalid landmark/ID structure and can confuse assistive technology and skip links. [Evidence](targeted-flow-0.json) |
| SAL-17 | **Medium** | Registration consent text does not expose legal links | The “Terms & Privacy Policy” checkbox label did not expose actual links to the legal documents, although those pages exist elsewhere. [Evidence](targeted-flow-13.json) |
| SAL-18 | **Low** | Owner navigation contains inaccessible admin destinations | Organizations and Super Admin appear in Owner navigation but both render Permission Denied. Hide unauthorised destinations or label the platform-operator boundary. [Evidence](targeted-flow-16.json) |
| SAL-19 | **Low** | Resource links do not lead to the named resources | Resources routes Documentation to FAQ, Webinars to Contact, Case Studies to About, and API Reference to Integrations rather than dedicated content. [Evidence](live-audit-extra-40.json) |
| SAL-20 | **Low** | Live Chat is only a Contact link | Support’s Live Chat link opens the ordinary Contact page, not a chat experience. [Evidence](live-audit-extra-50.json) |
| SAL-21 | **Low** | Plan comparison has no prices to compare | Compare Plans sends readers to Pricing for figures, while Pricing explicitly publishes no list prices. [Evidence](live-audit-extra-30.json) |
| SAL-22 | **Low** | Empty job-card sections use incorrect filter copy | Work items and Technician notes say “Nothing matches the current filters” even when no filter is active. Use a genuine empty-state message. [Evidence](live-audit-extra-5.json) |
| SAL-23 | **Low** | Arabic mobile search placeholder remains English | At 390 × 844 with Arabic/RTL active, Job Cards uses the placeholder “Card number, plate or customer”. Layout is otherwise RTL with no horizontal document overflow. [Evidence](targeted-flow-14.json) |
| SAL-24 | **Low** | Brand Identity link resolves to 404 | The discovered /brand-identity destination renders “404 Page Not Found” rather than the brand-identity screen. Repair the route or remove the internal link. [Evidence](live-audit-extra-0.json) |

## Verified positives

- Demo login works and protected routes redirect an anonymous session to /login.
- Technician QC approval is disabled and the segregation-of-duties explanation is visible.
- Job-card search filters correctly; global search returns customer, vehicle, job-card and invoice results.
- Invoice line removal recalculates totals. A valid invoice shows SAR 1,840.00 subtotal, SAR 276.00 VAT and SAR 2,116.00 total before the expected API refusal.
- Purchase-order line arithmetic is correct: SAR 100.00 subtotal, SAR 15.00 VAT and SAR 115.00 total.
- Payment, cancellation, estimate approval and invoice save/send return explicit no-API refusals rather than silent writes.
- ROI calculator recalculates correctly: 200 → 400 monthly job cards changes expected monthly impact from SAR 6,969 to SAR 12,369.
- Arabic mobile Job Cards uses dir=rtl and lang=ar, stays 390 px wide, and the mobile drawer opens. Dark mode was also verified.
- Registration and demo-request validation work; demo-request errors expose an accessible Arabic summary.
- The previously interrupted Register, Staff Directory and Technician Job Detail pages all rendered in isolated retests.

## Blocked, incomplete or unverified flow register

| Flow | Furthest verified point | Final state / limitation |
|---|---|---|
| Customer creation | Valid form submitted; temporary row and success toast | Row disappears after reload; no server persistence |
| Vehicle creation | Valid form submitted; temporary row and success toast | Row disappears after reload; no server persistence |
| New job card | Customer, vehicle, service, priority, odometer, issues and signature entered | New Job Card submit remains disabled without the API |
| Check-in → Inspection → Estimate → QC → Signature → Delivery | All six stage screens reached; intake and signature input exercised | Complete Check-In, Build estimate, Approve Estimate, Approve QC, Confirm Signature and Complete Delivery are disabled |
| Advisor estimate approval | EST-0231 opened; Approve clicked | Explicit fixture-repository refusal; OTP/customer authorisation not connected |
| Invoice draft/send | Existing lines recalculated; valid customer and seven lines; Save Draft and Send Invoice attempted | Both explicitly refuse invoice creation without the API |
| Payment / invoice cancellation | Valid payment dialog and cancellation confirmation attempted | Explicit fixture-repository refusals; no payment processor or government endpoint called |
| Inventory receiving/consumption | Add Part submitted and all seven inventory tabs visited | Live receiving, consumption and persisted stock movements not available; part reload persistence not separately verified |
| CRM lead creation/conversion | New Lead submitted; Convert to Opportunity clicked | Creation throws a runtime exception; conversion has no observable effect |
| Procurement | Requisition boundary opened; PO line added and totals checked | Requisitions unavailable; supplier disabled; Save Draft and Raise Order disabled; approval/receiving unavailable |
| Kiosk | Plate ABC 1234 entered | Find My Vehicle remains disabled without the API; Vehicle and Service steps unreachable |
| Customer feedback | Five-star form submitted | Success shown but reload restores an empty form; no persistence |
| Call-center logging | Direction and available fields entered | Log call remains disabled; live queue and telephony not integrated |
| Find a Garage | Location input and city controls exercised | Directory search requires the API |
| Registration / demo request | Empty validation and accessible error summaries exercised | Real account provisioning, email delivery and external CRM delivery not verified |

## Recommended fix order

1. **Stop runtime failures and false success first:** SAL-01 through SAL-04. Add regression coverage for valid template creation, lead creation/conversion, and feedback persistence/refusal.
2. **Unify fixture and workflow semantics:** SAL-05 through SAL-12. Success should mean persisted; empty/demo records should have stable IDs; actions should be eligible for the entity state; dashboards and integrations should use one source of truth.
3. **Align public claims and routing with the deployed product:** SAL-13 through SAL-17. Resolve the /2030/ root decision, landmark structure, legal links and audit/capability wording.
4. **Finish navigation, resource and localization polish:** SAL-18 through SAL-24.
5. **Only then enable a writable QA API and rerun the golden paths:** customer/vehicle → job card → six workshop stages → estimate approval → invoice → payment/gate pass, plus inventory, CRM, procurement, kiosk, feedback and call logging. Verify reload persistence and server-side authorization at every step.

## Page-by-page matrix

“Buttons” is the number of recorded generic button interactions, not the total number of buttons on the page. “Controls” is the initial captured control inventory. Targeted direct pages use the final column for their actual result.

| # | Route | Page / heading | Controls | Buttons | Dialogs | Tab states | API notice | Outcome |
|---:|---|---|---:|---:|---:|---:|---|---|
| 1 | `/advanced-settings` | Advanced Settings | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 2 | `/agent-dashboard` | Agent Dashboard | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 3 | `/agent-registry` | Agent Registry | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 4 | `/ai-automation` | Automation Rules | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 5 | `/aianalytics` | AI Analytics | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 6 | `/aiassistant` | AI Assistantمساعد الذكاء الاصطناعي | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 7 | `/appointment-calendar` | Calendar | 13 | 13 | 7 | 2 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 8 | `/appointments` | Appointments | 6 | 6 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 9 | `/approval-inbox` | Approval Inbox | 6 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 10 | `/audit-log` | Audit Log | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 11 | `/automation-rules` | Automation Rules | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 12 | `/backup` | Backup & Export | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 13 | `/bank-reconciliation` | Bank Reconciliation | 6 | 3 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 14 | `/bidashboard` | BI Dashboard | 2 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 15 | `/blocked-work` | Blocked Work | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 16 | `/branches` | Branches | 2 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 17 | `/brand-identity` | Page Not Found | 2 | 1 | 0 | 0 | No | **Fail:** discovered internal link resolves to the 404 page. |
| 18 | `/call-center` | Agent Console | 13 | 7 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 19 | `/call-center/logs` | Call Logs | 4 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 20 | `/campaigns` | Campaigns & follow-up | 5 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 21 | `/chart-of-accounts` | Chart of Accounts | 2 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 22 | `/conversation-history` | Conversation History | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 23 | `/cookie-policy` | Cookie Policy | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 24 | `/crmcalendar` | CRM Calendar | 35 | 35 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 25 | `/crmtasks` | CRM Tasks | 5 | 5 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 26 | `/custom-reports` | Custom Reports | 11 | 7 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 27 | `/customer-approval` | Customer Approvalاعتماد العميل | 0 | 0 | 0 | 0 | No | Rendered recommended work while also stating that no estimate is attached. |
| 28 | `/customer-feedback` | Service Feedback | 28 | 26 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 29 | `/customer-portal` | Hi, Abdullah Al-Salis | 3 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 30 | `/customer-portal/booking` | Book Appointment | 33 | 30 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 31 | `/customer-portal/vehicles` | My Vehicles | 2 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 32 | `/customer-reviews-ratings` | Reviews | 2 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 33 | `/customer-segments` | Customer Segments | 1 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 34 | `/customers` | Customers | 12 | 14 | 11 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 35 | `/dashboard` | Good evening, Abdullah Al-Salis | 14 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 36 | `/declined-jobs` | Declined Jobs | 9 | 9 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 37 | `/departments` | Departments | 2 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 38 | `/diagnostic-report` | Diagnostic Report | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 39 | `/email-marketing` | Email Marketing | 1 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 40 | `/estimates` | Estimates | 2 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 41 | `/executive-reports` | Executive Reports | 2 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 42 | `/expenses` | Expenses | 4 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 43 | `/financial-reports` | Financial Reports | 2 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 44 | `/financial-statements` | Financial Statements | 2 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 45 | `/find-a-garage` | Find a Garage | 0 | 0 | 0 | 0 | No | Rendered in isolated retest; duplicate main landmarks/IDs; directory search blocked by missing API. |
| 46 | `/fleet-management` | Fleet Management | 2 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 47 | `/floor-board` | Floor Board | 6 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 48 | `/forgot-password` | /forgot-password | 4 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 49 | `/gate-pass` | Gate Pass | 3 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 50 | `/global-search` | Global Search | 7 | 6 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 51 | `/hrpayroll` | HR & Payrollالموارد البشرية والرواتب | 4 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 52 | `/insurance-reports` | Insurance Reports | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 53 | `/integrations` | Integrations | 8 | 8 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 54 | `/inventory` | Inventory & Parts Management | 9 | 8 | 1 | 7 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 55 | `/inventory-reports` | Inventory Reports | 7 | 5 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 56 | `/invoice-create` | Create Invoice | 46 | 12 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 57 | `/invoices` | Invoices | 14 | 5 | 2 | 0 | No | Rendered; payment/cancel attempts refuse persistence. Paid rows still expose both actions. |
| 58 | `/job-card-detail?id=A3F8B2C1` | A3F8B2C1 | 6 | 3 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 59 | `/job-card-detail?id=B7E4D9A2` | B7E4D9A2 | 6 | 3 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 60 | `/job-card-detail?id=C2A9F4E3` | C2A9F4E3 | 6 | 3 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 61 | `/job-card-detail?id=D8C1B6F4` | D8C1B6F4 | 6 | 3 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 62 | `/job-cards` | Job Cards | 12 | 25 | 1 | 5 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 63 | `/journal-entries` | Journal Entries | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 64 | `/kiosk-check-in` | Self Check-In | 4 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 65 | `/knowledge-base` | Knowledge Base | 2 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 66 | `/lead-detail?name=Abdulaziz%20Al-Otaibi` | Abdulaziz Al-Otaibi | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 67 | `/lead-detail?name=Fahad%20Al-Qahtani` | Fahad Al-Qahtani | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 68 | `/lead-detail?name=Huda%20Al-Rashid` | Huda Al-Rashid | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 69 | `/lead-detail?name=Layla%20Al-Harbi` | Layla Al-Harbi | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 70 | `/lead-detail?name=Mansour%20Al-Fahad` | Mansour Al-Fahad | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 71 | `/lead-detail?name=Noura%20Al-Saud` | Noura Al-Saud | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 72 | `/lead-detail?name=Reem%20Al-Sultan` | Reem Al-Sultan | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 73 | `/lead-detail?name=Tariq%20Al-Dosari` | Tariq Al-Dosari | 3 | 2 | 2 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 74 | `/lead-pipeline` | Lead Pipeline | 9 | 9 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 75 | `/leave-requests` | Leave Requests | 1 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 76 | `/loan-reports` | Loan Reports | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 77 | `/login` | /login | 24 | 18 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 78 | `/ml-fraud-detection` | ML Fraud Detection | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 79 | `/model-settings` | Model Settings | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 80 | `/neural-network-prediction` | Neural Network Prediction | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 81 | `/notification-center` | Notification Center | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 82 | `/obddiagnostics` | OBD-II Live Diagnostics | 9 | 4 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 83 | `/oemintegrations` | OEM Integrations | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 84 | `/operational-reports` | Operational Reports | 2 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 85 | `/opportunities` | Opportunities | 1 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 86 | `/organizations` | Organizations | 0 | 0 | 0 | 0 | No | Permission Denied verified for Owner; navigation exposure needs review. |
| 87 | `/parts-network` | Parts Network | 2 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 88 | `/parts-network/incoming` | Incoming Requests | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 89 | `/parts-network/send-request` | Send Request | 14 | 3 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 90 | `/parts-supply-network` | Parts Supply Network | 3 | 3 | 0 | 3 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 91 | `/payments` | Payments | 11 | 3 | 2 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 92 | `/payroll-management` | Payroll Management | 3 | 2 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 93 | `/privacy-policy` | /privacy-policy | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 94 | `/procurement-portal` | Procurement Portal | 2 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 95 | `/procurement-portal/requisitions` | Requisitions | 13 | 8 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 96 | `/profile` | Profile | 6 | 1 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 97 | `/profit-analysis` | Profit & LossDemo data | 4 | 2 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 98 | `/prompt-library` | Prompt Library | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 99 | `/public-portal/about` | About SALIS AUTO | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 100 | `/public-portal/blog` | Blog | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 101 | `/public-portal/careers` | Careers | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 102 | `/public-portal/compare-plans` | Compare Plans | 5 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 103 | `/public-portal/contact` | Contact Us | 7 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 104 | `/public-portal/deals-offers` | Deals & Offers | 2 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 105 | `/public-portal/faq` | FAQ | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 106 | `/public-portal/features` | Platform Features | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 107 | `/public-portal/getting-started` | Getting Started | 5 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 108 | `/public-portal/industries` | Industries We Serve | 9 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 109 | `/public-portal/integrations` | Integrations | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 110 | `/public-portal/landing` | One number, entered once, carried everywhere. | 3 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 111 | `/public-portal/parts-accessories` | Services, Parts & Accessories | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 112 | `/public-portal/platform` | Platform Architecture | 3 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 113 | `/public-portal/pricing` | Pricing Plans | 4 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 114 | `/public-portal/request-demo` | Request a Demo | 21 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 115 | `/public-portal/resources` | Resources | 6 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 116 | `/public-portal/roi-calculator` | ROI Calculator | 8 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 117 | `/public-portal/security` | Security & Data | 2 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 118 | `/public-portal/solutions` | Our Solutions | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 119 | `/public-portal/story` | Our Story | 3 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 120 | `/public-portal/supply-chain` | Supply Chain | 6 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 121 | `/public-portal/support` | Help & Support | 3 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 122 | `/purchase-order` | Create Purchase Order | 9 | 2 | 1 | 0 | Yes | Targeted line-item flow passed (SAR 100 + SAR 15 VAT = SAR 115); supplier/save/raise blocked. |
| 123 | `/receipts` | Receipts | 2 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 124 | `/reception-queue` | Reception Queue | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 125 | `/register` | /register | 0 | 0 | 0 | 0 | No | Rendered successfully in isolated retest after earlier concurrent asset-load timeouts. |
| 126 | `/reports` | Reports | 6 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 127 | `/reports-analytics` | Analytics Overview | 1 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 128 | `/roles-permissions` | Roles & Permissions | 15 | 15 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 129 | `/sales-reports` | Sales Reports | 6 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 130 | `/settings` | Settings | 8 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 131 | `/smart-damage-assessment` | Smart Damage Assessment | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 132 | `/smscampaigns` | SMS Campaigns | 2 | 2 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 133 | `/staff-directory` | Staff DirectoryEmployees, departments and status | 0 | 0 | 0 | 0 | No | Rendered successfully in isolated retest after earlier concurrent asset-load timeouts. |
| 134 | `/subscription` | Subscription | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 135 | `/super-admin` | Super Admin | 0 | 0 | 0 | 0 | No | Permission Denied verified for Owner; navigation exposure needs review. |
| 136 | `/supplier-portal` | Supplier Portalبوابة الموردين | 1 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 137 | `/system-integrations` | Integration Center | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 138 | `/tax-management` | Tax Management | 5 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 139 | `/technician-kb` | Technician Knowledge Base | 14 | 8 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 140 | `/technician-portal` | Technician Portalبوابة الفني | 3 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 141 | `/technician-portal/job-detail?id=A3F8B2C1` | Open Job | 0 | 0 | 0 | 0 | No | Rendered successfully in isolated retest after earlier concurrent asset-load timeouts. |
| 142 | `/technician-portal/job-detail?id=B7E4D9A2` | Job Detail | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 143 | `/technician-portal/job-detail?id=D8C1B6F4` | Job Detail | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 144 | `/technician-schedule` | Technician Scheduleجدول الفنيين | 1 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 145 | `/technicians` | Technicians | 2 | 1 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 146 | `/templates` | Message templates | 4 | 1 | 1 | 0 | No | **Fail:** valid template creation reaches “Cannot read properties of undefined (reading length)”. |
| 147 | `/terms-conditions` | Terms & Conditions | 0 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 148 | `/timesheet-management` | Timesheets | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 149 | `/users-teams` | Users & Teams | 3 | 2 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 150 | `/vat-settings` | VAT Settings | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 151 | `/vehicle-cost-report` | Vehicle Cost Report | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 152 | `/vehicles` | All Vehicles | 13 | 16 | 13 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 153 | `/voice-command-interface` | Voice Command Interface | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 154 | `/voice-commands` | Voice Commands | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 155 | `/whats-app-campaigns` | WhatsApp Campaigns | 2 | 2 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 156 | `/workflow-builder` | Workflow Builder | 1 | 2 | 1 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 157 | `/workshop-check-in` | Vehicle Check-In | 17 | 12 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 158 | `/workshop-delivery` | Vehicle Delivery | 15 | 4 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 159 | `/workshop-estimate` | Estimate | 5 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 160 | `/workshop-inspection` | Multi-point inspection | 70 | 4 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 161 | `/workshop-qc` | Quality Check | 11 | 1 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 162 | `/workshop-reports` | Workshop Reports | 0 | 0 | 0 | 0 | Yes | Rendered; API-backed data or writes explicitly blocked. |
| 163 | `/zatca-settings` | E-invoicing | 1 | 0 | 0 | 0 | No | Rendered; visible main controls and available dialog/form states exercised. |
| 164 | `/` | Bare origin | Targeted | — | — | — | Depends | Redirects to the /2030/ concept page. |
| 165 | `/2030/` | SALIS AUTO 2030 | Targeted | — | — | — | Depends | Rendered; illustrative figures are explicitly labelled as invented. |
| 166 | `/workshop-signature` | Customer Signature | Targeted | — | — | — | Depends | Signature canvas accepted a drawing; Confirm Signature stayed disabled without the API. |
| 167 | `/estimate-detail` | Estimate Detail | Targeted | — | — | — | Depends | Rendered EST-0231; Approve returned an explicit fixture-repository refusal. |
| 168 | `/estimate-approval` | Public Estimate Approval | Targeted | — | — | — | Depends | Missing/invalid token boundary rendered; no external OTP request was made. |
| 169 | `/invoice-preview` | Invoice Preview | Targeted | — | — | — | Depends | Rendered in the isolated workflow pass. |
| 170 | `/invoice-print` | Invoice Print | Targeted | — | — | — | Depends | Rendered in the isolated print-page pass. |
| 171 | `/estimate-print` | Estimate Print | Targeted | — | — | — | Depends | Rendered in the isolated print-page pass. |
| 172 | `/job-card-print` | Job Card Print | Targeted | — | — | — | Depends | Rendered in the isolated print-page pass. |
| 173 | `/parts-network/requests` | My Parts Requests | Targeted | — | — | — | Depends | Rendered in the targeted procurement pass. |
| 174 | `/parts-network/quotations` | Parts Quotations | Targeted | — | — | — | Depends | Rendered; live quotation collection unavailable in the fixture build. |
| 175 | `/parts-network/orders` | Parts Orders | Targeted | — | — | — | Depends | Rendered in the targeted procurement pass. |
| 176 | `/parts-network/members` | Parts Network Members | Targeted | — | — | — | Depends | Rendered in the targeted procurement pass. |
| 177 | `/waiting-room` | Waiting Room Board | Targeted | — | — | — | Depends | Token-dependent public boundary rendered. |

## Evidence files

- [Consolidated route results](SALIS-AUTO-LIVE-QA-ROUTE-RESULTS.json) — 163 discovered route records with controls, text, interactions, forms, tabs and errors.
- [Consolidated targeted results](SALIS-AUTO-LIVE-QA-TARGETED-RESULTS.json) — latest result for each of 17 workflow scenarios.
- [Generic audit script](full-site-audit.mjs) and [targeted workflow script](targeted-flow-audit.mjs).
- Individual batch files named `live-audit-sidebar-*.json`, `live-audit-extra-*.json`, and `targeted-flow-*.json` remain in this directory. Some superseded batches preserve earlier transient network failures; the consolidated targeted file selects the latest run per scenario.
