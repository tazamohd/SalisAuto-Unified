# Skills Taxonomy Development — Building the Taxonomy, Skill-Gap Analysis, and Career-Path Informing

> **Theme 9 sub-topic.** A skills taxonomy is the underlying data structure that makes every other HR discipline coherent. Without a taxonomy, performance reviews drift on subjective generalities; learning and development cannot identify what to teach; workforce planning cannot precisely describe what to hire; career paths are designed on aspirational job titles rather than demonstrable capability; internal mobility is limited by the inability to match a person's skills to an open role. The skills taxonomy is the master data set of "what we can do as an organisation" — every employee mapped to specific skills, every role mapped to required skills, every learning programme mapped to skills delivered. Building the taxonomy is a substantial multi-quarter effort that pays back across every subsequent talent process. This document codifies SalisAuto's skills-taxonomy development methodology: the taxonomy architecture, the data collection process, the calibration discipline, the skill-gap analysis framework, the career-path design that uses the taxonomy, and the maintenance cadence.

---

## Executive Summary

The SalisAuto Skills Taxonomy is the canonical data structure mapping every employee to the specific skills they possess at defined proficiency levels and every role to the skills required at defined proficiency thresholds. The taxonomy comprises approximately 400-600 distinct skills organised into a four-tier hierarchy (Domain → Category → Skill → Sub-skill) with five proficiency levels (Aware → Familiar → Proficient → Advanced → Expert). The taxonomy is built through a structured 18-week development process — domain modelling, draft taxonomy, employee self-assessment, manager calibration, peer validation, gap analysis, and ratification. Once built, the taxonomy enables: skill-gap analysis (where the organisation lacks coverage); workforce planning (precisely what roles need to be hired); learning and development design (what training to invest in); internal mobility (matching employees to opportunities); succession planning (identifying ready-now and ready-soon successors); and career-path design (showing employees the skill progressions that lead to next roles). The taxonomy is maintained through annual refresh cycles, semi-annual employee re-assessment, and continuous role-template updates. This document codifies the methodology.

---

## Table of Contents

1. Why a Skills Taxonomy is Foundational
2. Taxonomy Architecture and Proficiency Framework
3. 18-Week Development Process
4. Calibration Discipline and Data Quality
5. Skill-Gap Analysis Framework
6. Career-Path Design Using the Taxonomy
7. Use Cases — Skills Taxonomy in Practice
8. Related Topics and Adjacent Documents
9. Sources
10. Audiences

---

## 1. Why a Skills Taxonomy is Foundational

The HR processes that depend on a skills taxonomy:

- **Performance management.** Evaluations against specific skills produce actionable feedback rather than generic ratings.
- **Learning and development.** Investment decisions answer "which skills are we under-covered on?" rather than "what training do people want?"
- **Workforce planning.** Hiring plans specify required skill combinations rather than job titles.
- **Internal mobility.** Open-role matching uses skill-overlap analysis rather than CV keyword search.
- **Succession planning.** Successor identification compares candidate skills to role requirements with quantitative gap analysis.
- **Compensation.** Skill-based pay differentiation is defensible because skills are observable.
- **Promotion decisions.** Promotion criteria specify skill progression rather than tenure.
- **Career-path design.** Career conversations show employees the specific skill gaps between their current role and aspirational roles.

Without the taxonomy, each of these processes operates on ad-hoc data with predictable inconsistencies. The taxonomy is the discipline that makes the data set comparable across managers, functions, geographies, and time.

```
THE TAXONOMY-DEPENDENT HR STACK

  ┌────────────────────────────────────────────────────┐
  │  Performance management                            │
  │  Learning & development                            │
  │  Workforce planning                                │
  │  Internal mobility                                 │
  │  Succession planning                               │
  │  Compensation                                      │
  │  Promotion                                         │
  │  Career-path design                                │
  │                  ▲                                 │
  │                  │                                 │
  │      ALL DEPEND ON                                 │
  │                  │                                 │
  │  ┌───────────────┴───────────────┐                 │
  │  │      SKILLS TAXONOMY          │                 │
  │  └───────────────────────────────┘                 │
  └────────────────────────────────────────────────────┘
```

## 2. Taxonomy Architecture and Proficiency Framework

**Hierarchical structure (four tiers):**

```
SKILLS TAXONOMY HIERARCHY

  Tier 1: DOMAIN          ~12 domains
                          e.g., Engineering, Sales, Product,
                          Customer Success, Operations, Finance

  Tier 2: CATEGORY        ~50-70 categories
                          e.g., Engineering → Backend, Frontend,
                          Data, Infrastructure, AI/ML, Security

  Tier 3: SKILL           ~400-600 skills
                          e.g., Backend → API Design, Database
                          Optimisation, Distributed Systems

  Tier 4: SUB-SKILL       ~800-1200 (where useful)
                          e.g., Database Optimisation → Index
                          design, Query plan analysis, Schema
                          design, Replication patterns
```

**Proficiency framework (five levels):**

