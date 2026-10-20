# The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC

## Executive Summary

SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wrench and the customer who books a service through the portal. The catalogue is stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, and **FRANCHISE** — and is supplemented by an external portal-role layer that includes Vendor / Supplier users, Customer Portal users, VIP Client Portal users, B2B Parts Network members, and External Compliance Officers. Each professional role maps to a primary portal route (for example `/dashboard`, `/technician-portal`, `/hr-management`, `/accounting-dashboard`, `/client/dashboard`), a default personalized dashboard, a set of responsibilities, and an RBAC permission template. Roles attach to users at the branch level through the `userRoleBranch` join table, which allows multi-branch franchise staff to hold different roles in different locations. Per-user permission overrides (with optional expiration dates and full audit trails) tune access individually beyond the role template. The seeded demonstration system distributes 70 staff users across the 24 roles in two demo garages (AutoFix Garage and QuickCare Motors), plus 200 customer accounts, totalling 270 user accounts. This document is the authoritative reference for that catalogue.

## Table of Contents

1. Role Catalogue Overview & Scoping Model
2. System-Level Roles
3. Garage-Level Roles — Executive, Finance, HR, Marketing, Inventory
4. Branch-Level Roles — Service Operations, Quality, Customer-Facing
5. Specialized & Analytics Roles
6. External Portal Roles
7. Role-Permission Matrix
8. Branch-Level Scoping, Multi-Role Users, Permission Overrides
9. Seeded Demo Roster (70 Staff + 200 Customers)
10. Role-Filtered Navigation and Plan Gating
11. Implementation Use Cases
12. Cross-References & Sources

---

## 1. Role Catalogue Overview & Scoping Model

SalisAuto's 24-role catalogue is the canonical source of truth for RBAC across the platform. The catalogue is intentionally exhaustive: rather than rely on a few generic roles like "Admin / Manager / Technician / Customer" (the legacy 4-role view documented in `ADMINISTRATOR_GUIDE.md` for backward compatibility), the production system distinguishes 24 professional roles so that permissions, dashboards, and portal experiences can be tuned per real-world job function. The reason this matters operationally is that a single garage might employ a Garage Manager, a Service Manager, a Service Advisor, a Lead Technician, and several Technicians — and each of those people has different needs, different data they should see, and different actions they are authorized to take. Collapsing them into "Manager" or "Technician" loses fidelity and creates security gaps.

### 1.1 The Four Scopes

Roles are stratified into four scopes that determine the breadth of data and configuration each role can touch:

| Scope | Meaning | Example Roles |
|---|---|---|
| **SYSTEM** | Platform-wide, cross-tenant | System Administrator |
| **GARAGE** | All branches of one garage / tenant | Business Owner, General Manager, Garage Manager, HR Manager, Finance Manager, Accountant, Marketing Manager, Warehouse Manager, Parts Manager, Purchase Agent (in some configurations), Compliance Officer, Data Analyst, AI Automation Specialist, Customer Success Manager, Fleet Manager |
| **BRANCH** | One physical location | Branch Manager, Service Manager, Service Advisor, Lead Technician, Technician, Apprentice Technician, Inventory Controller, Receptionist, Call Center Agent, BDC Specialist, Customer Service Representative, Assistant, QC Inspector |
| **FRANCHISE** | Multi-branch enterprise oversight | Franchise Manager / Franchise Owner |

Scope determines which `garageId`, `branchId`, or `franchiseId` filters are automatically applied to every database query a user can execute. A Garage Manager's queries are auto-scoped to their `garageId`; a Branch Manager's queries are further restricted to their `branchId`; a Franchise Manager's queries can span all garages within their franchise.

### 1.2 The Nine Role Groups

For convenience and to avoid repeating long role lists in route guards, SalisAuto exposes nine **role groups** that act as cross-role matchers:

```
ADMIN              → System Administrator
MANAGEMENT         → Business Owner, GM, Garage Manager, Branch Manager,
                     Service Manager, Franchise Manager
SERVICE_OPERATIONS → Service Manager, Service Advisor, Lead Technician,
                     Technician, Apprentice Technician
FINANCE            → Finance Manager, Accountant
HR                 → HR Manager
INVENTORY          → Warehouse Manager, Parts Manager, Inventory Controller,
                     Purchase Agent
CUSTOMER_FACING    → Service Advisor, Receptionist, Call Center Agent,
                     Customer Service Representative, BDC Specialist,
                     Customer Success Manager
ANALYTICS          → Data Analyst, Business Analyst
COMPLIANCE         → Compliance Officer, QC Inspector
TECHNOLOGY         → AI Automation Specialist
```

These groups are used both by frontend `<RoleGuard roles={[...]}>` components and by backend `requireRole([...])` middleware so that, for example, every page under `/accounting/*` can be gated by `FINANCE` without enumerating both Finance Manager and Accountant on every route.

