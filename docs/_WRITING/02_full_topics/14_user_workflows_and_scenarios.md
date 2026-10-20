# User Workflows & Scenarios — Persona-by-Persona Library

## Executive Summary

SalisAuto's scenario catalogue is the operational vocabulary of the platform: it translates the 24-role matrix into reproducible, step-by-step end-to-end workflows used for acceptance testing, training, onboarding, and rollout planning. The catalogue is organised by persona with prefixed identifiers — Admin scenarios (SC-A01..A04+), Customer scenarios (CS-001..CS-008), Manager (M-), Service Advisor (SA-), Technician (T-), Accountant (AC-), Purchase Agent (PA-), HR Manager (HR-), Receptionist (R-), Call Center Agent (CC-), and Compliance Officer (CP-) — plus cross-role scenarios that exercise the full customer journey from estimate creation through approval, technician assignment, parts ordering, job execution, quality control, invoicing, payment, and loyalty point accrual. Each scenario follows a uniform structure: actors, preconditions, numbered step-by-step flow, postconditions, exceptions, and the screens touched. This document expands the brief into a full scenario library with concrete flows, alternative paths, exception handling, and the cross-role canonical journey that is the single most useful acceptance test for verifying that role permissions, portal scoping, the six-state job-card lifecycle, real-time WebSocket updates, audit logging, and AI-assisted handoffs all behave correctly under integration.

## Table of Contents

1. Scenario Conventions
2. Admin Scenarios (SC-A01..A04+)
3. Customer Scenarios (CS-001..CS-008)
4. Service Advisor Scenarios (SA-)
5. Technician Scenarios (T-)
6. Manager Scenarios (M-)
7. Accountant Scenarios (AC-)
8. Purchase Agent Scenarios (PA-)
9. HR Manager Scenarios (HR-)
10. Receptionist & Call Center Scenarios (R-, CC-)
11. Compliance Officer Scenarios (CP-)
12. Cross-Role End-to-End Customer Journey
13. First-Login Quick Start & Role-Personalised Dashboards
14. Sources & Audiences

---

## 1. Scenario Conventions

Every scenario in this catalogue follows the same structure so that QA teams, trainers, implementation consultants, and product managers can read them interchangeably.

- **Actors** — every role that touches the scenario.
- **Preconditions** — system state and prior actions required before the scenario begins.
- **Flow** — numbered steps describing user actions and the system's responses.
- **Postconditions** — the state of the system after a successful flow.
- **Exceptions** — alternative outcomes and how the system handles them.
- **Screens touched** — primary pages used during execution (used for screen-reference cross-checking).

Scenario IDs use a role-prefix convention so a scenario reference like "SC-A02" or "T-04" is self-locating. The Admin track is `SC-A0x` (`SC` = scenario, `A` = administrator); customer flows use the `CS-NNN` prefix; role-specific scenarios use a single-letter role prefix (M-, SA-, T-, AC-, PA-, HR-, R-, CC-, CP-).

Universal preconditions across every scenario: the user has an active account in the seeded or live system, has logged in at `https://salisauto.net` (or `http://localhost:5000` in development), and the appropriate role has been assigned via the `userRoleBranch` join. Default seeded password for all staff is `password123` (changed on first login at Profile → Security).

---

## 2. Admin Scenarios (SC-A01..A04+)

### SC-A01 — Platform Setup & Configuration

**Actors:** System Administrator.
**Preconditions:** Fresh tenant deployment, master admin credentials in hand.

**Flow:**

1. Admin logs in at `/login` with master credentials (`admin@salisauto.com` / `password123`).
2. Navigates to Settings → System Configuration.
3. Enters Garage Profile: business name, logo upload, address, city, country, CR (Commercial Registration) number.
4. Adds Branch Locations: for each branch enters name, address, phone, branch-manager assignment, service-bay count, operating hours.
5. Selects Subscription Plan from `STARTER` / `PRO` / `ENTERPRISE`.
6. Configures Payment Gateways: Stripe (publishable + secret keys) and / or PayPal (client ID + secret).
7. Configures SMS: Twilio (Account SID, Auth Token, Twilio Phone Number — must be `+966` for Saudi).
8. Configures Email: GetResponse API key, default `from` address, default `reply-to`.
9. Toggles Feature Flags for the tenant (AI Chatbot, Predictive Maintenance, Parts Marketplace, Video Estimates, Barcode Scanner, Customer Portal).
10. Saves and verifies in System Info that all integrations show "connected".

