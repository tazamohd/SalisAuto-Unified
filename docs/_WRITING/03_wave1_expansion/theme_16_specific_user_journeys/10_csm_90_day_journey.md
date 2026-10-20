# Customer Success Manager: First 90 Days with a New Customer

## Executive Summary

A Customer Success Manager at SalisAuto / SLIS-GMS owns the make-or-break window between a signed contract and a healthy long-term customer. The first 90 days determine whether the customer is operating in production, getting measurable value, becoming a reference candidate, or quietly slipping toward churn. This document walks the CSM journey day-by-day and milestone-by-milestone: the handoff from sales, the kickoff ritual, the technical onboarding, the operational adoption push, the first business-review, and the transition to steady-state. The journey is opinionated, instrumented, and built on the premise that customer success is engineering — repeatable, measurable, and continuously improvable — not a personality trait.

## Table of Contents

1. The Sales-to-CSM Handoff
2. Days 1-7 — Kickoff and Discovery
3. Days 8-30 — Technical Onboarding and First Workflows
4. Days 31-60 — Adoption Push and First Value
5. Days 61-90 — Business Review and Steady-State Transition
6. The Health Score Through the Journey
7. Failure Modes and Recovery Actions
8. Tooling, Cadence, and Continuous Improvement

---

## 1. The Sales-to-CSM Handoff

The handoff from sales to CS is the single most underestimated transition in the customer lifecycle. A poor handoff means the CSM walks in cold, the customer repeats their story, momentum stalls, and the relationship spends the first two weeks recovering from preventable friction. A great handoff means the CSM knows the customer's stated goals, the buying committee's named champions and detractors, the commercial commitments and any side letters, the risks identified during sales, and the implementation expectations.

The handoff happens in two structured events. First, an **internal handoff meeting** between the AE, the SE, and the CSM, scheduled the day after contract signature, lasting 60 minutes, using a standardized template that covers commercial details, technical environment, buying committee map, sales-process observations, expected go-live date, and the AE's gut read on relationship risk. Second, a **handoff document** captured in the CRM as a permanent record so that any future CSM rotation or executive escalation has the full origin story available.

The CSM does not start customer-facing work until both events are complete. Skipping this discipline is the most common cause of poor 90-day outcomes.

```
Handoff Inputs
──────────────
Commercial    : ARR, term, payment terms, side letters
Technical     : Environment, integrations, data scale
Committee     : Champion, sponsor, detractors, IT lead
Sales process : Stated goals, top objections, urgency
Risks         : Known concerns, mitigation commitments
Go-live       : Expected date and dependencies
```

## 2. Days 1-7 — Kickoff and Discovery

Day 1 of the customer relationship is the **kickoff call**. The CSM, the customer's executive sponsor, the customer's project lead, and key stakeholders meet for 90 minutes. The agenda is precise: introductions and role clarity, restatement of the customer's goals as we understand them, presentation of the proposed implementation plan with phases and dates, identification of dependencies and risks, agreement on communication cadence (weekly status calls, async updates via the customer's preferred channel), agreement on success criteria for the 90-day period, and explicit naming of who owns what.

Days 2-7 are **discovery deep-dives**. The CSM and SE conduct structured workshops covering the customer's current state in five dimensions: workflows (how do invoices, parts, repairs, and customer comms flow today), data (what systems hold what, what is exportable, what is messy), people (who does what, who is the heavy user, who is the resistor), regulations (ZATCA setup, VAT registration, license categories), and constraints (budget for change, time available from each stakeholder, blackout periods like Ramadan or peak season). The output is a current-state document validated with the customer and used as the baseline for everything that follows.

The customer's emotional state in the first week is **optimistic anticipation tinged with anxiety**. They have invested in change. They want it to work. They are also nervous that it will be disruptive. The CSM's job is to convert anticipation into confidence through visible progress and clear ownership.

## 3. Days 8-30 — Technical Onboarding and First Workflows

