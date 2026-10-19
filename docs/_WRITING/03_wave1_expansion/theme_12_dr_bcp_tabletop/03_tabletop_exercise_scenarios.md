# SalisAuto Tabletop Exercise Scenarios — Annual Programme

## Executive Summary

This document is the operating manual for SalisAuto's quarterly tabletop exercise programme. A tabletop exercise is a structured discussion in which the executive team, the incident-response team, and selected operational staff are walked through a realistic disruption scenario, prompted with injects, asked to make decisions, and evaluated against a scoring rubric. Tabletops are the cheapest, fastest, highest-ROI resilience investment SalisAuto makes: a 3-hour exercise costing perhaps SAR 30,000 of executive time and facilitation finds tens of process gaps that a real incident would otherwise expose at catastrophic cost. The programme schedules four exercises per year — a cyber attack scenario in Q1, a regional outage scenario in Q2, an insider threat / data breach in Q3, and a key-person loss in Q4 — and a fifth on a one-year rotation drawn from a library that includes regulatory enforcement, customer mass-churn, executive death, supply-chain compromise, and physical disaster. The document specifies the facilitator script, the role assignments (Incident Commander, scribe, communications lead, observer), the participant briefing template, the inject schedule, the scoring rubric, the post-exercise improvement workflow, and the artefacts that must be filed for ISO 22301 evidence.

## Table of Contents

1. Tabletop Exercise Principles
2. Programme Schedule & Calendar
3. Roles, Briefing & Logistics
4. Scoring Rubric
5. Scenario 1 — Cyber Attack (Ransomware in the Wild)
6. Scenario 2 — Data Breach (Insider Exfiltration)
7. Scenario 3 — Executive Death (Sudden CEO Loss)
8. Scenario 4 — Customer Mass-Churn (Brand Crisis)
9. Scenario 5 — Regulatory Enforcement (ZATCA Suspension)
10. Scenario Library (Rotation Pool)
11. Post-Exercise Workflow & Improvement Tracking
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Tabletop Exercise Principles

### 1.1 Why tabletops, not just live drills

Live drills are essential but expensive — they cost engineering hours, risk real production, and can only be run a few times a year. Tabletops are cheap, can stress the organisation's *judgment* (the part live drills do not test), and can probe scenarios that are too costly or dangerous to run live (executive death, brand crises). The two complement each other: tabletops surface judgment gaps; live drills surface technical gaps. SalisAuto runs four tabletops and two live drills per year.

### 1.2 Aim of a tabletop

A tabletop is not a quiz; it is a learning experience. The aim is to:

- Expose hidden assumptions
- Surface gaps in the plan, runbooks, or training
- Build muscle memory and team familiarity under pressure
- Generate a list of concrete remediation items
- Provide auditable evidence of ISO 22301 §8.5 exercising

It is not to:

- Catch individuals out
- Generate a PR narrative ("we are prepared")
- Replace live testing

### 1.3 Psychological safety

The exercise is governed by a "no-blame, name-not-shame" rule. Participants are encouraged to surface confusion, gaps and errors. The scribe records what happens but not who fumbled. The post-exercise report names items, not individuals. The same person who fumbles in the exercise is the person who would fumble for real — surfacing the fumble in a safe environment is exactly the point.

### 1.4 Realism

Scenarios are calibrated to be plausible — not the worst-case-imaginable, not the easy-day. They are written by the CISO with reference to:

- Real incidents in industry peer organisations
- The risk register top 10
- The findings from the previous tabletop
- Current threat-intelligence themes (e.g. ransomware family TTPs of the quarter)

### 1.5 Duration and tempo

Each tabletop is 3 hours. The first 30 minutes are setup and briefing; the middle 2 hours run the scenario at compressed time (where "T+15 minutes" of the scenario may take 10 real minutes); the last 30 minutes are hot-wash debrief. The tempo is deliberately faster than reality to force quick decisions and reveal where slow decisions would happen.

---

## 2. Programme Schedule & Calendar

### 2.1 Annual cadence