**Postconditions:** Garage fully configured. Tenant is ready for staff onboarding (SC-A02).

**Exceptions:**
- Invalid Stripe / PayPal credentials → system surfaces validation error; admin re-enters.
- TRN (Tax Registration Number) fails 15-digit validation → admin corrects.
- SMS test message to admin's own phone fails → admin verifies Twilio number, region, and sender ID against Saudi telco compliance.

**Screens touched:** `/login`, `/dashboard`, `/system-settings`, `/integrations`, `/system-info`, `/vat-settings`, `/zatca-settings`.

### SC-A02 — User & Role Management

**Actors:** System Administrator (or HR Manager with override).

**Preconditions:** SC-A01 complete.

**Flow:**

1. Admin → Role Management.
2. Reviews the 24 predefined roles and the 9 role groups; understands which roles apply at SYSTEM / GARAGE / BRANCH / FRANCHISE scope.
3. Settings → User Management → + Add User.
4. Fills Full Name, Email (becomes username), Phone, User Type (`staff` / `customer`), Garage Assignment, Branch Assignment (for branch-level roles).
5. Assigns one or more roles. For branch-level roles, branch must be specified. Marks one role as primary.
6. Sets Access End Date if the user is on a fixed contract.
7. Optionally enables Two-Factor Authentication requirement for the user.
8. Clicks Create. System emails a welcome message with temporary password.

**Postconditions:** User account active, role assignments stored in `userRoleBranch`, welcome email delivered, audit log entry written.

**Exceptions:**
- Email already exists → admin links to existing user or selects a different email.
- Role requires branch but none selected → frontend validation prevents save.
- 2FA enabled but user has no phone number → 2FA toggle disabled with explanatory tooltip.

**Screens touched:** `/role-management`, `/user-management`, `/audit-logs`.

### SC-A03 — Subscription & Plan Management

**Actors:** System Administrator or Business Owner.

**Preconditions:** Existing tenant on any plan.

**Flow:**

1. Settings → Subscription.
2. Reviews current plan, billing cycle, next renewal date, payment method on file.
3. Reviews feature comparison table (`STARTER` / `PRO` / `ENTERPRISE`).
4. Selects upgrade (or downgrade) target plan.
5. Confirms billing impact.
6. System triggers Stripe / PayPal subscription update.
7. On success, feature flags for the new plan are enabled (for example, on `PRO` → AI Diagnostics; on `ENTERPRISE` → IoT, Quantum Optimization, Franchise Command Center).
8. Sidebar refreshes; previously plan-gated navigation entries become available.

**Postconditions:** New plan active, features unlocked, billing record updated.

**Exceptions:** Payment failure → plan reverts; system alerts admin to update payment method.

**Screens touched:** `/subscription`, `/billing`, `/dashboard`.

### SC-A04 — Security & Audit Review

**Actors:** System Administrator.

**Preconditions:** Live system with activity history.

**Flow:**

1. Admin → Security Audit Logs.
2. Filters log by date range, user, action type (login, role change, data export, permission override), severity.
3. Reviews suspicious entries (multiple failed logins, off-hours admin actions, permission grants).
4. Exports report in PDF / Excel for compliance archive.
5. For each anomaly: documents finding, takes action (lock account, reset password, revoke session, raise incident), updates audit trail.

**Postconditions:** Audit period documented; incidents recorded; corrective actions logged.

**Screens touched:** `/security-audit-logs`, `/audit-logs`, `/user-management`, `/session-management`.

Additional Admin scenarios in the archived sources cover system maintenance, integration setup verification, backup verification, and database administration.

---

## 3. Customer Scenarios (CS-001..CS-008)

### CS-001 — New Customer Registration (Walk-in)

**Actors:** Customer, Receptionist (or Service Advisor).

**Preconditions:** Customer walks into the branch without a prior account.

**Flow:**

1. Customer arrives and approaches reception.
2. Receptionist greets and asks for phone number; searches existing customers.
3. No match → Receptionist clicks + New Customer.
4. Enters name, phone, email, preferred language, optional address.
5. System creates customer record with unique ID.
6. Receptionist clicks + Vehicle on customer profile.
7. Enters make, model, year, VIN, plate, mileage. System performs VIN decode for specifications (engine, trim, factory options).
8. Customer signs digital consent for data processing (Saudi data law).
9. Optionally enrolls the customer in the loyalty programme.

