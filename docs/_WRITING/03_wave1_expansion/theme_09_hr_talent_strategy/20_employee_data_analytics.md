# Employee Data Analytics — Headcount, Attrition, Engagement, Compensation Drift

> **Theme 9 sub-topic.** People analytics is the discipline of producing actionable insight from employee data — headcount composition, attrition patterns, engagement signals, compensation distributions, performance distributions, internal-mobility flows, and the correlations between them. Most HR functions report on people data without deriving insight from it: monthly headcount counts without segmentation; attrition rates without root-cause analysis; engagement scores without action loops; compensation reports without drift detection. The result is HR processes operated on intuition rather than evidence, and strategic decisions (where to invest in retention, which teams need management attention, which compensation bands are misaligned) made without quantitative grounding. This document codifies SalisAuto's People Analytics function: the data architecture, the standard reports and ad-hoc analyses, the analytical disciplines (attrition prediction, engagement-driver analysis, compensation drift detection), the governance and privacy framework, and the operating model that integrates people analytics into executive and HR decision-making.

---

## Executive Summary

The SalisAuto People Analytics function operates as a 3-5 FTE specialised team within HR, supporting executive, HRBP, and functional decision-making with quantitative analysis of the company's employee data. The function maintains a People Data Platform integrating HRIS, payroll, performance management, engagement surveys, learning systems, and applicant tracking — producing a single canonical employee data set. Five standing analytical programmes are operated: (1) Headcount and Composition Analysis (monthly, with diversity, tenure, function, geography cuts); (2) Attrition Analysis (monthly, with predictive modelling for at-risk identification); (3) Engagement Analysis (quarterly, with driver analysis tying engagement to outcomes); (4) Compensation Drift Detection (semi-annual, identifying internal equity issues and external-market drift); (5) Performance and Promotion Analysis (annual, with calibration support and bias detection). The function operates under strict privacy and data-handling governance, with role-based access controls and ethical review of new analyses. Outputs are delivered through executive dashboards, HRBP toolkits, manager-level reporting, and ad-hoc executive briefings. This document codifies the framework.

---

## Table of Contents

1. Why People Analytics Matters
2. People Data Platform Architecture
3. Five Standing Analytical Programmes
4. Attrition Modelling and Retention Targeting
5. Compensation Drift Detection
6. Governance, Privacy, and Ethical Review
7. Use Cases — People Analytics in Practice
8. Related Topics and Adjacent Documents
9. Sources
10. Audiences

---

## 1. Why People Analytics Matters

The strategic logic for an instrumented people analytics function:

**People decisions have first-order business impact.** Headcount decisions move 60-70% of operating expense. Attrition affects customer outcomes, knowledge retention, and execution velocity. Compensation drift produces equal-pay risk and engagement degradation. Each people decision is a capital allocation that deserves the same analytical rigour as financial decisions.

**Intuition is biased and not scalable.** Senior leaders' intuition about which teams have retention risk, which compensation bands are off, which functions are over-staffed is influenced by recency, salience, and personal relationships. People analytics produces evidence-based answers that supplement and sometimes contradict intuition.

**Patterns are invisible without aggregation.** A single 1:1 conversation cannot reveal that the company's mid-level engineer attrition has tripled in 9 months among a specific tenure cohort, or that compensation at a specific band has drifted 12% above market. These patterns are invisible at the individual level and visible only in aggregate.

**Predictive identification.** Lagging indicators (attrition has already happened) cannot be acted upon. Leading indicators (engagement scores, behavioural signals) can. Analytics that predict attrition 60-90 days forward enable proactive retention investment.

**Evidence-based culture.** A function that quantifies and reports its results contributes credibility to HR decisions across the company. An HR function that operates without data is judged on optics; an HR function that operates with rigorous analytics is judged on outcomes.

## 2. People Data Platform Architecture