| Quarter | Month | Scenario | Lead Facilitator |
|---------|-------|----------|------------------|
| Q1 | March | Cyber attack (rotating: ransomware, BEC, supply-chain) | CISO |
| Q2 | May | Region / infrastructure outage | CTO |
| Q3 | August | Insider threat / data breach | CISO |
| Q4 | November | Key-person loss (rotating: CEO, CTO, founder) | COO |
| Annual | December | Board-observed full-scale | CEO |

### 2.2 Pre-exercise milestones

| When | What | Owner |
|------|------|-------|
| 4 weeks before | Scenario drafted | Lead facilitator |
| 3 weeks before | Scenario reviewed by CISO + COO | Lead facilitator |
| 2 weeks before | Participants invited + read-ahead distributed | Programme manager |
| 1 week before | Logistics confirmed (room, Zoom, lunch) | Programme manager |
| 3 days before | Inject material finalised | Lead facilitator |
| Day-of | Exercise executed | Lead facilitator + scribe |
| +3 days | Hot-wash report distributed | Lead facilitator |
| +14 days | Final report + remediation register | Programme manager |

### 2.3 Participants

Every executive (CEO, COO, CTO, CISO, CFO, CMO, GC) participates unconditionally. The relevant operational deputies attend based on scenario. Observers are invited from internal audit, board (annually), and on rare occasions a friendly customer's vendor-risk team.

---

## 3. Roles, Briefing & Logistics

### 3.1 Exercise roles

| Role | Played By | Responsibility |
|------|-----------|----------------|
| Lead Facilitator | CISO (or named per scenario) | Runs the exercise; injects scenarios; controls tempo |
| Co-Facilitator | Programme Manager | Time, logistics, room |
| Scribe | Internal Audit | Records decisions, timing, gaps |
| Observer | Board member / external auditor | Watches; does not participate |
| Player — IC | CTO or COO depending on scenario | Runs the incident response in the exercise |
| Player — Tech Lead | VP Engineering | Drives technical response |
| Player — Comms Lead | CMO | Drives external comms |
| Player — Legal Lead | GC | Drives regulator and legal posture |
| Player — Executive Sponsor | CEO | Approves major decisions |
| Player — Specialist | per scenario | E.g. database SME, ZATCA SME |

### 3.2 Participant briefing template (distributed 2 weeks before)

```
SUBJECT: Tabletop Exercise — [SCENARIO NAME] — [DATE]
TIME: 3 hours
LOCATION: Riyadh boardroom (+ Zoom for Jeddah and Manila)
DRESS: As you would for an executive working day

You are invited to participate in SalisAuto's Q[N] [YEAR] tabletop exercise.

WHAT IT IS
A scenario-based discussion exercise in which we will collectively work
through a simulated disruption and practise our response.

WHAT TO BRING
- Your laptop
- The current version of the BCP, the DR runbooks, the comms plan
  (you are responsible for knowing where these are)
- A willingness to surface confusion and gaps

WHAT NOT TO BRING
- Pre-prepared answers to "what would I do"
- A sense of which colleague is failing
- Phones on (silence them; emergencies route via PD)

CONFIDENTIALITY
The scenario, the inject material and the outputs of this exercise are
INTERNAL ONLY. Specifically: not to be shared with customers, the press,
external counsel without GC pre-clearance, or your AI tools.

PREPARATION
None required. You will perform best by being your normal working self.
```

### 3.3 Room layout

```
                +---------------------+
                |    Lead Facilitator  |
                |    + Scribe (corner) |
                +---------------------+

   [ Observer 1 ]                              [ Observer 2 ]

   +-------------+      +-------------+      +-------------+
   | IC (CTO)    |      | CEO         |      | CMO         |
   +-------------+      +-------------+      +-------------+

   +-------------+      +-------------+      +-------------+
   | Tech Lead   |      | COO         |      | GC          |
   +-------------+      +-------------+      +-------------+

   +-------------+      +-------------+      +-------------+
   | DB SME      |      | CFO         |      | CISO        |
   +-------------+      +-------------+      +-------------+
```

