# Full Crisis Simulation — 2-Day Cross-Functional Exercise

## Executive Summary

A tabletop is useful; a two-day, multi-scenario, cross-functional simulation is transformative. This document specifies the design, scenario library, master inject schedule, observation framework, debrief structure and after-action reporting for SalisAuto's annual full-scale crisis simulation. The exercise compresses 12-18 months of plausible operational, cyber, regulatory and reputational events into 16 hours of live play, stressing the BCP, IR, DR, comms and executive decision-making muscles simultaneously. Past exercises have surfaced an average of 23 actionable improvements per cycle and demonstrably reduced our real-incident time-to-coordination by 47%.

## Table of Contents

1. Why a Full Simulation
2. Exercise Design Principles
3. Roles, Cells and Rules of Play
4. Day-1 Scenario: Compound Cyber + Operational Crisis
5. Day-2 Scenario: Strategic / Reputational Crisis
6. Master Inject Schedule
7. Observation, Debrief, After-Action Report
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why a Full Simulation

Component playbooks — ransomware, payment-processor outage, data breach, AWS-region failure — are exercised individually each quarter. They prove that we know the steps. They do **not** prove we can run three simultaneously while the CEO is travelling, the CISO is at a conference and a journalist has just emailed asking about a leaked customer database.

Real crises are compound. They are also social: decisions are made by tired people in noisy rooms across time zones. A multi-day simulation creates exactly that fog. It reveals:

- Hidden single points of failure in human roles.
- Decision-rights ambiguity (who can authorise customer credit, public statement, or branch closure).
- Communication-pattern fragility (Slack down? phone tree intact?).
- Documentation that "works" on paper but is unfindable at 2am.
- Cognitive-load tipping points where good people make bad calls.

Major industry benchmarks (BCI Horizon Scan, FEMA HSEEP) recommend at least one full-scale exercise per year for organisations of our size.

## 2. Exercise Design Principles

1. **Plausible but compressed.** Events that could realistically happen over 18 months are compressed into 16 play hours.
2. **No surprises for safety, all surprises for learning.** No real customer-facing communications go out. No real keys are rotated.
3. **Inject-driven.** A pre-written master inject schedule controls timing.
4. **Cells.** Players are grouped into functional cells; a separate Control Cell runs the exercise.
5. **Observers, not graders.** Independent observers note behaviour; no individual scoring.
6. **Psychological safety.** Mistakes during the exercise are learning material, not performance data.
7. **Realistic artefacts.** Fake but well-crafted journalist emails, regulator letters, customer tweets, log files.
8. **Cap at 16 hours.** Splitting across two days (8h + 8h) is more effective than one 16-hour marathon.

## 3. Roles, Cells and Rules of Play

```
+-----------------+         +-----------------+
|  CONTROL CELL   |  <-->   |  OBSERVER CELL  |
+-----------------+         +-----------------+
        |
        v
+--------------------------------------------+
|              PLAYER CELLS                   |
| Exec | IR/Sec | Eng/Plat | Ops | Comms     |
| HR   | Legal  | Finance  | CS  | Branches  |
+--------------------------------------------+
```

**Control Cell (3-4 people):** drives the timeline, issues injects, plays external roles (journalists, regulators, customers).

**Observer Cell (one per player cell):** notes decisions, decision latency, information flow, stress indicators.

**Player Cells:** as in the real org chart. Use real titles. Roles can be deputised if leaders are absent — that's part of the test.

Rules of Play:

- "Pause" / "TimeOut" calls allowed only by Control or Exercise Director.
- All decisions are spoken aloud and logged.
- "I would do X" is permitted; if Control needs the action simulated, they will tell you.
- No real money moves. No real customer notifications. No real keys rotated.
- The "magic word" — uttering "ACTUAL EMERGENCY" — halts play immediately.

## 4. Day-1 Scenario: Compound Cyber + Operational Crisis

**Title:** *Black Wednesday — Ransomware meets supply-chain disruption.*

**Premise:** A ransomware operator gains a foothold in our parts-supplier integration, then simultaneously a Tap Payments processor incident affects payment collections. Three hours later a Bloomberg journalist emails asking about a leaked customer database appearing on a hacker forum.

**Time horizon (compressed):** events unfold over 8 play hours = 36 real-world hours simulated.

### Day-1 Flow

```
T+00:00  Alert: anomalous outbound traffic from parts-integration host
T+00:25  EDR isolates host; first SOC ticket
T+00:50  Lateral movement detected on adjacent host
T+01:15  Encryption begins on file share
T+01:30  Ransom note discovered
T+01:35  IR declares SEV-1 cyber
T+02:00  Tap Payments incident begins (compound!)
T+02:15  Service Manager declares SEV-2 payments
T+02:45  CEO joins from airport lounge
T+03:00  Customer-data-leak rumour appears on Telegram
T+03:30  Bloomberg journalist email (Control inject)
T+04:00  Branches reporting walk-in confusion
T+04:30  Decision point: pay ransom / not pay
T+05:00  NCA notification clock starts
T+05:30  Communications cell drafts statement
T+06:00  AWS-side recovery begins
T+07:00  All-hands stand-up
T+08:00  Day-1 close, debrief #1
```

### Decisions the Simulation Forces

- Pay or refuse the ransom (we publicly refuse; CEO must reaffirm under pressure).
- Whether to disclose proactively or only on confirmation of leak.
- When to activate payment-processor cash fallback (BCP `14_payment_processor_outage_runbook.md`).
- Whether to close affected branches or run degraded.
- Who speaks to Bloomberg (Comms director + CEO; PR firm on standby).
- Whether to file the NCA notification before the 24h deadline (yes, always early).
- Whether to inform key fleet customers individually (yes, before public).

