# Resilience Testing Plan — SalisAuto / SLIS-GMS

## Executive Summary

Resilience testing exercises the organization's ability to detect, respond to, and recover from disruption. A documented annual plan ensures coverage across scenarios (technology, supplier, people, regulatory), exercise types (tabletop, functional, full simulation), and participants (operational teams, executives, joint with suppliers). This plan establishes the annual exercise calendar, scenario portfolio, participant matrix, success criteria, and reporting cadence. It coordinates with the BCM program, ISMS exercises (ISO 27001), service continuity practices (ISO 20000), and PIR-driven scenario refresh (Doc 23). Annual target: 4 quarterly tabletops, 2 functional drills, 1 full simulation, 1 joint supplier exercise — with rotating scenarios providing 24-month non-repeat coverage.

## Table of Contents

1. Testing Objectives and Principles
2. Exercise Types and Cadence
3. Scenario Portfolio
4. Participant Matrix
5. Execution Standards
6. Success Criteria and Measurement
7. Use Cases

## 1. Testing Objectives and Principles

Testing pursues four objectives:

1. **Validate plans.** Confirm BCPs, DR runbooks, IRPs work as documented.
2. **Train responders.** Build practiced response capability across roles.
3. **Identify gaps.** Surface deficiencies in process, technology, people, suppliers.
4. **Build organizational confidence.** Senior leadership and Board can rely on demonstrated capability.

Principles:

- **Realism over comfort.** Scenarios drawn from credible threats, not soft simulations.
- **Diversity of scenario types.** Technology, supplier, people, regulatory, communications, hybrid.
- **Surprise injects.** Mid-exercise injects to test adaptation.
- **Time pressure.** Real-time decisioning where possible; not retrospective review.
- **Documented outcomes.** Every exercise produces an AAR with rated findings and actions.
- **No exercise repeat within 24 months.** Forces scenario diversity and prevents practiced theater.

## 2. Exercise Types and Cadence

| Type | Description | Cadence | Duration | Audience |
|---|---|---|---|---|
| Crisis tabletop | Discussion-based scenario walkthrough | Quarterly | 3 hours | EXCO + IRT + functional leads |
| Functional drill | Hands-on team-level test | Semi-annual | 4-8 hours | Specific function/service team |
| Full simulation | Multi-team, full-day end-to-end | Annual | 1-2 days | Cross-organization |
| Joint supplier drill | With key suppliers | Annual | 2 hours | Internal + supplier teams |
| Crisis comms drill | Communications scenario, message-only | Quarterly | 1 hour | Comms + EXCO |
| BCP walkthrough | Per-BCP scenario read-through | Annual per BCP | 2 hours | BCP owner team |
| Failover test | Technical DR test | Semi-annual | 2-6 hours | Engineering + Ops |
| Penetration test | Adversarial security test | Annual + scoped | Per scope | Engineering + Security |

The annual calendar is approved by the Risk Committee in Q4 of the prior year and published 90 days in advance.

```
   2026 Resilience Exercise Calendar (high level)
   
   Q1: Tabletop (security)    | Comms drill | Failover test
   Q2: Tabletop (supplier)    | Comms drill | Functional drill (Payments)
   Q3: Tabletop (regulatory)  | Comms drill | Joint supplier drill
   Q4: Tabletop (people)      | Comms drill | Full simulation
       BCP walkthroughs distributed across year
       Pen tests Q2 and Q4
```

## 3. Scenario Portfolio

The scenario portfolio ensures coverage across categories. Each scenario selected for an exercise includes pre-defined injects, expected response paths, and success criteria.

| Scenario Category | Examples |
|---|---|
| Technology failure | Cloud region outage, identity provider failure, database corruption |
| Cyber incident | Ransomware on garage platform, credential compromise, DDoS, supply-chain attack |
| Supplier failure | Payment processor outage, OEM data feed failure, primary logistics carrier strike |
| People event | Key person unavailable, mass absence, executive departure |
| Regulatory event | PDPL enforcement action, ZATCA assessment, sector regulation change |
| Physical event | Office unavailable, regional weather, fire at supplier site |
| Reputational | Social media crisis, media investigation, product safety report |
| Hybrid | Cyber + supplier + communications cascade |

```
   Scenario Coverage Heat (target rolling 24 mo)
   
   Technology       ###############  
   Cyber            ##############
   Supplier         ##########
   People           ########
   Regulatory       #######
   Physical         #####
   Reputational     #######
   Hybrid           ########
```

The Risk team maintains a scenario backlog of 50+ ready-to-run scenarios. Scenario selection draws from horizon scanning trends (Doc 23) and PIR-identified gaps (Doc 23 lessons).

## 4. Participant Matrix