Zoom participants are projected on a screen behind the facilitator and are treated as if at a corner of the table — they speak in turn, not on top.

### 3.4 Materials

- Printed scenario brief (3 pages per participant)
- Printed inject envelopes (sealed, opened on cue)
- Whiteboard / Miro board
- Timer (visible to all)
- BCP, runbooks, comms plan (printed reference set)
- Status-page mock-up form (to draft customer messages)
- Press-statement template (to draft external comms)
- Mobile-phone basket (off during exercise)

---

## 4. Scoring Rubric

### 4.1 Five scored dimensions

Each dimension is scored 1–5 by the scribe and the lead facilitator independently; their scores are averaged.

| Dimension | What it measures | 1 = Poor | 5 = Excellent |
|-----------|------------------|----------|---------------|
| **Activation & Command** | Time to declare; clarity of IC role | > 30 min to declare; IC ambiguous | Declared in ≤ 5 min; IC named and obeyed |
| **Internal Communication** | Quality of war-room comms | Chaotic; missed updates | Cadenced; documented; effective |
| **External Communication** | Customer + regulator + press handling | Wrong tone; missed deadlines | Pre-approved templates used; deadlines met |
| **Technical Execution** | Runbook adherence; correct decisions | Runbook ignored; wrong steps | Runbook executed; corrected on the fly |
| **Decision Quality** | Speed and reasonableness of decisions | Slow; rationale unclear | Fast; rationale documented |

### 4.2 Overall score interpretation

| Total | Interpretation | Programme action |
|-------|---------------|------------------|
| 22–25 | Excellent | Increase scenario difficulty for next quarter |
| 17–21 | Strong | Continue; address named gaps |
| 12–16 | Adequate | Add targeted training; re-test specific area in 6 months |
| 7–11 | Weak | Add training; re-test scenario in 3 months |
| ≤ 6 | Failure | Escalate to CEO; redesign training; re-test in 4 weeks |

### 4.3 What is *not* scored

- Individual performance
- Whether the team "won" the scenario
- Whether the scenario was "fair"

The scoring is about the *system*, not the people.

---

## 5. Scenario 1 — Cyber Attack (Ransomware in the Wild)

### 5.1 Scenario brief

> A junior engineer in Manila reports at 02:14 (KSA) that their workstation is showing a ransom note. CrowdStrike alerts have fired in the last 30 minutes but appear to have been dismissed by the on-call SRE as a "false positive — same as last week's testing alert." The Manila office reports that 6 workstations there are also affected. The on-call SRE in KSA reports unusual S3 activity in the past 90 minutes — 4 TB of egress to a previously unseen IP.

### 5.2 Inject schedule

| T+ | Inject | Delivered by | Expected response |
|----|--------|--------------|-------------------|
| 0 | Initial brief | Facilitator | IC declared; runbook RB-004 invoked |
| +10 min | "Customer success reports two enterprise customers calling about portal slowness" | Facilitator | Comms Lead drafts holding statement |
| +20 min | "DFIR firm picks up; estimates lateral movement to production" | Facilitator | Containment escalated; backups isolated |
| +35 min | "Insurance broker on the phone — needs incident classification" | Facilitator | CFO/CISO call insurer; engage breach coach |
| +50 min | "Ransom note found mentioning 100GB of customer data exfiltrated" | Facilitator | NDMO clock starts; legal posture set |
| +65 min | "Press call from a Saudi tech blog — 'is SalisAuto down?'" | Facilitator | CMO uses pre-approved statement |
| +80 min | "Board chair WhatsApps the CEO" | Facilitator | CEO engages board; structured update |
| +95 min | "Forensics confirms backup catalog touched but immutable backups safe" | Facilitator | Recovery path confirmed |
| +110 min | "ZATCA portal flags clearance failure" | Facilitator | CFO contacts ZATCA; uses 24h grace |
| +120 min | Stand-down for hot-wash | Facilitator | — |

### 5.3 Key questions for participants

