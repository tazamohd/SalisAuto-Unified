# Quality Function Deployment (QFD) for the Saudi Workshop: From Customer Needs to Process Controls

## Executive Summary

Quality Function Deployment (QFD) is the structured methodology for translating customer requirements through a cascade of matrices into engineering specifications, process designs, and operational controls — ensuring that every operational decision can be traced back to a real customer need. Developed at Mitsubishi's Kobe shipyard in 1972 and brought to maturity by Toyota and Akao, QFD is best known for the House of Quality, the signature matrix that crosses customer requirements with engineering characteristics. For SalisAuto's SLIS-GMS customers, QFD is the discipline that prevents the common workshop pathology of "operational improvements that customers do not notice." This document presents the full QFD curriculum for Saudi garages: the four-phase cascade adapted to a service environment, the House of Quality construction step-by-step, the engineering correlation roof, the planning matrix and target prioritization, the cascade into process parameters and operational controls, integration with VoC and Hoshin Kanri, common construction errors, and a roll-out pattern that delivers a fully-cascaded service design in 12-16 weeks.

## Table of Contents

1. Foundations: Why QFD Belongs in Service
2. The Four-Phase QFD Cascade
3. The House of Quality
4. Phase 1 — Customer Requirements to Engineering Specifications
5. Phase 2 — Engineering Specifications to Process Parameters
6. Phase 3 — Process Parameters to Operational Controls
7. Phase 4 — Operational Controls to Standard Work
8. Construction Errors and Recovery
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Foundations: Why QFD Belongs in Service

A workshop that invests in operational improvement without QFD discipline tends to optimize what is easy to measure rather than what customers care about. Bay throughput goes up; CSAT does not move. First-time-fix improves on the dashboard; comebacks stay the same. The improvements are real but disconnected — they were chosen because they were measurable, not because they were what customers needed.

QFD prevents this disconnection by requiring an unbroken trace from customer need to process control. Every operational control has an antecedent process parameter; every process parameter has an antecedent engineering specification; every engineering specification has an antecedent customer requirement; every customer requirement has an antecedent VoC source. The trace is auditable. The discipline is what makes operations strategically coherent.

Three convictions underpin the methodology. First, *the customer voice must lead every design decision* — without the trace, business assumptions silently override customer needs. Second, *cascade preserves intent* — single-step translation (need → operation) loses too much detail; four-phase cascade with explicit matrices preserves the chain. Third, *prioritization is mathematical, not political* — the House of Quality produces weighted importance scores that discipline competing claims.

For Saudi workshops, QFD applied at the service-design level — what does a "premium oil change" experience look like? — produces designs that customers immediately recognize as valuable. Applied at the service-recovery level — what does the recovery protocol for a complaint look like? — it produces processes that turn complaints into loyalty. Applied at the new-site-design level, it produces facilities and workflows that work for customers from day one rather than after 18 months of iteration.

## 2. The Four-Phase QFD Cascade

The Akao four-phase model is the workshop-applicable version of QFD.

```
   PHASE 1                PHASE 2                PHASE 3                PHASE 4
   ─────────              ─────────              ─────────              ─────────
   Customer       ──────► Engineering    ──────► Process       ──────► Operational
   Requirements           Specifications         Parameters             Controls
                                                                        + SOPs
   "What"                 "How"                  "How well"             "Who/when"

   House of               Spec ↔ Process         Parameter ↔            Control ↔
   Quality                Matrix                 Control Matrix         Std Work
```

Each phase consumes the outputs of the previous phase. The output Hows of Phase 1 become the input Whats of Phase 2; the output Hows of Phase 2 become the input Whats of Phase 3. The discipline is preserving the prioritization weights through the cascade.

### 2.1 Phase Boundaries

For a workshop, the phase boundaries map to:

| Phase | What (input) | How (output) | Owner |
|-------|--------------|--------------|-------|
| 1 | Customer requirements | Engineering specifications | Service design team |
| 2 | Engineering specs | Process parameters | Operations + IT |
| 3 | Process parameters | Operational controls | Supervisors + QA |
| 4 | Operational controls | Standard work + KPIs | Frontline + training |

### 2.2 Cascade Timeline

A typical full four-phase cascade for a service redesign runs 12-16 weeks: Phase 1 in 4 weeks, Phase 2 in 3 weeks, Phase 3 in 3 weeks, Phase 4 in 3 weeks plus 3 weeks of pilot and validation.

## 3. The House of Quality

The House of Quality is the centerpiece matrix of Phase 1 — the rest of QFD is, in a sense, the cascade of additional matrices that follow it. The House gets its name from its layout: rooms for inputs, a roof for correlations, walls and floor for relationships.

