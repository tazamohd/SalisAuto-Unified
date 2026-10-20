# Training and Onboarding — Quick Start, Video Library, In-App LMS

## Executive Summary

SalisAuto's training and onboarding program is built so a new hire can run an end-to-end service workflow on the platform within thirty minutes, and so a full role can be certified within a week of structured study. The program runs from a six-part Quick Start (login through job card creation), through ten core training videos totaling roughly 200 minutes of structured video, organized into a five-series video library that covers every workflow archetype on the platform, and into the in-app LMS at `/training-lms` for ongoing certification, refresher programs, and quiz tracking. The seeded demo environment makes the training immediately practical: 141+ modules, 6,250+ sample records, 70 staff users distributed across 24 professional roles, 200 customer accounts, and 35+ stock images guarantee that any training scenario has data to operate against. The onboarding program wraps everything into a five-stage flow — Welcome → Employee Handbook → Initial Setup → Platform Introduction → Role-Specific Overview — backed by a quarterly refresher cadence and an annual compliance refresh. Mandatory courses are configured at user creation time and flow into a per-user training queue that the HR Manager dashboard tracks against completion targets.

## Table of Contents

1. System Snapshot for Onboarding
2. Quick-Login Credentials and Demo Environment
3. The 30-Minute Quick Start
4. 10 Core Training Videos
5. The Five-Series Video Library
6. In-App LMS and Mandatory Courses
7. Role-Specific Training Tracks
8. Refresher Programs and Certification Matrix
9. Onboarding Program Structure and MFA Setup
10. Module Navigation Tips and Self-Service Resources
11. Cross-References and Sources

## 1. System Snapshot for Onboarding

The starting point for every training scenario is the seeded demo environment. The platform ships production-ready with enough realistic data that a trainee can exercise every workflow without first having to construct test fixtures by hand. The snapshot:

| Asset | Count | Purpose |
|---|---|---|
| Modules | 141+ | Full coverage of garage operations, AI, accounting, HR, customer experience |
| Sample records | 6,250+ | Customers, vehicles, job cards, invoices, parts, transactions |
| Staff users | 70 | Distributed across all 24 professional roles |
| Customer accounts | 200 | Drives portal training and customer journeys |
| Stock images | 35+ | Vehicles, parts, facilities for realistic UI |
| Roles | 24 | Service Manager, Service Advisor, Technician, Parts Manager, Accountant, ... |

Data integrity is guaranteed in the seed: every foreign key resolves, every status transition is consistent, and every transaction balances. This means a Quick Start trainee can create a job card from an existing customer's existing vehicle and not run into a missing reference part-way through. The seed is regenerable at any time via `npm run db:seed`, which is operationally useful when a training cohort has made a mess and the environment needs to be reset.

The breadth of seeded modules also serves an important pedagogical purpose: when a trainee finishes the Quick Start, they have not just learned the end-to-end loop, they've also seen evidence of how broad the platform is — they've glimpsed inventory, reports, settings, the AI hub, the customer portal — and they leave the session with a mental map of where to go next.

## 2. Quick-Login Credentials and Demo Environment

To accelerate role-specific training, the seed creates labeled accounts for six anchor roles. Every account uses the same default password — `password123` — to remove friction from credential management during training:

| Role | Email |
|---|---|
| System Administrator | `admin@salisauto.com` |
| Service Manager | `isaias.schumm@salisauto.com` |
| Service Advisor | `sasha.emard@salisauto.com` |
| Technician | `freddie.boyle70@gmail.com` |
| Parts Manager | `fannie.deckow-howell@salisauto.com` |
| Accountant | `edgar.heaney@salisauto.com` |

The remaining 64 staff accounts in the seed are also usable for training and follow the same password convention. The full staff roster is documented separately in the Staff and HR Guide.

The administrator account additionally has the credentials `admin@slis.sa` / `admin123` documented in the deployment guide for parity with the production seed scripts. Both work; the salisauto.com address is preferred for training because it matches the customer-facing brand.

When training in production environments, these passwords are obviously rotated and tightened — `password123` is permitted only in seeded demo or staging environments. The training materials warn explicitly against using the demo password for live tenants.

