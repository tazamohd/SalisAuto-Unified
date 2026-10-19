# Six Sigma in Automotive Service: DMAIC for the Saudi Workshop

## Executive Summary

Six Sigma is the systematic reduction of process variation through data-driven projects executed by trained practitioners. For an automotive workshop, the methodology is uniquely well-suited: services are repeatable, defects (rework, comebacks, mis-billings) are measurable, and the cost of poor quality is large and traceable. SalisAuto's Six Sigma practice translates DMAIC into a workshop-native form, with project charters anchored to the customer's own data, statistical analyses pre-built into the BI module, and certification pathways that allow service advisors, technicians, and supervisors to earn Yellow-, Green-, and Black-Belt qualifications without leaving the platform. This document explains the full Six Sigma curriculum for Saudi garages: the DMAIC framework adapted to service environments, the most valuable project topics (job-card cycle time, first-time-fix rate, parts-shortage prevention, comeback rate, invoice accuracy), the statistical toolkit and how SalisAuto pre-calculates it for non-statistical users, the certification structure and HRDF eligibility, common project failure modes and how to avoid them, and a portfolio approach to running 8-15 projects per year inside a single garage. Together these elements convert Six Sigma from an academic exercise into a measurable revenue and margin uplift program.

## Table of Contents

1. Foundations: What Six Sigma Means in Service
2. The DMAIC Framework for the Workshop
3. Phase 1 — Define
4. Phase 2 — Measure
5. Phase 3 — Analyze
6. Phase 4 — Improve
7. Phase 5 — Control
8. Statistical Toolkit Without the Statistics Degree
9. Top 12 Garage Project Topics
10. Certification: Yellow, Green, Black Belt
11. Common Failure Modes
12. The Project Portfolio Approach
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. Foundations: What Six Sigma Means in Service

Six Sigma was born in 1986 at Motorola as a manufacturing methodology and was generalized in the 1990s by GE, Allied Signal, and the broader corporate world. The name comes from the statistical aspiration that a process operating at "six sigma" capability produces only 3.4 defects per million opportunities — a level of consistency unattainable in most service settings but useful as a guiding north star.

In an automotive workshop, the equivalent of a manufacturing defect is any of the following: a vehicle that comes back for the same complaint within 30 days (comeback), a job that requires unplanned rework before delivery, an invoice line item that is corrected after the customer disputes it, a part that is wrongly ordered or wrongly fitted, a promised pick-up time that is missed, a quote that materially understates the final bill. Each of these is a defect in a service operation and each is countable. The cost of these defects — measured in rework labor, comeback warranty cost, customer churn, parts waste, and advisor time — typically runs 12-22% of garage revenue. Reducing that cost by even 30% releases enormous margin without selling a single extra hour.

The Six Sigma philosophy rests on three claims. First, *variation is the enemy of quality*: a process that sometimes does the right thing is no good. Second, *data beats opinion*: the technician's recollection that "we have a parts problem" is less useful than a Pareto chart showing which 3 SKUs cause 64% of stockouts. Third, *projects, not programs*: improvement is delivered by discrete, time-boxed, scoped projects with measurable outcomes — not by exhortations.

These claims travel well into Saudi garages. The skill is in adapting tools to a service context with smaller sample sizes, less normally distributed data, and a higher human element than in factory environments.

## 2. The DMAIC Framework for the Workshop

DMAIC is the project execution backbone of Six Sigma. It stands for Define, Measure, Analyze, Improve, Control. A workshop DMAIC project typically runs 10-16 weeks and is led by a Green-Belt with team members including the relevant supervisor, two or three frontline operators, and a sponsoring manager. SalisAuto's DMAIC Project Tracker enforces phase gates: a project cannot move from Measure to Analyze until the data plan has been completed, signed off, and a minimum data window collected.