```
                          ┌─────────────┐
                          │   ROOF      │
                          │ HOW × HOW   │
                          │correlations │
                          └─────────────┘
   ┌──────────┐  ┌──────────────────────┐  ┌──────────┐
   │ CUSTOMER │  │  RELATIONSHIPS       │  │ PLANNING │
   │ REQUIRE- │  │  WHAT × HOW          │  │ MATRIX   │
   │ MENTS    │  │  (impact strength)   │  │          │
   │ (WHATs)  │  │                      │  │ Imp / Cur│
   │          │  │                      │  │ Tgt /Ratio│
   └──────────┘  └──────────────────────┘  └──────────┘
                 ┌──────────────────────┐
                 │ ENGINEERING TARGETS  │
                 │ (target values)      │
                 ├──────────────────────┤
                 │ ENG. IMPORTANCE      │
                 │ (weighted scores)    │
                 ├──────────────────────┤
                 │ COMPETITIVE BENCH    │
                 └──────────────────────┘
```

### 3.1 The Six Rooms

**Left wall — Customer Requirements (WHATs).** From the CTQ tree (Theme 14 / 03). Each row is a customer requirement. Typical count: 15-25 rows.

**Ceiling — Engineering Specifications (HOWs).** The technical or operational specifications that, if delivered, satisfy the requirements. Typical count: 20-35 columns.

**Center — Relationship matrix.** Each cell receives a 1 / 3 / 9 score (weak / medium / strong) indicating the strength of the relationship between that requirement (row) and that spec (column). Empty cells indicate no meaningful relationship.

**Roof — Spec correlations.** Each spec is correlated with each other spec on a 5-symbol scale: strong positive, positive, none, negative, strong negative. Negative correlations are critical — they reveal tradeoffs that must be designed around.

**Right wall — Planning matrix.** Customer importance (1-5), current performance, target performance, improvement ratio, sales-point multiplier, weighted absolute importance, weighted relative importance.

**Floor — Engineering bottom row.** Each spec's importance is calculated by summing across the relationship column weighted by the customer importance. Targets, competitive benchmarks, and feasibility scores are added.

### 3.2 The Math

For each engineering specification j:

```
   Importance_j = Σ (Customer_Importance_i × Relationship_ij)
                  i

   where Relationship_ij ∈ {0, 1, 3, 9}
```

The result is a weighted score per spec. The specs are then sorted by importance; the top 30-40% of specs typically account for 70-80% of customer-driven priority. These are the design priorities for the service.

### 3.3 Worked Example: Express Service Lane Design

A 4-bay express lane design produced this top of House (abbreviated):

```
   WHAT (need)                Imp   Spec A  Spec B  Spec C  Spec D  ...
   ──────────────             ───   ──────  ──────  ──────  ──────
   Done in under 60 min        5     9       3       0       9
   Cost as quoted              5     0       0       9       3
   Updates while waiting       4     0       9       0       1
   Comfortable wait area       3     0       1       0       0
   Trust the work              5     3       3       9       3
   ...

   Imp_Spec_A = 5×9 + 5×0 + 4×0 + 3×0 + 5×3 = 60
   Imp_Spec_B = 5×3 + 5×0 + 4×9 + 3×1 + 5×3 = 69
   Imp_Spec_C = 5×0 + 5×9 + 4×0 + 3×0 + 5×9 = 90
   Imp_Spec_D = 5×9 + 5×3 + 4×1 + 3×0 + 5×3 = 79
```

Spec C scores highest in this example — it is the engineering specification most strongly linked to high-importance customer requirements. The team's design effort prioritizes Spec C.

## 4. Phase 1 — Customer Requirements to Engineering Specifications

### 4.1 Constructing the WHAT Wall

The customer requirements come from the CTQ tree (Theme 14 / 03). Each requirement is phrased in *solution-neutral* customer language: "I want my car ready when promised" rather than "scheduling system should be accurate." The neutrality preserves design freedom.

### 4.2 Constructing the HOW Ceiling

Engineering specifications are *measurable, design-relevant characteristics*. They are not solutions; they are properties of the solution that can be measured. For express service:

- Vehicle drop-to-bay-entry time
- Diagnostic cycle time
- Quote-to-customer turnaround
- Update frequency per job
- Bay-side display visibility
- Total in-bay time
- Quote-to-actual variance

A common error is to put solutions (e.g., "tablet at reception") into the HOW row instead of specifications (e.g., "advisor-to-customer interaction time"). Solutions are constraints; specifications are properties to optimize.

### 4.3 Scoring the Relationships