```
PEOPLE DATA PLATFORM ARCHITECTURE

  ┌──────────────────────────────────────────────────────┐
  │  SOURCE SYSTEMS                                      │
  │  • HRIS (employment records, hierarchy)              │
  │  • Payroll (compensation history)                    │
  │  • Performance management (ratings, calibrations)    │
  │  • Engagement survey platform                        │
  │  • Learning management (training records)            │
  │  • Applicant tracking (hires, source-of-hire)        │
  │  • Time and attendance                               │
  │  • Skills taxonomy assessments                       │
  ├──────────────────────────────────────────────────────┤
  │  DATA INTEGRATION LAYER                              │
  │  • Daily extracts                                    │
  │  • Reference data and joining keys                   │
  │  • Privacy-preserving transformations                │
  │  • Quality validation                                │
  ├──────────────────────────────────────────────────────┤
  │  CANONICAL EMPLOYEE DATA SET                         │
  │  • Employee fact table (one row per employee-month)  │
  │  • Event tables (hire, promotion, transfer, exit)    │
  │  • Compensation snapshots                            │
  │  • Performance and engagement snapshots              │
  ├──────────────────────────────────────────────────────┤
  │  ANALYTICS AND REPORTING                             │
  │  • Executive dashboards (Tableau/Looker)             │
  │  • HRBP toolkit                                      │
  │  • Manager-level reports                             │
  │  • Ad-hoc analyses and models                        │
  └──────────────────────────────────────────────────────┘
```

**Canonical employee data set.** A single, authoritative data set with one row per employee per month, including all attributes (function, level, tenure, location, compensation, performance rating, engagement score, skill profile). This is the data set against which all analyses run. Maintenance of this data set is the People Analytics function's primary technical responsibility.

**Privacy-preserving transformations.** Some analyses are conducted on de-identified data; some require named-employee level; access controls enforce the appropriate level for each user and purpose.

**Quality discipline.** Data quality metrics monitored monthly:

- Completeness of key fields (compensation, tenure, function)
- Consistency across sources (HRIS vs payroll vs time)
- Anomaly detection (sudden changes in distributions)
- Reconciliation against finance headcount

Poor data quality is the most common reason people-analytics outputs are dismissed; the function maintains aggressive quality discipline.

## 3. Five Standing Analytical Programmes

**Programme 1: Headcount and Composition Analysis (monthly).**

- Total headcount and trajectory
- Composition by function, level, tenure, geography, demographics
- Diversity metrics (gender, nationality where measurable, tenure cohort)
- Hires and exits with source-of-hire and exit-reason analysis
- Span of control distribution
- Pyramid analysis (level distribution; comparison to ideal pyramid)

**Programme 2: Attrition Analysis (monthly).**

- Voluntary vs involuntary attrition
- Attrition by function, level, tenure, geography
- Predictive modelling for forward 60-90 day attrition risk
- Exit-survey analysis and root-cause attribution
- Cohort retention curves
- Regretted vs unregretted attrition distinction

**Programme 3: Engagement Analysis (quarterly).**

- Engagement-survey results overall and segmented
- Engagement-driver analysis (which factors most correlate with overall engagement)
- Engagement-to-outcome correlation (engagement vs attrition, performance, customer outcomes)
- Manager-level engagement effect (after controlling for confounders)
- Forward-trend prediction

**Programme 4: Compensation Drift Detection (semi-annual).**

- Compensation distributions by band, function, level, demographic
- Internal equity analysis (similar roles, similar performance, different pay)
- External-market benchmarking vs reliable salary surveys
- Compa-ratio analysis
- Drift detection (band midpoints drifting against market)
- Equal-pay analysis

**Programme 5: Performance and Promotion Analysis (annual).**

- Performance rating distributions; cross-manager calibration analysis
- Promotion rates by function, level, demographic
- Bias detection in ratings and promotions
- Performance-to-outcome correlation
- Promotion velocity analysis

Each programme has a defined report cadence, named consumer audiences, and feedback loops to refine the analyses over time.

## 4. Attrition Modelling and Retention Targeting

Attrition modelling is the highest-impact predictive analytics application in HR. The model architecture:

**Features.** Employee-level features potentially predictive of forward attrition:

- Tenure (non-linear; risk peaks at 18-24 months for many populations)
- Recent compensation change (or lack thereof)
- Recent role change or promotion
- Performance rating trajectory
- Engagement score
- Recent manager change
- Span of control change
- Internal-mobility activity (interviews, applications)
- Behavioural signals (calendar density, late-night work)
- Voluntary survey responses

**Modelling approach.** Gradient-boosted trees (e.g., XGBoost) calibrated on 2-3 years of historical attrition data; cross-validated; refreshed quarterly. Output is a forward-90-day attrition probability per employee.

**Output and action.** The model produces a "high-risk" list — typically the top 5-10% of the workforce by predicted attrition probability. The list is shared with HRBPs (not directly with managers) under strict confidentiality. HRBPs then engage with the relevant managers on retention strategies for at-risk individuals.

```
ATTRITION MODEL — OUTPUT EXAMPLE

  Employee profile          Predicted P(exit in 90d)    Top factors
  -----------------         ------------------------    ------------
  Senior engineer, 22mo               18%               Tenure peak;
                                                       no comp change
  Mid CSM, 8mo                        12%               Manager change;
                                                       declining eng
  Junior PM, 14mo                      8%               Recent skip-level;
                                                       eng improving
  ...                                  ...              ...

  Top 5% threshold: 9% predicted probability
  Top 10% threshold: 6% predicted probability
```

**Ethical guardrails.** The model is used for retention investment, not for adverse action. An employee on the high-risk list is not penalised, demoted, or excluded — they are offered retention conversations, compensation reviews, and development discussions. The model is regularly audited for demographic bias.

**Effectiveness measurement.** The model is evaluated on:

- Calibration (do predicted probabilities match observed rates?)
- AUC (does it rank-order risk effectively?)
- Action-rate (what % of high-risk employees receive intervention)
- Intervention-effectiveness (do interventions reduce subsequent attrition vs baseline?)

## 5. Compensation Drift Detection

Compensation drift is the gradual misalignment of internal compensation against external markets and against internal equity standards. Without active detection, drift accumulates and ultimately produces equal-pay risk, retention damage, and budget shocks.

**Semi-annual analysis programme:**

1. **Snapshot.** Current compensation by band, level, function, tenure, demographic
2. **External benchmark.** Updated salary survey data (Mercer, Aon Radford, Willis Towers Watson, country-specific surveys)
3. **Internal equity analysis.** For each "comparison cluster" (same level, function, tenure band), distribution analysis
4. **Drift identification.** Bands or segments where:
   - Compa-ratio (actual/market midpoint) has moved >5% in either direction
   - Internal-equity coefficient of variation exceeds 12%
   - Demographic-group differences exceed thresholds after controlling for level and performance
5. **Recommendation.** Specific band/segment adjustments with cost implications

```
COMPENSATION DRIFT — EXAMPLE FINDINGS

  Band              External move    Internal current    Recommendation
  --------------    --------------   ----------------    --------------
  Senior Eng L5     +8% over 6mo      +2% over 6mo       Adjust bands
                                                          +6% to recapture
  Junior CSM L2     -1% over 6mo      +0% over 6mo       Maintain
  Senior PM L6      +12% over 6mo     +3% over 6mo       Adjust +9%
                                                          (hot skill)
  Operations L3     +3% over 6mo      +4% over 6mo       Slightly ahead;
                                                          maintain
```

**Equal-pay analysis.** Separately, compensation distributions are analysed for demographic patterns (e.g., gender pay-gap analysis where data permits and is permitted). Findings are reviewed by the Compensation Committee with required remediation if gaps are unexplained by legitimate factors.

## 6. Governance, Privacy, and Ethical Review

The people-analytics function handles among the most sensitive data in the organisation. Governance is non-negotiable.

**Privacy framework.**