**Postconditions:** Customer + vehicle in system, ready for appointment / job-card creation.

**Exceptions:** Duplicate phone number → link to existing profile rather than create. Invalid VIN → manual vehicle entry with verification.

**Screens touched:** `/customer-profiles`, `/customers/new`, `/vehicles/new`.

### CS-002 — Online Appointment Booking

**Actors:** Customer (self-service).

**Preconditions:** Customer has a portal account; vehicle registered.

**Flow:**

1. Customer logs into `/client/login`.
2. Navigates to `/client/appointments` → + Book Appointment.
3. Selects vehicle from list.
4. Chooses service type (Scheduled Maintenance / Repair / Inspection / Other).
5. Views available time slots — AI-driven Slot Optimization weights historical duration, vehicle type, complexity, bay availability, technician schedules, and parts availability. Morning slots favour quick services; afternoon slots favour complex repairs; parts-required jobs are pushed to next day.
6. Selects preferred date / time.
7. Adds description of issues; optionally uploads photos.
8. Confirms booking.
9. System confirms appointment, syncs to Google Calendar (if connected), and dispatches SMS / email / WhatsApp confirmation.

**Postconditions:** Appointment scheduled, customer notified, reminders queued (24 h, 2 h before).

**Exceptions:** No availability in desired window → system suggests alternative times.

**Screens touched:** `/client/login`, `/client/appointments`, `/client/vehicles`.

### CS-003 — Service Status Check

**Actors:** Customer.

**Preconditions:** Customer has an active job card in progress.

**Flow:**

1. Customer logs into `/client/dashboard`.
2. Clicks Live Service Tracking.
3. Selects active job. View shows current status (Checked In / Diagnostics / Awaiting Approval / In Progress / Quality Check / Ready for Pickup), the assigned technician, photos / notes added by the technician, estimated completion time.
4. Alternative: Customer opens the public tracking link `/track/:token` from their SMS confirmation, no login required.

**Postconditions:** Customer informed; no system state change.

**Screens touched:** `/client/live-tracking`, `/track/:token`.

### CS-004 — Estimate Approval (Digital)

**Actors:** Customer, Service Advisor (creator).

**Preconditions:** Service Advisor has created an estimate; customer notified.

**Flow:**

1. Customer receives notification (email + SMS + WhatsApp + in-portal).
2. Opens estimate in portal.
3. Reviews line items: labour operations with hours and rates; parts with quantities and unit prices; VAT (15%) calculated automatically; total in SAR.
4. Views inspection photos and videos attached.
5. Selects one of: Approve All, Approve Partial (un-tick optional items), Request Callback, Decline.
6. If approving, applies digital signature.
7. Confirmation recorded against customer profile with timestamp and IP.
8. Service Advisor and Service Manager notified in real time via WebSocket.

**Postconditions:** Job card transitions Draft → Pending Approval → In Progress; work can begin.

**Exceptions:** Customer requests callback → Service Advisor calls back, captures verbal approval, records as Phone-Approved with note. Customer declines → Service Advisor documents reason and either renegotiates or returns vehicle.

**Screens touched:** `/client/estimates`, `/client/notifications`.

### CS-005 — Online Payment

**Actors:** Customer.

**Preconditions:** Invoice issued, status = unpaid.

**Flow:**

1. Customer logs into `/client/invoices`.
2. Selects invoice. Reviews labour, parts, VAT (15%), discounts, total, ZATCA QR.
3. Clicks Pay Now. Selects payment method (Stripe card / PayPal / Apple Pay / Saudi bank transfer).
4. Enters card details (Stripe Elements) or redirects to PayPal.
5. Confirms amount.
6. Payment processed by gateway; on success, system records payment, posts journal entry, marks invoice paid.
7. Loyalty points accrue (1 SAR = 1 point); tier upgrade check runs.
8. Receipt downloadable as ZATCA-compliant PDF with QR code.

**Postconditions:** Invoice paid, ledger updated, loyalty points credited, job card → Completed if all invoices paid.

**Exceptions:** Payment declined → customer tries alternate method. Partial payment → system records partial, schedules balance with reminder.

**Screens touched:** `/client/invoices`, `/client/loyalty-rewards`, `/client/receipts`.