### 1.3 Default-Dashboard Personalization

Every role has a personalized landing dashboard that is rendered automatically on first login. The dashboard is not merely a different page; it is the same `/dashboard` route with role-aware widgets surfaced from a widget registry. Service Advisors see today's appointments, active job cards, and pending estimates; Technicians see assigned jobs, upcoming tasks, and personal performance metrics; Managers see KPIs, revenue stats, team performance, and operational metrics; Parts Managers see inventory levels, low-stock alerts, and pending orders; Finance roles see revenue summary, pending invoices, and payment status. This per-role personalization is the first signal a user has logged into a system that has been thoughtfully scoped to their job.

---

## 2. System-Level Roles

### 2.1 System Administrator

**Scope:** SYSTEM. **Primary route:** `/dashboard`. **Default seeded user:** `admin@salisauto.com` / `password123` (change immediately on first login).

The System Administrator holds full, unrestricted access to the platform. They are responsible for platform-wide configuration: installing and updating the system, configuring tenant-level settings, managing user accounts and role assignments across all garages, configuring security and access control, administering the PostgreSQL database, monitoring system health and performance, executing backup and disaster recovery procedures, managing third-party integrations (Stripe, PayPal, Twilio, GetResponse, Google Calendar, WhatsApp Business API), and overseeing compliance with ZATCA, GDPR, and Saudi data-protection law.

**Primary workflows owned:**

- *User Onboarding flow* — Settings → User Management → Add User → assign role → configure permissions → email credentials.
- *System Configuration flow* — Settings → System Configuration → modify → test in staging → deploy to production.
- *Security Audit flow* — Audit Logs → review activity → identify anomalies → take corrective action → document findings.
- *Backup & DR flow* — schedule, verify, restore-test, document.

**Key pages used daily:** `/dashboard`, `/system-settings`, `/integrations`, `/data-import-export`, `/security-audit-logs`, `/audit-logs`, `/role-management`, `/system-administration`, `/system-info`.

**Scenarios engaged in:** SC-A01 Platform Setup & Configuration; SC-A02 User & Role Management; SC-A03 Subscription & Plan Management; SC-A04 Security & Audit Review. Plus all integration-setup scenarios, backup verification, database administration, and performance tuning.

**Default reporting line:** none (the System Administrator typically reports to the customer's IT Director or CIO in a deployed installation; in a SaaS-managed installation, the role is held by SalisAuto's platform-operations team).

---

## 3. Garage-Level Roles

Garage-level roles see all branches of a single garage (tenant) but cannot cross tenant boundaries. They include the C-suite, the financial back office, the HR back office, the marketing function, and centralised inventory and purchasing.

### 3.1 Business Owner / Franchise Owner

**Scope:** GARAGE (or FRANCHISE for multi-garage owners). **Primary route:** `/dashboard`.

Holds business oversight of one or multiple locations. Reviews multi-location performance, approves major capital expenditures, makes strategic decisions about franchise expansion, and reviews financial and operational reports across all owned locations. Access is read-heavy: all locations, all financial reports, strategic decision modules, franchise management tools. The Business Owner is the executive sponsor for any platform change request.

**Workflows owned:** Performance Review (cross-location dashboard → compare → decide); Franchise Expansion (new branch → location setup → resource allocation); Financial Oversight (P&L review → cash-flow review → budget approval). **Key pages:** `/dashboard`, `/franchise-command-center`, `/multi-location-dashboard`, `/business-intelligence-dashboard`, `/financial-reports`. **Reports to:** the board / themselves.

### 3.2 General Manager

**Scope:** GARAGE. **Primary route:** `/dashboard`. Oversees the entirety of a garage's operations, HR, analytics, and compliance. Sits operationally between the Business Owner and the Garage / Branch Managers. Owns comprehensive garage operations: financial performance versus budget, headcount and capacity planning, compliance posture, customer satisfaction. **Key pages:** the management dashboard, branch performance, HR overview, compliance dashboards, KPI dashboards. **Reports to:** Business Owner.

### 3.3 Garage Manager

**Scope:** GARAGE. **Primary route:** `/dashboard`. Owns day-to-day garage operations — capacity, scheduling, staffing, inventory health, customer satisfaction, and service quality. In multi-branch garages the Garage Manager coordinates the Branch Managers; in a single-branch garage the role overlaps significantly with Branch Manager and Service Manager. **Reports to:** General Manager (or Business Owner if no GM).

### 3.4 HR Manager

**Scope:** GARAGE. **Primary route:** `/hr-management`. Owns the entire staff lifecycle: recruitment, onboarding (records → documents → access credentials → mandatory training), employee records, leave management with Saudi labour law workflow, payroll generation tied to the time clock, Iqama renewal tracking with 60-day-prior alerts, GOSI contributions, end-of-service gratuity calculations on offboarding, training enrollment via the in-platform LMS at `/training-lms`, and performance review cycles.

