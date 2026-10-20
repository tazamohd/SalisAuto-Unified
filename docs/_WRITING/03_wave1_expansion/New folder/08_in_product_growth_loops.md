# In-Product Growth Loops — Activation, Virality, Retention, and Referral

## Executive Summary

Growth loops compound where funnels burn out. The SalisAuto product is instrumented with four families of growth loops — activation loops that pull a signed customer to first value within 14 days, virality loops that propagate the product through teammate invites and shared artefacts, retention loops that pull users back to engaged behaviour, and referral loops that turn satisfied customers into a source of qualified new logos. This document specifies the loops in operating detail: the loop architecture, the instrumentation in Amplitude and Snowflake, the trigger mechanics, the experimental discipline that governs loop optimisation, the tie-ins to the loyalty programme and Academy, and the KPIs the Director of Product Growth uses to manage the system against a 28% growth-contribution-to-net-new-ARR target.

## Table of Contents

1. The Strategic Role of Growth Loops
2. The Loop Inventory
3. Activation Loops
4. Virality Loops
5. Retention Loops
6. Referral Loops
7. Instrumentation and Experimentation
8. KPIs and the Growth Operating Cadence
9. Practical Use Cases
10. Related Topics, Sources, and Audiences

## 1. The Strategic Role of Growth Loops

The difference between a funnel and a loop is that a funnel converts a finite top-of-funnel into a smaller output; a loop's output is its own input. Loops compound.

### 1.1 The Three Strategic Mandates

**Mandate 1 — Reduce dependence on paid acquisition.** Every customer acquired through an organic loop reduces blended CAC. Our paid CAC is SAR 28,500 per logo; loop-acquired logos cost approximately SAR 3,400 in attributed engineering and program cost.

**Mandate 2 — Make the product self-improving.** Each user action that creates downstream value (an invited teammate, a shared report, a customer-facing portal sent) makes the product more valuable for both the inviter and the invitee. Growth loops are product features as much as marketing features.

**Mandate 3 — Compound retention.** Many of the same mechanics that drive new acquisition also drive retention of existing users — the multi-user account that exists because of an invite loop is also a stickier account.

### 1.2 The Growth Contribution Target

In FY26, the target is 28% of net-new ARR sourced from product-led growth loops. Decomposed:

| Loop Family | FY26 Net-New ARR Contribution |
|---|---|
| Activation (deepening existing accounts) | 9% |
| Virality (teammate invites becoming new users in same account) | 6% |
| Retention (reactivation of dormant cohorts) | 4% |
| Referral (customer-driven new logos) | 9% |
| **Total PLG contribution** | **28%** |

### 1.3 The PLG Org

The Product Growth team comprises a Director, 2 PMs, 2 engineers, 1 designer, 1 data analyst, and 1 lifecycle marketer. Total: 8 FTEs. The team is dual-reporting to the CPO and the CMO with operational independence.

## 2. The Loop Inventory

The product carries 14 loops, 3–4 per family, instrumented end-to-end.

### 2.1 The Inventory

| Loop ID | Family | Trigger | Output |
|---|---|---|---|
| ACT-01 | Activation | First login | First job card created |
| ACT-02 | Activation | First job card | First invoice issued |
| ACT-03 | Activation | First invoice | First customer-facing receipt |
| ACT-04 | Activation | First receipt sent | First customer reply |
| VIR-01 | Virality | Owner sets up branch | Branch manager invited |
| VIR-02 | Virality | Branch manager active | Technicians invited |
| VIR-03 | Virality | Service advisor in product | Walk-in kiosk activated |
| VIR-04 | Virality | Customer receives receipt | Customer portal account created |
| RET-01 | Retention | 5-day inactivity | Re-engagement sequence |
| RET-02 | Retention | Quarterly reporting period | "Your quarter in review" email |
| RET-03 | Retention | Module attach available | In-product activation prompt |
| REF-01 | Referral | NPS 9+ score | Referral CTA |
| REF-02 | Referral | Loyalty tier progression | Referral-rewards sweetener |
| REF-03 | Referral | Annual customer event | Bring-a-peer programme |

### 2.2 Loop Mapping to Customer Lifecycle

```
Day 0 -- Sign  -- Onboard -- Activate -- Adopt -- Expand -- Renew -- Advocate
   |              |          |           |        |          |        |
   |              |          ACT loops   VIR      ACT/RET   RET     REF
   |              |                      loops    loops      loops   loops
   v              v
 Sales         Onboard
```