| Level | Label | Behavioural definition |
|---|---|---|
| L1 | Aware | Has heard of the skill; knows when to ask for help |
| L2 | Familiar | Can apply the skill in well-defined situations with guidance |
| L3 | Proficient | Applies the skill independently in standard situations |
| L4 | Advanced | Handles complex situations; teaches and reviews others' work |
| L5 | Expert | Recognised authority; designs the standards; mentors L4s |

Proficiency definitions are behavioural rather than years-of-experience-based. A person at L3 "Proficient" in API Design produces documented APIs that pass standard review without major revisions; the definition does not specify how many years that took to achieve.

**Skill metadata.** Each skill carries metadata:

- Description and behavioural anchors per level
- Skill category and parent hierarchy
- Skill cluster (related skills that often co-occur)
- Strategic importance (Critical / Important / Supporting)
- External market scarcity (Easy / Moderate / Scarce to hire externally)
- Half-life (skills with rapid decay flagged for refresh)
- Learning resources mapped to the skill

The metadata is what allows the taxonomy to support sophisticated downstream analyses — for example, identifying skills that are simultaneously Critical, Scarce externally, and have short half-lives is a sharp signal for internal investment.

## 3. 18-Week Development Process

```
TAXONOMY DEVELOPMENT — 18-WEEK PROCESS

  Weeks 1-3:  Domain modelling
  • Cross-functional working group
  • Define ~12 domains and ~50-70 categories
  • Initial executive sponsorship

  Weeks 3-6:  Draft taxonomy
  • Each domain owner drafts skill list
  • Behavioural anchors per proficiency level
  • Initial review across domains for overlap

  Weeks 6-9:  Role-template mapping
  • Each role mapped to required skills + proficiency
  • Job descriptions updated to reflect taxonomy
  • Hiring managers reviewed mappings

  Weeks 9-13: Employee self-assessment
  • Every employee self-assesses against role taxonomy
  • Standard self-assessment tool deployed
  • Calibration session with manager
  
  Weeks 13-15: Manager calibration
  • Managers calibrate team self-assessments
  • Cross-manager calibration for consistency
  • Peer-validation for senior individual contributors

  Weeks 15-17: Gap analysis
  • Aggregate analysis: skill coverage vs requirement
  • Critical gaps surfaced
  • Initial L&D and hiring implications

  Week 18:   Ratification + launch
  • Executive review of taxonomy and gap analysis
  • Taxonomy committed as v1.0
  • Downstream processes begin migration to taxonomy
```

**Working group composition.** The taxonomy development working group includes: a senior HR business partner as facilitator; one named representative per domain (typically a senior individual contributor or experienced manager, not the function head); a data analyst supporting aggregation; an executive sponsor (typically CHRO or COO). The working group meets weekly through the development period.

**Critical success factor: avoiding two pathologies.** The first pathology is over-engineering — building a taxonomy with 2,000+ skills that requires PhD-level effort to maintain. The second is under-engineering — building a taxonomy of 50 generic skills that does not differentiate roles meaningfully. The 400-600 skill range hits the sweet spot of differentiation without overhead.

## 4. Calibration Discipline and Data Quality

The taxonomy is only useful if the data is calibrated — that is, an L3 "Proficient" rating from Manager A means substantially the same thing as an L3 "Proficient" rating from Manager B. Calibration is achieved through:

**Behavioural anchoring.** Every proficiency level for every skill has documented behavioural anchors. A manager rating someone at L3 in "API Design" must be able to point to specific observed behaviours that anchor the rating.

**Cross-manager calibration sessions.** After self-assessment and manager rating, managers in the same function meet to calibrate ratings across their teams. Outliers (the manager who rates everyone at L4) are surfaced and addressed.

**Peer validation for senior ICs.** For senior individual contributors (above a certain level), self-assessment is supplemented by peer validation — 3-5 named peers assess the individual on key skills, with peer ratings averaged into the final assessment.

**Audit sampling.** A sample of 5-10% of assessments are audited annually by HR business partners with senior raters; pattern deviations are addressed in subsequent calibration cycles.

```
DATA QUALITY METRICS

  Metric                                   Target
  --------------------------------------   --------
  Self-assessment completion rate          ≥95%
  Manager calibration completion            ≥98%
  Peer-validation completion (senior ICs)   ≥85%
  Cross-manager calibration agreement       ≥85%
  Year-over-year stability of distribution  Stable
  Audit-flag rate                            <5%
```

**Data integrity rules.** The taxonomy data has three integrity rules:

1. No employee can rate themselves above their manager's rating without peer-validation.
2. No manager can rate all team members at L4+ without justification.
3. No skill can show >70% L4+ coverage in the population — if it does, the skill is suspected too narrowly defined.

## 5. Skill-Gap Analysis Framework

The skill-gap analysis is the principal output of the taxonomy from a strategic perspective. The framework:

**Coverage analysis.** For each Critical-importance skill, the analysis computes:

- Required coverage (number of L3+ and L4+ employees required by role count)
- Current coverage (actual L3+ and L4+ employees)
- Gap (required - current)
- Projected attrition impact (gap if expected attrition occurs without replacement)

**Gap classification.**