```
DEFINE        MEASURE       ANALYZE       IMPROVE       CONTROL
2 wks         3 wks         3 wks         4 wks         3 wks
─────         ───────       ───────       ───────       ───────
Charter       Data plan     Root cause    Solutions     SOP
Scope         Baseline      Hypothesis    Pilot         Audit
Sponsor       MSA           Statistical   Validation    KPI lock
Team          Pareto        analysis      Rollout       Handover
```

### 2.1 Phase Gates

Each gate is a 30-minute review with the project sponsor where the team presents the phase deliverable. A failed gate sends the team back to redo work, not forward with placeholders. This discipline is the difference between Six Sigma that delivers and Six Sigma that becomes ceremony.

## 3. Phase 1 — Define

The Define phase produces a project charter that answers seven questions: What is the problem? Why does it matter (financially)? Who is the customer? What is in scope and out of scope? Who is on the team? What is the timeline? What does success look like?

A workshop charter must be ruthlessly narrow. The mistake new Green-Belts make is choosing problems like "improve customer experience." A proper charter reads more like: "Reduce the cycle time for diagnostic-only job cards on petrol passenger vehicles in Bay 3 and Bay 4 from a current median of 92 minutes to a target median of 60 minutes, over a 14-week period, with expected annualized labor recovery of SAR 184,000."

Two tools are central. The SIPOC (Suppliers, Inputs, Process, Outputs, Customers) diagram forces the team to articulate the process boundary. The Voice of Customer to Critical-to-Quality (VoC-to-CTQ) translation forces the team to convert a vague customer want ("car ready faster") into measurable specifications ("diagnostic complete within 75 minutes from vehicle drop, 90% of time").

```
SIPOC for "Diagnostic-Only Cycle Time"

Suppliers       Inputs          Process              Outputs         Customers
─────────       ──────          ───────              ───────         ─────────
Customer        Vehicle         1. Reception         Diagnosis       Customer
Advisor         Complaint       2. Bay assign       Quote           Advisor
Parts dept     Tools            3. Initial road     Time stamp      Mgmt
                 Scan tool        test                report
                 Tech avail      4. Scan
                                 5. Visual insp
                                 6. Findings
                                 7. Advisor brief
```

### 3.1 Cost-of-Poor-Quality Estimation

A charter that lacks a financial number rarely survives sponsor scrutiny. SalisAuto's project tracker requires the team to estimate the annualized cost of the defect being attacked. Rough but defensible numbers are sufficient. For comebacks, the standard estimate is *comeback rate × annual job volume × average rework hours × loaded labor cost + estimated parts cost × 1.4* (the multiplier captures customer lifetime value erosion). Sponsors learn to expect the financial estimate at the Define gate.

## 4. Phase 2 — Measure

Measure is where amateur Six Sigma efforts collapse. The team writes a charter, jumps to solutions, and never properly characterizes the baseline. The discipline of Measure is to slow down and answer: how often does the defect actually occur, in what pattern, and is our measurement reliable?

### 4.1 Data Collection Plan

The data plan specifies: which variable is being measured (Y), what unit (minutes, %, count), the measurement method (timestamp in SalisAuto, manual log, audit observation), the sample size required, the duration of observation, the segmentation variables (by bay, by technician, by vehicle make), and the data owner.

SalisAuto's BI module pre-calculates the most common service metrics and exposes them through a Project Data Pack — a one-click report that pulls the relevant baseline data for a chosen KPI over a chosen window. This saves the typical team 8-15 hours of manual data extraction.

### 4.2 Measurement System Analysis (MSA)

If two technicians watching the same diagnostic measure cycle time differently — one starting the clock at key-on, the other at bay entry — the data is unreliable. MSA is the practice of confirming that the measurement system itself produces consistent values. Gauge R&R studies are the formal statistical version; for service projects a lightweight operational definition exercise — having three observers independently measure the same five jobs and comparing results — usually suffices.

### 4.3 Baseline Capability

Once the data plan is executed, the team computes baseline capability: mean, standard deviation, distribution shape, and (if a specification exists) the Cp and Cpk indices. A capability below 1.0 indicates a process incapable of meeting its specification.