**Workflows owned:** Onboarding, Offboarding, Leave Request approval, Payroll Run, Iqama Renewal monitoring, Performance Review. **Key pages:** `/hr-management`, `/staff-directory`, `/leave-requests`, `/payroll`, `/training-lms`, `/performance-reviews`. **Scenarios:** HR-* series — covering hire, leave, payroll, Iqama, performance, offboarding. **Reports to:** General Manager.

### 3.5 Finance Manager

**Scope:** GARAGE. **Primary route:** `/accounting-dashboard`. Holds full financial oversight: P&L responsibility, financial reporting, payroll, accounting integration, ZATCA / VAT compliance, cash-flow management, budget setting, and treasury. **Reports to:** Business Owner or General Manager. See topic 16 for the full accounting workflow.

### 3.6 Accountant

**Scope:** GARAGE. **Primary route:** `/accounting-dashboard`. Day-to-day bookkeeping: invoice processing, recording payments, supplier-bill processing, bank reconciliation, expense tracking, and month-end close. Posts journal entries and prepares pre-filed VAT and ZATCA reports for the Finance Manager and Compliance Officer to review and submit. **Scenarios:** AC-* series. **Reports to:** Finance Manager.

### 3.7 Marketing Manager

**Scope:** GARAGE. **Primary route:** `/marketing-automation`. Owns customer-facing marketing: CRM segmentation, SMS / email campaigns (GetResponse, Twilio), customer-review monitoring, loyalty programme management at `/loyalty-rewards`, social channel content, and marketing analytics. **Reports to:** General Manager.

### 3.8 Warehouse Manager

**Scope:** GARAGE. Owns central warehouse operations and logistics: receiving incoming POs, transferring stock between branches, stock takes, scrap and damage, supplier returns, and warehouse staff supervision. **Reports to:** Garage Manager.

### 3.9 Parts Manager

**Scope:** BRANCH. **Primary route:** `/inventory`. Owns the parts function at a branch: stock levels, reorder points, supplier selection, demand forecasting against historical service volume, slow-moving stock review, and parts pricing. Works closely with Purchase Agent (orders) and Inventory Controller (counts). **Reports to:** Branch Manager / Garage Manager.

### 3.10 Inventory Controller

**Scope:** BRANCH. **Primary route:** `/inventory`. Performs the operational hand-on work: stock counts, bin location accuracy, audit cycles, barcode scanning, and discrepancy investigation. **Reports to:** Parts Manager.

### 3.11 Purchase Agent

**Scope:** BRANCH. **Primary route:** `/purchase-agent/orders` (or `/purchase-agent-portal`). Executes procurement: task inbox triage, supplier quotation requests, PO creation, delivery confirmation, vendor payment scheduling, and supplier performance management. **Scenarios:** PA-* series. **Reports to:** Parts Manager / Garage Manager.

---

## 4. Branch-Level Roles — Service Operations, Quality, Customer-Facing

Branch-level roles see one branch only and form the operational core of any garage day.

### 4.1 Branch Manager

**Scope:** BRANCH. **Primary route:** `/dashboard`. Owns the operations of one branch: task assignment, service-bay utilisation, technician scheduling, customer relations, on-site staffing, daily revenue, and customer satisfaction. **Reports to:** Garage Manager.

### 4.2 Service Manager

**Scope:** BRANCH. **Primary route:** `/dashboard` and `/job-cards`. The Service Manager owns the shop-floor production process: job-card oversight, technician assignment (with AI-assist via Smart Assignment at 94% accuracy), shop scheduling, parts coordination, and QC. Approves estimate supplements, signs off completed jobs, and handles customer escalations from Service Advisors. **Scenarios:** M-* series. **Reports to:** Branch Manager.

### 4.3 Service Advisor

**Scope:** BRANCH. **Primary route:** `/dashboard`. The customer-facing operational hub. The Service Advisor receives the customer at intake, performs walk-around with the customer, scopes the work, creates the estimate, communicates with the customer through the job, requests customer approval for supplements, and presents the final invoice. They are the human voice of the garage to the customer. **Personalised dashboard:** today's appointments, active job cards, pending estimates. **Scenarios:** SA-* series. **Reports to:** Service Manager.

### 4.4 Lead Technician

**Scope:** BRANCH. **Primary route:** `/technician-portal`. Senior technician with team-lead responsibilities: oversees a small team of Technicians and Apprentices, performs first-line QC on team members' work, contributes to repair-manual content, runs in-shop training. **Reports to:** Service Manager.

### 4.5 Technician