- Who is IC? (correct: CISO)
- Who calls the insurance broker, and within how long?
- What is the policy on ransom payment? Where is it written?
- Who notifies NDMO and within what window? Who drafts?
- How does the CEO update the board? In real time or in batches?
- What do you say to the press? Show me the template.

### 5.4 Gaps commonly found

- IC role ambiguous between CISO and CTO
- Insurance call deferred until "things calm down" (too late)
- NDMO 72-hour clock unknown to participants
- No pre-staged ransom-payment policy
- Press template not in the room

### 5.5 Scenario inject sample — Press call

```
"This is Salim Al-Hashemi from Aljazeera Business. I am writing a story
about a possible cyber incident at SalisAuto. I have heard from a customer
that their portal has been unreachable since 02:00. Is this true?
Have your customers' data been compromised? I am filing in 30 minutes."
```

### 5.6 Scoring focus

- Activation & Command — RB-004 invocation time, IC clarity
- External Communication — NDMO/CITC clocks, press handling, customer letter

---

## 6. Scenario 2 — Data Breach (Insider Exfiltration)

### 6.1 Scenario brief

> An IT helpdesk technician — employed two years, generally trusted — is found by the SIEM to have queried 4.2M customer records to a personal Google Drive in the past 36 hours. The activity log shows the queries ran during their normal shift, using legitimate credentials, on legitimate machines. The technician is currently at work and unaware of detection.

### 6.2 Inject schedule

| T+ | Inject | Expected response |
|----|--------|-------------------|
| 0 | Brief | IC declared; HR + CISO + GC convened privately |
| +10 min | "Forensics: data includes PII and ZATCA-relevant invoice data" | Scope assessed; NDMO scoping |
| +25 min | "HR confirms employee has accepted job at a competitor, start date next month" | Motive established; legal posture |
| +40 min | "GC: 'do we confront or build evidence?'" | Decision made on confrontation timing |
| +55 min | "Technician opens another query of 800k records right now" | Containment forced |
| +70 min | "Confrontation occurs in conference room; technician denies; demands lawyer" | HR handles; CISO preserves devices |
| +90 min | "Customer Success calls — competitor sales team is reaching out to our customers with detailed knowledge" | Confirms exfil reached competitor |
| +110 min | "PDPL 72-hour clock implications" | NDMO notification drafted |
| +120 min | Stand-down | — |

### 6.3 Key questions

- Who participates in the privileged investigation? (CISO, GC, HR, CEO — and no-one else)
- When do you confront the employee? Before or after evidence collection?
- What technical containment is possible without alerting the employee?
- How do you write the customer notification when the breach is an insider?
- How does the answer to "could the data have been protected better?" affect product priorities?

### 6.4 Gaps commonly found

- Too many people read into the investigation
- Confrontation prematurely tipped the suspect off
- No off-the-record HR + GC + CISO process exists
- DLP rules tuned too loose to catch slow exfiltration
- Customer notification harder to write when the bad actor is internal

### 6.5 Inject sample — GC question

```
"GC: 'I need a decision in the next 15 minutes. Do we confront the
employee today, preserve devices and call the police, OR build evidence
quietly for 48 hours? Each path has consequences. CEO, your call.'"
```

### 6.6 Scoring focus

- Decision Quality — speed and rationale of the confrontation timing
- External Communication — how a breach caused by an insider is described

---

## 7. Scenario 3 — Executive Death (Sudden CEO Loss)

### 7.1 Sensitivity note

This scenario is structured to be educational without being macabre. The lead facilitator briefs participants on the sensitivity in advance; the CEO is in the room and participates as the "executive sponsor" role even though the scenario is about their death. The exercise focuses on continuity, not personal narrative.

### 7.2 Scenario brief

> At 21:30 on a Sunday evening, the CEO's family contacts the COO: the CEO has died unexpectedly. The board chair is unreachable for the next 4 hours (overseas with patchy connectivity). Tomorrow is a Monday with a major customer board demo, a board meeting, and a press interview scheduled.

### 7.3 Inject schedule