- Compliance with PDPL (Saudi), KVKK (Turkey), and other applicable data protection laws
- Role-based access controls (RBAC) for the canonical data set
- Aggregate-only access for most users (minimum n=5 for any reportable subgroup)
- Named-individual access only for designated HR roles with documented purpose
- Audit logging of all data-access events
- Data retention limits aligned with regulatory requirements

**Ethical review.** New analyses, particularly predictive models or analyses touching demographic groups, require ethical review by a panel including:

- People analytics lead
- Legal counsel
- A non-HR business leader (independence)
- An employee representative (rotating, anonymous-vote-selected)

The panel assesses: legitimate business purpose, proportionality of data use, risk of harm to employees, bias and fairness considerations, transparency to employees about the analysis.

**Transparency.** Employees are informed (annually) about:

- The categories of analyses the people-analytics function conducts
- The data sources used
- How outputs influence decisions about them
- Their rights to access their own data and to query analyses

**Bias detection.** All models and material analyses are tested for demographic bias before deployment and audited periodically. Findings of bias are addressed before deployment; analyses that cannot be debiased are not deployed.

## 7. Use Cases — People Analytics in Practice

**Use case 1 — Attrition model identifies retention opportunity worth SAR 4M.** The Q2 attrition model identifies 38 high-risk employees including 4 senior engineers and 6 senior implementation consultants. HRBPs engage; retention investments (compensation adjustments, career conversations, scope changes) are made for 24 of the 38. Six months later, the attrition rate among the intervened group is 8% vs the 22% predicted; among the non-intervened high-risk group, 19%. Estimated value: avoided replacement costs of 6-9 senior employees (~SAR 4M total replacement cost). The model paid for the people-analytics function several times over.

**Use case 2 — Compensation drift analysis prevents mass attrition.** The semi-annual compensation drift analysis identifies that mid-level engineer compensation has fallen ~9% below external market midpoint over 12 months due to slow internal band updates against an accelerating external market. The function projects forward attrition risk: 18-25% of mid-level engineers likely to leave within 12 months. The Compensation Committee approves a SAR 6M band adjustment, applied within 90 days. Forward attrition rates stabilise; the SAR 6M investment prevents an estimated SAR 14M of replacement cost. The pattern was invisible at the individual-1:1 level and visible only in the aggregated band analysis.

**Use case 3 — Engagement-driver analysis redirects investment.** The annual engagement-driver analysis finds that the single strongest driver of engagement (after controlling for confounders) is "I see opportunities to grow my career here." The driver is materially stronger than compensation, manager quality, or work-life balance. The finding directs investment toward career-path infrastructure (the Skills Taxonomy career-path tooling, internal-mobility programme, learning investment) rather than the assumed top-driver of compensation. The shift produces measurable engagement uplift over the following year.

## 8. Related Topics and Adjacent Documents

- `16_workforce_planning.md` — workforce plan informed by analytics
- `17_skills_taxonomy_development.md` — taxonomy data feeds analytics
- `18_learning_development_strategy.md` — L&D investment informed by attrition and engagement
- `19_psychological_safety_culture.md` — PS score correlated with engagement and retention
- `theme_09_hr_talent_strategy/05_employee_engagement_measurement.md` — engagement measurement foundation
- `theme_09_hr_talent_strategy/02_internal_mobility_program.md` — internal mobility data sourced from analytics

## 9. Sources

- Josh Bersin Academy People Analytics research
- Visier and Workday Analytics platform methodologies
- Edward E. Lawler III, "People Analytics" (academic literature)
- McKinsey on people analytics maturity
- ICO and OECD guidance on workforce analytics privacy
- SDAIA PDPL guidance on employee data processing

## 10. Audiences

| Audience | Why they read this |
|---|---|
| CEO and Executive Team | Strategic value of people analytics and major findings |
| CHRO | Function architecture and operating model |
| CFO | Investment decisions informed by analytics |
| HRBPs | Daily use of analytics outputs |
| People Analytics team | Operating handbook for the function |
| Legal and privacy | Privacy framework and ethical review |
| Internal audit | Governance and access controls |
| All employees | Transparency about analytics conducted |