```
Cycle Time (minutes) Histogram — Baseline
n=87 jobs over 21 days

  0-30  |
 30-45  |████
 45-60  |████████████
 60-75  |██████████████████████  ← median 72
 75-90  |█████████████████
 90-120 |████████████  ← upper 75-min spec breached 47% of time
 120+   |████████
```

## 5. Phase 3 — Analyze

The Analyze phase asks: why does the defect happen? The team generates hypotheses about root causes, then tests them with data.

### 5.1 Fishbone (Ishikawa) Diagram

The fishbone is the canonical brainstorming tool. The defect is the head; the bones are categories of possible cause. In service, the standard categories are the 6Ms: Man (people), Machine (tools and equipment), Method (procedure), Material (parts and consumables), Measurement, and Mother Nature (environment).

```
                    Man            Method
                     │              │
   Cert level ───────┤              ├──── Procedure
   Experience ───────┤              ├──── Hand-offs
   Fatigue ──────────┤              ├──── Sequence
                     │              │
                     └──────┬───────┘
                            │
                  [Cycle Time > 75 min]
                            │
                     ┌──────┴───────┐
                     │              │
   Scan tool   ──────┤              ├──── Parts wait
   Lift wait  ───────┤              ├──── Tool shared
                     │              │
                  Machine          Material
```

### 5.2 The 5-Whys

For each plausible root cause on the fishbone, the team asks "why" five times. The mechanical discipline of five iterations exposes the deeper cause. A surface complaint of "parts not available" might trace to a root cause of "supplier minimum-order quantity exceeds our usage rate, so we run out before reordering becomes economical."

### 5.3 Pareto Analysis

Vilfredo Pareto's observation that 80% of effects come from 20% of causes holds reliably in workshops. The Pareto chart of comeback reasons typically shows 4-6 root issues responsible for 70-85% of comebacks. Pareto turns "lots of problems" into "two problems to fix this quarter."

### 5.4 Hypothesis Testing

For Green-Belt projects, simple statistical tests confirm or deny suspected differences. Is the cycle time really longer for SUVs than for sedans? A two-sample t-test answers it. Is the comeback rate higher for one technician than another? A two-proportion z-test. SalisAuto pre-packages these tests in the BI module: the user selects two segments and one metric and the platform returns p-value, confidence interval, and a plain-language interpretation.

## 6. Phase 4 — Improve

Improve generates, prioritizes, and pilots solutions to the validated root causes.

### 6.1 Solution Brainstorming

The team generates as many solution ideas as possible — quantity before quality. For each idea, the team scores Impact (1-5) and Ease of Implementation (1-5), plotting them on a 2x2. High-impact, easy ideas are pursued first.

### 6.2 Poka-Yoke (Mistake-Proofing)

The most durable solutions remove the possibility of error rather than asking people to be more careful. Examples in a workshop: a torque-stick set color-coded by spec so a wrong wrench cannot be used; a parts-bin layout where the slot for the wrong part is physically blocked; a SalisAuto job-card workflow that will not advance to "delivered" until a sign-off photograph has been uploaded.

### 6.3 Pilot Design

Solutions are piloted before being rolled out. A pilot specifies the scope (which bays, which jobs, what duration), the success criteria (the KPI and the threshold), the rollback plan, and the comparison group (often the un-piloted bays as a contemporaneous control).

### 6.4 Validation

After the pilot window, the team re-measures the KPI and runs the same statistical test used in Analyze. A successful pilot is one where the improvement is both *statistically significant* and *practically significant* (large enough to matter to the sponsor).

## 7. Phase 5 — Control

The improvement is real only if it sustains. Control creates the mechanisms to lock in the gain.

### 7.1 Standard Operating Procedure

The new way of working is documented in a versioned SOP, stored in SalisAuto's Standard Work Library, signed off by the sponsor, and trained out to all relevant staff. Training-completion is tracked per person and surfaced on the supervisor dashboard.