| Gap | Required | Current | Action |
|---|---|---|---|
| Acute | ≥10 | ≤3 | Immediate hire + L&D + retention focus |
| Material | ≥5 | ≤5 | Hire + L&D plan |
| Manageable | <5 difference | <5 difference | L&D plan; monitor |
| Surplus | < required | ≥ 2× required | No action; possibly redeploy |

**Hot-skill watchlist.** Skills that are simultaneously Critical importance, Scarce externally, and short half-life are flagged as "hot skills." Hot-skill watchlist drives elevated retention focus, accelerated learning investment, and proactive sourcing.

```
SKILL GAP — VISUAL OUTPUT

  Critical Skill                Required   Current   Gap   Status
  ---------------------------   --------   -------   ----  ---------
  Distributed Systems (L4+)         12         8     -4    ACUTE
  ZATCA Integration (L3+)            8         5     -3    MATERIAL
  Cloud Security (L4+)               6         4     -2    MATERIAL
  ML Ops (L3+)                       9         9      0    BALANCED
  Customer Success Mgmt (L4+)       14        18     +4    SURPLUS
```

## 6. Career-Path Design Using the Taxonomy

The taxonomy enables data-driven career path conversations. The approach:

**Role mapping.** Each role is mapped to required skills at proficiency levels. The mapping is precise — for example, "Senior Backend Engineer" requires API Design L4, Database Optimisation L4, Distributed Systems L3+, etc.

**Career-path archetypes.** Common career paths are pre-modelled as skill progressions:

- Junior Engineer → Mid Engineer → Senior Engineer → Staff Engineer (technical track)
- Junior Engineer → Mid Engineer → Tech Lead → Engineering Manager (people track)
- Customer Success Manager → Senior CSM → Customer Success Director (CS track)
- Implementation Consultant → Solution Architect → Practice Lead (delivery track)

**Career conversation tooling.** A career conversation tool shows the employee:

- Their current skill profile
- The skill profile of a target role
- The specific gaps to close
- Learning resources for each gap
- Time-to-close estimates based on similar trajectories
- Opportunities to demonstrate the skills (projects, stretch assignments)

The conversation moves from "what do you want to do" to "here is what stands between you and that role, and here is how to close the gap." The shift converts career-conversation from aspirational chat to operational plan.

## 7. Use Cases — Skills Taxonomy in Practice

**Use case 1 — Skills taxonomy reveals a hot-skill gap.** The initial gap analysis surfaces that "AI/ML Ops" coverage is acute — only 2 employees at L3+ against a requirement of 9 driven by the product roadmap. The gap is hot (Critical importance, Scarce externally). The response: hire 4 external L3+ ML engineers (12-month sourcing campaign), invest in L&D pathway for 6 internal L2s to progress to L3 within 9 months, retain the 2 existing L3+ with above-band compensation and accelerated equity. The gap closes within 12 months from acute to balanced.

**Use case 2 — Internal mobility match enabled by taxonomy.** A senior customer success manager indicates interest in a product management role. Traditional recruiting would assess her against the product manager job description and likely reject because she lacks product-management title. The taxonomy assessment shows her skill profile: L4 in Customer Empathy, L4 in Roadmap Negotiation, L3 in Quantitative Analysis, L2 in Technical Architecture. The product role's requirements are L3+ in each. The gap (L2 to L3 in Technical Architecture) is identifiable and addressable through a 4-month learning pathway plus a stretch project. She transitions internally without an external search. The taxonomy enabled the match that role-title screening would have prevented.

**Use case 3 — Calibration session catches manager drift.** Cross-manager calibration in the Sales function surfaces that one manager has rated 7 of 10 of his team at L4 in "Strategic Account Planning" while peer managers rated 1-2 of 10 at L4. The discussion reveals that he is applying L4 criteria more loosely than his peers. The recalibration brings his ratings into the 1-2 of 10 range; three employees move from L4 back to L3. The conversation is uncomfortable but improves the data integrity that drives compensation, promotion, and learning investment downstream.

## 8. Related Topics and Adjacent Documents

- `16_workforce_planning.md` — taxonomy feeds workforce planning role definitions
- `18_learning_development_strategy.md` — L&D investment driven by skill gaps
- `19_psychological_safety_culture.md` — taxonomy supports objective feedback that requires psychological safety
- `20_employee_data_analytics.md` — taxonomy is a data source for people analytics
- `theme_07_partner_channel/16_implementation_partner_certification.md` — certification programme uses similar competency design

## 9. Sources

- SHRM competency model literature
- World Economic Forum Future of Jobs skills frameworks
- Lightcast (formerly Burning Glass) skills-data methodology
- O*NET Online occupational skills taxonomy (US Department of Labor)
- LinkedIn Skills Graph public methodology
- IBM SkillsBuild taxonomy approach (publicly documented)

## 10. Audiences

| Audience | Why they read this |
|---|---|
| CHRO and HR Business Partners | Taxonomy development and maintenance |
| Function leaders | Domain modelling and gap analysis interpretation |
| Managers | Calibration discipline and use in performance |
| Employees | Career-path conversations and skill development |
| Recruiting | Role-template mapping for hiring |
| L&D | Investment decisions driven by gap analysis |
| Data and analytics | Taxonomy as data structure for people analytics |