## 3. The 30-Minute Quick Start

The 30-Minute Quick Start is the canonical first session for every new hire, regardless of role. It runs the trainee through the end-to-end service loop — login, customer creation, vehicle creation, appointment, job card, and a tour of supporting modules — in six tightly scoped five-minute parts. The goal is not depth; it is to demystify the platform and to give the trainee a working mental model of the system in their first half-hour.

### 3.1 Part 1 — First Steps (5 min)

The trainee opens the SalisAuto URL, clicks Login, enters credentials, and signs in. The trainer walks them through the four headline cards on the Dashboard — Revenue Today, Active Jobs, Pending Appointments, Low Stock Alerts — and explains how each card surfaces live data from the appropriate module. The trainee should understand by the end of this section that the dashboard is a real-time mirror of operational state, not a static summary refreshed nightly.

### 3.2 Part 2 — Create Your First Customer (5 min)

From the sidebar navigation the trainee clicks Customers and then "+ Add Customer". They fill the three required fields (Name, Email, Phone) and click Save. The trainer points out that the new customer immediately appears in the list and that the platform has assigned them a unique ID. This is the trainee's first concrete artifact in the system.

### 3.3 Part 3 — Add a Vehicle to that Customer (5 min)

From the customer's profile page, the trainee opens the Vehicles tab and clicks "+ Add Vehicle". They fill make, model, year, VIN, and plate, then Save. The trainer notes that the VIN can be decoded automatically (via the NHTSA API integration) but for training simplicity they enter values directly. The vehicle is now bound to the customer.

### 3.4 Part 4 — Book an Appointment (5 min)

The trainee navigates to Appointments and clicks New. They select the customer they just created, the vehicle they just added, a service type from the dropdown, and a date/time. They confirm. The appointment now appears on the calendar and in the customer's profile.

### 3.5 Part 5 — Create a Job Card from the Appointment (5 min)

The trainer simulates the customer arriving at the shop. The trainee opens the appointment and converts it to a job card. They assign a technician from the dropdown, and watch the status transition to "In Progress". The trainer walks them through the status workflow (Open → In Progress → Quality Check → Completed → Invoiced) at a high level, deferring depth to later sessions.

### 3.6 Part 6 — Quick Tour of Key Modules (5 min)

The final five minutes are a guided tour: Invoices (where the job card will produce a bill), Inventory (where parts come from), Reports (where everything rolls up into BI), and Settings (where the platform is configured). The trainee leaves the session with an end-to-end loop completed and pointers to where each major module lives.

```
+--------------------------------------------------------+
| 30-MINUTE QUICK START                                  |
|--------------------------------------------------------|
| Part 1: Login + Dashboard (5 min)                      |
|   v                                                    |
| Part 2: Create Customer (5 min)                        |
|   v                                                    |
| Part 3: Add Vehicle (5 min)                            |
|   v                                                    |
| Part 4: Book Appointment (5 min)                       |
|   v                                                    |
| Part 5: Create Job Card from Appointment (5 min)       |
|   v                                                    |
| Part 6: Tour: Invoices, Inventory, Reports, Settings   |
|        (5 min)                                         |
|--------------------------------------------------------|
| OUTCOME: trainee has executed end-to-end service loop  |
+--------------------------------------------------------+
```

## 4. 10 Core Training Videos

The video library extends the Quick Start into ten role-specific deep dives. Each video is scripted with explicit INTRO, MAIN, and CLOSE timing markers so that producers can shoot to a tight spec and so that learners can scrub to the section they care about.

| # | Title | Duration | Audience |
|---|---|---|---|
| 1 | Getting Started | 5 min | All users |
| 2 | Administrator Complete Training | 30 min | Admins |
| 3 | Manager Training | 25 min | Managers |
| 4 | Technician Training | 20 min | Technicians |
| 5 | Dashboard Deep Dive | 15 min | All |
| 6 | Task Management Workflow | 20 min | All |
| 7 | Creating Job Cards | 25 min | Service Advisor / Tech |
| 8 | Inventory Management | 18 min | Parts Manager |
| 9 | Customer Relationship Management | 22 min | Service Advisor |
| 10 | Invoicing and Payments | 20 min | Accountant / Cashier |