### 7.2 Visual Management

A laminated single-page visual goes up in the bay, summarizing the new procedure with photos. Visual management is what keeps the practice alive when the project team disbands.

### 7.3 Statistical Process Control (SPC)

The KPI being controlled is added to a control chart. Upper and lower control limits are set based on the post-improvement variation. When the chart shows a point outside limits, a trigger, or a trend, an alert is generated and a designated owner investigates within 24 hours. SalisAuto's BI module hosts SPC charts native to the platform.

### 7.4 Audit Cadence

A monthly audit (15 minutes, checklist-based) confirms the new procedure is being followed. A drop in audit score triggers a refresh of training, a coaching conversation, or a re-opening of the project.

### 7.5 Handover

The project is formally closed and ownership transferred to the operating supervisor. The closing document records baseline KPI, achieved KPI, financial benefit, lessons learned, and any unresolved issues parked for a future project. The team is recognized publicly — closing recognition is critical to sustaining the program.

## 8. Statistical Toolkit Without the Statistics Degree

A persistent fear among workshop operators is that Six Sigma requires statistical sophistication they do not have. SalisAuto solves this in three ways.

First, the BI module pre-packages every statistical test a Green-Belt project will need: descriptive statistics, normality tests, t-tests, ANOVA, chi-square, correlation, regression, control charts. The user does not write formulas; they choose variables from a menu and the platform produces the result with an interpretation paragraph.

Second, the training curriculum focuses on *which* test to use and *how to interpret* the result, not on hand-calculating it. Green-Belts can identify when a project needs an ANOVA without being able to derive the F-statistic by hand.

Third, every certification includes a chartered project mentored by a Black-Belt coach. The coach catches statistical mis-application before it produces wrong conclusions.

### 8.1 The Top Seven Tools

The seven tools that cover 85% of workshop projects are: histogram, Pareto chart, fishbone, run chart, control chart, scatter plot, and box plot. Mastery of these seven, plus the discipline of measurement system analysis, is sufficient for the vast majority of project work.

## 9. Top 12 Garage Project Topics

The SalisAuto Black-Belt team has catalogued the most common and highest-value project topics that recur across Saudi garages. New Green-Belts are encouraged to select from this catalogue rather than invent novel topics; pre-validated topics carry charter templates, expected benefit ranges, and lessons-learned libraries.

| # | Topic | Defect Y | Typical baseline | Achievable target | Annualized benefit (SAR, 10-bay garage) |
|---|-------|----------|------------------:|------------------:|-----------------------------------------:|
| 1 | Diagnostic cycle time | Minutes per diag job | 92 | 60 | 240,000 |
| 2 | First-time-fix rate | % | 72 | 88 | 380,000 |
| 3 | Parts-driven delays | % of jobs delayed | 22 | 6 | 290,000 |
| 4 | Comeback rate | % | 11 | 4 | 210,000 |
| 5 | Invoice dispute rate | % | 6 | 1.5 | 120,000 |
| 6 | Advisor close rate on add-ons | % | 25 | 42 | 510,000 |
| 7 | Bay utilization (productive) | % | 52 | 72 | 640,000 |
| 8 | Customer wait time | Minutes | 35 | 15 | 95,000 |
| 9 | Parts mis-pick rate | % | 4.2 | 0.8 | 78,000 |
| 10 | Quote-to-actual variance | % | 17 | 5 | 130,000 |
| 11 | Estimation accuracy on labor | % within ±15% | 64 | 90 | 165,000 |
| 12 | Insurance claim turnaround | Days | 8.4 | 3.2 | 110,000 |

A 10-bay garage that completes four projects per year from this list typically captures SAR 800K-1.4M of annualized benefit, well above the SAR 60-100K cost of certification, coaching, and Excellence subscription.

## 10. Certification: Yellow, Green, Black Belt

SalisAuto Academy issues three levels of certification. Each is co-branded with a Saudi educational institution to qualify for HRDF reimbursement under the Saudi Skills Verification Program where applicable.