**Scope:** BRANCH. **Primary route:** `/technician-portal`. Executes assigned jobs: clocks in / out per job at `/technician-portal/time-clock`, requests parts at `/technician-portal/parts`, follows repair procedures (with AR Repair Guide overlay where applicable), documents work with photos / video, runs OBD diagnostics, logs actual parts used, submits work for QC. Uses Voice Commands at `/voice-command-interface` for hands-free shop-floor operation. **Personalised dashboard:** assigned jobs, upcoming tasks, performance metrics. **Scenarios:** T-* series. **Reports to:** Lead Technician / Service Manager.

### 4.6 Apprentice Technician

**Scope:** BRANCH. **Primary route:** `/technician-portal`, with restricted permissions. Limited-access trainee version of the Technician role: can view assignments and follow procedures but supplement creation, supplier requests, and certain QC sign-offs are gated to senior staff. **Reports to:** Lead Technician.

### 4.7 Quality Control Inspector

**Scope:** BRANCH. **Primary route:** `/quality-control`. Runs the QC checklist on every job before it moves to Ready: validates each line item, takes verification photos, runs test drives where applicable, confirms all DTCs cleared, and signs off. Can return jobs to the Technician with reasons. Uses `/computer-vision-qc` for AI-assisted visual inspection at 91% accuracy. **Scenarios:** referenced under cross-role and Service Manager flows. **Reports to:** Service Manager.

### 4.8 Receptionist

**Scope:** BRANCH. **Primary route:** `/appointments`. Front-desk staff: greets walk-ins, registers new customers and vehicles, books appointments by phone and in person, manages key handovers at pickup, and answers initial enquiries. **Scenarios:** R-* series. **Reports to:** Branch Manager.

### 4.9 Call Center Agent

**Scope:** BRANCH. **Primary route:** `/call-center`. Inbound and outbound calls: booking appointments, customer support, follow-up reminders, payment-reminder calls. Calls are logged in the CRM with optional recording. **Scenarios:** CC-* series. **Reports to:** Branch Manager / Customer Service Manager.

### 4.10 BDC Specialist (Business Development Center)

**Scope:** BRANCH. **Primary route:** `/marketing-automation`. Business-development function: outbound outreach, lead nurturing, lapsed-customer reactivation, and campaign execution coordination with Marketing Manager. **Reports to:** Marketing Manager.

### 4.11 Customer Service Representative

**Scope:** BRANCH. Cross-channel customer support including in-app chat at `/client/review-chat`, service tracking enquiries, and post-service follow-up. **Reports to:** Customer Success Manager / Branch Manager.

### 4.12 Assistant

**Scope:** BRANCH. General administrative support: document filing, supply-room support, data entry, customer-facing administrative tasks. **Reports to:** Branch Manager.

---

## 5. Specialized & Analytics Roles

### 5.1 Compliance Officer

**Scope:** GARAGE. **Primary route:** `/compliance`. Owns regulatory compliance: ZATCA submission, VAT return preparation, Zakat calculation, environmental compliance, ISO 9001 quality management, OSHA safety reporting, audit response. **Scenarios:** CP-* series. **Reports to:** General Manager / Business Owner.

### 5.2 Marketing Manager

(Detailed in §3.7 above.)

### 5.3 Fleet Manager

**Scope:** GARAGE. **Primary route:** `/fleet-management`. Manages fleet customers (B2B): fleet vehicle registers, driver management, fleet-service scheduling, fleet-specific pricing, fleet reports. **Reports to:** Business Owner / General Manager.

### 5.4 Data Analyst / Business Analyst

**Scope:** GARAGE. **Primary route:** `/bi-dashboard`. Read-only access to all garage data and reports: builds custom reports in the Custom Report Builder, monitors KPI framework metrics (Adoption, Operational, Satisfaction, Financial, Platform Health), runs ad-hoc analyses, prepares executive briefings. **Reports to:** General Manager.

### 5.5 AI Automation Specialist

**Scope:** GARAGE. **Primary route:** `/ai-automation`. Configures and tunes AI features: Smart Assignment, Predictive Maintenance, Parts Recommendation, Chatbot, Sentiment Analysis, Computer Vision QC, Fraud Detection, Neural Network Prediction. Owns prompt templates, model accuracy monitoring, training-data quality. **Reports to:** General Manager / CTO equivalent.

### 5.6 Customer Success Manager

**Scope:** GARAGE. **Primary route:** `/customer-profiles`. Owns customer relationships post-acquisition: VIP-customer programmes, retention, satisfaction trend monitoring (via sentiment analysis at 92% accuracy), proactive outreach. **Reports to:** General Manager.

### 5.7 Franchise Manager

**Scope:** FRANCHISE. Multi-branch oversight role for franchisors: reviews performance across all franchisee locations, deploys central policies, manages royalty calculations and statements, conducts site visits and audits. Uses the Franchise Command Center at `/franchise-command-center`. **Reports to:** Business Owner / Franchise Owner.

### 5.8 Customer

