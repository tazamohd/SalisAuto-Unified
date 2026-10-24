# Lean Applied to Office and Administrative Processes

## Executive Summary

Lean methods are widely applied to the shop floor. But the office — finance close, HR onboarding, procurement, customer billing — often runs with 5x the waste of a well-tuned bay. Hand-offs sit in inboxes for days, the same data is entered three times, decisions wait for absent approvers, and rework is invisible because nobody measures it. For SalisAuto, applying lean to administrative processes is a leverage point: the office serves every workshop, every customer and every employee. This document specifies the SalisAuto approach: value-stream mapping for office processes, the eight wastes in administrative work, kaizen events, standard work for office tasks, dashboards, and the cultural shift from "task busyness" to "flow".

## Table of Contents

1. Why the Office Needs Lean
2. The Eight Wastes in Administrative Work
3. Value-Stream Mapping the Office
4. Specific Process Designs
5. Standard Work and Visual Management for Office
6. Measurement and Improvement Cadence
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why the Office Needs Lean

The case is unsentimental. Walk a workshop floor and the wastes are visible — a part on the wrong shelf, a technician waiting for a tool, a job blocked on customer approval. Walk an office and the wastes are invisible — an email sitting in a queue, a spreadsheet rebuilt from scratch each month, a manager re-explaining a process for the fifth time. The waste is *time*, and time costs.

For SalisAuto:

- Finance month-end close: target 5 working days, baseline (early 2025) was 12.
- New-hire onboarding: target 2 weeks to productivity, baseline was 6.
- Customer invoice dispute resolution: target 48h, baseline was ~10 days.
- Vendor PO to delivery: target 14 days, baseline ~30.

Each gap is silent SAR lost per quarter. Closing the gap is a board-grade objective.

## 2. The Eight Wastes in Administrative Work

The classic lean wastes (DOWNTIME — Defects, Overproduction, Waiting, Non-utilisation of talent, Transport, Inventory, Motion, Excess processing) translate to office work as follows:

| Waste | Workshop example | Office example |
|---|---|---|
| Defects | Re-work | Wrong invoice; spreadsheet error |
| Overproduction | Building parts not needed | Reports nobody reads |
| Waiting | Tech waiting for parts | Approval pending in inbox |
| Non-utilisation | Skilled tech doing menial | Senior staff doing manual data entry |
| Transport | Carrying parts across shop | Forwarding email chains |
| Inventory | Excess parts on shelf | Backlog of tickets |
| Motion | Walking for tools | Switching between 7 apps |
| Excess processing | Over-spec'd repair | Approval chains longer than risk justifies |

The office wastes tend to be **dispersed** — a 4-minute delay in one step, multiplied by 200 steps a day, multiplied by 250 working days = significant. Therefore lean office requires *measurement*, not just intuition.

## 3. Value-Stream Mapping the Office

### Where to start

Pick a process where:

- Multiple roles are involved (hand-offs = waste opportunity).
- The customer or employee feels pain.
- Volume is high (improvement scales).
- Owner is willing.

SalisAuto's initial three:

1. New-hire onboarding (HR + IT + Workshop manager + Finance).
2. Month-end close (Finance + Operations + HR).
3. Customer credit-note / refund (Finance + Service advisor + Customer).

### The map

A value-stream map captures every step in the process, with lead time (clock time) and process time (hands-on time). The ratio is enlightening — most processes have process time of 1-2 hours but lead time of days or weeks.

```
   New hire VSM (simplified)

   Offer accepted   ---5d--->   Background check
                                       |
                               ---2d--->   Contract signed
                                                |
                                        ---4d--->   Onboarding scheduled
                                                          |
                                                  ---1d--->   Equipment provisioned
                                                                       |
                                                               ---6d--->   First productive day
   ===
   Total lead time: 18 days; process time: 5h. Waiting ratio: 96%.
```

### Workshop

A 1-day workshop walks the team through the map, identifies the top 3 wastes, and commits to a future-state map. SalisAuto's facilitation kit (templates, post-its, the simplified VSM symbols) is in SLIS-GMS Templates.

### Future state and rollout

The future-state map is the design target. Rollout follows the kaizen approach: small experiments, measure, iterate. Never a "big bang" re-engineering — those fail.

## 4. Specific Process Designs

### New-hire onboarding

- Trigger: candidate accepts offer.
- Pre-day-1: equipment provisioned; SLIS-GMS access created; manager briefed; buddy assigned; welcome pack sent.
- Day 1: structured agenda; nothing fewer than 4 hours of working with the buddy.
- Week 1: HR orientation, safety induction, role-specific shadowing.
- Day 30: review with manager.
- Day 60: review with skip-level.
- Day 90: probation review.