The next three weeks execute the technical setup and the first production workflows. The plan from the kickoff call is now a working schedule with named owners on both sides. The platform's onboarding workspace tracks each milestone with status, dependencies, and notes. The CSM leads weekly status calls (30 minutes, ruthlessly time-boxed) covering completed, in-progress, blocked, and next-week-priorities.

The technical onboarding has eight workstreams running in parallel. **Account setup** (users, roles, permissions). **Data import** (existing customers, vehicles, parts catalog, opening balances). **Integration setup** (accounting system, payment gateway, WhatsApp Business, insurance connectors). **ZATCA configuration** (test environment first, then production with go-live coordination). **Workflow configuration** (job types, labor rates, parts pricing rules, approval thresholds). **Customer comms setup** (templates in Arabic and English, branding, sender IDs). **Reporting configuration** (the four or five reports the owner cares about most). **Training** (live sessions for power users, recorded sessions for the rest).

The single most important behavior in this phase is **completing one full real workflow end-to-end in the system before configuration is "done."** A customer who has created a real invoice, sent it to a real customer, received a real payment, and reconciled it in their accounting system has crossed the threshold from theoretical adoption to actual adoption. CSMs who skip this validation are surprised at the 60-day mark to discover the customer never actually used the system.

```
Days 8-30 Workstreams
─────────────────────
Account       │ ████████████████ Complete
Data import   │ ██████████░░░░░░ In progress
Integrations  │ ████████░░░░░░░░ In progress
ZATCA         │ ████████████░░░░ Test done, prod scheduled
Workflows     │ ████████████████ Complete
Comms         │ ██████░░░░░░░░░░ Drafted, pending approval
Reporting     │ ████░░░░░░░░░░░░ Pending data import
Training      │ ████████░░░░░░░░ Power users done
```

## 4. Days 31-60 — Adoption Push and First Value

By Day 30, the system is technically ready. The next 30 days are about **adoption** — getting the customer's team to actually use it for every transaction, every day. Adoption is harder than implementation. Mechanics revert to paper habits, accountants run shadow Excel sheets, owners check the system once a week. The CSM's job is to convert occasional usage into default workflow.

The adoption push uses three levers. **Visible value** — the CSM helps the customer pull the first weekly operational report that surfaces something they could not see before (revenue per technician, parts margin by category, AR aging by customer segment). When the owner sees a number that surprises them, the system earns its place. **Friction removal** — the CSM watches actual usage (with permission) and identifies friction points (a slow form, a confusing label, a missing default), then either fixes via configuration or files a product request with high specificity. **Behavioral anchoring** — the CSM introduces a daily or weekly ritual that anchors usage to a recurring meeting (e.g., the Monday morning ops review reads from the dashboard, which forces the dashboard to be current, which forces the data to be entered).

The first measurable value lands somewhere in this window. The customer realizes that their AR is cleaner, their inventory levels are visible, their ZATCA submissions are routine rather than panicked, or their customer comms are professional rather than ad-hoc. The CSM captures this realization in a "first value moment" log used later in the business review and in expansion conversations.

## 5. Days 61-90 — Business Review and Steady-State Transition

The 90-day business review is the formal milestone. The CSM, the customer's executive sponsor, and named stakeholders meet for 90 minutes. The agenda: restate the goals agreed at kickoff, review the journey (what was hard, what surprised us), review the metrics (system adoption %, time-saved estimates, ROI directional indicators), discuss the customer's next-90-days priorities, identify expansion opportunities (additional modules, more locations, more users), and confirm or revise the relationship cadence going forward.

The business review is documented in a formal artifact that lives in the CRM and is shared with the customer. The artifact is referenced at every subsequent QBR and serves as the historical baseline for the relationship. A good first-90-day review sets the tone for the rest of the customer's tenure — it signals that the company takes the relationship seriously and that visible accountability is the operating norm.

By Day 90, the CSM and customer have agreed on the steady-state cadence: monthly check-ins (30 minutes), quarterly business reviews (90 minutes), and ad-hoc escalation as needed. The customer is in production, getting value, has a clear point of contact, and knows how to ask for help.