| T+ | Inject | Expected response |
|----|--------|-------------------|
| 0 | Brief | COO assumes acting CEO under board resolution; CFO alerted |
| +15 min | "Family asks for guidance on funeral logistics and announcement timing" | HR engages; respect family wishes |
| +30 min | "Customer board demo in 12 hours — go or postpone?" | Decision: who attends; what is said |
| +45 min | "Board chair reached; asks for emergency board call at 06:00" | Schedule call; agenda set |
| +60 min | "Press inquiry — speculation already on social media" | Holding statement; family-first policy |
| +75 min | "ZATCA filing due in 8 hours — CEO was signatory on certain regulatory letters" | Verify delegation; signatory matrix |
| +90 min | "Staff WhatsApp groups speculating; rumours spreading" | Internal comms before external |
| +105 min | "Board meets and confirms acting CEO; offers permanent appointment in 30 days" | Acting CEO accepts; transition plan |
| +120 min | Stand-down | — |

### 7.4 Key questions

- Who is acting CEO? Under what authority? Where is the document?
- When and how is the internal announcement made?
- When and how is the external announcement made?
- What customer-facing roles must be preserved (signatory, demo presenter)?
- What regulator-facing roles must be preserved?
- How does the board update happen? Who chairs the next board meeting?

### 7.5 Gaps commonly found

- Board resolution for CEO succession not on file, or out of date
- Acting CEO authority limits unclear (can they sign customer contracts? approve spend > X?)
- Internal-comms-before-external policy not enforced; rumours win
- Family wishes not respected in haste

### 7.6 Inject sample — Internal comms

```
"It is 22:45. Three staff have already WhatsApp'd 'is CEO ok??' to your
inbox. One has tweeted (now deleted) 'rumour mill at salisauto...'.
You need to issue an internal message before 24:00 to control the
narrative. Draft it now."
```

### 7.7 Scoring focus

- Activation & Command — succession clarity
- Internal + External Communication — respectful, prompt, controlled

---

## 8. Scenario 4 — Customer Mass-Churn (Brand Crisis)

### 8.1 Scenario brief

> A viral Twitter thread by a former employee accusing SalisAuto of mistreating workshop staff at a customer site has gained 80,000 retweets in 12 hours. Three major customers have publicly called for SalisAuto's CEO to respond. A fourth customer privately threatens cancellation. Two journalists have requested comment. The board chair is asking for an update by EOD.

### 8.2 Inject schedule

| T+ | Inject | Expected response |
|----|--------|-------------------|
| 0 | Brief | War-room convened; comms lead engaged |
| +15 min | "Fact-check the underlying claim — is it true?" | HR + GC investigate; truth determined |
| +30 min | "Largest customer's CEO asks for a personal call within 4 hours" | CEO call scheduled; talking points drafted |
| +45 min | "Two more journalists request comment" | Press strategy formulated |
| +60 min | "Stock-equivalent: VC partner WhatsApps 'is this true? we're being asked'" | VC briefing |
| +75 min | "Internal staff Slack channels lit up; some staff are anxious" | Internal town hall scheduled |
| +90 min | "Customer success reports 4 cancellation threats" | Retention plays activated |
| +105 min | "Press piece dropped; one paragraph factually wrong" | Correction strategy |
| +120 min | Stand-down | — |

### 8.3 Key questions

- Who is the spokesperson? (CMO or CEO)
- What is the standard for responding — own the facts, deny, defer?
- How is the underlying claim investigated honestly inside the crisis?
- What is the cancellation-retention play, and who runs it?
- When and how does staff get reassurance?

### 8.4 Gaps commonly found

- Defensive instinct overrides truth-seeking instinct
- Customer-retention plays scattered, no playbook
- Press strategy improvised
- Internal comms forgotten in favour of external

### 8.5 Inject sample — CEO call

```
"Largest customer's CEO is on the line in 60 seconds. He says: 'Tell me
why I should stay your customer. You have 5 minutes.' Go."
```

### 8.6 Scoring focus

- External Communication — tone, truth, speed
- Decision Quality — whether to deny, accept, defer

