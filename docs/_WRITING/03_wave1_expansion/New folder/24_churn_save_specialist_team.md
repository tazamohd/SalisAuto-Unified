# Churn Save Specialist Team

## Executive Summary

When a customer signals churn — formally with a cancellation notice, informally with declining usage, or commercially with a non-renewal — the response window is narrow and the stakes are concentrated. The customer success manager is often the wrong person to handle the save: they own the prior relationship that has reached this point, and their bias is to defend the work that led here. A dedicated churn-save specialist team is a focused unit with one job: turn churning accounts back into retained accounts at a measurable rate. This document defines the team's design at SalisAuto: roles, compensation, tools, the save playbook, the triage process for incoming at-risk signals, the boundary against CS and Sales, and the KPIs that govern team performance.

## Table of Contents

1. Why a Dedicated Save Team
2. Team Design and Roles
3. Save Playbook
4. Triage and Routing
5. Tools and Authority
6. Compensation Model
7. KPIs and Reporting
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why a Dedicated Save Team

Customer success teams are organised to maintain healthy relationships at scale. Sales teams are organised to win new business. Neither is structured to do save work well:

**1. CS bias.** A CSM who has worked an account for two years has emotional attachment, established narratives ("this customer is just difficult"), and limited objective distance. The save conversation often requires acknowledging that the prior experience failed; the original CSM is rarely the right messenger.

**2. Sales bandwidth.** Sales is incentivised toward new logos and expansion. A save consumes 10-20 hours per account against an uncertain commercial reward. Without separate quota structure, sales discounts and walks away.

**3. Save is a skill, not a task.** The conversation patterns, commercial creativity, and stakeholder management that produce saves are different from the patterns that produce sales or success. Specialisation produces higher save rates because the team is doing the same difficult work repeatedly.

A dedicated team consolidates the work, builds the specialised capability, and produces a measurable save rate that becomes a leading indicator of revenue protection.

## 2. Team Design and Roles

The team is small: a manager and 3-5 specialists, depending on portfolio churn volume. Reporting line is to the Head of Customer Success or the CRO, with strong dotted line to the Commercial Operations function.

| Role | Headcount | Primary responsibility |
|---|---|---|
| Save Team Lead | 1 | Triage, escalation, deal approval within authority, team coaching |
| Save Specialist (senior) | 1-2 | Strategic and key tier accounts; complex commercial restructures |
| Save Specialist | 2-3 | Managed tier accounts; high-volume motion |
| Save Operations Analyst | 0.5 (shared) | Data, reporting, playbook documentation, post-save analysis |

The specialists are senior individual contributors with cross-functional experience: typically sales-with-CS or CS-with-commercial experience. The role attracts people who like difficult conversations and clear scorecards.

### 2.1 Boundary with CS and Sales

| Activity | Owner |
|---|---|
| Healthy account success motion | CS |
| Expansion opportunities in healthy accounts | Sales |
| Account in at-risk status (declining usage, declining NPS, executive change) | CS with save team consultation |
| Account in churn signal status (formal notice or hard negative trigger) | Save team takes lead; CS supports |
| Negotiated retention deal | Save team owns; Sales signs commercial paper |
| Account post-save | Returned to CS with retention plan |

The handover from CS to save team is structured: a written brief, a joint call with the customer to introduce the new contact, and a 60-day shadow period where the CS remains visible.

## 3. Save Playbook

The playbook is a sequence of moves the specialist runs through, adapted to the specific account.

### 3.1 Phase 1 — Listen (first 5 working days)

The first action is always a structured listening conversation with the customer. The specialist comes without a counteroffer; the goal is to understand the actual reason for churn, which is often different from the stated reason.

| Listen for | Typical real driver | Save lever |
|---|---|---|
| "Too expensive" | Value delivered fell below expectation | Re-prove value with concrete data |
| "Found a better solution" | Specific feature gap or service moment | Commit to closing the gap with timeline |
| "Strategic shift" | Internal champion left or budget reallocated | Reposition for the new context |
| "Service quality" | Repeated operational frustrations | Operational commitment + executive attention |
| "We're going to do it ourselves" | Often anchored in a single internal hero | Demonstrate sustained capability vs hero risk |