### 4.1 Script Architecture

Every script follows the same four-section arc, which makes the videos predictable for learners and easy to produce:

- **INTRO** — logo animation, welcome line, one-sentence statement of the lesson goal.
- **LOGGING IN** — quick walkthrough from the login page to the relevant starting point (typically the role's home dashboard).
- **MAIN CONTENT** — the role-specific workflow, broken into named sub-sections with on-screen action and voiceover timing.
- **CLOSING** — recap, next-steps prompt, and a call to action (typically "watch video N next" or "open the related how-to article").

### 4.2 Video 1 — Getting Started (5 min)

The opener for every new user. The timing structure:

- **INTRO (0:00–0:30)** — logo animation, welcome voiceover.
- **LOGGING IN (0:30–1:30)** — navigate to `salisauto.app`, fill username, fill password, click Sign In.
- **MAIN (1:30–4:30)** — dashboard tour (Revenue, Active Jobs, Pending Appointments, Low Stock), core navigation (workflow-based sidebar, Quick Actions, search box, mobile responsiveness).
- **CLOSING (4:30–5:00)** — outro card with "Watch the role-specific training video for your role" CTA.

### 4.3 Video 2 — Administrator Complete Training (30 min)

The longest video in the catalog, for the System Administrator role. Sections cover user management, RBAC, garage and branch setup, integration configuration (Stripe, Twilio, OpenAI), audit logs, ZATCA settings, and emergency procedures (password reset, account lock, MFA reset). The 30-minute length is justified by the breadth of admin responsibilities; the video is built to be paused and resumed across multiple sittings.

### 4.4 Video 3 — Manager Training (25 min)

For service managers and branch managers. Covers daily KPIs (dashboard customization, alert thresholds), staff scheduling, performance reviews, escalation paths (negative feedback, fraud detection), and reporting (custom reports, scheduled exports).

### 4.5 Video 4 — Technician Training (20 min)

For shop floor technicians. Covers the technician portal, time clock, job card execution, parts requests, QC checklists, AR Repair Guide overview, and voice command basics.

### 4.6 Video 5 — Dashboard Deep Dive (15 min)

A horizontal video aimed at all users that goes beyond Video 1's tour into the customization mechanics of the dashboard — widget reordering, time-window filters, and how WebSocket pushes drive live updates.

### 4.7 Video 6 — Task Management Workflow (20 min)

Covers the Tasks module, distinct from Job Cards. Tasks represent granular units of work assignable to staff (call this customer, order this part, follow up on this review). The video walks through task creation, assignment, due dates, priority, and completion tracking.

### 4.8 Video 7 — Creating Job Cards (25 min)

The longest non-admin video. For service advisors and technicians. Covers manual job card creation, conversion from appointments, line item entry (services + parts), technician assignment, bay assignment, status transitions, and the handoff to QC.

### 4.9 Video 8 — Inventory Management (18 min)

For parts managers. Covers stock levels, low-stock alerts, parts catalog browsing, barcode scanning (via `@zxing/library`), purchase orders, supplier management, and stock audits.

### 4.10 Video 9 — Customer Relationship Management (22 min)

For service advisors and customer-facing staff. Covers customer profile management, vehicle history, communication preferences (WhatsApp / SMS / email), the customer portal, and the loyalty program tiers.

### 4.11 Video 10 — Invoicing and Payments (20 min)

For accountants and cashiers. Covers invoice generation from job cards, line items, VAT 15% calculation, the ZATCA QR code, payment processing through Stripe and PayPal, partial payments and payment plans, and refunds.

## 5. The Five-Series Video Library

The ten core videos are organized into a broader five-series library that maps to the platform's primary capability arcs.

### 5.1 Series 1 — Getting Started (5 videos)

Pure orientation: platform overview, login, dashboard, navigation, and customer portal basics. Series 1 is mandatory for every new user regardless of role.

### 5.2 Series 2 — Core Operations (8 videos)

Every primary workflow: appointments, job cards, parts handling, billing, QC, inspections, payments, and customer communications. Series 2 is mandatory for any role that touches the service loop (which is nearly every role).

### 5.3 Series 3 — Advanced Features (6 videos)

AI features (chatbot, advisor, voice commands, smart assignment), advanced reporting, and white-label customization. Series 3 is optional for most roles but mandatory for managers and administrators who are expected to configure these surfaces.

### 5.4 Series 4 — Role-Based Training (5 videos)

The per-persona deep-dives that map to the role-specific videos in the core 10. Series 4 is the workhorse of new-hire onboarding: a new technician watches the technician video; a new accountant watches the invoicing video.

### 5.5 Series 5 — Administration (4 videos)

System configuration, user management, security audit, and integration setup. Series 5 is mandatory for administrators and recommended for senior managers who occasionally need to configure tenant settings.

```
+----------------------------------------------------------+
| THE FIVE-SERIES VIDEO LIBRARY                            |
|----------------------------------------------------------|
| Series 1: Getting Started        5 videos                |
| Series 2: Core Operations        8 videos                |
| Series 3: Advanced Features      6 videos                |
| Series 4: Role-Based Training    5 videos                |
| Series 5: Administration         4 videos                |
|----------------------------------------------------------|
| Total: 28 production videos                              |
+----------------------------------------------------------+
```

Each video script carries explicit INTRO / MAIN / OUTRO timing markers and visual cues so that producers know exactly when to cut and learners know exactly where to scrub.

## 6. In-App LMS and Mandatory Courses

The runtime learning surface is the in-app Learning Management System at `/training-lms`. This is where the videos, the assessments, and the per-user progress live.

### 6.1 Per-User Progress Tracking

The LMS tracks each user individually: which courses are in their queue, which they've started, which they've completed, what their quiz scores are, and which certifications they hold. This data feeds the HR Manager dashboard, which surfaces completion rates across the workforce — useful for spotting departments lagging on compliance training or for measuring how a new feature rollout is propagating through the staff.

### 6.2 Mandatory Course Queues

When a new user account is created, the HR onboarding flow lets the HR Manager attach mandatory courses to that user. These flow into a per-user training queue that the user sees on first login. The platform prompts the user to complete each course in sequence, gating certain functionality (for example, access to the cash drawer module) on completion of the relevant compliance training.

### 6.3 Course Content Structure

A typical course combines three content types:

- **Videos** — one or more from the five-series library, embedded inline.
- **Interactive walkthroughs** — guided tours of the platform UI where the platform highlights elements and prompts the user to perform actions.
- **Assessments** — multiple-choice or scenario-based quizzes that confirm comprehension.

The completion record includes quiz scores, video watch time, and walkthrough completion. The HR Manager can drill into any user's record to see exactly what they've finished.

## 7. Role-Specific Training Tracks

In addition to the per-video role audience, the curriculum defines three larger role-specific tracks that mirror the platform's operational lenses.

### 7.1 GMS — Garage Management

The GMS track covers job card lifecycle, appointment scheduling, technician assignment, and invoicing basics. It is intended for service managers, service advisors, and front-of-house staff.

Practice scenarios:

- **Scenario 1** — Create a job card for a new service request, assign a technician, and track the job through completion. The scenario is set up with a fresh customer and vehicle so the trainee runs the full flow.
- **Scenario 2** — Generate an invoice from a completed job card. Introduce a minor discrepancy (a missing part on the line items) and walk the trainee through troubleshooting and correction.

### 7.2 SP — Spare Parts

The SP track covers inventory tracking, stock adjustment, reordering thresholds, and supplier management. It is intended for parts managers and warehouse staff.

Practice scenarios:

- **Scenario 1** — Enter a new part into the catalog, set a reorder threshold, and verify the threshold alert fires when stock drops below it.
- **Scenario 2** — Process a restocking purchase order, update inventory on receipt, and log any discrepancies between the PO and the goods received.

### 7.3 CRM — Customer Relationship Management

The CRM track covers customer profile management, appointment scheduling, service history tracking, and the loyalty program. It is intended for service advisors, customer service representatives, and marketing staff.

Practice scenarios mirror the customer-engagement loyalty flows: enrolling a customer in the loyalty program, processing a points redemption, generating a referral code, and responding to a negative review surfaced by sentiment analysis.

## 8. Refresher Programs and Certification Matrix

### 8.1 Refresher Cadence

The platform's refresher program runs on two timescales:

- **Quarterly refreshers** — short, focused sessions that maintain platform fluency and introduce any new features rolled out since the last refresher. The HR Manager dashboard surfaces quarterly refresher completion as a KPI.
- **Annual refreshers** — longer sessions that cover compliance topics: Saudi labour law updates, ZATCA changes, security best practices, data protection requirements. Annual refreshers are mandatory for all staff and gated by HR.

The cadence is tuned so that no staff member goes more than 90 days without engaging with the training surface, which keeps the curriculum top-of-mind and surfaces any gaps in real-world practice.

### 8.2 Certification Matrix

The LMS maintains a certification matrix that records, per user, which role-specific certifications they hold and when each expires. Expiring certifications generate alerts to both the user and their manager 30 days in advance, prompting renewal before expiry.

| Role | Required Certifications | Renewal Cadence |
|---|---|---|
| Technician | Basic Safety, Service Loop, Tools & Equipment | Annual |
| Service Advisor | Customer Communication, CRM Workflow | Annual |
| Parts Manager | Inventory Workflow, Supplier Management | Annual |
| Accountant | ZATCA Compliance, Invoicing, GL Workflow | Annual |
| Service Manager | All technician + service advisor + leadership | Annual |
| System Administrator | RBAC, Security, Integrations | Annual |

### 8.3 Four Curriculum Delivery Modes

The curriculum is delivered through four parallel modes so that learners with different preferences can find a path that works for them:

- **Instructor-led modules** — synchronous sessions led by a trainer, either in-person or via video call. Best for complex workflows and Q&A.
- **Self-paced modules** — videos plus how-to articles consumed at the learner's own pace. Best for visual learners and for review.
- **Interactive simulations** — guided in-app walkthroughs where the platform itself acts as the trainer. Best for kinesthetic learners.
- **Ongoing-support strategies** — knowledge base articles, quarterly refreshers, and Customer Success Manager touchpoints. Best for retention and for handling edge cases that come up after the formal training is over.

## 9. Onboarding Program Structure and MFA Setup

### 9.1 The Five-Stage Onboarding Flow

The formal onboarding program wraps the training materials into a five-stage progression that mirrors how a new hire actually joins the organization:

```
+----------------------------------------------------+
| STAGE 1: WELCOME TO SALISAUTO                      |
|   Values, mission, code of conduct                 |
+----------------------------------------------------+
                       v
+----------------------------------------------------+
| STAGE 2: EMPLOYEE HANDBOOK                         |
|   Policies and expectations                        |
+----------------------------------------------------+
                       v
+----------------------------------------------------+
| STAGE 3: INITIAL SETUP                             |
|   Account / email / access provisioning            |
|   System orientation                               |
+----------------------------------------------------+
                       v
+----------------------------------------------------+
| STAGE 4: PLATFORM INTRODUCTION                     |
|   Guided walkthrough: dashboard, core functions    |
+----------------------------------------------------+
                       v
+----------------------------------------------------+
| STAGE 5: ROLE-SPECIFIC OVERVIEW                    |
|   Module-based deep dive per the new hire's role   |
+----------------------------------------------------+
```

A new hire moves through these stages over their first one to two weeks. Stages 1 and 2 are mostly reading and policy acknowledgment; Stages 3 and 4 are hands-on with the platform; Stage 5 is where the role-specific tracks from section 7 come in.

### 9.2 MFA-Enabled Account Setup Flow

Every new staff account gets MFA enabled during onboarding. The seven-step setup flow:

1. Navigate to the login page and click "Create an Account".
2. Enter name, email, role, and a strong password.
3. Verify email via the verification link sent to the address.
4. Enable MFA in account settings.
5. Scan the QR code with an authenticator app (Google Authenticator, Authy, or 1Password).
6. Enter the generated six-digit code to confirm MFA is correctly bound.
7. Complete the profile: photo upload, notification preferences (WhatsApp / SMS / email), contact information.

After this flow, every subsequent login requires both the password and the current six-digit code from the authenticator app. This dramatically reduces the risk of credential stuffing and phishing.

## 10. Module Navigation Tips and Self-Service Resources

### 10.1 Navigation Tips for New Users

The platform's UI carries enough density that orienting in the first session matters. Three tips that the training materials hammer:

- **Top navigation switches contexts** — the top navigation bar switches between three operational contexts: GMS (Garage Management), SP (Spare Parts), and CRM. A trainee who feels lost should check which context they're in.
- **Role-specific dashboards exist** — technicians see their assigned job cards on the dashboard; inventory managers see stock and reorder alerts. The dashboard isn't one fixed surface; it adapts to the role.
- **The Recent Activity Feed is the audit trail** — recent actions, system updates, and notifications all live in the activity feed. When a trainee can't figure out what happened, the feed usually has the answer.

### 10.2 Recent Activity Feed

The Recent Activity Feed on the main dashboard layout surfaces:

- Recent actions taken by the logged-in user
- System updates (new modules, feature rollouts)
- Important notifications (assignment to a job, escalation from a customer)

The feed is real-time, driven by the same WebSocket layer that pushes job status updates to the customer portal. Trainees learn that the feed is their primary handle on what's changed since they last looked.

### 10.3 Self-Service Resources Beyond the LMS

Beyond the LMS, three persistent resources support trainees and ongoing learners:

- **Knowledge base** — a searchable repository of how-to articles for every workflow. Each LMS course links into the relevant knowledge base entries.
- **Customer Success Manager touchpoints** — for tenants on premium tiers, a CSM checks in on a quarterly cadence to walk through new features, escalate stuck workflows, and gather feedback.
- **Customer Advisory Board** — for select tenants, a forum where customers preview upcoming features and provide direct product-decision input.

## 11. Cross-References and Sources

### Cross-References

- For the per-role user manuals that the training videos teach against, see `13_the_24_roles.md` and the role-specific guides in `_ORGANIZED/user_guides/`.
- For the demo walkthrough script that mirrors the Quick Start in a sales context, see `26_sales_and_demo_materials.md`.
- For the full set of customer-facing portals used in CRM training, see `21_customer_experience_features.md`.
- For the operations runbooks referenced in the administrator track, see `23_operations_runbooks.md`.

### Additional content - 2026-06-15

The watcher routed 33 source file(s) into this topic on 2026-06-15 - composition: 31 .md, 1 .html, 1 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/html_reports/salisauto_customer_journey.html` - **salisauto customer journey**. SalisAuto Customer Journey SalisAuto Documentation Hub HTML Build • 2025-10-17 SalisAuto Customer Journey SalisAuto — Customer Journey (Concise) ====================================== 1) Awareness: Ads, web, referrals → action: tailored content & comparisons 2) Consideration: Dem
- `_ORGANIZED/overview/title_hello_request.md` - **Hello Request**. --- title: "Hello Request" date: 2023-06-30 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_content_inspection_analysis.md` - **Content Inspection Analysis**. --- title: "Content Inspection Analysis" date: 2024-11-15 tags: [UIUX] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_hello_request_v2.md` - **Hello Request**. --- title: "Hello Request" date: 2023-06-30 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_modify_whimsical_diagram.md` - **Modify Whimsical Diagram.**. --- title: "Modify Whimsical Diagram." date: 2024-05-22 tags: [Strategy] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---

Additional 28 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-18

The watcher routed 1 source file(s) into this topic on 2026-06-18 - composition: 1 .tsv. The substantive NEW material relative to the existing document, drawn from 1 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/spreadsheets/manifest.tsv` - **manifest**. (.tsv source - text preview unavailable)

## Additional content - 2026-06-23

The watcher routed 7 source file(s) into this topic on 2026-06-23 - composition: 4 .txt, 2 .md, 1 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/modify_whimsical_diagram.md` - **Modify Whimsical Diagram.**. <iframe style="border:none" width="800" height="450" src="https://whimsical.com/embed/J6VV9GEpRmQgPDBu3Dfwvs"></iframe> Please write in English (US) language. It looks like you have shared an embedded Whimsical diagram.
- `_ORGANIZED/overview/content_inspection_analysis.md` - **Content Inspection Analysis**. You are the Best Content inspector & analyzer on planet Earth. Your job is to inspect and analyze a attached files that I will upload.
- `_ORGANIZED/technical/salisauto_general_document_elementor_ar_2bff8dac39eec4388d1becc2ebc_v001_2025101.json` - **salisauto_general_document_elementor_ar_2bff8dac39eec4388d1becc2ebc_v001_2025101**. {"translation-revision-date":"2023-12-04 13:18:54+0000","generator":"GlotPress\/4.0.0-alpha.11","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/overview/title_implementation_and_development_strategy_for_salisauto_platform.txt` - **Implementation and Development Strategy for SalisAuto Platform**. --- title: "Implementation and Development Strategy for SalisAuto Platform" source: 0_Raw_Inbox/5-mplementation and Development Strategy.docx project: generic created: 2025-10-25 01:10:02 size: 25763 keywords: ['training', 'support', 'user', 'implementation', 'salisauto', 'platform', 'visual', 'team...
- `_ORGANIZED/overview/title_implementation_and_development_strategy_for_salisauto_platform_v2.txt` - **Implementation and Development Strategy for SalisAuto Platform**. --- title: "Implementation and Development Strategy for SalisAuto Platform" source: 0_Raw_Inbox/5-mplementation and Development Strategy.docx project: generic created: 2025-10-25 01:12:54 size: 25763 keywords: ['training', 'support', 'user', 'implementation', 'salisauto', 'platform', 'visual', 'team...

Additional 2 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/user_guides/training_materials.md` (primary source)
- `_ORGANIZED/user_guides/user_roles_and_scenarios.md` (role-by-role scenario walk-throughs)
- `_ORGANIZED/product_features/demo_sales_and_product_pitch.md` (15-min sales/demo walkthrough)
- `_ORGANIZED/user_guides/administrator_guide.md` / `technician_guide.md` / `accountant_guide.md` (role-specific manuals)

### Audiences

- HR Managers running new-hire onboarding and refresher programs
- Training and Learning & Development teams producing video content
- Customer Success Managers onboarding new tenants
- Implementation consultants delivering role-specific deep-dives
- New hires beginning their first week on the platform

### Closing Note

The training and onboarding program is not a one-time event but a continuous capability that the platform invests in alongside its product surface. Every release that introduces a new module also introduces the corresponding training surface: a video script, an LMS course, an interactive walkthrough, a knowledge base article. Every feature toggle that changes the surface area for a tenant is reflected in their training queue. Every quarterly refresher pulls forward new material introduced since the last refresher so staff never have to catch up on three months of changes in a single sitting. This commitment to keeping the training surface fresh is what makes a platform of 141+ modules tractable for a workforce of 70 staff across 24 roles — without it, the breadth would overwhelm; with it, the breadth becomes a competitive advantage that staff actively want to explore rather than a complexity they want to avoid.

### Closing Note

The training and onboarding program is not a one-time event but a continuous capability that the platform invests in alongside its product surface. Every release that introduces a new module also introduces the corresponding training surface: a video script, an LMS course, an interactive walkthrough, a knowledge base article. Every feature toggle that changes the surface area for a tenant is reflected in their training queue. Every quarterly refresher pulls forward new material introduced since the last refresher so staff never have to catch up on three months of changes in a single sitting. This commitment to keeping the training surface fresh is what makes a platform of 141+ modules tractable for a workforce of 70 staff across 24 roles — without it, the breadth would overwhelm; with it, the breadth becomes a competitive advantage that staff actively want to explore rather than a complexity they want to avoid.
