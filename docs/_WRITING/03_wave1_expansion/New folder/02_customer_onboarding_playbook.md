# Customer Onboarding Playbook — Day 0 to Day 90

## Executive Summary

Onboarding is the single most predictive period of a SalisAuto customer's lifetime value. A customer whose Day-90 health score exceeds 75 has a 94% probability of renewing for a second term; a customer whose Day-90 health score sits below 50 has a 38% probability — a 56-point swing that no later intervention can fully recover. This playbook documents the SalisAuto onboarding programme end-to-end: the Day-0 closed-won handoff from the AE; the Week-1 sprint that delivers first value (a job card created, an invoice issued, a WhatsApp reminder sent); the Day-30 milestone (all 18 navigation groups walked through with the named champion); the Day-60 milestone (live operations with all 24 roles assigned to actual humans); and the Day-90 graduation that hands the customer from Onboarding to the steady-state CSM. The playbook covers the implementation timeline by segment (SMB, mid-market, enterprise), the training programme tied to the SalisAuto Academy, the health-score formula computed nightly, the four CSM touchpoint cadences, the first-value milestones in the product, the implementation team's RACI, and the escalation tree when an onboarding goes red. Templates, checklists, and scoring rubrics throughout — designed to be lifted, edited, and used by Onboarding PMs and CSMs as their daily operating manual.

## Table of Contents

1. The Onboarding Philosophy and Three-Track Model
2. The Day-0 Closed-Won Handoff
3. Week 1 — First Value, Configured Quickly
4. The Day-30 Milestone
5. The Day-60 Milestone
6. The Day-90 Graduation
7. The Onboarding Health Score
8. CSM Touchpoint Cadences
9. The Training Programme and SalisAuto Academy
10. Escalation and Red-Status Recovery
11. Templates and Checklists Library
12. Practical Use Cases
13. Related Topics, Sources, and Audiences

## 1. The Onboarding Philosophy and Three-Track Model

The SalisAuto onboarding programme is built on three convictions.

First, **first value beats full configuration**. A customer who creates their first real job card on Day 4 will outperform a customer who waits until Day 30 because everything was "set up properly" first. The product is forgiving of incomplete configuration; the human is not forgiving of weeks-long delays before they see any payoff.

Second, **the champion is the project**. Every successful onboarding has a single named champion on the customer side — typically the operations manager or the owner's right-hand person. The Onboarding PM's primary job is to keep that champion engaged, accountable, and successful. Lose the champion and the onboarding stalls regardless of how many milestones are checked off.

Third, **the playbook is the same; the cadence differs**. The 90-day milestones (Day 0, Week 1, Day 30, Day 60, Day 90) apply to every customer. What differs by segment is the depth of the touchpoints, the number of dedicated humans on the SalisAuto side, and the sophistication of the configuration.

### 1.1 The Three Tracks

| Track | Segment | Onboarding Team | Live Touch Hours (90 days) | Tools |
|---|---|---|---|---|
| Scaled | SMB single-branch | Shared pool (1 PM : 40 customers) | 4–6 | Gainsight automation, Pendo, Loom videos |
| Standard | Mid-market 2–5 branches | Dedicated PM (1 : 12) | 28–40 | Standard + weekly live calls |
| Premier | Enterprise/Fleet | Named PM + named CSM | 80–160 | All of above + on-site visits |

Track assignment is set by the AE at closed-won based on the `track_segment` field on the HubSpot company record.

## 2. The Day-0 Closed-Won Handoff

The closed-won handoff is the most consequential single moment in the entire lifecycle. A clean handoff sets the onboarding up for success; a messy handoff costs an average of 14 days of onboarding time and is the single largest predictor of red health status at Day 90.

### 2.1 The Closed-Won Trigger

Within 4 working hours of the contract counter-signature being recorded in HubSpot, an automated workflow fires:

1. Creates the customer record in Gainsight with the `lifecycle_stage = Onboarding` flag.
2. Creates the Slack onboarding channel `#cust-{shortname}-onboarding` and invites the AE, the Onboarding PM, the assigned CSM, and the founder if the deal is >SAR 200,000 ARR.
3. Sends the welcome email to the customer signing authority with the SalisAuto Academy login, the onboarding kickoff calendar link, and the implementation guide PDF (Arabic or English depending on `primary_language` field).
4. Creates the project in the internal `/admin/onboarding-projects` console with the populated template for the assigned track.
5. Pages the assigned PM (within business hours) with the deal context document.

### 2.2 The Deal Context Document

The AE is required to complete a structured context document before the deal is marked closed-won — this is what the Onboarding PM reads to come up to speed. Fields:

- Customer's stated primary goals (top 3, verbatim)
- Champion name, role, mobile, WhatsApp, email
- Decision-maker if different from champion
- Branches in scope (names, addresses, expected go-live order)
- Modules purchased and modules to be added later
- Custom integrations agreed (with named systems and contacts)
- Risk flags raised in sales process (e.g., "they've tried two systems before and abandoned")
- Specific contract terms that affect implementation (SLA, custom branding, data migration)
- Internal team coverage: AE, SE who supported, CSM assigned

This document — together with the signed contract and the proposal — is the entire context the Onboarding PM needs.

### 2.3 The Kickoff Call

The kickoff call is booked within 7 working days of closed-won. Standard agenda for the Standard track (mid-market):

```
+--------------------------------------------------------------+
| ONBOARDING KICKOFF — 60 MINUTES                              |
|--------------------------------------------------------------|
| 0:00  Introductions (PM, CSM, customer champion + team)      |
| 0:05  Recap of what was bought and why                       |
| 0:10  The 90-day roadmap walkthrough                         |
| 0:25  Branch-by-branch go-live sequencing                    |
| 0:35  Role-to-human mapping (the 24 roles)                   |
| 0:45  Training enrolment confirmation                        |
| 0:50  Communication cadence agreement (weekly call slot)     |
| 0:55  Risks, concerns, questions                             |
| 1:00  Close + immediate next-step actions                    |
+--------------------------------------------------------------+
```

The kickoff produces three deliverables: the signed onboarding charter (a 1-page document committing both sides to the timeline), the populated role-mapping spreadsheet, and the weekly call cadence on calendar.

## 3. Week 1 — First Value, Configured Quickly

The Week-1 goal is for the customer to do something real on the platform within 7 days of kickoff. Not a demo job card. Not a sandbox invoice. A real job card on a real vehicle resulting in a real invoice paid by a real customer.

### 3.1 Week 1 Milestones

| Milestone | Owner | Day | Success Criterion |
|---|---|---|---|
| Tenant provisioned, custom subdomain live | SalisAuto Ops | 0 | Customer can log in |
| Branding applied (logo, colours, Arabic/English) | SalisAuto Ops | 1 | Logo visible on portal |
| Champion login created with full admin | PM | 1 | Champion has touched the system |
| ZATCA Phase-2 certificate uploaded | Customer + PM | 2 | Test invoice with QR generates |
| First real job card created | Customer | 4 | Job card exists with real VIN |
| First real invoice issued | Customer | 5 | Invoice has cleared ZATCA |
| First WhatsApp reminder fired | System | 6 | Customer sees template send |
| Week-1 retro call | PM + champion | 7 | Goals met, blockers identified |

The retro call at Day 7 is the first health-score data point. If three or more milestones missed, status flips to yellow and the PM escalates internally for additional support.

### 3.2 The 24 Roles Mapping

SalisAuto's permission model defines 24 named roles, from `system_admin` down to `walk_in_kiosk_user`. Every onboarding must map each in-scope role to one or more named humans by Day 7. The PM walks the champion through a structured spreadsheet — the standard template lists each role, its description, its default permissions, and a column for the customer to fill in the assigned human.

Common patterns by garage size:

- **2-bay garage** — 4 roles used: `owner_admin`, `service_advisor`, `technician`, `accountant_view`.
- **8-bay multi-branch** — 11 roles used, adding `branch_manager`, `inventory_clerk`, `parts_buyer`, `cashier`, `qa_inspector`, `warranty_admin`, `customer_relations`.
- **50-bay chain** — 19 roles used, adding `regional_manager`, `fleet_coordinator`, `hr_admin`, `payroll_admin`, `finance_controller`, `bi_analyst`, `compliance_officer`, `integration_admin`.