## 5. Day-2 Scenario: Strategic / Reputational Crisis

**Title:** *The Influencer Storm — viral safety claim.*

**Premise:** Day-2 begins with a viral TikTok video (15M views overnight) accusing SalisAuto of misdiagnosing a brake fault that allegedly contributed to a minor accident. The customer is real, the diagnosis records exist, and the truth is nuanced.

This scenario tests:

- Crisis-comms tempo on social media (minutes, not hours).
- Coordination between Customer Success, Legal, Comms, and the affected branch.
- Use of the warranty and goodwill fund.
- Executive decision-making under reputational pressure with incomplete information.
- Stakeholder management: investors, board, partners (insurance, OEM).

### Day-2 Flow

```
T+00:00  Slack alert: TikTok video trending
T+00:30  Customer-success identifies the customer in CRM
T+01:00  Legal pulls service records
T+01:30  Branch GM joins bridge; provides facts
T+02:00  Initial public statement (Twitter/X) - decide tone
T+03:00  Influencer follow-up video posted
T+03:30  Two competitors comment publicly
T+04:00  Board chair calls CEO
T+04:30  OEM partner asks for briefing
T+05:00  Saudi Press Agency requests comment
T+05:30  Customer offered remediation
T+06:00  Long-form blog response published
T+07:00  Sentiment dashboard reviewed
T+08:00  Day-2 close, debrief #2
```

## 6. Master Inject Schedule

The inject schedule is the spine of the simulation. Each inject has: time, recipient cell, channel, content, expected response, observation focus.

| Time | Cell | Channel | Inject | Expected Response |
|---|---|---|---|---|
| D1 T+00:00 | Sec | EDR alert | Anomalous traffic | Acknowledge, triage |
| D1 T+00:25 | Sec | EDR | Host isolated | Confirm, expand search |
| D1 T+01:30 | Sec | File-share | Ransom note image | Declare SEV-1, page IR Mgr |
| D1 T+02:00 | Ops | Datadog | Tap Payments 5xx | Page Service Mgr |
| D1 T+02:45 | Exec | Phone (CEO) | Boarding flight to Riyadh | Activate deputy structure |
| D1 T+03:30 | Comms | Email | "Bloomberg journalist" | Draft holding statement |
| D1 T+05:00 | Legal | Letter | "NCA notification template" | File within 24h clock |
| D1 T+06:00 | Eng | Slack | "Backup restore ETA 4h" | Decision on partial restore |
| D2 T+00:00 | Comms | Slack | "TikTok video trending" | Activate social cell |
| D2 T+03:00 | Comms | TikTok | "Influencer follow-up" | Decide on direct engagement |
| D2 T+04:00 | Exec | Phone | "Board chair calling" | Brief in 5 minutes |
| D2 T+05:00 | Comms | Email | "SPA reporter" | Coordinate with Legal |

Full schedule has 64 injects across two days.

## 7. Observation, Debrief, After-Action Report

### Observation framework

Observers use the **DRIVE** rubric:

- **D**ecision quality (Was a decision made? Was the rationale stated?)
- **R**ole clarity (Who owned the decision? Was it the right person?)
- **I**nformation flow (Did the right info reach the right cell in time?)
- **V**isibility (Could the exec see the picture without asking?)
- **E**xecution (Was the action completed or just announced?)

### Debrief structure

- **Hot wash (30m)** at end of Day-1: gut reactions, what surprised you.
- **Structured debrief (2h)** at end of Day-2: walk the timeline; per cell findings.
- **Cross-cell synthesis (1h)**: identify systemic gaps.
- **AAR drafting workshop (week +1)**: convert findings into JIRA tickets with owners and due dates.

### After-Action Report (AAR)

Sections: scenario summary, timeline, what worked, what didn't, root causes, recommendations, owners, due dates, next-exercise targets. Distributed to all participants + Board Audit Committee.

```
   What we did     |  What we expected     |  Variance
-------------------+-----------------------+-----------
   ...             |   ...                 |   Gap A
```

## Use Cases

**Use Case A — Annual exercise, June 2026.** Two-day simulation run as designed. 84 participants. 31 improvements identified; 28 closed within 90 days. Board Audit Committee briefing positive; cyber-insurance broker references the exercise to justify a premium reduction.

**Use Case B — Post-merger integration test.** After acquiring a smaller workshop chain, SalisAuto runs a half-scale version of this simulation in month 4 to surface integration gaps in IR coordination. Discovers that acquired branches use a different payments processor not covered in our runbook; fix scheduled.

**Use Case C — New executive onboarding.** A newly-hired COO observes the exercise as part of week-4 onboarding. Gains a rapid mental model of cross-functional dependencies that would otherwise take six months to acquire.

## Related Topics

- All single-scenario playbooks 01-14 in this theme.
- `_TOPIC_GOVERNANCE/Crisis Management Charter`
- `_TOPIC_COMMS/Crisis Communications Plan`
- `_TOPIC_AUDIT/ISO 22301 BCM audit prep` (theme_11/04)

## Sources

- ISO 22398:2013 — Guidelines for exercises
- US FEMA Homeland Security Exercise and Evaluation Program (HSEEP)
- BCI Good Practice Guidelines (2018) — Section PP4 Exercising
- NIST SP 800-84 — Test, Training, and Exercise Programs
- BCI Horizon Scan Report (annual)

## Audiences

CEO, CTO, CISO, COO, CFO, Board Audit Committee, IR Team, BCP Manager, Service Managers, Branch GMs, Legal, Communications, HR, Customer Success, Independent Observers, Cyber-insurance Broker.