**Scope:** Self. **Primary route:** `/client/dashboard` (or `/customer-portal`). The customer self-service portal user: views appointments, books new appointments, sees vehicles registered, downloads invoices, makes online payments, tracks live service status, leaves reviews, redeems loyalty points. Listed for completeness in the 24-role catalogue even though Customers are not "staff".

---

## 6. External Portal Roles

External portal roles sit outside the staff RBAC catalogue but are tracked in the same `users` table with a `userType` discriminator. They are listed here because they consume the platform and have permission scopes that need to be planned for.

### 6.1 Vendor / Supplier Portal Users

Suppliers access a scoped portal for purchase-order acknowledgement, delivery scheduling, invoice submission, and vendor-payment-status enquiry. They can see only the POs and invoices issued to them by the contracting garage.

### 6.2 Customer Portal Users

Customers self-serve at `/client/dashboard` across seven sections — Dashboard Overview, Service History, My Vehicles, Live Service Tracking, Reminders & Alerts, Invoices & Payments, Reviews & Chat Support. The customer portal is flagged in the security review as "demonstration / prototype — requires production hardening" before exposure to real customers at scale.

### 6.3 VIP Client Portal Users

VIP Clients get enhanced self-service plus e-signature support at `/client`. Targeted at high-value retail customers and small fleet operators.

### 6.4 B2B Parts Network Members

Garages participating in the B2B Parts Network can be queried for competitive parts quotations in the multi-supplier flow. Members see incoming RFQs scoped to their catalogue and respond with quotes that feed back into the requesting garage's Purchase Agent workflow.

### 6.5 External Compliance Officers

Regulatory or third-party auditors can be granted scoped, time-limited access for audit response — typically read-only on compliance-relevant data (VAT returns, invoices for a date range, payroll for GOSI verification, ZATCA submissions) with the entire access window audit-trailed.

---

## 7. Role-Permission Matrix

The following matrix summarises which primary modules each role can access at a glance. Y = full access; R = read-only; — = none; * = subject to permission override. Branch-scoped roles see only their own branch; garage-scoped roles see all branches of their garage.

| Role | Dashboard | Job Cards | Inventory | Accounting | HR | Compliance | Reports | Settings |
|---|---|---|---|---|---|---|---|---|
| System Administrator | Y | Y | Y | Y | Y | Y | Y | Y |
| Business Owner | Y | R | R | Y | R | R | Y | R |
| General Manager | Y | Y | R | R | R | R | Y | R |
| Garage Manager | Y | Y | R | R | — | — | R | — |
| Branch Manager | Y | Y | R | — | — | — | R | — |
| Service Manager | Y | Y | R | — | — | — | R | — |
| Service Advisor | Y | Y | R | R* | — | — | R | — |
| Lead Technician | Y | Y | R | — | — | — | R | — |
| Technician | R | Y* | R | — | — | — | — | — |
| Apprentice Technician | R | R | — | — | — | — | — | — |
| Finance Manager | Y | R | R | Y | R | R | Y | R |
| Accountant | R | R | R | Y | — | — | R | — |
| HR Manager | Y | — | — | R | Y | R | R | — |
| Marketing Manager | Y | — | — | — | — | — | R | — |
| Warehouse Manager | Y | — | Y | — | — | — | R | — |
| Parts Manager | Y | R | Y | — | — | — | R | — |
| Inventory Controller | R | — | Y | — | — | — | — | — |
| Purchase Agent | Y | R | Y | R | — | — | R | — |
| Receptionist | Y | R | — | — | — | — | — | — |
| Call Center Agent | Y | R | — | — | — | — | — | — |
| BDC Specialist | Y | R | — | — | — | — | R | — |
| CSR | Y | R | — | — | — | — | — | — |
| QC Inspector | Y | Y | — | — | — | — | R | — |
| Compliance Officer | Y | R | — | R | R | Y | Y | R |
| Data Analyst | Y | R | R | R | R | R | Y | — |
| AI Automation Specialist | Y | R | R | — | — | — | R | R |
| Customer Success Manager | Y | R | — | — | — | — | R | — |
| Fleet Manager | Y | R | — | R | — | — | R | — |
| Franchise Manager | Y | R | R | R | R | R | Y | R |
| Customer | — | — | — | — | — | — | — | — |

The "Customer" row is intentionally blank for staff modules; the Customer's full permissions apply to their own `/client/*` portal only.

---

## 8. Branch-Level Scoping, Multi-Role Users, Permission Overrides

### 8.1 The `userRoleBranch` Join

Roles attach to users at the branch level through the `userRoleBranch` join table. Each row pairs a `userId` with a `roleId` and a `branchId`, with an `isPrimaryRole` boolean indicating which role is the user's primary on first login (the primary role drives the personalised dashboard). A single user can therefore hold multiple `userRoleBranch` rows. This is the mechanism that allows a multi-branch franchise to assign, for example, a senior technician as **Lead Technician at Branch A** and as **Service Advisor at Branch B** when they cover the front desk on certain days.