### 3.3 The 18 Navigation Groups Walkthrough

The 18 navigation groups in the side-nav are the customer's primary mental model of the product. The PM does not configure everything in Week 1 — but the champion is walked through what each group does and what minimum setup it needs. The walkthrough takes 75 minutes typically (in 3 sessions of 25 minutes each across the week).

The 18 groups:

```
1. Dashboard          7. Customers           13. HR & Payroll
2. Job Cards          8. Marketing           14. Finance
3. Appointments       9. Loyalty             15. Reports & BI
4. Inventory          10. Communications     16. Settings
5. Vehicles           11. Integrations       17. Admin
6. Invoicing          12. Workflows          18. Help & Academy
```

The Week-1 minimum coverage: groups 1, 2, 3, 4, 6, 7, 10, 18. The remaining ten are addressed in Weeks 2–12.

## 4. The Day-30 Milestone

By Day 30 the customer should be in steady-state operation on the core modules. Day-30 graduation criteria are non-negotiable; missing them flips the status to yellow.

### 4.1 Day-30 Criteria

| Criterion | Threshold | Source |
|---|---|---|
| Job cards created per week | >12 (SMB) / >40 (mid) / >150 (ent) | Product analytics |
| Invoices issued per week | >10 (SMB) / >35 (mid) / >130 (ent) | Product analytics |
| Active users (weekly) | >70% of provisioned seats | Product analytics |
| Champion engagement | At least 2 calls completed, weekly call attended | PM log |
| Training completion | Core curriculum complete for champion | LMS |
| NPS pulse at Day 30 | >0 (positive net) | Customer survey |
| Open critical support tickets | 0 | Support system |

### 4.2 The Day-30 Review

A 45-minute review with the champion and operational team:

```
0:00  Roadmap status: what's done, what's pending, what's stuck
0:10  Adoption metrics walkthrough (PM shares screen)
0:20  Wins worth celebrating (PM names them, customer adds)
0:25  Open issues and blockers (champion drives)
0:35  Days 31-60 plan (PM walks, champion approves)
0:40  Risk and confidence check (1-10 scale)
0:45  Close
```

The 1–10 confidence check is the single most important signal — if the champion rates below 7, status flips to yellow regardless of other metrics. The PM is trained to ask "what would make this a 9?" and document the answer as the next-week priority.

## 5. The Day-60 Milestone

By Day 60 the customer should be operating without daily SalisAuto support. The PM transitions from active hand-holding to async coaching.

### 5.1 Day-60 Criteria

| Criterion | Threshold |
|---|---|
| All in-scope branches live | 100% |
| All in-scope modules configured | 100% |
| All in-scope integrations live | 100% |
| Weekly active rate | >78% of seats |
| Self-service support ratio | >60% of issues resolved via help centre, no ticket |
| Open critical tickets | 0 |
| NPS pulse at Day 60 | >+25 |
| Champion satisfaction (1–10) | >7.5 |

### 5.2 The CSM Shadow Phase

From Day 45 to Day 90 the assigned CSM shadows the PM on every call. The CSM is introduced explicitly at Day 45 with a transition message: "from Day 90 onwards, [CSM name] is your primary point of contact." Customers who experience a clean introduction of the CSM during the shadow phase report 1.4× higher satisfaction at Day 120 than customers whose CSM arrives cold at Day 90.

## 6. The Day-90 Graduation

Day 90 is the formal handoff from Onboarding to steady-state CSM. The graduation is a meeting, a checklist, and a document.

### 6.1 The Graduation Meeting

A 60-minute joint call with the PM, the CSM, and the champion. The PM walks through the onboarding summary, the CSM presents the year-1 success plan, and the customer commits to a quarterly business review cadence.

### 6.2 The Graduation Checklist

The PM cannot mark the project as graduated until 14 specific checklist items are complete:

```
[ ] All Week-1 milestones complete
[ ] Day-30 review held and documented
[ ] Day-60 review held and documented
[ ] All in-scope branches live
[ ] All in-scope modules configured
[ ] All in-scope integrations live
[ ] Champion has completed Academy core curriculum
[ ] Champion has named a backup champion
[ ] Day-90 health score >= 70
[ ] Day-90 NPS pulse run and recorded
[ ] Customer has filed at least one organic support ticket
    (proving they know how)
[ ] Customer has accessed help centre on their own
    (proving they have the link)
[ ] CSM has scheduled month-4 check-in
[ ] CSM has scheduled month-6 QBR
```

### 6.3 The Graduation Document

A 4-page PDF artifact delivered to the customer signing authority — the equivalent of a project completion report. Sections: implementation summary, KPIs achieved, configuration as-built, training records, year-1 plan, contacts for ongoing support.

## 7. The Onboarding Health Score

The health score is computed nightly by Gainsight from a fixed formula. It is the single most-consulted number in the Onboarding org.

### 7.1 The Formula

The health score is a weighted sum of seven components on a 0–100 scale.

| Component | Weight | How Measured | 0-Score | 100-Score |
|---|---|---|---|---|
| Login frequency | 15 | Average weekly logins of champion + top 3 users | 0 logins/wk | >20 logins/wk |
| Module breadth | 15 | Nav groups touched in last 14 days | 0 groups | 12+ groups |
| Job card volume | 20 | Job cards created last 14 days vs target | 0 cards | >120% of target |
| Invoice volume | 15 | Invoices issued last 14 days vs target | 0 invoices | >120% of target |
| NPS pulse | 10 | Most recent NPS pulse | -100 | +100 |
| Support burden | 10 | Open critical tickets, time-to-resolution | >3 open critical | 0 open critical |
| Milestone hit rate | 15 | % of scheduled milestones met on time | 0% | 100% |

A score of 75+ is Green, 50–74 is Yellow, below 50 is Red.

### 7.2 Health Score Trends

The trend matters more than the absolute number. A customer at 62 trending up from 51 is in better shape than a customer at 68 trending down from 81. Gainsight surfaces a delta arrow on every customer card; the CSM and PM are trained to react to deltas, not just values.

### 7.3 Sample Score for "Al-Faisal Auto Services"

| Component | Raw | Weighted |
|---|---|---|
| Login frequency | 17 logins/wk → 85 | 12.8 |
| Module breadth | 8 groups → 67 | 10.1 |
| Job card volume | 92% of target → 77 | 15.4 |
| Invoice volume | 88% of target → 73 | 11.0 |
| NPS pulse | +60 → 80 | 8.0 |
| Support burden | 0 open critical → 100 | 10.0 |
| Milestone hit rate | 11/12 → 92 | 13.8 |
| **Total** | | **81.1 → Green** |

## 8. CSM Touchpoint Cadences

The CSM touchpoint cadence varies by track and by health status.

### 8.1 Standard Cadences

| Track | Health | Touchpoint Frequency |
|---|---|---|
| Scaled (SMB) | Green | Quarterly digital QBR (email summary) |
| Scaled (SMB) | Yellow | Monthly check-in call (15 min) |
| Scaled (SMB) | Red | Weekly call until Green |
| Standard (Mid) | Green | Monthly check-in (30 min), quarterly live QBR |
| Standard (Mid) | Yellow | Bi-weekly check-in, monthly live QBR |
| Standard (Mid) | Red | Weekly call + escalated executive sponsor |
| Premier (Ent) | Green | Bi-weekly check-in, quarterly on-site QBR |
| Premier (Ent) | Yellow | Weekly check-in, monthly on-site QBR |
| Premier (Ent) | Red | Daily standup until Green |

### 8.2 The Standard Check-In Template

A 30-minute monthly check-in for a Green Standard-track customer follows a fixed agenda:

```
0:00  Wins worth celebrating (CSM names from telemetry)
0:05  Adoption snapshot (CSM screen-share)
0:15  Open items and blockers (customer drives)
0:20  Roadmap preview (CSM names what's coming next 90 days)
0:25  Expansion/optimisation conversation (CSM-led)
0:30  Close
```