Each lifecycle stage has loops calibrated to that stage's intent.

## 3. Activation Loops

Activation loops solve the problem that a signed customer is not yet a successful customer. Until they reach first value, ARR is at risk.

### 3.1 The Activation Definition

"Activated" is operationally defined as: the customer has created at least 10 job cards, issued at least 8 invoices, and received at least one customer payment through SalisAuto, all within 14 days of signing.

Activation rate baseline: 67% within 14 days. Target: 82%.

### 3.2 ACT-01 — First Login to First Job Card

The Owner who signs typically isn't the first user in product. The Owner provisions a Service Advisor; the Service Advisor logs in and is greeted with a contextual walkthrough that culminates in creating their first real job card.

The loop closes when the first job card is created. Median time: 7 minutes from first login. Conversion: 78% within first session.

### 3.3 ACT-02 — Job Card to Invoice

A job card without an invoice is incomplete value. The product surfaces a "convert to invoice" CTA at the right workflow moments — when parts are added, when labour hours are logged, when the job is marked complete. Conversion: 83% of job cards become invoices within 48 hours.

### 3.4 ACT-03 — Invoice to Customer Receipt

The customer-facing receipt is the moment SalisAuto becomes visible to the customer's customer. The product prompts for receipt issuance with a one-tap action. Receipt conversion: 91% of invoices result in a receipt.

### 3.5 ACT-04 — Receipt to Customer Reply

If the receipt was sent via WhatsApp or SMS, the customer can reply (acknowledgment, photo, feedback). Replies feed the customer-relations module and drive future loyalty.

### 3.6 The Activation Dashboard

The Director of Product Growth tracks activation funnel daily. Each step has owner, target, and current. Drops trigger investigation within 24 hours.

```
Sign-up
   |
   v  78%
First job card
   |
   v  83%
Invoice issued
   |
   v  91%
Receipt sent
   |
   v  64%
Customer reply / engagement
   |
   v
Activated customer
```

Multiplicatively: 78% * 83% * 91% * 64% = 38% reach all-four. The 82% activation target requires only first three steps + 10 job cards.

## 4. Virality Loops

Virality is when a user's action creates a new user without explicit acquisition effort.

### 4.1 The Branch Manager Invite Loop (VIR-01)

When the Owner sets up a new branch in product, the branch creation flow includes "invite the Branch Manager" as a default action. The invited Branch Manager receives an email + SMS with login credentials.

K-factor: 0.84 (each Owner-set-up branch produces 0.84 active Branch Manager users on average).

### 4.2 The Technician Invite Loop (VIR-02)

A Branch Manager who logs in is prompted within the first session to invite technicians. The Branch Manager template loads role permissions and bulk-invites the team. K-factor: 6.2 (each Branch Manager produces 6.2 technician users on average).

### 4.3 The Walk-In Kiosk Loop (VIR-03)

The walk-in kiosk is a tablet-based interface for the dealership lobby. When a Service Advisor sets up the kiosk, the kiosk is auto-provisioned as a kiosk-mode user. Each kiosk represents a new "user" — though not a billable seat, the kiosk creates customer-facing brand impressions. K-factor: 1.3 per branch.

### 4.4 The Customer Portal Loop (VIR-04)

Customers who receive a SalisAuto receipt can opt in to a customer portal — view repair history, schedule appointments, see warranty status. Customer portal accounts are free for the dealership and create a customer-side brand impression of SalisAuto.

This is the loop that creates indirect referrals — when a customer of one garage moves to another and asks "do you have SalisAuto?"