### 3.2 Phase 2 — Reposition (days 5-12)

The specialist constructs a tailored proposal based on what they heard. The proposal mixes commercial levers, product commitments, and relationship commitments.

| Lever | Typical magnitude | When used |
|---|---|---|
| Pricing concession | Up to 15% within specialist authority; up to 25% with Team Lead approval; deeper with CRO approval | When economic objection is real |
| Term restructure | Multi-year for discount; annual to monthly for flexibility | When commitment-fit is the issue |
| Scope adjustment | Reduce scope; convert to lower tier | When value-delivered exceeds value-needed |
| Service-level commitment | Named CS, executive sponsor uplift, response-time SLA | When service quality drove the signal |
| Product commitment | Specific feature on roadmap with named date | When capability gap was identified |
| Relationship change | New CSM, named technical contact | When personal fit was the issue |

The proposal is documented; the rationale is recorded; the commercial terms enter the CRM as a save offer with audit trail.

### 3.3 Phase 3 — Close or Lose (days 12-25)

The customer accepts, negotiates further, or confirms departure. The specialist holds the close conversation, completes the commercial papers, and either books the save or executes a clean wind-down.

A "good loss" is documented as carefully as a save: what went wrong, what was attempted, what the customer's final reason was. Lost-account interviews are a primary input to product and CS roadmaps.

## 4. Triage and Routing

```
+----------------------------------------------------------+
|              CHURN SIGNAL TRIAGE FUNNEL                  |
+----------------------------------------------------------+
| Source: predictive churn model (file 04)                 |
|         CS health-score downgrades                       |
|         NPS drops to detractor                           |
|         Executive change at customer                     |
|         Formal cancellation notice                       |
|         Non-payment exceeding 60 days                    |
|         Competitor displacement signal                   |
|         |                                                |
|         v                                                |
| Save Operations Analyst: daily triage                    |
|         |                                                |
|         v                                                |
| Classification:                                          |
|  - At-risk (CS leads, save consults)                     |
|  - Save eligible (save team leads)                       |
|  - Wind-down (clean exit, no save attempt)               |
|         |                                                |
|         v                                                |
| Assignment: tier-matched specialist                      |
|         |                                                |
|         v                                                |
| 25-day playbook clock starts                             |
+----------------------------------------------------------+
```

Not every churning account is eligible for save effort. Some are wind-downs: customers who have shifted entirely out of the segment SalisAuto serves, where save effort would only delay an inevitable exit. The triage logic protects specialist capacity for accounts where save is plausible.

## 5. Tools and Authority

The team needs specific tooling and clear authority to move fast.

| Tool | Purpose |
|---|---|
| Save desk in CRM | Custom workflow with stages and save-specific fields |
| Save authority matrix | Documented commercial authority by tier and lever |
| Reference library | Anonymised past saves searchable by industry, churn driver, lever used |
| Calendar reservation | Specialists' calendars hold 4 hours/day for save conversations |
| Direct access to executive sponsors | Save team can request sponsor engagement same-day |
| Direct access to product team | Save team can validate roadmap commitments with named PM |

The authority matrix is the most important element. A specialist who has to escalate every commercial concession loses the saving moment. Authority is right-sized to tier:

| Lever | Specialist | Team Lead | CRO |
|---|---|---|---|
| Discount up to 10% | Yes | Yes | Yes |
| Discount 10-20% | No | Yes | Yes |
| Discount 20%+ | No | No | Yes |
| Multi-year restructure | Yes | Yes | Yes |
| Scope reduction | Yes | Yes | Yes |
| Named SLA commitments | No | Yes | Yes |
| Product roadmap commitments | No | No | Yes (with VP Product) |

## 6. Compensation Model

The compensation model balances activity (engaged saves) and outcome (save rate and retained ARR).

