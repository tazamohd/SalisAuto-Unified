# AI Steering Committee

## Executive Summary

AI at SalisAuto is not a single project; it is a portfolio of seven production features, four external vendors, a platform team, an evaluation harness, an incident process, a disclosure policy, a budget that has grown 3x in two years, and a public reputation that depends on it not embarrassing the company. Without a governance body that can make tradeoff decisions across all of this, the organisation defaults to the loudest internal voice or the most recent customer complaint. The AI Steering Committee is the body chartered to govern the AI portfolio: setting principles, allocating investment, approving high-risk launches, reviewing incidents, and adjudicating disputes between feature owners. This document specifies the committee's composition, cadence, decision authority, agenda template, escalation paths, and the boundaries between what it owns and what it delegates.

## Table of Contents

1. Why a Steering Committee, Not Ad-Hoc Governance
2. Composition and Roles
3. Decision Authority and Boundaries
4. Cadence and Meeting Mechanics
5. Standing Agenda Template
6. Escalation Paths and Disputes
7. Annual Charter Review
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why a Steering Committee, Not Ad-Hoc Governance

Before the committee existed, AI decisions were made in three ways: the CTO decided unilaterally on platform questions, individual product squads decided on their own features, and a quarterly all-hands debate handled cross-cutting issues. The result was three observable failure patterns:

**1. Conflicting policies across features.** The chatbot squad chose one vendor; the staff assistant squad chose another. The two squads never reconciled disclosure language. Customers met inconsistent voices.

**2. Delayed risk decisions.** The damage assessor team identified a bias risk early in development but had no body authorised to gate the launch. The launch shipped; the bias surfaced; an incident followed.

**3. Investment fragmentation.** Three squads each built their own evaluation tooling. None reached the quality of a single shared harness. AI engineering capacity was burned on duplicate work.

A steering committee solves all three by being the single body that sees the portfolio, decides what to invest in, sets policy that all squads follow, and gates launches against risk thresholds.

## 2. Composition and Roles

The committee is small by design — six members plus rotating invitees. Smaller bodies make decisions; larger ones make summaries.

| Role | Member | Why on the committee |
|---|---|---|
| Chair | CTO | Highest internal authority on technical strategy; final call on platform questions |
| AI Engineering Lead | Head of AI/ML platform | Owns the harness, the model stack, the on-call rotation |
| Head of Product | Product leader | Represents product squad interests; owns feature roadmaps |
| Data Protection Officer | DPO | Owns PDPL conformance; brings disclosure and data flow concerns |
| Chief Risk Officer | CRO | Brings operational risk, incident exposure, regulatory framing |
| Customer / GTM Voice | Head of Customer Success or VP Sales | Represents customer experience and revenue impact |

Rotating invitees join when relevant:
- CFO for any decision with > SAR 500k annualised impact.
- Marketing lead for any decision touching brand voice or public disclosure.
- Legal for any contractual or new-regulatory decision.
- Workshop operations for any decision touching diagnostic features.
- Affected feature owner for any feature-specific decision.

The committee secretariat is the AI Engineering Lead's chief of staff or equivalent. The secretariat publishes agendas 5 working days ahead, records decisions, tracks action items, and maintains the policy ledger.

## 3. Decision Authority and Boundaries

The committee has clear authority on certain decisions. For other decisions it advises but does not decide. The boundary matters; without it the committee becomes a bottleneck.

| Decision | Authority | Why |
|---|---|---|
| AI principles and policy (disclosure, data, escalation defaults) | Decides | Cross-cutting, needs single owner |
| Vendor selection and replacement | Decides | Material risk and spend |
| Feature launch from beta to GA | Decides | Risk threshold authority |
| Tier reclassification (disclosure tier) | Decides | Policy alignment |
| Incident review (P0/P1) and pattern adjudication | Decides | Cross-portfolio learning |
| Quarterly investment allocation across features | Recommends to CEO | Within annual budget, executive call |
| Feature roadmap within an approved tier | Advises Product | Product owns sequence and prioritisation |
| Hiring within approved platform headcount | Advises CTO | Manager authority preserved |
| Pricing of AI-enabled offerings | Recommends to Pricing Council | Pricing is its own governance |
| Public messaging about AI capabilities | Advises Marketing + Legal | Brand owns voice |
| Regulator engagement | Advises DPO + Legal | Compliance owns external interface |

A decision in the "decides" column is final unless escalated to the CEO. An "advises" decision is recommended in writing; the deciding party owns whether to accept.

## 4. Cadence and Meeting Mechanics

```
+----------------------------------------------------------+
|                AI STEERING COMMITTEE CADENCE             |
+----------------------------------------------------------+
| Biweekly: 90-min standing meeting (Thu mornings)         |
| Monthly: portfolio review (combined with one biweekly)   |
| Quarterly: investment and roadmap reset                  |
| Annual: charter review, principles refresh, member       |
|         rotation                                         |
| Ad-hoc: P0/P1 incident review within 5 working days,     |
|         high-risk launch gate within 3 working days      |
+----------------------------------------------------------+
```

The biweekly is the operating heartbeat. 90 minutes is enforced; a meeting that runs over signals a poorly framed agenda. Decisions not made in the meeting move to async resolution within 5 working days; a decision that cannot be reached in 5 days is escalated.

### 4.1 Pre-reads and Decision Memos

No item is discussed without a pre-read. A decision memo follows a fixed structure:

1. **Question** (one sentence).
2. **Recommendation** (one sentence).
3. **Context** (max one paragraph).
4. **Options considered** (table: option, pros, cons, cost).
5. **Risk and reversibility** (one paragraph).
6. **Decision requested** (specific authority and timing).

The memo is 1-2 pages. A memo that needs more is not yet ready. The discipline of the format forces the proposer to think clearly before consuming committee time.

## 5. Standing Agenda Template

Every biweekly follows the same backbone with feature-specific items slotted in.

| Slot | Duration | Owner |
|---|---|---|
| Portfolio snapshot (KPIs from file 24) | 10 min | AI Engineering Lead |
| Open incidents and recent postmortems | 10 min | AI Engineering Lead |
| Vendor and risk review (any new flags) | 5 min | DPO + CRO |
| Decision items (1-3 per meeting) | 45 min | Item proposers |
| Quick read: roadmap and upcoming launches | 10 min | Head of Product |
| Open forum / parking lot | 10 min | Chair |

Decision items are pre-circulated. A meeting with no decision items is cancelled or shortened; the committee exists to decide, not to update.

### 5.1 Monthly portfolio review

Once a month the meeting is extended to a 2-hour portfolio review. The review walks each of the seven feature scorecards, the incident pattern across the portfolio, and the spend vs plan. Output is a one-page note circulated to the executive team.

### 5.2 Quarterly investment reset

Each quarter the committee proposes an investment allocation across the seven features for the next quarter. The proposal accounts for capacity, dependency, expected uplift, and risk burndown. The CEO reviews and approves within 10 working days. The approved allocation becomes the platform team's plan.

## 6. Escalation Paths and Disputes

When a feature owner disagrees with a committee decision, the path is:

1. Raise dissent in the meeting record (recorded by secretariat).
2. Request reconsideration with new evidence within 4 weeks.
3. If unresolved, escalate to the CEO with both positions documented.

The CEO either accepts the committee's call or overrides with reasons documented in the policy ledger. Overrides are tracked; a pattern of overrides triggers a charter review.

For cross-functional disputes (e.g., Marketing wants softer disclosure language than Legal allows), the committee acts as the forum and decides if the parties cannot agree. The dispute is closed with a written ruling that becomes precedent.

## 7. Annual Charter Review

The charter is reviewed annually with these explicit questions:

- Is the composition still right? Are the right roles represented?
- Are the decision authorities still right? What was over-delegated or under-delegated?
- Did the cadence work? How many decisions ran over the 5-day async limit?
- What policies became out of date and need refresh?
- Did the principles guide actual decisions, or were they ignored?
- Did the committee scale with the AI portfolio, or become a bottleneck?

The review produces a charter v(n+1). Member rotation happens here: typically one or two members rotate annually to bring fresh perspective while preserving institutional memory.

## 8. Practical Use Cases

### Use Case 1: Damage assessor GA launch gate
The damage assessor has been in closed beta for three months. The product owner requests GA launch. The decision memo proposes: launch to all customers, retain "request human review" path, run for 90 days with weekly committee review. The DPO raises a question about disclosure copy in the in-app flow; the AI Engineering Lead presents the eval harness pass rate and red-team findings. The committee approves GA with two conditions: copy change in the in-app surface, and a 30-day rollback decision review. The decision is logged with the conditions and the GA proceeds within two weeks.

### Use Case 2: Vendor concentration discussion
The vendor scorecard (file 22) shows that 78% of generation spend is concentrated on a single vendor. The CRO raises concentration risk. The committee discusses, hears the AI Engineering Lead's case that quality currently justifies concentration but a secondary should be production-ready by Q4. The committee directs the AI Engineering Lead to run the production-shadow trial of an alternative for two specific workloads and report back in 6 weeks. Decision logged.

### Use Case 3: Incident pattern review
Three P2 incidents in 60 days involve Arabic informal speech misinterpretation in the chatbot. The committee discusses whether this is a model issue, a data issue, or a guardrail issue. The AI Engineering Lead presents analysis. The committee approves a focused investment: 2 sprints of AI engineering capacity for Arabic-specific eval expansion and prompt tuning. The investment is reflected in the next quarterly allocation. The committee asks for a 60-day update.

## 9. Related Topics

- **theme_04 / 24_ai_kpi_dashboard.md** — Dashboard the committee consumes biweekly.
- **theme_04 / 21_ai_incident_response_playbook.md** — Incident process feeding the committee's incident reviews.
- **theme_04 / 23_ai_disclosure_to_customers.md** — Policy area the committee owns.
- **theme_17 / 05_executive_team_design.md** — Executive structures around the committee.
- **theme_14 / 02_hoshin_kanri_strategy_deployment.md** — Strategy frame within which the committee operates.

## 10. Sources

- IBM AI Ethics Board case study — committee design as published.
- Microsoft Responsible AI governance disclosures.
- NIST AI RMF Govern function — governance structure recommendations.
- ISO/IEC 38507:2022 — Governance implications of the use of AI by organisations.
- Practitioner reference: "Working in Public" (Eghbal) — open-source governance patterns adapted for internal AI portfolio.

## 11. Audiences

- Committee members and rotating invitees.
- AI engineering team and product owners reporting in.
- DPO, CRO, Legal, and Finance partners.
- CEO and board for portfolio context.
- Internal audit reviewing AI governance.
