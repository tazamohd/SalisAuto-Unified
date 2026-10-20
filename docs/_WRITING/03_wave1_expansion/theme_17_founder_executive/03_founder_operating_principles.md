# Founder Operating Principles — How SalisAuto Runs

**Document type:** Operating manual / founder discipline document
**Audience:** Founder, executive team, board, prospective senior hires, lead investors evaluating organisational maturity, M&A diligence teams
**Confidentiality tier:** I (Investor) baseline; F (Founder-only) for individual coaching notes
**Status:** Production reference — refreshed every six months
**Related topics:** `00_theme_overview.md`, `02_strategic_bets_and_decisions.md`, `_TOPIC_FULL/25_project_history_and_governance.md`

---

## Executive Summary

How a company makes decisions, communicates internally, and runs its board is one of the strongest signals an outside observer can collect about the durability of the company. Two startups with the same product, the same market, and the same revenue can have wildly different probability distributions over outcomes, and the variance is almost entirely explained by operating discipline. This document codifies SalisAuto's operating principles as of Q1 2026: the meeting rhythm (weekly leadership, monthly all-hands, quarterly board, semi-annual offsite), the communication channels (Slack-first, async-first, written-first), the decision-making model (RAPID-style with explicit accountable owner and named approver), the board-management discipline (the standing pre-read, the quarterly KPI scorecard, the annual strategic refresh), and the documentation expectations (every consequential decision in a Strategic Decision Record). The discipline has emerged through 30+ months of iteration and is the operating fingerprint of the company — the artefact a senior hire reads first when joining, and the artefact a Series-B investor reads to confirm that the company can absorb the capital being invested.

---

## Table of Contents

1. Why Operating Principles Matter to Investors and Boards
2. The Meeting Rhythm — Weekly, Monthly, Quarterly, Semi-Annual
3. Communication Channels — Slack-First, Async-First
4. The Decision-Making Model — Accountable, Responsible, Approver
5. Documentation Discipline — Strategic Decision Records and Memos
6. Board Management — The Standing Pre-Read and the KPI Scorecard
7. The Founder's Personal Operating System
8. Hiring Discipline and the Cultural Filter
9. Compensation Philosophy and Equity Discipline
10. The Cadence of Strategic Refresh
11. Related Topics
12. Sources
13. Audiences

---

## 1. Why Operating Principles Matter to Investors and Boards

A senior partner at a Tier-1 fund once said that they bet on companies whose internal operating rigor is one to two stages ahead of the company's external stage. A seed-stage company that operates with Series-A discipline raises Series A faster; a Series-A company that operates with Series-B discipline absorbs growth capital without breaking. The inverse is also true: a Series-A company whose internal operating model is still seed-stage chaos cannot absorb $20M of new capital without breaking, and the experienced investor sees this in the first hour of diligence.

SalisAuto's operating principles document exists to demonstrate that the internal rigor is one stage ahead of the external stage. At ~$1.2-$1.44M ARR and 200 customers, the company is solidly Series-A; the operating model is described below at a Series-B level, with the discipline of a company that already runs an annual board cycle, a quarterly KPI scorecard, an SDR archive, an async-first communications model, and a formal decision-making model.

The intended audience for this document is two-fold. First, the senior hire who is evaluating SalisAuto and wants to know what it will be like to work here — they read this document and decide whether the discipline matches their style. Second, the prospective investor who wants to know whether the founder is the kind of CEO who can absorb growth capital — they read this document and decide whether to fund the next round.

## 2. The Meeting Rhythm — Weekly, Monthly, Quarterly, Semi-Annual

SalisAuto's meeting rhythm has four cadences. Each cadence has a defined purpose, a defined attendee list, a defined agenda template, and a defined output.