K-factor: 0.18 per receipt (most receipts don't lead to portal accounts, but the small percentage that do creates compounding value).

### 4.5 Virality Math

The compound product of K-factors for the four virality loops is the system-level virality coefficient. We track this aggregate weekly. Current: 1.04 (just above 1.0, meaning the user base grows organically within accounts). Target: 1.18.

## 5. Retention Loops

Retention loops pull users who are at risk of disengaging back to active use.

### 5.1 RET-01 — Inactivity Re-Engagement

After 5 days of user inactivity, the lifecycle marketer triggers a re-engagement sequence: email + in-product banner the next time the user logs in. The sequence is personalised to the user's role and last activity.

Reactivation rate: 41% within 7 days of trigger.

### 5.2 RET-02 — Quarterly Review Email

At each quarter-end, every customer receives a "your quarter in review" email summarising their business performance: job cards completed, revenue invoiced, top technicians, year-over-year comparison.

Open rate: 64%; click-through to product: 38%. The email functions as both retention and as a wedge for expansion conversations (the CSM uses it as an excuse to call).

### 5.3 RET-03 — Module Attach Activation

When a customer becomes eligible for a module attach (per the expansion catalogue), an in-product activation prompt surfaces. Click-throughs initiate the 14-day trial.

Module-trial conversion: 38% across all modules; 61% for trials initiated after CSM nudge.

### 5.4 The Reactivation Cohort

A monthly cohort analysis identifies customers who were active 6 months ago but are now inactive (defined as <5 logins in last 30 days). The cohort is targeted with a "what changed?" campaign — emails, calls, sometimes a Loom from the CSM. Reactivation rate: 22%; the remaining are flagged for churn risk.

## 6. Referral Loops

Referral loops convert customer satisfaction into new logos.

### 6.1 REF-01 — NPS-Triggered Referral

When a customer scores NPS 9 or 10, the in-product NPS dialog follows up with: "Glad to hear it. Anyone in your network you'd recommend SalisAuto to?" The customer can enter a name + contact and trigger a follow-up.

Promoter referral rate: 11% of 9+ scorers refer at least one peer. Of those referrals, 28% become qualified leads, and 22% of qualified leads become customers.

Net: roughly 0.7% of NPS responses become customers via this loop. Small but compounding.

### 6.2 REF-02 — Loyalty Tier Referral Sweetener

When a customer is one step from a loyalty tier promotion (e.g., Silver-to-Gold needs 2 more "engagement points"), the system surfaces a referral as a path to the missing points. Each successful referral earns 1,500 loyalty points and a SAR 1,000 service credit.

Referrals from tier-promotion-eligible customers: 4.2x the baseline rate.

### 6.3 REF-03 — SalisAuto Connect Bring-a-Peer

The annual SalisAuto Connect conference includes a "bring a peer" benefit: each customer attendee may bring one non-customer peer to a half-day track for free. The non-customer track is part education, part product showcase. Conversion of attended peers to customers: 18% within 12 months.

### 6.4 The Referral Economics

Referred customers are exceptional. They sign 31 days faster than cold leads, convert at 3.4x the rate, and have year-1 churn 60% lower. Their CAC is approximately one-eighth of paid CAC. Every internal investment in referral loop sophistication has ROI'd within two quarters.

## 7. Instrumentation and Experimentation

Loops cannot be managed if they cannot be measured. Instrumentation is foundational.

### 7.1 The Event Schema

The product emits ~340 events to Amplitude. Each event carries: user ID, account ID, role, timestamp, session ID, source, downstream attribution context. Events are mirrored to Snowflake for long-term analysis.

### 7.2 The Loop Diagrams in Amplitude

Each loop has a dedicated Amplitude dashboard:

- Loop entry rate (per cohort)
- Step-by-step conversion
- Time between steps
- Loop output rate (the K-factor or activation rate)
- Loop attribution to downstream ARR

### 7.3 The Experimentation Discipline

Every loop change is A/B tested when traffic permits. The Growth team runs 14–18 experiments per quarter. Each experiment has:

- Hypothesis (one sentence)
- Primary metric (one)
- Guardrail metrics (typically 3)
- Minimum detectable effect (MDE)
- Required sample size and duration
- Pre-registered decision rule

### 7.4 The Statistical Discipline

All experiments are powered for 80% power at 5% significance. We use sequential testing for fast-moving experiments and report Bayesian credible intervals alongside p-values. The Director of Product Growth signs off on every experiment readout.

### 7.5 Experiment Examples

| Experiment | Hypothesis | Result |
|---|---|---|
| First-login walkthrough variant | New flow lifts ACT-01 by 8% | Lift 11%, shipped |
| Receipt CTA wording | "Send receipt" vs "Send receipt now" | No diff, default kept |
| Quarterly email send day | Sunday vs Tuesday | Tuesday +14% open, shipped |
| Loyalty referral sweetener | Show as nudge vs as banner | Nudge +22% conversions, shipped |

### 7.6 Negative Results Discipline

We publish negative results internally. Loops that don't lift get retired or reworked. The Director maintains an "experiments retrospective" document with every experiment from the past 24 months.

## 8. KPIs and the Growth Operating Cadence

### 8.1 The KPI Tree

| KPI | Owner | Cadence | Target |
|---|---|---|---|
| PLG-contributed % of net-new ARR | Director Product Growth | Monthly | 28% |
| Activation rate (within 14 days) | PM Activation | Weekly | 82% |
| System virality coefficient | PM Virality | Weekly | 1.18 |
| Reactivation rate from RET-01 | Lifecycle Marketer | Weekly | 45% |
| NPS-referral conversion to customer | PM Referral | Monthly | 0.9% of responses |
| Time to activation (median) | PM Activation | Monthly | 6 days |
| Experiments shipped per quarter | Director | Quarterly | 14+ |
| Win rate (referred leads) | Sales | Quarterly | 60%+ |
| Loyalty-attributed referrals | PM Referral | Monthly | 28% of all referrals |
| K-factor by loop (4 reported) | PMs | Weekly | Per loop targets |

### 8.2 The Weekly Growth Standup

A 30-minute Monday standup covers: last week's experiments shipped, this week's experiments to launch, anomalies in loop dashboards, blockers. Attended by Director, PMs, eng leads, data analyst.

### 8.3 The Monthly Growth Review

A 90-minute monthly review with the CPO, CMO, and CRO covers loop performance, ARR contribution, and roadmap. Decisions are made on resource allocation and roadmap shifts.

### 8.4 The Quarterly Loop Audit

Once a quarter, every loop is audited end-to-end. Instrumentation is verified, metrics are validated against Snowflake, and the loop owner presents performance and proposed changes.

## 9. Practical Use Cases

### Use Case 1 — Lifting Activation by 11%

The PM Activation hypothesises that the first-login walkthrough is too long. A new variant cuts the walkthrough from 7 steps to 4 and surfaces the "create your first job card" CTA at step 3. A two-week experiment with 580 new-signing customers runs.

Result: 14-day activation rate lifts from 67% to 75% (an 11.2% relative lift). The variant ships. Implication for ARR: an additional ~310 activated customers over 12 months, each carrying ~SAR 14,000 ARR in first-year value, for ~SAR 4.3M ARR uplift attributable to a 3-week PM project.

### Use Case 2 — Compounding Virality Through Technician Invites

A junior PM notices that Branch Managers only invite 4.2 technicians on average, even though most branches have 8+ technicians on staff. Hypothesis: the invite flow asks one-at-a-time when a bulk paste-list flow would be faster. The bulk-paste variant is built and tested.

Result: average invited technicians rises from 4.2 to 6.9 (a 64% lift in K-factor for VIR-02). Cascading effect: technicians active → walk-in kiosks set up → customer portal accounts → eventual loop closure.

### Use Case 3 — NPS Promoter Referral Loop

A customer scores NPS 10. The in-product follow-up dialog appears: "Glad to hear it. Anyone you'd recommend?" The customer enters two names. Both peers receive an introduction email from SalisAuto, referencing the referrer. One peer responds within a week and books a demo; the second responds at month four. The first peer becomes a customer at SAR 38,000 ARR; the second eventually signs at SAR 54,000 ARR. Total from one NPS response: SAR 92,000 of net-new ARR with near-zero CAC.

The referring customer earns 3,000 loyalty points (1,500 per closed referral) and SAR 2,000 service credit. Their loyalty tier moves from Silver to Gold within 60 days.

## 10. Related Topics, Sources, and Audiences

### 10.1 Related Topics

- `theme_05_customer_lifecycle/06_expansion_revenue_motion.md`
- `theme_05_customer_lifecycle/07_partner_driven_growth.md`
- `theme_05_customer_lifecycle/09_segment_of_one_personalization.md`
- `theme_04_product_strategy/03_product_led_growth_principles.md`
- `theme_04_product_strategy/05_event_instrumentation.md`

### 10.2 Sources

- Reforge "Growth Loops" framework
- Andrew Chen "The Cold Start Problem" — loop taxonomy inspiration
- Amplitude Product Analytics documentation
- Internal Growth Charter, Q4 2025 revision

### 10.3 Audiences

- Director of Product Growth
- CPO and Product Leadership
- CMO and Lifecycle Marketing
- VP Customer Success (overlap with retention loops)
- Engineering Leadership (instrumentation)

### 10.4 SalisAuto Specifics Referenced

- CSAT baseline 4.6 / NPS +62 (referral loop triggers)
- Loyalty programme Bronze→Platinum (REF-02 sweetener)
- 24-role permission model (VIR-02 K-factor varies by role)
- Customer portal as customer-facing growth surface
- SalisAuto Connect annual conference (REF-03 bring-a-peer)
- Arabic/English bilingual UX (loops must work in both)