### 10.1 Yellow Belt — 4 days

Yellow-Belt is the foundation course. It covers the DMAIC framework at an awareness level, the seven basic tools, the language of Six Sigma, and the role of a team member on a project. Yellow-Belts do not lead projects; they participate. SalisAuto's standard is that every service advisor and lead technician at an Excellence customer holds Yellow-Belt within 18 months of subscription start. The course is delivered in Arabic or English, with a workshop-anchored case study using the customer's own data.

### 10.2 Green Belt — 10 days plus chartered project

Green-Belt leads projects. The curriculum covers the full DMAIC framework, statistical analysis to a working depth (tests, ANOVA, regression, SPC), facilitation skills, and change management. Green-Belt certification requires completion of a chartered project producing measurable benefit, defended in front of a mentor panel. Service supervisors, parts managers, and operations managers are the typical targets. A garage with 3-5 Green-Belts in place can sustain a portfolio of 8-12 active projects.

### 10.3 Black Belt — 20 days plus two chartered projects and thesis

Black-Belt is for full-time process leaders or senior operations managers. The curriculum adds advanced statistics (Design of Experiments, multivariate analysis, advanced SPC), program management, project portfolio prioritization, and mentor-coaching skills. Black-Belt graduates are expected to mentor Green-Belts, run the company-wide improvement portfolio, and serve as internal facilitators for Kaizen events.

### 10.4 HRDF Eligibility

Under current HRDF program rules, Yellow- and Green-Belt courses delivered by approved providers and resulting in recognized certification qualify for partial reimbursement of training cost for Saudi national employees. SalisAuto Academy maintains the necessary accreditation and handles the paperwork on the customer's behalf — typically reducing net training cost by 40-60% for Saudi staff.

## 11. Common Failure Modes

Six Sigma initiatives fail in predictable ways. SalisAuto's coaches are trained to spot the warning signs early.

### 11.1 Solutions in Search of Problems

Teams who skip Define and Measure rush to a solution they had in mind from the start. Symptom: the charter is vague; the baseline data is absent or selective. Cure: enforce the phase gate; reject any project that arrives at Improve without a documented baseline.

### 11.2 Boil-the-Ocean Scope

Charters that promise "improve the workshop" deliver nothing. Symptom: the SIPOC diagram is missing or covers half the business. Cure: a one-sentence test — if you cannot explain the problem to a new hire in 20 seconds, your scope is too wide.

### 11.3 Manager Veto

The sponsor pulls rank in Improve and overrides the team's data-driven recommendation in favor of their own intuition. Cure: explicit sponsor sign-off at Define on the principle that data-validated solutions will be implemented even when uncomfortable, with a clear escalation path if business-critical issues emerge.

### 11.4 The Heroic Green-Belt

One person carries the project; the team contributes nothing. The improvement collapses when the hero leaves. Cure: visible attendance tracking; reassignment if attendance drops; charter requirements that mandate non-supervisor team members.

### 11.5 No Control Plan

The team disbands at the end of Improve. Three months later the KPI has reverted. Cure: Control gate cannot be passed without an SOP, an audit cadence, an SPC chart, and a named owner.

### 11.6 Certification Without Practice

Staff earn Yellow-Belt certificates and never participate in a real project. Symptom: certification rate climbs but project portfolio is empty. Cure: link certification to project participation in the customer's KPI dashboard; Yellow-Belt without one project of involvement within six months requires recertification.

## 12. The Project Portfolio Approach

A single project delivers a single result. A *portfolio* of 8-15 projects per year delivers transformational change. The portfolio is governed by a quarterly review where the operations leader prioritizes new projects against strategic objectives, retires completed ones, and reallocates resources.