**Weekly Leadership (Mondays, 60 minutes, in-person at HQ with remote dial-in for senior team members travelling).** Attendees: founder/CEO, CTO, COO/Head of Growth, head of customer success, head of finance/operations, head of sales. Agenda: (1) the previous week's leading indicators dashboard — new logos, churn signals, pipeline movement, uptime, customer-success-flagged risks; (2) the current week's commitments by function; (3) the unblocking discussion — what is each function blocked on; (4) the strategic question of the week (one open question that the leadership team needs to make progress on). Output: a one-page weekly minutes document distributed to the leadership team by EOD Monday.

**Monthly All-Hands (last Thursday of each month, 60-90 minutes, in-person at HQ with remote dial-in for branches and remote team).** Attendees: all 70 staff. Agenda: (1) CEO state-of-the-company update — north-star metrics, top wins, top risks; (2) one function deep-dive (rotating: engineering, product, sales, customer success, operations); (3) named-customer story; (4) Q&A. The all-hands is deliberately motivational without being saccharine; it includes honest updates on misses as well as wins. Output: the recorded all-hands video posted to the internal knowledge base.

**Quarterly Board (mid-quarter following the close of the previous quarter, 3-4 hours, in-person preferred).** Attendees: board members (founder + CTO + lead investor representative + independent director when added), with extended team for relevant sections (CFO for financial review, CTO for technology review). Agenda: (1) the quarterly KPI scorecard against plan; (2) the financial review (P&L, cash, runway, forecast); (3) the strategic-priorities review and refresh; (4) the risk register update; (5) the executive-team additions or changes; (6) one board-level strategic question for which the founder wants the board's counsel; (7) an executive session (board without management) of 15-20 minutes. Output: the board minutes, the updated KPI scorecard, and the action items with named owners and deadlines.

**Semi-Annual Strategic Offsite (March and September, two days, off-site).** Attendees: the leadership team (executive team only, 8-12 people), with an external facilitator for the strategic session. Agenda: (1) the five-year vision document review and refresh; (2) the strategic-bets-still-in-front review; (3) the organisational design review (who needs to be hired, who needs a new manager); (4) the cultural review (are we still the company we want to be); (5) a single big-bet workshop on the most important strategic question of the next 6-12 months. Output: a refreshed five-year vision document, an updated strategic-priorities one-pager, and a hiring plan.

The cadence is sacred. Cancellation of a weekly leadership for any reason except a force-majeure customer incident is forbidden. The quarterly board cadence has been hit every quarter since incorporation. The semi-annual offsite has been held since the founding year.

```
Annual operating calendar (illustrative)

Jan        Feb        Mar        Apr        May        Jun
Q1 Board   Monthly    Offsite    Monthly    Monthly    Q2 Board
Weekly x4  Weekly x4  Weekly x4  Weekly x4  Weekly x4  Weekly x4

Jul        Aug        Sep        Oct        Nov        Dec
Monthly    Monthly    Offsite    Monthly    Monthly    Q4 Board
Weekly x4  Weekly x4  Weekly x4  Weekly x4  Weekly x4  Weekly x4
```

## 3. Communication Channels — Slack-First, Async-First