```
users (id)
  │
  └─< userRoleBranch (userId, roleId, branchId, isPrimaryRole) >─ roles (id)
                                       │
                                       └─ branches (id)
```

### 8.2 Permission Overrides

Beyond the role template, every user can have specific permissions granted or denied through the `permissionOverrides` table. Each override pairs a `userId`, a `resource`, an `action`, an `effect` (`allow` / `deny`), an optional `expiresAt`, and an `auditTrail` JSON column tracking who set the override and when. This is used for temporary access grants (for example, a Service Advisor given a 30-day override to approve estimate supplements while the Service Manager is on Hajj leave), and for surgical denials (for example, a probationary Technician denied the ability to clock in on jobs above a certain complexity).

### 8.3 Frontend & Backend Enforcement

Permission enforcement is layered:

- **Frontend:** `<ProtectedRoute allowedRoles={[...]}>` wraps routes; `<RoleGuard roles={[...]}>` wraps conditional renders inside pages. The sidebar component reads the current user's roles and filters the 18 navigation groups accordingly so that, for example, a Technician never sees the Compliance group.
- **Backend:** the Express middleware `requireAuth` validates session; `requireRole([...])` enforces role gating on the route; the helper `hasPermission(userId, resource, action, garageId)` is called from inside route handlers for fine-grained checks that depend on the resource being operated on (for example, "this user can edit this specific job card because they are the assigned technician").

The result is defence in depth: a malicious user who bypasses the frontend cannot reach data without passing the backend gate.

---

## 9. Seeded Demo Roster (70 Staff + 200 Customers)

The seeded demo system distributes 70 staff users across the 24 roles in two demo garages. Default password for all seeded staff is `password123`.

### 9.1 Roster Summary

| Role | Count | Notes |
|---|---|---|
| System Administrator | 1 | admin@salisauto.com |
| Business Owner | 2 | Raphaelle Boyle (AutoFix), Larissa Muller (QuickCare) |
| General Manager | 2 | Elmira Frami (AutoFix), Jerrell Raynor (QuickCare) |
| Garage Manager | 10 | 5 per garage |
| Service Manager | 2 | Isaias Schumm (AutoFix Main), Felicita Jerde (QuickCare Abu Dhabi) |
| Service Advisor | 4 | 2 per garage |
| Technician | 30 | 15 per garage |
| Other roles (Finance, Accountant, HR, Marketing, Warehouse, Parts, Purchase Agent, Call Center, CSR, Receptionist, QC, Analyst, etc.) | balance to 70 | distributed across garages |
| Customers | 200 | for demo bookings, history, loyalty |
| **Total user accounts** | **270** | seeded by `npm run db:seed` |

### 9.2 Quick-Access Demo Emails

For demo and onboarding purposes the following stable emails are seeded (all at `@salisauto.com`):

```
admin@           → System Administrator
owner@           → Business Owner
gm@              → General Manager
service.manager@ → Service Manager
tech@            → Technician
finance@         → Finance Manager
hr@              → HR Manager
client@          → Customer
agent@           → Purchase Agent
marketing@       → Marketing Manager
compliance@      → Compliance Officer
ai.specialist@   → AI Automation Specialist
```

The Staff Directory at `/staff-directory` is the live, current roster after any HR changes; the seeded list above is the static snapshot.

---

## 10. Role-Filtered Navigation and Plan Gating

The 18-group workflow-based sidebar (Row 1: Dashboard, Customer Intake, Vehicle Management, Inspect, Diagnostics. Row 2: Service Planning, Parts, Service Execution, Quality, Billing. Row 3: Analytics, Customer Experience, Team & HR, Compliance, Enterprise. Row 4: Emerging Tech, AI Hub, System) is filtered on two axes simultaneously:

1. **Role:** each navigation entry declares a list of allowed roles; the entry is omitted if the current user is not in that list.
2. **Subscription plan:** each navigation entry also declares a minimum subscription plan (`STARTER`, `PRO`, `ENTERPRISE`). A garage on `STARTER` will see the entry greyed-out with an upgrade CTA; a garage on `PRO` will see all PRO-and-below entries; `ENTERPRISE` sees everything.

This dual filter is the reason the same role can have a very different UI in two different tenants: a Garage Manager on `STARTER` sees a streamlined sidebar with no AI Hub or Emerging Tech; the same role on `ENTERPRISE` sees the full 18 groups.

---

## 11. Implementation Use Cases

### Use case 1 — Mapping a customer's existing org chart onto the 24 roles