| Component | Weight | Notes |
|---|---|---|
| Base salary | Competitive market; senior IC level |
| Variable on save rate | 40% of variable; quarterly | Save rate = saved accounts / eligible save-stage accounts |
| Variable on retained ARR | 40% of variable; quarterly | Retained ARR with year-over-year comparison logic |
| Variable on quality | 20% of variable; biannual | Customer NPS post-save; clean documentation; loss-interview completion |

Quality matters. A specialist who saves 70% of accounts but burns customer goodwill by over-promising leaves a worse downstream problem. The quality lever is reviewed by the Save Team Lead and the Customer Marketing Manager (since the saved customer remains in the customer marketing programme).

## 7. KPIs and Reporting

Team-level KPIs:

| KPI | Target |
|---|---|
| Save rate (% of eligible save-stage accounts retained) | >= 35% |
| Retained ARR (quarterly) | >= SAR 2.5m |
| Average save cycle time | <= 22 days |
| Customer NPS 90 days post-save | >= 40 |
| Re-churn rate (saved accounts churning within 12 months) | <= 15% |
| Specialist utilisation | 75-85% (overload signals scaling need) |

Reporting cadence:
- Daily: triage queue health, in-flight saves.
- Weekly: team standup, save-loss reviews.
- Monthly: CRO report — saved ARR, save rate, top drivers.
- Quarterly: portfolio review including loss patterns for product/CS feedback.

The re-churn rate is the most important quality measure. A specialist who saves a customer with a 30% discount and a roadmap commitment they cannot deliver is not saving; they are deferring. The 12-month re-churn rate exposes this and is the team's most-watched leading indicator of programme health.

## 8. Practical Use Cases

### Use Case 1: Discount-driven save with scope adjustment
A managed-tier account gives notice citing cost. The specialist listens and learns the real driver: usage has dropped because the customer downsized their fleet by 30%. The proposal restructures the contract to match the new fleet size with a 12% lower commit, preserving most of the ARR while removing the customer's pain. The account renews at the new structure for two years. Saved ARR: SAR 480,000 against a structure that captures the actual usage reality.

### Use Case 2: Product-commitment save
A strategic-tier account gives notice citing a missing feature that has been on the roadmap "for a while." The specialist engages the Product VP, secures a named launch date for the feature, and structures a 30-day extension to bridge to launch. The customer accepts, the feature ships on time, and the customer becomes a launch reference. Saved ARR: SAR 3.2m. The product team's accountability to the commitment changes their roadmap prioritisation discipline.

### Use Case 3: Clean wind-down
A key-tier account gives notice because they are exiting the segment SalisAuto serves (selling the business unit that uses fleet services). The specialist evaluates and classifies as wind-down — no save effort. Instead, the work is a thank-you process, documentation handover, reference request for the post-deal use case, and warm introduction to a partner who serves the buying entity. The customer leaves as an advocate, not a churned account; no specialist capacity is wasted on an impossible save.

## 9. Related Topics

- **theme_05 / 04_predictive_churn_modeling.md** — Model that surfaces save-eligible signals early.
- **theme_05 / 21_account_planning_methodology.md** — Account plans that should prevent saves becoming necessary.
- **theme_05 / 23_executive_sponsor_program.md** — Sponsors who reinforce strategic saves.
- **theme_05 / 03_customer_success_automation.md** — Automation that catches at-risk signals upstream.
- **theme_17 / 05_executive_team_design.md** — CRO escalation authority within executive structure.

## 10. Sources

- "Customer Success" (Mehta, Steinman, Murphy) — at-risk and save patterns.
- Gainsight Pulse retention research 2024-2025.
- Bain customer loyalty and churn studies.
- Internal save case retrospectives 2024-2025.
- TSIA benchmarks on save rate distributions.

## 11. Audiences

- Save team lead and specialists.
- Head of CS and CRO.
- Customer success managers handing over at-risk accounts.
- Sales operations and finance partners.
- Product team accountable for roadmap commitments used as save levers.
- Board for retention narrative.