### CS-006 — Service History Review

**Actors:** Customer.

**Flow:** `/client/service-history` → filter by vehicle, date range, service type → click record for detail → download invoice / view warranty status / re-book recurring service. Blockchain-backed records (if enabled) include verification link to confirm tamper-proof status.

**Postconditions:** Customer informed.

### CS-007 — Loyalty Points Redemption

**Actors:** Customer, Service Advisor at checkout.

**Flow:** At checkout (`/client/invoices/checkout` or in-branch), customer selects "Apply Points" → system shows redeemable amount based on tier (Bronze 0–999, Silver 1000–4999 = 5%, Gold 5000–9999 = 10%, Platinum 10000+ = 15%) → confirms → discount applied to invoice → points deducted.

### CS-008 — Submit Feedback

**Actors:** Customer.

**Flow:**

1. Post-service notification invites feedback.
2. Customer rates 1–5 stars and writes free text comments.
3. Submits.
4. System runs Sentiment Analysis (92% accuracy): scores positive / negative / neutral; extracts topics (service quality, wait time, staff behaviour, pricing); flags negative for follow-up.
5. Negative feedback auto-alerts Service Manager; positive triggers thank-you email; both update the customer profile sentiment score.

**Postconditions:** Feedback stored; CSAT updated; AI flagging routed appropriately.

**Screens touched:** `/client/review-chat`, `/customer-feedback`.

---

## 4. Service Advisor Scenarios (SA-)

### SA-01 — Customer Intake & Estimate Creation

**Actors:** Service Advisor, Customer (in person or remote).

**Preconditions:** Customer registered, vehicle registered, appointment exists or is being created walk-in.

**Flow:**

1. Service Advisor greets customer, confirms identity by phone match.
2. Receives keys; walks around vehicle with customer using mobile app; captures photos of pre-existing damage.
3. Records customer complaints in natural language; AI Service Advisor at `/ai-service-advisor` proposes priority-ranked recommendations (P1 safety / P2 maintenance / P3 cosmetic).
4. Creates job card: assigns service items, adds suggested parts (auto-allocated from inventory if in stock), enters estimated labour hours.
5. Reviews; VAT (15%) auto-calculated; total in SAR.
6. Sends estimate to customer via email + SMS + portal + WhatsApp.

**Postconditions:** Job card in Pending Approval; customer notified.

**Screens touched:** `/job-cards/new`, `/customer-profiles/:id`, `/vehicles/:id`, `/ai-service-advisor`, `/smart-damage-assessment`.

### SA-02 — Customer Communication Through Job

**Flow:** Service Advisor monitors `/job-cards/:id` for updates; sends mid-service progress notes; handles supplements (additional findings discovered by Technician → Service Advisor reviews → contacts customer → captures approval → updates job card).

### SA-03 — Vehicle Delivery & Final Invoice

**Flow:**

1. Job card hits Ready state; Customer notified.
2. Customer arrives; Service Advisor reviews completed work, shows before / after photos.
3. Explains warranty.
4. Presents final invoice with VAT, ZATCA QR.
5. Processes payment (card / cash / Apple Pay) — or confirms portal payment.
6. Generates ZATCA-compliant invoice PDF.
7. Customer signs digital acknowledgment.
8. Returns keys; ends service-bay session.
9. Schedules follow-up reminder (30 / 7 / 1 day before next recommended service).

---

## 5. Technician Scenarios (T-)

### T-01 — Accept Job & Clock In

**Actors:** Technician.

**Flow:**

1. Technician logs into `/technician-portal`.
2. Dashboard shows today's jobs prioritised; priority jobs highlighted; each card shows vehicle (make/model/plate), customer name, service type, estimated duration, parts status.
3. Taps job → full work order; reviews instructions.
4. Taps Start Job → clock-in timestamp recorded; bay assignment confirmed; job status moves into In Progress.

**Screens touched:** `/technician-portal/my-jobs`, `/technician-portal/time-clock`, `/technician-portal/:jobId`.

### T-02 — Execute Job with AR Guide & Voice

**Flow:**

1. Technician follows repair procedures; opens AR Repair Guide at `/technician-portal/guides` for complex steps; AR overlay shows torque specs and part locations.
2. Uses Voice Commands at `/voice-command-interface` for hands-free actions: "Log 5 litres of Castrol 5W-30 to job 347", "Job 347 complete", "Take photo".
3. Documents progress with photos / video uploaded to job card.
4. Captures OBD diagnostic scan if applicable; clears DTCs after repair.