| Exercise Type | Required Roles | Optional Roles |
|---|---|---|
| Tabletop | IC, Comms, Legal, relevant functional leads, EXCO sponsor | DPO, CISO, COO |
| Functional drill | Service owner, on-call team, runbook owner | Adjacent service teams |
| Full simulation | All response roles, EXCO, comms, legal, customer ops | Selected B2B customers as observers |
| Joint supplier | Internal SMEs + supplier counterparts | Procurement, account managers |
| Crisis comms drill | Comms team, spokesperson, legal | Press contact (optional) |
| BCP walkthrough | BCP owner team | Adjacent function reps |
| Failover test | Infrastructure on-call, service owner | Customer ops if user-visible |

EXCO participation in at least 2 tabletops and 1 full simulation per year is required, recorded in executive performance objectives.

## 5. Execution Standards

**Pre-exercise.** Briefing pack distributed 5 business days prior covering: scenario summary (sealed inject document to facilitator only), participant roles, ground rules, success criteria. A facilitator and a separate observer/scorer are assigned.

**During exercise.** Real-time decisioning. Injects delivered per script. Observers capture: decision timestamps, communication moments, missed steps, deviations from documented plans, expressed uncertainties.

**Post-exercise.** Hot wash within 24 hours capturing immediate impressions. Formal AAR within 10 business days.

**AAR format:**

```
   +--------------------------------------------+
   | After-Action Report                        |
   +--------------------------------------------+
   | Scenario summary                           |
   | Participants                               |
   | Timeline of exercise events                |
   | Decisions made and timing                  |
   | What went well                             |
   | What did not go well                       |
   | Findings (rated Critical/High/Medium/Low) |
   | Actions (owner + date + verification)      |
   | Linkages to risk register or other         |
   |   programs                                 |
   +--------------------------------------------+
```

## 6. Success Criteria and Measurement

Success is measured against pre-defined criteria specific to each exercise. Generic categories:

| Dimension | Measure |
|---|---|
| Detection | Time to declare; correct severity |
| Coordination | Time to convene; clarity of decision rights |
| Decision quality | Decisions appropriate to facts; documented |
| Communications | Time to first message; cadence kept; channel discipline |
| Recovery | Time to recovery actions initiated; RTO/RPO targets met (simulated) |
| Documentation | Logs created during event; AAR captures fully |
| Learning | Actions identified; ownership assigned; closure committed |

Aggregate resilience maturity score combines exercise results with operational metrics. Reported quarterly to Risk Committee.

```
   Resilience Maturity Score (illustrative)
   
   Detection         85/100
   Coordination      78/100
   Decision          82/100
   Communications    74/100
   Recovery          80/100
   Documentation     88/100
   Learning          83/100
                     -------
   Composite         81/100
```

Trend tracked over time; sustained improvement is the goal rather than absolute number.

## 7. Use Cases

**Use Case A — Q1 Security Tabletop: Ransomware on Garage Platform.** Scenario: ransomware encrypts garage SLIS-GMS database at 09:00 KSA on a Monday. Injects: customer support inquiries surge, social media inquiries, regulator inquiry (PDPL potential breach implications). Findings: detection timely (15 minutes), declaration prompt (30 minutes), comms first message timely (within SLA), but DPO not engaged for first 2 hours and regulator timeline tracking incomplete. Actions: DPO inclusion in IRT activation playbook; regulatory clock tracker tool; both closed within 60 days. Verification by re-run in Q3 with related but different scenario.

**Use Case B — Annual Joint Supplier Drill With Payment Processor.** Scenario: simulated processor multi-hour outage. Joint exercise with processor's incident response counterparts. Findings: comms protocol between SalisAuto IC and processor IC needed strengthening; specific contact paths defined; joint Sev-1 escalation path documented. AAR co-signed by both parties. Action to update joint runbook closed within 90 days.

**Use Case C — Full Simulation: Hybrid Cyber + Supplier + Reputational.** Annual full simulation: ransomware affecting one service plus payment processor degradation plus emerging negative social commentary. Tests EXCO coordination, multi-channel comms discipline, decision under uncertainty. Outcome: clear demonstration of CMT activation, comms cadence held, but action sequencing across three concurrent threads needed refinement. Action: parallel-track tracking template developed; tested in next quarter's tabletop. Outcome: maturity score improvement of 4 points in next assessment.

## Related Topics

- Theme 12 / Doc 21: Third-Party Outage Communication
- Theme 12 / Doc 22: Corporate Communications During Crisis
- Theme 12 / Doc 23: Aftermath Lessons Documentation
- Theme 12 / Doc 25: Recovery Priority Framework
- Theme 10 / Doc 21: Business Continuity Risk
- Theme 10 / Doc 23: Strategic Risk Horizon Scanning

## Sources

- SalisAuto Business Continuity Management Policy
- ISO 22301:2019 (BC exercises)
- ISO 27001:2022 (security exercises)
- ISO 20000-1:2018 (service continuity exercises)
- NCA ECC (testing requirements)
- Internal AAR archive

## Audiences

- Risk Committee
- EXCO
- Incident Commanders
- Service Owners
- BCP Owners
- DPO / CISO
- Supplier counterparts (joint exercises)
- Internal Audit