The relationship-scoring session takes 4-6 hours with a cross-functional team: service manager, lead technician, customer experience lead, advisor representative, SalisAuto consultant. The team works through every cell using the 0/1/3/9 scale. Discipline matters: the temptation to score everything as 3 produces a useless matrix.

### 4.4 The Roof

The roof reveals tradeoffs. Strong negative correlations are flagged for design attention:

```
   Spec X: Total in-bay time
   Spec Y: Diagnostic thoroughness

   Roof entry: STRONG NEGATIVE — faster bay time tends to
   reduce diagnostic thoroughness unless deliberately designed
   around (e.g., pre-bay diagnostic station).
```

The design team must explicitly address each negative correlation: accept the tradeoff, redesign to eliminate it, or invest in technology that decouples the variables.

### 4.5 Targets and Competitive Benchmarks

For each high-importance spec, the team sets a target value (the engineering target the design must achieve) and benchmarks against two or three competitors. Competitive benchmarking is informal — visiting competitor sites, mystery-shopping experiences — but disciplined enough to set defensible targets.

## 5. Phase 2 — Engineering Specifications to Process Parameters

The top engineering specifications from Phase 1 become the WHATs of Phase 2. The HOWs are *process parameters* — the controllable variables in the workshop's processes.

### 5.1 Process Parameter Examples

For "Vehicle drop-to-bay-entry time ≤ 12 minutes":

```
   Process parameter             Type        Setting
   ──────────────────────        ────        ────────
   Reception staffing            Resource    2 advisors 0700-1000
   Advisor-to-customer ratio     Operating   Max 4 active per advisor
   Vehicle log-in software       Tool        SalisAuto express path
   Bay assignment trigger        Workflow    Auto-trigger at quote sign
   Pre-bay vehicle prep          Procedure   Tyre check before bay assign
```

### 5.2 The Phase 2 Matrix

The matrix scores the strength of relationship between each spec (row) and each process parameter (column) using the same 0/1/3/9 scale. The importance of each spec from Phase 1 carries through, weighting the importance calculation for parameters.

### 5.3 Parameter Settings

Unlike specifications (which are target values), parameters are *settings* — operational choices the workshop will make. The Phase 2 output is a set of recommended parameter settings that, taken together, will deliver the targeted specifications.

## 6. Phase 3 — Process Parameters to Operational Controls

The high-importance process parameters become the WHATs of Phase 3. The HOWs are *operational controls* — the mechanisms that ensure the parameters stay in spec during day-to-day operation.

### 6.1 Control Types

Operational controls fall into four families:

```
   1. Visual Controls          Andon lights, status boards, color codes
   2. System Controls          SalisAuto workflow gates, mandatory fields
   3. Audit Controls           Daily checklists, weekly supervisor walks
   4. Statistical Controls     SPC charts, threshold alerts
```

### 6.2 Control Selection Discipline

Not every parameter needs every control. The Phase 3 matrix scores the relationship between each parameter and each candidate control; only the high-leverage combinations are implemented. Over-controlling is as costly as under-controlling — it wastes supervisor time and breeds compliance fatigue.

### 6.3 Worked Example: Diagnostic Cycle Time Control

Process parameter: Diagnostic cycle time target 60 min, current 92 min.

```
   Candidate control          Relationship  Implementation
   ──────────────────         ────────────  ──────────────
   Bay-side digital timer        9          Mounted display
   SalisAuto stage alerts        9          Auto SMS at 75 min
   Supervisor walk-through       3          Hourly Pareto check
   SPC control chart             9          Weekly review tier-2
   Toolbox audit                 1          Monthly
   Training refresh              3          Quarterly
```

The Phase 3 output: three high-relationship controls implemented, others rejected as not worth the supervisory cost.

## 7. Phase 4 — Operational Controls to Standard Work

The fourth and final cascade converts the operational controls into standard work documents — the SOPs, visual standards, and KPI definitions that frontline staff use daily.

### 7.1 Standard Work Artifacts

For each operational control, Phase 4 produces:

- A written SOP (1-2 pages, photo-heavy, Arabic + English)
- A visual standard posted at point of use
- A KPI definition with measurement method and threshold
- A training module (typically 15-30 minutes)
- An audit checklist (5-10 items)

### 7.2 The Training-and-Audit Loop

Standard work without training does not stick. Training without audit decays. The Phase 4 deliverable is the closed loop: train, document, audit, refresh on drift.

### 7.3 SalisAuto Standard Work Library

Phase 4 outputs are stored in SalisAuto's Standard Work Library — versioned, searchable, accessible by mobile, with completion tracking per person. The library becomes the operational memory of the QFD cascade.