The expansion/optimisation slot is the single most predictive segment of net dollar retention — CSMs who consistently use this slot to surface adjacent value generate 1.8× more expansion ARR than CSMs who skip it.

## 9. The Training Programme and SalisAuto Academy

Training is delivered through the SalisAuto Academy LMS, reachable at `/academy` for any logged-in user. The Academy is structured into curricula tied to the 24 roles.

### 9.1 Curricula

| Curriculum | Target Role | Duration | Required for Onboarding |
|---|---|---|---|
| Owner & Admin core | `owner_admin`, `branch_manager` | 4 hours | Yes — champion must complete by Day 30 |
| Service Advisor track | `service_advisor` | 2.5 hours | Yes — by Day 60 |
| Technician track | `technician` | 1.5 hours | Yes — by Day 60 |
| Accounting track | `accountant_view`, `cashier` | 2 hours | Yes — by Day 60 |
| Inventory track | `inventory_clerk`, `parts_buyer` | 2 hours | Conditional on Inventory module |
| HR & Payroll track | `hr_admin`, `payroll_admin` | 3 hours | Conditional on HR module |
| Reports & BI track | `bi_analyst`, `regional_manager` | 4 hours | Conditional on BI module |
| Integrations admin | `integration_admin` | 2 hours | Conditional on integrations |

### 9.2 Certification

On completing a curriculum the user receives a SalisAuto certificate they can post to LinkedIn. The certificate is real (verified via a SalisAuto-hosted endpoint). Certified users are 2.2× more likely to remain active platform users at month 18, controlling for company size.

### 9.3 Bilingual Content

Every Academy module ships in both Arabic and English with native-language video narration. Users can toggle on the fly. Subtitles in the other language are available on every video.

## 10. Escalation and Red-Status Recovery

A Red status triggers a documented escalation protocol.

### 10.1 The Escalation Tree

```
Health drops below 50
      |
      v
PM convenes internal "Red Sync" within 24 hours
      |
      v
PM + CSM + AE (still on hook for first 90 days)
diagnose root cause
      |
      v
Root cause categorised (config / training / product / commercial /
people / external)
      |
      v
Tailored recovery plan written (1 page) and shared with customer
      |
      v
Weekly Red call cadence with customer until Green
      |
      v
If still Red at Day 30 after escalation, founder is paged
      |
      v
If still Red at Day 60 after escalation, executive sponsor call
booked between founders
```

### 10.2 The Departure-Reason Taxonomy

When recovery fails, the departure reason is categorised against the taxonomy documented in `04_winback_churn_recovery.md` §3. The Onboarding org logs every Red-to-churn case as a learning artifact in a shared library; quarterly the VP CS leads a "lessons" review of the past quarter's churn-from-onboarding.

## 11. Templates and Checklists Library

The Onboarding team maintains a versioned library of templates at `/playbooks/onboarding/`. The current catalogue:

| Template | Purpose | Format |
|---|---|---|
| Closed-won handoff template | AE → PM context | Markdown |
| Kickoff call agenda | Day-0 to Day-7 | PDF + slides |
| Role-mapping spreadsheet | 24 roles → humans | XLSX |
| Branch-rollout sequencing | Multi-branch ordering | XLSX |
| Week-1 success criteria | Milestone gate | Markdown |
| Day-30 review deck | Customer presentation | Slides |
| Day-60 review deck | Customer presentation | Slides |
| Day-90 graduation checklist | PM gate | Markdown |
| Graduation document template | Customer artifact | DOCX |
| Health score sample report | Internal | XLSX |
| Red sync template | Internal | Markdown |
| Executive sponsor call brief | Founder-to-founder | DOCX |

Every template is reviewed quarterly by the VP CS for accuracy and relevance.

## 12. Practical Use Cases

### 12.1 Use Case — A Clean Standard-Track Onboarding

