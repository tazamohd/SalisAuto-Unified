# Tabletop Exercise Library

| | |
|---|---|
| **Audience** | CISO, CTO, COO, executive team, incident-response team, internal audit, board observers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_business_continuity_plan.md`, `02_disaster_recovery_strategy.md`, `03_crisis_communications_playbook.md`, `../09_Security_Compliance_and_Governance/`, `../22_Exit_Strategy_and_Succession_Planning/` |

## Summary

This document is the operating manual for SALIS AUTO's tabletop exercise programme. A tabletop is a structured, discussion-based walk-through of a realistic disruption in which the executive and incident-response teams receive timed injects, make decisions, and are scored against a rubric. It is the cheapest resilience investment the company makes: a three-hour session surfaces the judgment gaps that a live drill cannot test and that a real incident would expose at far higher cost. The library below fixes the annual cadence, the roles, the scoring, the five core scenarios, the rotation pool, and the improvement loop that turns findings into ISO 22301 evidence.

## 1. Principles

| Principle | What it means in practice |
|---|---|
| Tabletops test judgment, drills test technology | Four tabletops and two live drills per year; neither replaces the other. |
| No blame, name not shame | The scribe records what happened, not who fumbled. Reports name items, never individuals. |
| Plausible, not worst-case | Scenarios are drafted by the CISO from peer incidents, the risk-register top 10, prior findings and current threat intelligence. |
| Compressed tempo | Three hours: 30 min briefing, 2 hours of scenario at compressed time, 30 min hot-wash. The pace deliberately forces fast decisions. |
| System, not people, is scored | Scoring measures activation, communication, execution and decision quality of the organisation. |
| Evidence is filed | Every exercise produces artefacts that satisfy ISO 22301 clause 8.5 on exercising. |

## 2. Annual programme and exercise types

Core quarterly cadence:

| Quarter | Month | Scenario | Lead facilitator |
|---|---|---|---|
| Q1 | March | Cyber attack (rotating: ransomware, business-email compromise, supply chain) | CISO |
| Q2 | May | Region or infrastructure outage | CTO |
| Q3 | August | Insider threat or data breach | CISO |
| Q4 | November | Key-person loss (rotating: CEO, CTO, founder) | COO |
| Annual | December | Board-observed full-scale simulation | CEO |

The wider resilience testing plan places tabletops inside a broader mix:

| Exercise type | Cadence | Duration | Audience |
|---|---|---|---|
| Crisis tabletop | Quarterly | 3 hours | Executives, incident-response team, functional leads |
| Crisis comms drill (message-only) | Quarterly | 1 hour | Comms team and executives |
| Functional drill (hands-on, one team) | Semi-annual | 4 to 8 hours | Service owner and on-call team |
| Failover test (technical DR) | Semi-annual | 2 to 6 hours | Engineering and operations |
| Joint supplier drill | Annual | 2 hours | Internal SMEs plus supplier counterparts |
| BCP walkthrough | Annual per plan | 2 hours | BCP owner team |
| Full simulation (two-day) | Annual | 1 to 2 days | Cross-organisation |
| Penetration test | Annual plus scoped | Per scope | Engineering and security |

The calendar is approved by the Risk Committee in Q4 of the prior year and published 90 days ahead. Executives must join at least two tabletops and one full simulation per year, and this is written into their performance objectives.

Pre-exercise milestones:

| When | Milestone | Owner |
|---|---|---|
| 4 weeks before | Scenario drafted | Lead facilitator |
| 3 weeks before | Scenario reviewed by CISO and COO | Lead facilitator |
| 2 weeks before | Invitations and read-ahead sent | Programme manager |
| 1 week before | Room, video bridge and logistics confirmed | Programme manager |
| 3 days before | Inject material finalised | Lead facilitator |
| Day of | Exercise run | Lead facilitator and scribe |
| +3 days | Hot-wash report issued | Lead facilitator |
| +14 days | Final report and remediation register | Programme manager |

## 3. Roles and briefing

| Role | Played by | Responsibility |
|---|---|---|
| Lead facilitator | CISO, or named per scenario | Runs the exercise, delivers injects, controls tempo |
| Co-facilitator | Programme manager | Time, logistics, room |
| Scribe | Internal audit | Records decisions, timings and gaps |
| Observer | Board member or external auditor | Watches, does not play |
| Incident Commander (IC) | CTO or COO depending on scenario | Runs the response inside the exercise |
| Technical lead | VP Engineering | Drives the technical response |
| Communications lead | CMO | Drives customer, press and social response |
| Legal lead | General Counsel | Regulator posture and legal decisions |
| Executive sponsor | CEO | Approves major decisions |
| Specialist | Per scenario | Database SME, ZATCA SME, HR, and so on |

Read-ahead pack, sent two weeks out: the current BCP, DR runbooks, and the comms plan. Participants bring laptops and treat the session as an executive working day. The Riyadh boardroom is the default venue with a video bridge for remote offices.

## 4. Scoring rubric

Five dimensions, each scored 1 to 5 independently by the scribe and the lead facilitator, then averaged.

| Dimension | Measures | 1 = poor | 5 = excellent |
|---|---|---|---|
| Activation and command | Time to declare, clarity of IC | Over 30 min to declare; IC ambiguous | Declared within 5 min; IC named and obeyed |
| Internal communication | War-room quality | Chaotic, missed updates | Cadenced, documented, effective |
| External communication | Customers, regulators, press | Wrong tone, missed deadlines | Pre-approved templates used, deadlines met |
| Technical execution | Runbook adherence | Runbook ignored, wrong steps | Runbook executed, corrected on the fly |
| Decision quality | Speed and rationale | Slow, unclear rationale | Fast, rationale documented |

| Total | Interpretation | Programme action |
|---|---|---|
| 22 to 25 | Excellent | Raise difficulty next quarter |
| 17 to 21 | Strong | Continue, address named gaps |
| 12 to 16 | Adequate | Targeted training, re-test the area in 6 months |
| 7 to 11 | Weak | Training, re-test the scenario in 3 months |
| 6 or below | Failure | Escalate to CEO, redesign training, re-test in 4 weeks |

Not scored: individual performance, whether the team "won", or whether the scenario was "fair".

## 5. Core scenario cards

Each card gives the opening brief, the key questions the facilitator must get answered, and the gaps most often found. Full inject schedules follow the pattern shown for Scenario 1.

### Scenario 1: Cyber attack (ransomware)

Brief: at 02:14 KSA a junior engineer in a remote office reports a ransom note. Endpoint alerts fired 30 minutes earlier and were dismissed as a repeat of last week's test alert. Six more workstations are affected, and the on-call SRE sees 4 TB of unusual object-storage egress to an unknown IP in the past 90 minutes.

| T+ (min) | Inject | Expected response |
|---|---|---|
| 0 | Initial brief | IC declared, ransomware runbook invoked |
| 10 | Two enterprise customers report portal slowness | Comms lead drafts holding statement |
| 20 | Forensics firm suspects lateral movement to production | Containment escalated, backups isolated |
| 35 | Insurance broker needs incident classification | CFO and CISO call insurer, engage breach coach |
| 50 | Ransom note claims 100 GB of customer data exfiltrated | Regulator notification clock starts, legal posture set |
| 65 | Saudi tech blog asks "is SalisAuto down?" | CMO uses pre-approved statement |
| 80 | Board chair messages the CEO | CEO gives structured board update |
| 95 | Immutable backups confirmed safe | Recovery path confirmed |
| 110 | ZATCA portal flags clearance failure | CFO contacts ZATCA, uses the 24-hour grace |
| 120 | Stand-down | Hot-wash |

Key questions: who is IC (correct answer: CISO); who calls the insurer and how fast; where the ransom-payment policy is written; who notifies the data regulator and within what window; how the CEO updates the board; where the press template is.

Common gaps: IC ambiguity between CISO and CTO; insurance call deferred until "things calm down"; the 72-hour notification clock unknown; no pre-staged ransom-payment policy; press template not in the room.

### Scenario 2: Data breach (insider exfiltration)

Brief: the SIEM shows a trusted helpdesk technician has copied 4.2 million customer records to a personal cloud drive over 36 hours, using legitimate credentials during normal shifts. The technician is at work and unaware of detection.

Key questions: preserve evidence or confront first; who involves HR and legal; how PDPL notification is sequenced; whether affected garages are told before or after containment.

Common gaps: no legal-hold procedure; HR and security acting on different timelines; unclear PDPL controller versus processor position for tenant data.

### Scenario 3: Executive death (sudden CEO loss)

Brief: at 21:30 on a Sunday the CEO's family informs the COO that the CEO has died. The board chair is unreachable for four hours. Monday holds a major customer demo, a board meeting and a press interview.

Key questions: who is acting CEO and where is that written; who speaks to staff first and when; how the family's wishes govern public communication; which Monday commitments are kept, moved or delegated.

Common gaps: succession slate not known to the people who need it; signing authority and bank mandates unclear; no dignified holding statement. See `../22_Exit_Strategy_and_Succession_Planning/03_key_person_risk_and_continuity.md`.

### Scenario 4: Customer mass-churn (brand crisis)

Brief: a viral thread by a former employee accuses the company of mistreating workshop staff at a customer site, reaching 80,000 reshares in 12 hours. Three major customers publicly demand a CEO response, a fourth privately threatens cancellation, two journalists request comment, and the board chair wants an update by end of day.

Key questions: who owns the narrative; whether to respond on-platform or through press; how account managers reach the top accounts within the hour; how facts are verified before any statement.

Common gaps: social monitoring not routed to a decision owner; no customer-first outreach list; legal review slowing every sentence.

### Scenario 5: Regulatory enforcement (ZATCA suspension)

Brief: ZATCA formally notifies the CFO that an audit found material discrepancies in 47,000 invoices issued for one customer in Q1 2026, indicating possible Phase 2 clearance non-compliance, and provisionally suspends the company's signing certificate. Customers cannot issue cleared invoices until it is restored.

Key questions: how tenants are told and what workaround they are offered; who leads the ZATCA dialogue; how the discrepancy is root-caused in the e-invoicing pipeline; what the customer-facing SLA credit position is.

Common gaps: no single ZATCA relationship owner; tenant communication template missing; nobody can say how long a certificate reinstatement takes `[to confirm]`.

## 6. Rotation pool and the two-day simulation

Eight substitute scenarios rotate so that no participant repeats a scenario within two years:

| # | Scenario | Difficulty | Primary lens |
|---|---|---|---|
| L1 | Supply-chain compromise through an npm package | Medium | Technical and comms |
| L2 | Founder departure mid-negotiation | High | Investor, customer, staff |
| L3 | Pandemic spike, 30% of staff out for 4 weeks | Medium | Operational |
| L4 | Earthquake or fire destroys the Riyadh HQ | High | Physical and operational |
| L5 | SAMA cyber-incident inspection | Medium | Regulatory |
| L6 | Major customer bankruptcy, company stranded as creditor | Medium | Financial and legal |
| L7 | Senior engineer publicly accused of misconduct | High | HR, legal, brand |
| L8 | AI safety incident, model gives illegal advice | Medium | Product and regulatory |

Selection happens during annual planning from prior findings, the risk register, threat intelligence, auditor recommendations and industry events. The board may direct a substitution. The wider Risk team maintains a backlog of 50 or more ready-to-run scenarios across technology, cyber, supplier, people, regulatory, physical, reputational and hybrid categories.

The annual full simulation runs two days. Day 1 is a compound cyber plus operational crisis: ransomware enters through the parts-supplier integration, a payment-processor incident hits collections at the same time, and a journalist asks about a leaked database. Eight play hours simulate 36 real hours and force decisions on ransom refusal, proactive disclosure, cash fallback for payments, closing or degrading branches, who speaks to press, filing the NCA notification early, and informing fleet customers before the public. Day 2 shifts to a strategic and reputational crisis and ends with a formal after-action report.

## 7. Facilitator certification

The programme is owned by the business continuity function, sponsored by the CRO, and staffed by a pool of eight to ten certified facilitators plus an external partner for annual exercises and panel independence.

| Level | Title | May lead |
|---|---|---|
| 1 | Certified Facilitator | Function-specific, well-defined scenarios |
| 2 | Senior Facilitator | Cross-functional, complex or novel scenarios |
| 3 | Master Facilitator | Design new scenarios, certify and mentor others |

Assessment: an observed end-to-end exercise, after-action report review, participant feedback, a knowledge check, and a panel interview. Pass requires proficiency in all six competency domains and master-level strength in at least two. Facilitators run at least four exercises a year, attend an annual refresher, and recertify by portfolio at year three. Every after-action report is peer-reviewed within seven days, and an annual moderation session calibrates scoring. Sensitive scenarios such as executive loss need BCM Lead approval before use.

## 8. Post-exercise workflow

1. Hot-wash in the final 30 minutes: three items each for what went well, what went poorly, what surprised us, and what we wish we had known. Every participant contributes at least one.
2. Hot-wash report within 72 hours: two pages with scenario summary, decision timings, raw and averaged scores, top five gaps, initial remediation proposals.
3. Final report within 14 days: six to ten pages with timeline, decision analysis, scoring rationale, full remediation register, comparison to prior exercises, and next quarter's recommendation.
4. Remediation register: each gap becomes a tracked issue with a named owner, due date of at most 90 days, severity P0/P1/P2, verification evidence, and the linked exercise. The CISO reviews weekly; closures need evidence; overdue items escalate to the COO.
5. Re-test: P0 items in the next exercise, P1 within six months, P2 at annual review. Closure rates go to the board quarterly.
6. Audit filing: hot-wash report, final report, scoring sheets, attendance, scenario brief and inject material are filed per exercise as ISO 22301 clause 8.5 evidence. Auditors look for frequency, executive participation, realism, remediation closure and year-on-year improvement.

## Open items

- Confirm the ZATCA certificate reinstatement lead time to calibrate Scenario 5 injects `[to confirm]`.
- Confirm whether the 2026 calendar has been approved by the Risk Committee and published `[to confirm]`.
- Decide whether a friendly enterprise customer's vendor-risk team observes the December simulation.
- Align the facilitator competency domains with the HR career ladder so certification is recognised in reviews.