SalisAuto uses Slack as the primary internal communication channel. Channel discipline is enforced: each function has a single primary channel (#sales, #product, #engineering, #customer-success, #ops); each customer of Premium tier and above has a dedicated #customer-{name} channel for internal coordination; each strategic project has a #proj-{name} channel; the cross-functional channels (#all-hands, #wins, #incidents, #leadership) are the high-signal aggregate channels.

**Async-first.** The default expectation is that a request posted in Slack at 16:00 should be answered when the recipient is next at their desk, not immediately. The exceptions are tagged with `@here` or `@channel` and must include a justification ("@here — customer-side production incident, need immediate eyes from engineering"). The async-first discipline reflects two realities: SalisAuto operates across three time zones (KSA staff, plus regional engineers in Egypt, Jordan, and Pakistan, plus occasional remote engineers in other regions); and deep work — engineering, design, customer-success investigation — requires uninterrupted blocks that real-time-Slack would erode.

**Written-first.** Anything that is worth saying in a meeting is worth writing down first as a memo. A leadership-team agenda item that is "we should discuss whether to..." gets pre-written as a one-page memo posted in #leadership by EOD Friday for Monday's leadership meeting. The memo discipline forces the author to clarify their thinking, gives the rest of the leadership team time to engage asynchronously, and shortens the in-meeting time on the topic.

**The 5-channel rule for newcomers.** Every new hire is given a curated list of 5 channels they must follow in their first month: #all-hands (company-wide), their function channel (#sales, #engineering, etc.), #incidents (so they understand the seriousness of production), #wins (so they understand the customer outcomes), and #leadership-readouts (so they understand the cadence). They can choose to add more once they have settled in.

**Email discipline.** Email is for external communication only. Internal email is discouraged and, in practice, rare. The exception is HR-confidential matters (offer letters, performance documentation, exit conversations) which are conducted via email and a separate HR system.

**The weekly written update.** Every member of the leadership team writes a 5-line written update each Friday in #leadership-readouts: (1) wins of the week; (2) misses of the week; (3) what is unblocked for next week; (4) what is blocked and on whom; (5) the one decision the rest of the leadership team should know about. The discipline of writing this every Friday produces a longitudinal record of leadership-team thinking that has proven invaluable in strategic offsites and in board pre-reads.

## 4. The Decision-Making Model — Accountable, Responsible, Approver

SalisAuto uses an adapted RAPID-style decision-making model. For every consequential decision, four roles are explicit:

- **Recommend (R).** The person who frames the decision, gathers the evidence, and writes the recommendation memo. Often a senior IC or a manager.
- **Accountable (A).** The single person who is accountable for the outcome of the decision. Often the function lead. There is always exactly one.
- **Consult (C).** The set of people whose perspective is required before the decision is made. They do not approve; they inform.
- **Decide (D).** The person who makes the final decision. For most decisions, this is the same person as Accountable. For decisions above a defined threshold (capital commitment > SAR 250K, customer commitment > 12-month exclusivity, hire at director-level or above, architectural decision affecting >2 modules), the Decide role escalates to the founder/CEO. For decisions above the founder-threshold (capital commitment > SAR 2M, strategic-bet-class decision, executive-team change), the Decide role escalates to the board.

The four-role discipline reduces two pathologies common in fast-growing companies. The first is decision diffusion ("everyone is consulted, no one is accountable"), which the explicit Accountable role solves. The second is decision over-escalation ("the founder makes all decisions"), which the explicit Decide threshold solves by giving function leads clear authority below the threshold.

**Decision memos.** Any decision that would warrant a Strategic Decision Record (see section 5) requires a decision memo of one page, written by the Recommend, reviewed by the Consult set, and signed off by the Decide. The decision memo is the input to the SDR.

**Disagree and commit.** Once a decision is made by the Decide, the disagree-and-commit norm applies: anyone who disagreed has had their voice heard in the Consult phase, and is expected to commit to the decision in execution. Re-litigation of decided decisions is discouraged; the only acceptable trigger for re-opening is new evidence that materially changes the situation, in which case the Recommend writes a new decision memo.

## 5. Documentation Discipline — Strategic Decision Records and Memos

The SDR discipline (introduced in `02_strategic_bets_and_decisions.md`) is the formal documentation backbone. Three documentation conventions reinforce it.

**The one-page memo standard.** Any topic that requires more than 10 minutes of leadership-team discussion gets a one-page memo first. The one-page constraint forces clarity. Two-pagers and three-pagers are acceptable for the most complex topics (strategic-bet-class decisions, major hires) but require explicit justification.

**The runbook standard.** Operational procedures (deployment, incident response, customer onboarding, ZATCA monthly close, payroll close) are documented as runbooks. Runbooks live in the internal knowledge base. The expectation is that any runbook can be executed by a competent team member who has not previously executed it; if a runbook cannot pass this test, it is a draft.

**The postmortem discipline.** Every production incident above a defined severity threshold (SEV-2 or above) receives a postmortem within 5 business days. The postmortem follows a blameless template: timeline, root cause, contributing factors, what went well, what could be improved, action items with owners. Postmortems are read by the leadership team and archived in the internal knowledge base. The discipline produces a longitudinal record of operational learning that has proven invaluable when scaling the engineering function.

**The knowledge base.** All of these documents — SDRs, memos, runbooks, postmortems, board materials, strategic-vision documents — live in a single knowledge base structured by function and by document type. Search is the primary navigation method. The knowledge base is the institutional memory of the company.

## 6. Board Management — The Standing Pre-Read and the KPI Scorecard

The board is one of the most important assets a founder has, and managing it well is a skill. SalisAuto's board management has three load-bearing artefacts.

**The standing pre-read.** Five business days before each quarterly board meeting, the CFO and CEO send the board a standardised pre-read packet. The packet contains: (1) the executive summary — one page covering the quarter's headline results and the one strategic question for the board's input; (2) the KPI scorecard against plan; (3) the financial review — P&L, cash, runway; (4) the strategic priorities review; (5) the risk register update; (6) the executive-team and headcount update; (7) appendices with the supporting detail. The pre-read discipline reflects a simple principle: the board's time in the room is for discussion, not for data presentation. Data should be absorbed in the pre-read, and the room time should be spent on strategic discussion.

**The KPI scorecard.** A standardised one-page scorecard tracks the company's leading indicators against plan: MRR, ARR, new logos, gross churn, net churn, gross margin, CAC, payback, CSAT, NPS, uptime, employee count, engineering velocity (PRs merged per sprint), customer-success-managed accounts. The scorecard format is unchanged quarter-to-quarter so trends are immediately visible. Misses are marked in red, hits in green, and significant misses are accompanied by a "what we are doing about it" line.

**The annual strategic refresh.** Once a year (at the Q1 board meeting following the strategic offsite), the board reviews and re-approves the five-year vision document, the strategic priorities for the year ahead, and the capital plan. This is the moment when the board materially re-engages with the strategy rather than tracking against the plan.

**Board mechanics.** The board today consists of three voting seats: the founder/CEO, the CTO co-founder, and the lead investor representative. An independent director is on the queue to be added at Series B, with the search criteria being a senior operator from a relevant vertical (automotive aftermarket, regional SaaS, KSA-resident, with public-board experience).

**Investor updates between board meetings.** Between quarterly board meetings, the CEO sends a monthly written investor update to the board and the broader investor list (early-stage angels, advisors). The update follows a consistent template — KPIs, wins, asks, lowlights, headcount changes — and is around 800-1,200 words. The discipline of writing this each month produces another longitudinal record and keeps investors warm between formal touchpoints.

## 7. The Founder's Personal Operating System

The founder's personal operating system is a smaller artefact but a load-bearing one. Three components.

**The weekly review (Friday evenings, 60 minutes).** A personal review covering: what did I accomplish this week against my own list of priorities; what slipped and why; what should be the priorities for next week; whose career am I deliberately developing this week; am I sleeping enough; am I making time for the strategic thinking that only the founder can do. The discipline of the weekly review keeps the founder ahead of the cadence rather than reacting to it.

**The monthly board-update calibration.** Once a month, the founder spends an hour calibrating against the board pre-read template — even if there is no board meeting that month. The discipline produces a constant readiness for board-grade reporting and surfaces issues at the right moment.

**The reading discipline.** The founder reads two books a quarter that are not directly about the day-job: typically one on operating discipline at a relevant scale (Andy Grove, Ben Horowitz, John Doerr, Patrick Lencioni), and one on the regional context (Vision 2030, Saudi economic history, regional tech sector). The discipline expands the founder's vocabulary and keeps the lens fresh.

## 8. Hiring Discipline and the Cultural Filter

The 70-person team has been built with a consistent hiring discipline that emphasises three filters.

**The capability filter.** Standard technical and domain assessment for the role. For engineering roles, a coding interview and system-design conversation. For sales roles, a written sales-plan exercise. For customer-success roles, a customer-scenario role play. The capability filter is necessary but not sufficient.

**The cultural filter.** A 30-minute conversation with the founder or COO for any hire above IC-3 level, focused on four cultural questions: (1) what is your relationship with written communication — are you a writer or a talker; (2) tell me about a time you disagreed with a decision after it was made — did you commit; (3) what is the hardest piece of negative feedback you have received and what did you do with it; (4) why this company and not the others. The cultural filter is the most distinguishing element of SalisAuto's hiring.

**The Saudi-context filter.** For customer-facing roles, an evaluation of language fluency (Arabic and English), familiarity with KSA business norms, and ability to navigate the local procurement environment. For roles where the Saudi-context filter is critical (sales, customer success, government affairs), the filter is non-negotiable; for roles where it is less critical (deep engineering, design), the filter is softer.

The hiring funnel runs at approximately 60 applications per role for engineering, 100 for sales, and 200 for graduate roles, with conversion rates that result in offers at the 1-2% rate. The candidate quality has improved as the company's brand has strengthened.

## 9. Compensation Philosophy and Equity Discipline

Compensation philosophy is conservative on cash and generous on equity for the early stage. Two principles.

**Cash benchmarked at 50th percentile of the regional KSA market.** Salaries are competitive but not market-leading. The premium is paid in equity. Cash discipline preserves runway and signals a culture of long-term commitment.

**Equity discipline.** The ESOP is sized at 12-15% on a post-money basis through Series A and is expected to be topped up at Series B to 15-18%. Vesting is standard 4-year with 1-year cliff. Senior hires (director and above) receive equity grants sized to compensate for the cash discount; junior hires receive smaller grants that nonetheless meaningfully participate in the upside.

**The founder cash discipline.** The founder and co-founders take below-market cash salaries until the company reaches a self-determined revenue threshold (likely $3M ARR), after which salaries are re-baselined to the 50th percentile of the regional market. This discipline signals to the team and to investors that the founders are aligned with the equity outcome.

## 10. The Cadence of Strategic Refresh

The strategic plan is not a static artefact. The cadence of refresh is:

- **Weekly:** the leadership-team review of leading indicators against plan.
- **Monthly:** the all-hands and the investor update; minor refinements to the strategic priorities one-pager as needed.
- **Quarterly:** the board review and KPI scorecard; refinement of the strategic priorities; risk register update.
- **Semi-annually:** the strategic offsite; refresh of the five-year vision document and the hiring plan.
- **Annually:** the full strategic refresh at the Q1 board meeting following the September offsite and the December planning cycle.

The cadence respects two opposing pressures: the need to be responsive to new information, and the need to avoid strategic ADHD. The discipline of "we are not changing the strategy this quarter" is as important as "we are changing the strategy this quarter".

## 11. Related Topics

- `00_theme_overview.md` — the broader founder canon
- `02_strategic_bets_and_decisions.md` — the SDR archive
- `04_five_year_vision.md` — the strategic destination
- `06_capital_strategy.md` — the capital cadence
- Theme 10 `risk_management` — the risk register integrated with the operating model
- Theme 11 `audit_compliance_playbooks` — the audit cadence
- Theme 14 `process_excellence` — the operational process layer
- `_TOPIC_FULL/25_project_history_and_governance.md` — the formal governance record

## 12. Sources

- Internal weekly leadership minutes (January 2024 onward)
- Quarterly board minutes (Q4 2023 onward)
- Strategic offsite outputs (March 2024 onward)
- Founder's personal weekly review notes (F-tier)
- Hiring playbook (internal)

## 13. Audiences

| Audience | What they extract |
|----------|-------------------|
| Founder | The full document as personal operating reference |
| Executive team | The full document as the operating manual |
| Senior hires evaluating SalisAuto | Sections 2, 3, 4, 8 |
| Board | The full document as governance context |
| Lead investor | The full document as organisational maturity signal |
| Series B prospective investor | Sections 2, 6, 10 |
| Acquirer DD team | Sections 4, 5, 6, 8 |
| Strategic advisor | The full document for guidance on refinements |