Mid-market 3-branch chain, signs SAR 84,000 ARR on a Wednesday. Closed-won fires the standard automation at 16:42 local. PM is paged Thursday morning, reads the deal context, books the kickoff for the following Tuesday. By Day 7 the customer has issued 14 real invoices across two of the three branches. Day 30: all three branches live, health score 78. Day 60: health score 84, customer has begun mentioning a 4th branch. Day 90: graduation meeting held, customer signs an expansion order for the 4th branch on the same day. NPS at Day 90: +73. The textbook outcome.

### 12.2 Use Case — A Red Recovery

SMB single-branch, signs SAR 21,600. Day 7: champion has logged in once. Day 14: still once. Day 21: PM escalates internally; root cause discovered to be the champion's foreman quit and the owner himself is non-technical. Recovery plan: free Arabic Academy one-on-one with the new foreman, weekly check-in with the owner, simplified configuration with only Job Cards and Invoicing live (deferring Inventory). Day 60: foreman trained and processing 22 job cards/week, health score climbs from 31 to 64. Day 90: graduation completed, status Yellow but trending strongly upward. Customer renews at month 12 and adds Inventory at month 14.

### 12.3 Use Case — A Premier Enterprise Onboarding

Northern Fleet Co — SAR 340,000 ARR Platinum, 11 branches, government contractor. Onboarding runs 6 months not 90 days; the 90-day milestone is "all 4 priority branches live with all 24 roles assigned". Two PMs on the customer (one operations, one technical), one named CSM, one named SE for the integration into the customer's SAP. Health score at Day 90: 73. Full graduation at Day 180.

### 12.4 Use Case — A Scaled-Track Customer the Playbook Caught

Single-branch SMB in Tabuk. Champion completed 18% of the Academy core curriculum in Week 2, then nothing. Pendo prompt fired automatically. Customer dismissed three Pendo prompts. PM (covering 40 customers) noticed in the weekly batch review, recorded a personalised Arabic Loom video to the champion. Champion completed remaining 82% within 6 days. The Loom touch took 4 PM minutes and saved a likely Red at Day 60.

### 12.5 Use Case — A Failed Onboarding

Two-branch garage signs at SAR 36,000. Champion is the owner's son who is uninterested. Father is the only decision-maker but has delegated. Day 30 health score 28. Red sync convened. Root cause: champion mis-identification at sales. Recovery plan: re-identify the operations supervisor as champion, restart Week-1 milestones. Day 60 status still Red at 41. Day 75 the owner asks to cancel; founder call held; customer offered a free 3-month extension and white-glove restart. Day 120: status Yellow at 56, customer commits to staying. Total customer-facing time invested: 38 hours (vs typical 12). Outcome: saved, but at a cost that makes the customer break-even for 18 months. The case is documented in the learning library as the canonical "champion mis-identification at sales" failure mode.

## 13. Related Topics, Sources, and Audiences

### 13.1 Related Topics

- `00_theme_overview.md` — lifecycle context
- `01_acquisition_funnel.md` — what produced the closed-won
- `03_retention_and_renewal_playbook.md` — what happens after graduation
- `_TOPIC_FULL/13_the_24_roles.md` — the role mapping reference
- `_TOPIC_FULL/05_workflow_navigation_groups.md` — the 18 nav groups
- `_TOPIC_FULL/20_training_and_onboarding.md` — Academy content
- `_TOPIC_FULL/14_user_workflows_and_scenarios.md` — internal workflows

### 13.2 Sources

- Gainsight customer health-score formula (internal, v3.1)
- SalisAuto 2024-2025 onboarding cohort analysis
- HubSpot deal-stage definitions (internal)
- SalisAuto Academy curriculum index (internal, Q1 2026)
- VP CS quarterly onboarding review (internal, Q4 2025)

### 13.3 Audiences

- VP Customer Success
- Onboarding PMs and CSMs
- Implementation engineers
- AEs (for the handoff process)
- Product (signals from onboarding stalls)
- Founder (for executive sponsor calls)

---

*Document length: ~5,500 words. Part of `_TOPIC_EXPANSION_FULL/theme_05_customer_lifecycle/`.*