Target: day-30 confidence score ≥ 4/5. Measure with a 5-question pulse survey.

### Month-end close

- T-2 (day 28-30): preliminary accruals; soft close meeting.
- T+0 (last working day): cut-off discipline, all transactions in.
- T+1: bank recs, AR/AP recs.
- T+2: revenue recognition review.
- T+3: management accounts produced.
- T+5: close pack to executive.

Standard work for each step. Each step has a named owner and a 1-page SOP. Where steps are interdependent, the SOP makes the dependency explicit.

### Customer credit / refund

- Service advisor identifies issue, classifies severity.
- Up to SAR 500: advisor authorises in SLIS-GMS, automatic credit.
- SAR 500-5000: workshop manager authorises (mobile approval).
- > SAR 5000: regional director authorises with reason.
- Customer notified within 24h.
- Finance reconciles in next cycle (no special workflow).

The delegation limits remove the "wait for absent CFO" pattern.

### Procurement

- Vendor catalog with pre-approved items: requisitioner can buy directly within limit.
- New vendor: short due-diligence template (3 days), approval committee.
- PO auto-generated from approved requisition.
- Three-way match on receipt + invoice automated.

The 80% of low-risk purchases self-service; the 20% high-risk get full diligence.

## 5. Standard Work and Visual Management for Office

### Standard work for office tasks

Same SOP template as `18_standard_work_documentation.md` — title, purpose, scope, steps, quality checks, related SOPs. Office SOPs include:

- Customer call greeting script.
- Credit-note workflow.
- Month-end checklist.
- Job-posting template.
- Vendor onboarding checklist.

### Visual management

The lean office uses physical or digital boards:

- **Personal kanban:** each office worker has a board (Trello/Linear/sticky) showing to-do, doing, done.
- **Team daily standup board:** what's open, blockers, who needs help.
- **Process board:** for high-volume processes, a board showing items in each stage with WIP limits (e.g., max 5 in "awaiting approval").

```
   Office team standup board

   To do (10) | In progress (5) | Awaiting (2) | Done today (4)
       a, b   |   c, d, e       |  f - vendor  |  g, h, i, j
       ...    |   ...           |  f - legal   |
```

WIP limits force flow — if "in progress" is full, new work waits in "to do" rather than being started and stalled.

### Standup

15-minute team standup at 09:15. What's blocked? Who needs help? Adjust day. Not a status meeting — a flow meeting.

## 6. Measurement and Improvement Cadence

### Metrics

Each lean office process has 2-3 KPIs:

- Lead time (cycle clock-time).
- Process time (hands-on).
- First-time-right (% completed without rework).

These flow into the Tier-2 dashboard for the function (HR, Finance, Procurement).

### Cadence

- Daily standup: blockers.
- Weekly retro: short, what's better, what's stuck.
- Monthly review: KPI trends; commit one improvement.
- Quarterly kaizen: deeper VSM revisit on one process.

### Recognition

Improvement effort is recognised. Each function nominates a "kaizen of the quarter"; the CEO mentions it in town hall. The improvement is documented and shared.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — HR onboarding cut from 18 to 7 days.** The VSM revealed that 6 days were spent waiting for IT to provision a laptop after HR signed the contract. Solution: HR creates the SLIS-GMS access request *at offer-accept*, not after contract-sign. IT provisions in parallel. Result: 18 → 7 days. New hires arrive ready.

**Use case 2 — Month-end close from 12 to 5.** Each closing step had a name and owner. Two steps were merged (bank rec + AR rec; the same person was doing both serially). Soft-close moved to T-2 to allow accrual review the day before. Close pack template standardised so the CFO no longer rebuilds it. Twelve days → five.

**Use case 3 — Credit notes from 10 days to 24 hours.** Delegated authority and a one-screen workflow in SLIS-GMS. Customers receive credit notice same-day; cash impact is identical; trust restored.

### Related topics

- `17_kpi_dashboard_design.md` — Tier-2 metrics for office.
- `18_standard_work_documentation.md` — SOP framework.
- `20_capacity_planning_workshop.md` — Workshop capacity analog for office.
- `theme_17_founder_executive/19_exec_team_offsite_design.md` — Exec offsite for VSM.

### Sources

- Tapping & Shuker, *Value Stream Management for the Lean Office*.
- Womack, Jones & Roos, *The Machine That Changed the World*.
- Anderson, *Kanban*.
- Rother, *Toyota Kata*.
- SalisAuto Lean Office Playbook v1.2.

### Audiences

- Functional directors (HR, Finance, IT, Procurement)
- Operations leadership
- Process owners
- COO / CFO
- Internal audit team