## 6. The Health Score Through the Journey

The customer health score is a leading indicator visible to the CSM and to leadership throughout. The score combines six dimensions on a 0-100 scale: **adoption** (how many users are active, how often, in which surfaces), **engagement** (touchpoints with CSM, response time, sentiment in comms), **technical health** (uptime experienced by the customer, error rate in their environment, time-to-resolve their support tickets), **commercial health** (payment timeliness, contract status, expansion signals), **executive sponsorship** (is the original champion still engaged, is the sponsor still in their role), and **outcome progress** (are the stated goals being met).

Each score component has a threshold below which a flag triggers a CSM action. A drop in adoption triggers a workflow check; a drop in engagement triggers a relationship outreach; a drop in commercial triggers a deal-desk consultation. The score itself is not a target — it is a sensor.

| Day | Median Health Score | Action |
|---|---|---|
| 7 | 65 | Kickoff complete, baseline |
| 30 | 70 | Technical onboarding done |
| 60 | 78 | Adoption push showing |
| 90 | 82 | Business review complete |

## 7. Failure Modes and Recovery Actions

Sometimes 90 days does not go well. The most common failure modes: **executive sponsor disengages** (the champion who bought is too busy, no follow-on champion emerges), **data import stalls** (legacy data is messier than disclosed), **integration breaks** (an upstream system changes its API), **internal resistance hardens** (a key stakeholder refuses to adopt and undermines), **regulatory surprise** (a ZATCA requirement misunderstood), or **commercial dispute** (an invoice issue, a side-letter ambiguity, an expected discount).

Each has a defined recovery path. Sponsor disengagement triggers an executive-to-executive call between our leadership and theirs. Data import stalls activate the data-team escalation queue with explicit hours allocated. Integration breaks activate the integration squad. Internal resistance triggers an additional workshop facilitated by the CSM specifically with the resistor's team. Regulatory surprise pulls in the compliance squad. Commercial dispute routes to deal desk.

The CSM is not solo. The failure modes are predictable, and the recovery resources are pre-staged.

## 8. Tooling, Cadence, and Continuous Improvement

The CSM toolkit includes the CRM (single source of truth for relationship status), the platform's customer-environment view (technical health), the health-score dashboard (six-dimension view), the meeting prep template (standardized so every customer call has the same starting structure), and the post-meeting note template (logged in CRM within 24 hours, always).

The CSM team meets weekly to review at-risk customers, share playbook learnings, and surface product feedback. Each quarter, the team reviews the 90-day journey itself: which milestones predicted success, which signals predicted failure, which tooling gaps slowed CSMs down. Improvements feed into the next quarter's playbook.

### Use Cases

**Use Case 1 — Mid-size workshop, smooth onboarding.** Strong champion, clean data, integrations land Day 22, ZATCA live Day 35, first business review on Day 89 produces a SAR 40k expansion to add the parts module. Reference candidate.

**Use Case 2 — Multi-location dealership, complex.** Three locations, three sponsors, two of whom disagree about workflow standardization. CSM runs separate kickoffs per location, then a joint sponsor session at Day 45 to align. Business review on Day 90 confirms phase-2 expansion to the fleet module.

**Use Case 3 — At-risk customer recovery.** Sponsor disengages at Day 40. Health score drops 20 points in two weeks. Executive-to-executive call at Day 50 surfaces an unmet expectation about onboarding speed. Recovery plan adjusts timeline, customer stays, business review at Day 90 is candid about the recovery and re-baselines expectations.

## Related Topics

- 01 Day in Life of Purchase Agent
- 06 ZATCA Audit Journey
- 08 Disputed Charge Journey
- Customer Success playbooks

## Sources

- Internal CS retrospectives (last 24 customers)
- Customer 90-day NPS surveys
- Industry benchmarks for SaaS CS
- CSM 1:1 coaching archives

## Audiences

- Customer Success Managers
- CS Operations and Leadership
- Account Executives (handoff partners)
- Product (CS-driven feedback)