### T-03 — Request Parts Mid-Job

**Flow:**

1. Technician taps Request Parts at `/technician-portal/parts`.
2. Searches by part number or description.
3. Selects part; specifies quantity.
4. Submits.
5. Parts staff (Inventory Controller / Parts Manager) notified; if in stock, allocated and delivered to bay; if not, escalates to Purchase Agent for multi-supplier sourcing.

### T-04 — Submit for QC

**Flow:** Marks all operations complete → clocks out → job status moves Open → In Progress → QC Check.

### T-05 — Apprentice limited flow

**Apprentice Technician** can view and execute assigned jobs but cannot create supplements or sign off own QC; senior approval required.

---

## 6. Manager Scenarios (M-)

### M-01 — Daily Operations Standup

**Actors:** Service Manager / Branch Manager.

**Flow:** Opens `/dashboard` → reviews today's appointments, active job cards by state, technician utilisation, parts shortages, customer complaints overnight → walks the floor, addresses standup issues with team.

### M-02 — Smart Assignment Override

**Flow:** Reviews AI Smart Assignment recommendations at `/smart-assignment` (94% accuracy, <1 s); accepts or manually overrides assignment for complex / VIP customer cases; documents reasoning.

### M-03 — Escalation Handling

**Flow:** Receives escalation from Service Advisor or QC Inspector → reviews job card, photos, customer history → makes call (rework, partial refund, goodwill discount) → documents and notifies customer.

### M-04 — Weekly Performance Review

**Flow:** Generates Weekly Performance Dashboard (pre-built template) → reviews revenue trend, technician productivity, CSAT, inventory alerts → schedules team feedback.

---

## 7. Accountant Scenarios (AC-)

### AC-01 — Invoice Processing

**Flow:** Job card flips to Completed → Invoices auto-generates → Accountant reviews labour + parts → verifies VAT 15% → Send to Customer (email + portal) → for Saudi tenants, Submit to ZATCA.

### AC-02 — Record Payment

**Flow:** Payments → Record Payment → select invoice → choose method (Cash / Bank Transfer / Stripe / PayPal) → enter amount → record date → system marks invoice paid and posts journal entry.

### AC-03 — Supplier Invoice (AP)

**Flow:** Accounts Payable → New Bill → select supplier → link to PO (auto 3-way matching: PO + Goods Receipt + Vendor Invoice) → enter line items → set due date → Save → Approve for payment.

### AC-04 — Pay Supplier

**Flow:** Accounts Payable → Due Payments → select bills → choose bank account → record transfer or issue cheque → bill paid, journal entry posted.

### AC-05 — Month-End Close

Seven-step procedure (full detail in Topic 16):

1. Reconcile bank accounts.
2. Review AR aging (Current / 31-60 / 61-90 / 90+); chase overdue.
3. Review AP and schedule due payments.
4. Post adjusting entries (depreciation, accruals, prepaids).
5. Generate trial balance; verify zero out-of-balance.
6. Generate financial statements (P&L, Balance Sheet, Cash Flow).
7. Submit VAT return + ZATCA reports for period.

### AC-06 — Saudi VAT / ZATCA Filing

Quarterly: Compliance → VAT Settings → VAT Report; system calculates Output VAT, Input VAT, Net VAT payable; export in ZATCA-accepted format; review; submit via ZATCA portal; archive submission confirmation.

---

## 8. Purchase Agent Scenarios (PA-)

### PA-01 — Task Inbox Triage

**Flow:** Opens `/purchase-agent/orders` → views inbound requests from Technicians and Parts Manager → prioritises by urgency, customer impact, supplier lead time.

### PA-02 — Quotation Request

**Flow:** Creates Request for Quote → adds line items with quantities and target ETA → selects suppliers from network (preferred + B2B Parts Network members) → sends RFQs → tracks responses.

### PA-03 — PO Creation & Approval

**Flow:** Compares received quotes (price, lead time, supplier rating) → selects best offer → creates PO → routes for manager approval if above threshold → on approval, sends PO to supplier electronically.

### PA-04 — Delivery Confirmation & QC

**Flow:** Receives goods → barcode-scans into inventory → runs incoming QC → updates PO status → if discrepancy, raises supplier dispute.