```
Portfolio Health Snapshot — Sample 10-Bay Garage, Year 2
─────────────────────────────────────────────────────────
Active:        9 projects   Avg duration: 13 weeks
Completed:    11 projects   Total realized benefit: SAR 1.84M
On hold:       2 projects   (paused for system upgrade)
Cancelled:     1 project    (rescoped after early discovery)

Belt distribution:
  Black     1   (Operations Manager)
  Green     5   (Supervisors, Parts Mgr)
  Yellow   23   (Advisors, Technicians)

Portfolio coverage:
  Cycle time projects:        3
  Quality / defect projects:  4
  Capacity projects:          2
  Customer experience:        2
```

Portfolio prioritization is supported by a simple scoring rubric: expected annualized benefit, strategic alignment (1-5), effort (low/med/high), and dependency on other projects. Projects scoring high benefit, high alignment, and low effort start first.

## 13. Use Cases

**Case 13.1 — Diagnostic Cycle Time Project, Riyadh, 14 weeks.** Green-Belt: service supervisor. Baseline median 92 minutes, target 60. Root causes: scan-tool sharing across 6 bays caused 22-minute average wait; advisor briefing happened mid-diagnosis rather than at end. Solutions: invested SAR 11,000 in a second scan tool; restructured advisor briefing to end-of-diagnosis only. Result: median 58 minutes, statistically significant. Annualized labor recovery: SAR 192,000.

**Case 13.2 — First-Time-Fix DMAIC, Jeddah Branded Service Center.** Baseline 71%, target 88%. Pareto identified that 58% of comebacks were in three vehicle families with shared root cause: incomplete diagnostic protocol for intermittent electrical issues. Solution: introduced a structured 12-point intermittent-fault SOP; supplied 3 technicians with manufacturer-specific training. Result: first-time-fix 86% sustained over six months.

**Case 13.3 — Parts Mis-Pick Project, Dammam, 9 weeks.** Baseline 4.2% wrong-part picks; target 1%. Root cause: VIN-to-part lookup happened twice — once by advisor, once by parts clerk — with version mismatches. Solution: single source of truth in SalisAuto parts module with locked workflow. Result: 0.7% mis-pick rate; SAR 84,000 annualized recovery.

**Case 13.4 — Insurance Claim Turnaround, Multi-Location Group.** Baseline 8.4 days, target 3 days. Solution: digitized claim file with SalisAuto integration to top three insurers' portals; SLA tracking dashboard. Result: 3.1 days; quoted as a competitive differentiator in dealer-group bids.

**Case 13.5 — Failed Project: "Improve Customer Satisfaction".** A Green-Belt's first attempt. No CTQ tree, no specific KPI, no baseline. Coach intervened at Measure gate, helped re-scope to "reduce wait time at vehicle delivery from 18 to 7 minutes". Re-launched as a different project; completed successfully. The original charter became a teaching example of poor scoping.

## 14. Related Topics

- Theme 14 / 00 — Theme Overview
- Theme 14 / 02 — Lean Workshop Design (complementary methodology)
- Theme 14 / 03 — Kaizen Events (rapid-cycle improvement)
- Theme 14 / 06 — First-Time-Fix Rate Optimization (the canonical DMAIC topic)
- Topic 18 — Reporting and BI (the data and analytics substrate)
- Theme 09 — HR Talent Strategy (certification administration)

## 15. Sources

- Pyzdek and Keller, *The Six Sigma Handbook* (5th ed., 2018)
- George, *Lean Six Sigma for Service* (2003)
- Breyfogle, *Implementing Six Sigma* (2nd ed., 2003)
- ISO 13053-1:2011 Quantitative methods in process improvement — Six Sigma — Part 1: DMAIC methodology
- ASQ Body of Knowledge — Six Sigma Yellow, Green, Black Belt
- HRDF Saudi Skills Verification Program documentation
- SalisAuto Project Library — 80+ completed projects 2023-2025

## 16. Audiences

- Operations Managers and General Managers
- Service Supervisors (Green-Belt candidates)
- Service Advisors and Senior Technicians (Yellow-Belt)
- HRDF program administrators
- SalisAuto Customer Success and Industrial Engineering
- Quality and process improvement consultants in the Saudi market
