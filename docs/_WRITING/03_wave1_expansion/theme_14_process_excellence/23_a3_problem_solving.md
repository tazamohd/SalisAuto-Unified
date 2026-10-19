# A3 Problem-Solving Methodology — Templates & Coaching

## Executive Summary

The A3 is a single-page structured problem-solving document developed at Toyota that forces clarity, discipline, and ownership. SalisAuto has adopted A3 as the default method for any problem that crosses functional lines, persists more than two weeks, or carries material financial exposure. This document defines the SLIS-GMS A3 standard: the seven-box template, coaching dialogue patterns, ownership rules, escalation criteria, and library structure. A3-trained managers solve cross-functional problems in 60% less calendar time and produce reusable knowledge — three years on, the SLIS-GMS A3 library contains 240 closed A3s and informs training for new managers.

## Table of Contents

1. The A3 Seven-Box Template
2. Coaching Dialogue Patterns
3. Ownership and the Coach-Author Relationship
4. Escalation, Closure, and Library
5. Anti-Patterns and How to Defuse
6. Training and Certification
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. The A3 Seven-Box Template

A single landscape page, hand-drawn or templated:

```
+--------------------------+------------------------+
| 1. Background / Theme    | 5. Countermeasures     |
|                          |                        |
+--------------------------+                        |
| 2. Current State + Data  |                        |
|                          +------------------------+
|                          | 6. Implementation Plan |
+--------------------------+                        |
| 3. Goals / Target State  |                        |
|                          +------------------------+
+--------------------------+ 7. Follow-Up / Checks  |
| 4. Root Cause Analysis   |                        |
+--------------------------+------------------------+
```

Box-by-box discipline:

1. **Background** — Why does this problem matter to the business right now? One paragraph.
2. **Current State** — Quantified. Use process map, Pareto, run chart. Show the gap visually.
3. **Goals** — Specific, measurable, time-bound. Stretch but achievable.
4. **Root Cause** — Use 5 Whys, fishbone, or fault tree. Pick the cause that, if removed, removes the symptom.
5. **Countermeasures** — Concrete actions, named owners, dates.
6. **Implementation Plan** — Gantt or simple schedule.
7. **Follow-Up** — How and when will we verify? What metric proves success?

If any box is weak, the problem is not yet ready to solve.

## 2. Coaching Dialogue Patterns

The A3 author is the problem owner; the coach (usually a senior manager or OpEx lead) asks questions rather than giving answers. Five standard coaching prompts:

- "What do you actually know to be true here?"
- "What is your evidence for that root cause?"
- "What does the standard say should happen?"
- "What would falsify your hypothesis?"
- "What's the smallest experiment that would teach you the most?"

Coach reviews happen at three milestones: after Box 2 (current state confirmed), after Box 4 (root cause locked), and after closure (verification). Reviews are 30 minutes and force the author to defend their thinking.

## 3. Ownership and the Coach-Author Relationship

| Role | Responsibility |
|------|---------------|
| Author | Owns the A3, drafts, runs experiments, presents at closure |
| Coach | Asks questions, signs off at each milestone, removes blockers |
| Sponsor | Executive who chartered the A3; reviews at closure |
| Affected stakeholders | Provide data, validate countermeasures |

Coaches do not write the A3. If a coach takes the pen, the learning transfers from author to coach — wrong direction.

## 4. Escalation, Closure, and Library

```
A3 Charter -> Author + Coach + Sponsor
        |
        v
Box 1-2 review (current state agreed)
        |
        v
Box 3-4 review (target + root cause)
        |
        v
Box 5-6 implementation
        |
        v
Box 7 verification (60-90 day metric maintained)
        |
        v
Sponsor sign-off + library publish + yokoten trigger if grade A/B
```

Closure requires: (1) target metric hit and held 60 days, (2) standard work updated, (3) coaching note added to library. Closed A3s are searchable by branch, theme, and root-cause category.

## 5. Anti-Patterns and How to Defuse

- **Solution-first A3:** Author starts with Box 5. Coach demand: erase and restart from Box 1.
- **Vague target:** "Improve quality." Coach demand: by what metric, by how much, by when?
- **Single 5-Why thread:** Author stops at first plausible cause. Coach demand: branch the analysis.
- **Implementation-only follow-up:** Author tracks task completion not metric. Coach demand: what's the leading indicator?
- **Zombie A3:** A3 stalls past 90 days. Coach demand: kill it, charter a new one with smaller scope, or escalate.

## 6. Training and Certification

| Level | Hours | Outcome |
|-------|-------|---------|
| Awareness | 4 | Read and contribute to others' A3s |
| Practitioner | 16 + 2 closed A3s | Author own A3 with coaching |
| Coach | 24 + 3 coached A3s | Coach others |
| Master | 40 + 5 coached + nomination | Train new coaches |

Practitioner is mandatory for branch managers; Coach level for area managers and OpEx team. Training is delivered by internal Master-level coaches three times a year.

## Use Cases

**UC-1 — Warranty Cost Reduction A3.** Sponsor: CFO. Problem: warranty cost ran 4.2% of revenue against target 2.5%. Root cause: missing torque verification in brake bay. Countermeasure: digital torque wrenches + audit. Result: warranty cost 2.3% within 6 months. Saved SAR 8.4M annual.

**UC-2 — Customer Wait-Time A3.** Sponsor: COO. Problem: average wait at reception 32 min vs target 12. Root cause: parts kitting delay. Countermeasure: pre-kit on appointment confirmation. Result: 11 min average; yokoten-ready and spread to 14 branches.

**UC-3 — Technician Attrition A3.** Sponsor: CHRO. Problem: senior technician turnover 24% vs 12% target. Root cause: rota inflexibility. Countermeasure: shift-swap app + manager training. Result: 13% within 9 months; spread network-wide.

## Related Topics

- `theme_14_process_excellence/21_yokoten_horizontal_deployment.md`
- `theme_14_process_excellence/22_genchi_genbutsu_go_and_see.md`
- `theme_14_process_excellence/24_dmaic_for_administrative_processes.md`
- `theme_15_documentation_km/25_documentation_sprint_methodology.md`

## Sources

- John Shook, "Managing to Learn" (LEI)
- Durward Sobek & Art Smalley, "Understanding A3 Thinking"
- Toyota A3 internal training pack (translated)
- SalisAuto OpEx Standard SLIS-GMS-OPS-023

## Audiences

Network OpEx Lead, Branch Managers, Functional VPs, HR / L&D Lead, Internal Coaches, CFO (sponsor of large A3s).