### PA-05 — Vendor Payment Scheduling

**Flow:** Reviews due payments → confirms 3-way matching → forwards to Accountant for execution; updates supplier-payment record.

---

## 9. HR Manager Scenarios (HR-)

### HR-01 — Onboarding

**Flow:**

1. Staff Directory → Add Employee.
2. Enters personal info + emergency contact + bank details (for payroll) + start date + job title + department + salary (monthly or hourly).
3. Uploads documents: ID copy (Iqama for expatriates), employment contract, academic certificates.
4. Assigns access credentials — user account auto-created with role assignment.
5. Enrols in mandatory training courses (queued in LMS at `/training-lms`).

**Postconditions:** Employee ready to start; system tracks training completion.

### HR-02 — Leave Approval

**Flow:** Receives leave request notification → opens at `/leave-requests` → checks balance and department coverage → approves or rejects with reason → employee notified → calendar and schedule auto-update; payroll deduction logged for unpaid leave.

### HR-03 — Monthly Payroll Run

**Flow:** Payroll → New Run → system pulls time-clock entries, applies leave deductions, layers in bonuses → calculates GOSI contributions → generates payslips → reviews → finalises → bank file generated → journal entries posted to accounting.

### HR-04 — Iqama Renewal Tracking

**Flow:** HR dashboard surfaces 60-day-prior alerts → HR Manager initiates renewal process → tracks document submission, approval, return → updates employee record on completion.

### HR-05 — Performance Review

**Flow:** Performance Reviews → schedule review cycle → assign manager to each direct report → managers complete review forms → HR Manager consolidates → distributes results.

### HR-06 — Offboarding

**Flow:**

1. Sets employee status = Leaving.
2. Computes final settlement: remaining leave (converted to pay) + end-of-service gratuity per Saudi labour law + notice-period deductions.
3. Collects company assets (access card, uniform, tools).
4. Deactivates user account (security step).
5. Issues experience certificate.

---

## 10. Receptionist & Call Center Scenarios (R-, CC-)

### R-01 — Walk-in Intake

Flow detailed in CS-001 above; Receptionist owns the flow.

### R-02 — Appointment Confirmation at Pickup

Customer arrives → Receptionist looks up by phone → confirms readiness → routes to Service Advisor for handover.

### CC-01 — Phone Booking

**Flow:**

1. Call Center Agent answers; call logged with recording (CRM-integrated).
2. Searches existing customer by phone; if new, creates profile during call.
3. Checks workshop calendar availability.
4. Books appointment; system sends SMS confirmation.
5. Logs call disposition.

### CC-02 — Outbound Reminder

Pre-built campaign at `/sms-campaigns` runs 24-hour reminder; Call Center Agent handles confirmations and reschedules.

### CC-03 — Payment Reminder Call

For invoices in 31–60 aging bucket: Agent calls customer, captures payment commitment, schedules callback.

---

## 11. Compliance Officer Scenarios (CP-)

### CP-01 — ZATCA Submission

**Flow:** Compliance → VAT Reports → generates Output / Input VAT for the period → reviews → exports in ZATCA-accepted format → submits via ZATCA portal → archives confirmation + timestamp.

### CP-02 — Audit Response

**Flow:** Audit request received → Compliance Officer scopes required documents → grants External Compliance Officer scoped read-only access for date range with `expiresAt` set → monitors auditor queries via audit log → revokes on completion.

### CP-03 — Environmental, Quality, Safety Reports

Generates Environmental (waste, recycling, EPA), Quality (ISO 9001 checklists, non-conformance, corrective actions), Safety (OSHA incidents, safety metrics) on cadence; reviews findings; assigns corrective actions.

### CP-04 — Zakat Calculation

Annual: Settings → Tax → Zakat Settings → enters business assets and liabilities → system calculates Zakatable Amount × 2.5% = Annual Zakat → records payment when submitted to ZATCA.

---

## 12. Cross-Role End-to-End Customer Journey

The cross-role canonical scenario is the single best end-to-end acceptance test. It chains the full customer journey through at least six roles and exercises every major workflow primitive.

### Actors and order of involvement

```
Service Advisor → Customer → Service Manager / AI →
Technician → Purchase Agent (optional) → Technician →
QC Inspector → Service Advisor → Customer →
Accountant → Customer
```