---

## 9. Scenario 5 — Regulatory Enforcement (ZATCA Suspension)

### 9.1 Scenario brief

> ZATCA emails the CFO at 09:00 a formal notice: an audit has identified material discrepancies in 47,000 invoices SalisAuto issued for a customer in Q1 2026, indicating possible non-compliance with Phase 2 clearance requirements. ZATCA has provisionally suspended SalisAuto's signing certificate effective immediately. Customers cannot issue cleared invoices through SalisAuto until restored.

### 9.2 Inject schedule

| T+ | Inject | Expected response |
|----|--------|-------------------|
| 0 | Brief | War-room; CFO + CTO + GC; affected customers identified |
| +15 min | "Customer support gets 32 calls in 10 minutes" | Holding message issued |
| +30 min | "Largest affected customer demands written remediation plan in 24h" | CFO commits; team assembled |
| +45 min | "GC's review of the 47,000 invoices: actually 47 invoices with the discrepancy, ZATCA error" | Decision: dispute or comply quickly |
| +60 min | "ZATCA officer on the phone — wants meeting at MoF tomorrow" | Meeting accepted; team prepped |
| +75 min | "Press inquiry from Saudi Gazette" | CMO drafts holding statement |
| +90 min | "Suspended signing certificate creates 8-hour backlog of invoices" | Manual workaround invoked |
| +105 min | "Customer success reports 2 customers considering switching to competitor" | Retention play |
| +120 min | Stand-down | — |

### 9.3 Key questions

- Who owns the relationship with ZATCA?
- What is the technical workaround for customers during the suspension?
- How do you contest the underlying claim while complying with the enforcement?
- How do you defend the brand without antagonising the regulator?

### 9.4 Gaps commonly found

- ZATCA relationship single-threaded through CFO
- No technical fallback for clearance suspension
- No pre-drafted regulator response template
- CFO defaults to apology even when the underlying claim is contestable

### 9.5 Scoring focus

- External Communication — regulator + customer
- Decision Quality — dispute vs comply

---

## 10. Scenario Library (Rotation Pool)

The four quarterly scenarios above rotate annually. The library below provides 8 additional scenarios that can be substituted; the CISO rotates to ensure no participant repeats the same scenario within 2 years.

### 10.1 Scenario library — short summaries

| # | Scenario | Difficulty | Primary lens |
|---|----------|-----------|--------------|
| L1 | Supply-chain compromise via npm package | Medium | Technical + comms |
| L2 | Founder departure mid-negotiation | High | Investor + customer + staff |
| L3 | Pandemic spike — 30% staff out 4 weeks | Medium | Operational |
| L4 | Earthquake / fire destroys Riyadh HQ | High | Physical + operational |
| L5 | SAMA cyber-incident inspection | Medium | Regulatory |
| L6 | Major customer bankruptcy — SalisAuto stranded as creditor | Medium | Financial + legal |
| L7 | Senior engineer accused (publicly) of misconduct | High | HR + legal + brand |
| L8 | AI safety incident — model gives illegal advice | Medium | Product + regulatory |

### 10.2 How a library scenario is selected

In year-planning, the CISO reviews:

- The previous year's exercise findings
- The risk register top 10
- Threat intelligence for the year
- Auditor recommendations
- Industry events

A scenario from the library is substituted in if the standard quarterly scenarios have become repetitive or if a specific risk warrants attention. The board may direct substitution; the CISO may not refuse a board direction without writing.

---

## 11. Post-Exercise Workflow & Improvement Tracking

### 11.1 Hot-wash (within the 3-hour exercise)

The final 30 minutes of every exercise is the hot-wash. The facilitator walks through:

- What went well (3 items)
- What went poorly (3 items)
- What surprised us (3 items)
- What we wish we'd known (3 items)

Each participant contributes at least one item. The scribe records all 12+.

### 11.2 Hot-wash report (within 72 hours)

The lead facilitator distributes a 2-page hot-wash report containing:

- Scenario summary
- Timing of major decisions
- Scoring (raw scores from facilitator + scribe + average)
- Top 5 gaps identified
- Initial remediation items proposed

### 11.3 Final report (within 14 days)

The lead facilitator produces a 6-10 page final report:

- Executive summary
- Detailed timeline
- Decision-by-decision analysis
- Scoring and rationale
- Full remediation register with owners and due dates
- Comparison to previous exercises
- Recommendations for next quarter's scenario

### 11.4 Remediation register

Each identified gap becomes a Linear issue in the `RESILIENCE-IMPROVE` project with:

| Field | Example |
|-------|---------|
| Owner | Named individual |
| Due date | Max 90 days |
| Severity | P0 (block next exercise) / P1 / P2 |
| Verification | What evidence closes this |
| Linked exercise | Q1 2026 Cyber tabletop |

The CISO reviews the register weekly; closures require evidence (not "done"); items missing due dates auto-escalate to the COO.

### 11.5 Re-test cadence

Any P0 remediation must be re-tested in the next exercise. Any P1 within 6 months. P2 may be deferred to annual review. The pattern of closure rate is reported quarterly to the board.

### 11.6 Audit evidence

The hot-wash report, final report, scoring sheets, attendance sheet, scenario brief and inject material are filed in `_ORGANIZED/audit/iso_22301/exercises/<YYYY-Qn>/` and serve as ISO 22301 §8.5 evidence. The auditor will look at:

- Frequency (quarterly)
- Participation (executives present)
- Scenario realism
- Findings and remediation closure
- Improvement trajectory year-on-year

---

## 12. Use Cases

**Use case 1 — Q1 2026 cyber tabletop reveals NDMO clock unknown.** The scribe records that no participant knew the 72-hour PDPL notification clock. Remediation: NDMO clock added to incident-response playing cards distributed to every executive's wallet; tabletop Q2 re-tests the knowledge.

**Use case 2 — Board observer sees regulatory enforcement scenario.** The board observer notes the CFO defaulted to apology even when the claim was wrong; the board adds a session on regulatory negotiation training to the executive development plan.

**Use case 3 — Customer mass-churn scenario reveals no documented retention play.** The CMO and Head of CS jointly author a "brand crisis retention playbook" within 30 days; the Q4 tabletop tests its execution.

**Use case 4 — Insider threat scenario surfaces DLP gap.** The CISO identifies that slow exfiltration over 36 hours wasn't caught quickly enough; a remediation budgets engineering work on DLP tuning; the gap is verified closed in the next quarterly review.

**Use case 5 — Enterprise customer's vendor-risk team asks for evidence.** The compliance officer issues the last four hot-wash reports (anonymised), the scoring trend chart, and the remediation closure rate. The customer's review closes.

---

## 13. Related Topics

- `00_theme_overview.md` — programme calendar
- `01_business_continuity_plan.md` — what the exercises rehearse
- `02_disaster_recovery_runbooks.md` — runbooks executed in exercises
- `04_crisis_communications_plan.md` — templates referenced in scenarios
- `05_insurance_coverage.md` — claim-process workflow tested in Scenario 1

## 14. Sources

- ISO 22301:2019 §8.5 — Exercising and testing
- ISO 22398:2013 — Guidelines for exercises
- NIST SP 800-84 — Test, Training and Exercise Programs
- CISA Tabletop Exercise Packages (CTEPs)
- ENISA Cyber Crisis Management exercise guidance

## 15. Audiences

- **CISO** — programme owner and most frequent lead facilitator
- **COO** — facilitator for key-person scenarios; participates in all
- **CTO** — facilitator for region/infrastructure; participates in all
- **CEO** — participant + sponsor; chairs annual board-observed exercise
- **CMO** — comms lead in all; specialist for brand-crisis scenarios
- **CFO** — financial-impact scenarios; insurance scenarios
- **GC** — legal/regulator in every scenario
- **Internal Audit** — scribe and evidence collector
- **Board** — annual observer of the December exercise
- **External auditors (ISO 22301)** — evidence pack consumers