An implementation consultant working with a new customer takes the customer's current org chart (often a mix of "Manager", "Mechanic", "Front-desk", "Accountant", "Owner") and maps each existing position onto the 24-role catalogue. A typical mapping for a 25-staff single-branch garage might be: 1 Business Owner; 1 Garage Manager; 1 Service Manager; 2 Service Advisors; 1 Lead Technician + 10 Technicians + 2 Apprentices; 1 Parts Manager + 1 Inventory Controller; 1 Purchase Agent; 1 Accountant; 1 HR Manager; 1 Receptionist; 1 QC Inspector; 1 Compliance Officer (often part-time / shared). The consultant then provisions users, assigns roles via `userRoleBranch`, and applies any necessary permission overrides for unique cases (for example, an owner-operator who is both Business Owner *and* Service Advisor would receive two `userRoleBranch` rows).

### Use case 2 — Multi-branch franchise staff sharing

A franchise with three branches has one master Lead Technician who covers Branch A on weekdays and Branch B on Saturdays. The HR Manager creates two `userRoleBranch` rows for this user: (Lead Technician, Branch A, isPrimary=true) and (Lead Technician, Branch B, isPrimary=false). The user's primary dashboard is Branch A; when they log in from Branch B on Saturday they can switch the branch context from the header dropdown. All actions and data they touch on Saturday are scoped to Branch B.

### Use case 3 — Temporary access grant during Hajj leave

The Service Manager at Branch A is on Hajj leave for 2 weeks. The HR Manager creates a permission override on the senior Service Advisor: grant `job_cards.approve_supplement` and `quality_control.signoff` with `expiresAt = +14 days`. The override is recorded in the audit trail. After 14 days the permissions automatically revert.

### Use case 4 — External auditor scoped access

An external ZATCA-appointed auditor needs to review three months of invoices and VAT returns. The Compliance Officer creates an External Compliance Officer user with read-only scoped access to `invoices`, `vat_returns`, and `audit_logs` for the specific date range, `expiresAt = +30 days`. All queries the auditor runs are logged.

---

## 12. Cross-References & Sources

This document should be read alongside:

- **Topic 14 — User Workflows & Scenarios** — for the named scenario library (SC-A0x, CS-00x, M-, SA-, T-, AC-, PA-, HR-, R-, CC-, CP-) that exercises every role.
- **Topic 15 — Core Service Operations Workflows** — for the end-to-end operational workflows that cut across roles.
- **Topic 16 — Accounting & Finance** — for the Finance Manager and Accountant module deep-dive.
- **Topic 17 — HR Management** — for the HR Manager module deep-dive and Saudi labour law specifics.
- **Topic 18 — Reporting & BI** — for the Data Analyst and reporting surface.
- **Topic 12 — Security & Hardening** — for the RBAC enforcement layers, audit trails, and customer-portal hardening priority.

### Additional content - 2026-06-15

The watcher routed 475 source file(s) into this topic on 2026-06-15 - composition: 456 .md, 13 .txt, 3 .json, 1 .html, 1 .csv, 1 .yaml. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/security_compliance/salis_auto_security_guide.md` - **SALIS AUTO — Security Guide**. **Document Type:** Security Guide   **Version:** 14.0.0   **Classification:** Internal Technical
- `_ORGANIZED/overview/salisauto_row_level_security_rls_guide_postgresql.md` - **SalisAuto Row-Level Security (RLS) Guide (PostgreSQL)**. 
- `_ORGANIZED/overview/step_13_power_bi_row_level_security_rls_templates_notes.md` - **STEP 13 — Power BI Row-Level Security (RLS) Templates + Notes**. ---
- `_ORGANIZED/overview/salisauto_rbac_role_templates_24_roles.md` - **SalisAuto RBAC – Role Templates (24 Roles)**. Use the permission catalog CSV to assign privileges quickly.
- `_ORGANIZED/user_guides/salis_auto_administrator_guide.md` - **SALIS AUTO - Administrator Guide**. ---

Additional 470 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-15

The watcher routed 5 source file(s) into this topic on 2026-06-15 - composition: 5 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendo...
- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md` - **Training & Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training program runs from a 30-minute Quick Start (login → customer → vehicle → appointment → job card → key-module tour) through 10 core training videos (3–30 minutes each) organized into a five-series video library, an in-app LMS at `/training-lms`, and a formal onboarding curriculum ...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v2.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wren...
- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md` - **User Workflows & Scenarios — Persona-by-Persona Library**. SalisAuto's scenario catalogue is the operational vocabulary of the platform: it translates the 24-role matrix into reproducible, step-by-step end-to-end workflows used for acceptance testing, training, onboarding, and rollout planning. The catalogue is organised by persona with prefixed identifiers...
- `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v2.md` - **Training and Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), thro...

## Additional content - 2026-06-18

The watcher routed 8 source file(s) into this topic on 2026-06-18 - composition: 8 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_v2.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendo...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wren...
- `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v4.md` - **The 18 Workflow Based Navigation Groups**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v2.md`.
- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_a.md` - **Training Onboarding Quick Start Video Library In A**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms.md`.
- `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_librar.md` - **User Workflows Scenarios Persona By Persona Librar**. _Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/user_workflows_scenarios_persona_by_persona_library_v2.md`.

Additional 3 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 7 source file(s) into this topic on 2026-06-18 - composition: 7 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_v3.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (24-25 depending on counting of Apprentice Technician) covering every persona involved in a multi-branch garage operation. Roles are stratified into four scopes — **SYSTEM**, **GARAGE**, **BRANCH**, **FRANCHISE** — plus external portal users (Vendo...
- `_ORGANIZED/overview/training_onboarding_quick_start_video_library_in_app_lms_v2.md` - **Training & Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training program runs from a 30-minute Quick Start (login → customer → vehicle → appointment → job card → key-module tour) through 10 core training videos (3–30 minutes each) organized into a five-series video library, an in-app LMS at `/training-lms`, and a formal onboarding curriculum ...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v4.md` - **The 24 Professional Roles — Scopes, Responsibilities, Portals, RBAC**. SalisAuto / SLIS-GMS ships with a 24-role catalogue (25 if Apprentice Technician is counted as a distinct sub-role of Technician) that covers every persona involved in a multi-branch garage operation, from the System Administrator who configures the platform down to the technician who turns the wren...
- `_ORGANIZED/overview/training_and_onboarding_quick_start_video_library_in_app_lms_v3.md` - **Training and Onboarding — Quick Start, Video Library, In-App LMS**. SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), thro...
- `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_v2.md` - **The 24 Professional Roles Scopes Responsibilities**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/the_24_professional_roles_scopes_responsibilities_portals_rbac_v3.md`.

Additional 2 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-19

The watcher routed 1 source file(s) into this topic on 2026-06-19 - composition: 1 .md. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/salis_auto_complete_documentation_library_v5.md` - **SALIS AUTO — Complete Documentation Library**. **Platform Version:** 14.0.0 **Documentation Date:** March 2026 **Classification:** Comprehensive Platform Documentation --- SALIS AUTO is a world-class, enterprise-grade Automotive ERP platform built for garage operations at scale. This documentation library covers every aspect of the platform — fr...