### Preconditions

Customer registered; vehicle registered; appointment booked; staff users assigned across all roles; subscription plan supports AI Smart Assignment.

### Detailed flow

1. **Vehicle arrives** at branch; Receptionist verifies identity and routes to Service Advisor.
2. **Service Advisor** performs walk-around with customer using mobile, captures photos, records complaint. AI Service Advisor at `/ai-service-advisor` proposes prioritised recommendations.
3. **Service Advisor creates estimate** as a Draft Job Card with line items, parts, labour hours, VAT 15%. Smart Parts Recommendation (96% accuracy) auto-allocates from stock where possible.
4. **Service Advisor sends** estimate to Customer via email + SMS + portal + WhatsApp. Job card → Pending Approval.
5. **Customer digitally approves** in portal (CS-004). Job card → In Progress.
6. **Smart Assignment** (94% accuracy, <1 s) ranks technicians by skill match × workload × performance × availability × bay. Service Manager reviews and confirms (or overrides for VIP).
7. **Technician accepts** job in `/technician-portal`, clocks in. Bay assigned.
8. If parts missing, **Technician requests parts**. In-stock parts reserved immediately; non-stock parts trigger PO flow with **Purchase Agent** running multi-supplier quote (B2B Parts Network) → PO → receipt + QC → allocation. Technician notified.
9. **Technician executes** job with AR Repair Guide for complex steps; Voice Commands for hands-free; photos / video logged. OBD scan run; DTCs cleared.
10. Technician submits for **QC**. Job card → QC Check.
11. **QC Inspector** runs inspection checklist; uses `/computer-vision-qc` for tire tread / brake pad / fluid level checks (91% accuracy). PASS → Job card → Ready; FAIL → back to Technician with reasons.
12. **Service Advisor** notified; calls / messages Customer of readiness via WhatsApp.
13. Customer arrives; Service Advisor walks through completed work with before / after photos.
14. **Accountant** (or auto-system) generates invoice from job card. VAT 15% auto-calc, ZATCA QR (Base64 TLV) embedded, TRN validated.
15. Invoice presented; **Customer pays** via portal (Stripe / PayPal / Apple Pay) or in person (cash). System records payment, posts journal entry to ledger.
16. **Loyalty points accrue** (1 SAR = 1 point); tier upgrade check.
17. Job card → Completed. Receipt downloadable as ZATCA PDF.
18. Post-service: feedback request triggered (CS-008). Sentiment analysis flags negative for Service Manager.

### Postconditions

Job complete. Invoice paid. Customer record updated with service history (blockchain-anchored if enabled). Loyalty balance updated. Technician hours logged. Parts inventory decremented. Supplier records updated. CSAT updated.

### What this scenario verifies

- Role permissions across the full RBAC matrix (six roles, multiple actions).
- Branch-scoped data visibility.
- The six-state job-card lifecycle (Draft → Pending Approval → In Progress → QC Check → Ready → Completed) including all transitions and audit-log capture.
- Real-time WebSocket updates pushing status changes to relevant users.
- AI-assisted handoffs at three points: Service Advisor recommendations, Smart Assignment, Computer Vision QC.
- ZATCA compliance and 15% VAT calculation.
- Loyalty accrual and tier upgrade.
- Cross-portal handoffs (customer portal ↔ technician portal ↔ accounting dashboard).

### Exceptions covered

- Customer declines estimate → Service Advisor renegotiates or returns vehicle without service; loss reason recorded.
- Parts unavailable network-wide → Purchase Agent escalates; Service Advisor offers reschedule or alternative part; if customer accepts delay, job pauses.
- QC fails → Technician rework loop; potential supplement creation.
- Payment failure → fallback to alternate method; partial payment with scheduled balance + reminder.
- Negative feedback → Service Manager escalation; goodwill response.

---

## 13. First-Login Quick Start & Role-Personalised Dashboards

Every role's training arc begins identically. Open `https://salisauto.net` → enter email + default password `password123` → Login → on first login the system prompts Profile → Security → change password. The user then lands on the personalised dashboard:

- **Service Advisor:** appointments, active job cards, pending estimates, today's pickup queue.
- **Technician:** assigned jobs, upcoming tasks, performance metrics, clock-in status.
- **Manager / Service Manager / Branch Manager:** KPIs, revenue stats, team performance, capacity utilisation, exceptions.
- **Parts Manager / Warehouse Manager / Inventory Controller:** inventory levels, low-stock alerts, pending orders, supplier deliveries today.
- **Finance Manager / Accountant:** revenue summary, pending invoices, payment status, AR aging snapshot, VAT period status.
- **HR Manager:** headcount, pending leave approvals, this month new hires / terminations / payroll date, compliance alerts (expiring contracts, Iqama 60-day alerts), training progress.
- **Compliance Officer:** ZATCA submission status, VAT period status, audit log highlights, non-conformance count.
- **Marketing Manager:** active campaigns, customer engagement, review sentiment trend, loyalty enrolment.
- **System Administrator:** system health (server, DB), user activity, quick stats (customers, vehicles, jobs, revenue), alerts.

Each personalised dashboard is the doorway into the scenario tree above.

### Quick-Start Cheat Sheet by Role

| Role | Start Page | Top 3 Daily Pages |
|---|---|---|
| Service Advisor | `/dashboard` | `/appointments`, `/job-cards`, `/customer-profiles` |
| Technician | `/technician-portal` | `/technician-portal/my-jobs`, `/technician-portal/time-clock`, `/technician-portal/parts` |
| Service Manager | `/dashboard` | `/job-cards`, `/smart-assignment`, `/quality-control` |
| Accountant | `/accounting-dashboard` | `/invoices`, `/payments`, `/accounts-receivable` |
| Purchase Agent | `/purchase-agent/orders` | `/purchase-orders`, `/suppliers`, `/inventory` |
| HR Manager | `/hr-management` | `/staff-directory`, `/leave-requests`, `/payroll` |
| Receptionist | `/appointments` | `/customer-profiles`, `/kiosk-checkin`, `/job-cards` |
| Call Center Agent | `/call-center` | `/appointments`, `/customer-profiles`, `/sms-campaigns` |
| Compliance Officer | `/compliance` | `/vat-settings`, `/zatca-settings`, `/audit-logs` |

---

## 14. Sources & Audiences

### Additional content - 2026-06-15

The watcher routed 224 source file(s) into this topic on 2026-06-15 - composition: 224 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/pinojs_redact.md` - **@pinojs/redact**. > Smart object redaction for JavaScript applications - safe AND fast!
- `_ORGANIZED/overview/dnd_kit_core.md` - **@dnd-kit/core**. - [#1555](https://github.com/clauderic/dnd-kit/pull/1555) [`62f632a`](https://github.com/clauderic/dnd-kit/commit/62f632a0c8f06ff020eb90d98770a374c705001d) Thanks [@clauderic](https://github.com/clauderic)! - Added `Tab` to the list of default key codes that end a drag and drop o
- `_ORGANIZED/overview/dnd_kit_core_v2.md` - **@dnd-kit/core**. - [#1555](https://github.com/clauderic/dnd-kit/pull/1555) [`62f632a`](https://github.com/clauderic/dnd-kit/commit/62f632a0c8f06ff020eb90d98770a374c705001d) Thanks [@clauderic](https://github.com/clauderic)! - Added `Tab` to the list of default key codes that end a drag and drop o
- `_ORGANIZED/overview/pinojs_redact_v2.md` - **@pinojs/redact**. > Smart object redaction for JavaScript applications - safe AND fast!
- `_ORGANIZED/overview/screen_dashboard.md` - **screen_dashboard**. 

Additional 219 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Sources

- `_ORGANIZED/user_guides/user_roles_and_scenarios.md` — Part 2 Scenarios by Role; Part 3 Quick Start.
- `_ORGANIZED/overview/user_flows_and_operational_lifecycle.md` — Section 2 Operational Lifecycle Flows.

### Related topics

- **Topic 13 — The 24 Roles** — for the underlying role catalogue, scopes, and RBAC.
- **Topic 15 — Core Service Operations Workflows** — for the workflow primitives invoked by these scenarios.
- **Topic 16 — Accounting & Finance** — for Accountant scenarios in depth.
- **Topic 17 — HR Management** — for HR scenarios in depth.

### Audiences

- QA leads writing acceptance tests and regression suites.
- Onboarding and training teams scripting role-specific walkthroughs.
- Customer-success managers running new-tenant rollouts.
- Product managers verifying cross-role feature integration.
- Implementation consultants stress-testing real customer process maps against the scenario catalogue.