## 8. Construction Errors and Recovery

QFD matrices fail in predictable ways. A practiced facilitator recognizes the signs early.

### 8.1 The WHAT Wall Is Too Long

Listing every conceivable customer requirement produces a 60-row matrix that the team cannot fully score. Symptom: scoring sessions exceed 12 hours without completion. Cure: cluster requirements at a higher level; aim for 15-25 rows; the lower-level detail comes back in the Phase 4 SOPs.

### 8.2 Everything Scores 3

The team avoids strong opinions and gives every cell a 3. Symptom: the importance calculation produces nearly equal weights across all specs. Cure: enforce the discipline that fewer than 30% of cells can be 9; force differentiation.

### 8.3 The Roof Is Empty

The team skips correlation scoring. Symptom: tradeoffs are missed; designs collide later. Cure: roof construction is mandatory before the planning matrix is filled.

### 8.4 Cascade Breaks at Phase 2

The Phase 1 House is built; momentum dies before Phase 2 starts. Symptom: engineering specs exist but no one operationalizes them. Cure: phase-gate the project — Phase 1 deliverable is not complete until Phase 2 charter is signed.

### 8.5 Specs Become Solutions

Solutions creep into the HOW row. Symptom: Phase 2 has nothing to do because the solution is already specified. Cure: facilitator discipline — challenge every HOW entry with "is this a property of the design, or a specific design?"

### 8.6 Customer Importance Is Self-Declared

The customer importance column is filled by the design team, not from real VoC data. Symptom: the entire House is unanchored from actual customers. Cure: require traceability — each requirement row links to the source VoC artifact.

## 9. Use Cases

**Case 9.1 — Express Oil Change Service Design, Riyadh.** A four-bay express lane was designed using a full four-phase QFD cascade. Phase 1 House identified that "quote-to-actual variance" was the highest-priority engineering spec (importance score 142), surprising the team who had expected "total bay time" to lead. Phase 2 identified seven process parameters; Phase 3 selected nine operational controls; Phase 4 produced eight SOPs. Launch performance month 3: average bay time 47 min (target 50), quote-actual variance 4% (target 8%), NPS for express customers 71 versus 52 for standard service.

**Case 9.2 — Complaint Recovery Process, Jeddah Multi-Brand Workshop.** Customer complaints were being handled inconsistently — sometimes generously, sometimes defensively. QFD applied to the recovery experience identified six customer requirements (acknowledgment speed, accountability, options, sincerity, follow-up, fairness) and produced 11 engineering specs. The top spec was "time-to-acknowledgment" (importance 168). Phase 2 produced a parameter: every complaint receives a manager-level acknowledgment within 4 working hours. Phase 4 SOP delivered training to all advisors. Complaint-to-resolution time dropped from 6.4 days to 1.8 days; complaint-driven churn dropped from 14% to 4%.

**Case 9.3 — New-Site Reception Design, Dammam.** A new branch under construction used QFD to design the customer reception experience from scratch. Phase 1 produced 22 customer requirements with strong CTQ-data anchoring. Phase 3 surfaced an unexpected operational control: female-staff availability for female customer reception. The control was added to the staffing plan before opening. At month 6, the new site reached CSAT 89 — 11 points above the group average for new sites at the same maturity.

## 10. Related Topics

- Theme 14 / 03 — Voice of Customer (produces CTQ input)
- Theme 14 / 01 — Six Sigma DMAIC (uses QFD outputs in Improve)
- Theme 14 / 02 — Hoshin Kanri (QFD anchors customer-experience breakthroughs)
- Theme 14 / 05 — Daily Management System (QFD controls populate DMS boards)
- Topic 18 — Reporting and BI (QFD KPIs become dashboards)
- Theme 06 — Multi-Site Operations (QFD scales designs across the network)

## 11. Sources

- Akao, *Quality Function Deployment: Integrating Customer Requirements into Product Design* (1990)
- Hauser and Clausing, *The House of Quality*, Harvard Business Review (1988)
- Cohen, *Quality Function Deployment: How to Make QFD Work for You* (1995)
- Mizuno and Akao, *QFD: The Customer-Driven Approach to Quality Planning and Deployment* (1994)
- ISO 16355:2015 Application of statistical and related methods to new technology and product development process — QFD
- SalisAuto QFD Library — 14 customer cascades 2024-2025

## 12. Audiences

- Operations Managers and General Managers
- Service Designers and Process Engineers
- Customer Experience leads
- Six Sigma Green-Belts and Black-Belts
- SalisAuto Customer Success and Industrial Engineering
- Owners commissioning service-design transformation