## Additional content - 2026-06-23

The watcher routed 40 source file(s) into this topic on 2026-06-23 - composition: 16 .md, 13 .json, 10 .txt, 1 .txt_unsure. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/ar_v2.json` - **ar_v2**. { "common": { "search": "بحث...", "notifications": "عرض الإشعارات", "settings": "قائمة الإعدادات", "userMenu": "قائمة المستخدم", "openMenu": "فتح القائمة", "unreadNotifications": "{{count}} إشعارات غير مقروءة", "profileImage": "الملف الشخصي", "logout": "تسجيل الخروج", "logoutConfirmation": "هل أنت م...
- `_ORGANIZED/technical/en_v2.json` - **en_v2**. { "common": { "search": "Search...", "notifications": "View notifications", "settings": "Settings menu", "userMenu": "User menu", "openMenu": "Open menu", "unreadNotifications": "{{count}} unread notifications", "profileImage": "Profile", "logout": "Logout", "logoutConfirmation": "Are you sure you w...
- `_ORGANIZED/overview/garageplug_website_link.md` - **GaragePlug Website Link**. https://www.garageplug.com/ {"content":"### Democratizing AI to 3x your service advisor and shopfloor technician’s\ncapabilities.\n\nGaragePlug's AI cloud democratizes AI within the automotive service sector,\nempowering service advisors and shopfloor technicians to predict vehicle\nissues, offer pe...
- `_ORGANIZED/overview/garage_analysis_system_comprehensive_review_organization_report.md` - **🚗 Garage Analysis System – Comprehensive Review & Organization Report**. This report reviews and organizes the attached files in the `garage-analysis` repository. It synthesizes the business context, core modules, data models, user/admin flows, implementation progress, and technical planning for the Garage SaaS platform.
- `_ORGANIZED/overview/phase_3_step_2_security_compliance_pack_rbac_stride_pii_map.md` - **## 🔐 RBAC Overview**. **Phase 3 – Step 2: Security & Compliance Pack (RBAC, STRIDE, PII Map)** - Roles: Admin, Manager, Technician, Client, Supplier - Scopes: tenant, branch, garage, user - Policies: least privilege, deny-by-default, time-bound access - **Spoofing:** JWT theft → *Mitigation:* short TTL, refresh tokens, d...

Additional 35 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/user_guides/user_roles_and_scenarios.md`
- `_ORGANIZED/user_guides/staff_and_hr_guide.md`
- `_ORGANIZED/user_guides/administrator_guide.md`

### Audiences

- HR Managers and IT Administrators provisioning user accounts and assigning roles.
- Implementation consultants mapping customer org charts onto the SalisAuto catalogue.
- Security and compliance reviewers verifying RBAC scopes and overrides.
- Product Managers planning portal-specific feature rollouts and tier gating.
- Engineers extending the role catalogue or wiring new modules into the role-filter sidebar.
