# Engineering Excellence Program — Framework, Self-Assessment Rubric, and Capability Maturity Model at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Engineering managers, directors, VPs of Engineering, tech leads, SRE leads, platform leads
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/22_release_engineering.md`, `_TOPIC_FULL/24_developer_experience.md`

---

## Executive Summary

Engineering excellence is not a destination; it is a continuously-renewed posture toward how the team builds, ships, operates, and learns. Excellent engineering organisations are not the ones with the most impressive technology — they are the ones with the most reliable practice. The practice — code review discipline, deployment cadence, incident response, test investment, dependency hygiene, performance and reliability targets — is what produces the outcomes customers feel. This document specifies the SalisAuto Engineering Excellence Program: the framework that articulates the practice the team commits to, the self-assessment rubric that lets teams measure their current state, the capability maturity model that names the trajectory, the operational cadences (excellence reviews, capability assessments, peer benchmarking), and the governance that keeps the program from becoming bureaucracy. The program is the team's answer to the question: how do we know we're good at the engineering work, and how do we get better?

---

## Table of Contents

1. The Excellence Framework — What "Good" Means
2. Capability Domains and the Maturity Model
3. The Self-Assessment Rubric
4. Operational Cadences
5. Tying Excellence to Outcomes
6. Governance — Avoiding the Bureaucracy Trap
7. The Excellence Investment Lever
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Excellence Framework — What "Good" Means

The team's definition of engineering excellence is operational, not aspirational. Excellence is what observable practice the team does, not what the team aspires to. The framework's domains:

- **Code health.** The codebase is readable, navigable, and changeable by the next engineer who touches it. Code review is rigorous and timely. Refactoring is a normal part of the work. Technical debt is named and tracked.
- **Delivery cadence.** The team ships predictably. Changes flow from idea to production on a known timeline. Releases are unremarkable events, not heroic episodes. Rollback is fast and routine.
- **Operational excellence.** Production systems are observable. Incidents are detected, classified, and resolved with discipline. Post-incident learning is captured and applied. On-call is sustainable, not heroic.
- **Quality and testing.** Tests catch the bugs they should catch and don't catch the bugs they shouldn't (false positives). Quality is built in, not inspected in. Pre-production environments are credible analogs of production.
- **Security and compliance.** Security is a first-class concern in design and code review. Compliance obligations are met through engineering practice, not through compliance theater. Threats are modeled; risks are documented.
- **Developer experience.** The platform and tooling make the team productive. New engineers onboard quickly. Common tasks are automated. Painful workflows are surfaced and fixed.
- **Knowledge and learning.** Decisions are documented. Trade-offs are visible. Learning is shared across teams. Engineers grow technically over time.

Each domain has signals (observable indicators of current state), practices (the work that produces the signals), and trade-offs (the costs of each practice). The framework names all three so that conversations about excellence aren't abstract.

## 2. Capability Domains and the Maturity Model

Each domain has a four-level maturity model. The model is intentional in its language — it names current state, not target state. Most teams sit at level 2 or 3 in most domains; level 4 is reserved for the small set of domains where the team has invested deliberately and sustained the investment.

| Level | Name | Description |
|---|---|---|
| 1 | Initial | Practice is reactive, ad-hoc, individual-dependent |
| 2 | Established | Practice is documented, consistent, team-default |
| 3 | Managed | Practice is measured, reviewed, continuously improved |
| 4 | Optimising | Practice is benchmark-leading, organisationally exported |

The model's purpose is to give teams a vocabulary for honest self-assessment. A team self-assessing as level 2 in code health and level 3 in delivery cadence has a clearer picture than a team saying "we're pretty good." The vocabulary supports comparison across teams, prioritisation of investment, and tracking of progress.

The team's commitment: every engineering team within SalisAuto completes the self-assessment quarterly. The completed assessments feed engineering-leadership planning. Teams identifying gaps relative to commitments work with platform engineering and engineering management to close them.

## 3. The Self-Assessment Rubric

The rubric translates the maturity model into specific questions. Each question is answerable from observable evidence — not aspirational, not interpretive.

### Code Health (sample questions)

| Question | Level 1 | Level 2 | Level 3 | Level 4 |
|---|---|---|---|---|
| How are code reviews conducted? | Ad-hoc, sometimes skipped | Every PR reviewed before merge | Reviews completed within 24 hours, substantive comments | Review quality measured, reviewer feedback captured |
| How is the team's tech debt managed? | No explicit tracking | Captured in a backlog | Reviewed quarterly, prioritised work | Tracked with measurable reduction targets |
| What is the unit-test coverage of hot-path code? | Unknown | Measured but not enforced | >70% with CI gating | >85% with mutation testing |
| How are large refactorings planned? | Heroic individual effort | Discussed in team | Planned across sprint with checkpoints | Industry-leading patterns, exported as case studies |

### Delivery Cadence (sample questions)

| Question | Level 1 | Level 2 | Level 3 | Level 4 |
|---|---|---|---|---|
| Deployment frequency? | Less than weekly | Weekly | Daily | Multiple per day |
| Lead time, commit to production? | >2 weeks | <1 week | <24 hours | <2 hours |
| Change failure rate? | >30% | 15-30% | 5-15% | <5% |
| Mean time to recover from production incident? | >24 hours | 4-24 hours | 1-4 hours | <1 hour |

### Operational Excellence (sample questions)

| Question | Level 1 | Level 2 | Level 3 | Level 4 |
|---|---|---|---|---|
| Service-level objectives defined? | No SLOs | SLOs defined for some services | SLOs defined for all services, alerts tied to SLOs | SLOs reviewed quarterly, used for prioritisation |
| Post-incident review discipline? | Sometimes done | Required for sev 1, sev 2 | Required + action tracking | Cross-team learning captured and applied |
| On-call sustainability? | Frequent burnout, opt-outs | Sustainable but tiring | Quiet most weeks | Engineers find on-call professionally valuable |

The full rubric covers seven domains with 6-10 questions each. The assessment takes roughly 90 minutes per team to complete; results are aggregated at engineering-organisation level.

## 4. Operational Cadences

Excellence is sustained by operational cadences, not by occasional initiatives.

**Quarterly self-assessment.** Every team completes the rubric. Results are submitted to the engineering excellence registry; comparison against prior quarters surfaces progress and regression. Team-level discussion of the results is mandatory; learnings are captured.

**Quarterly excellence review.** Engineering leadership reviews the aggregated assessments. Patterns are identified; investments are prioritised; cross-cutting initiatives are launched.

**Annual capability deep-dive.** One domain per year gets a deep-dive review with external benchmarking. The deep-dive year on operational excellence produced the structured post-incident review programme; the year on developer experience produced the platform engineering investment.

**Peer benchmarking circles.** Teams in similar domains (e.g., backend services teams, frontend teams) meet quarterly to compare practices and share learnings. The circles are voluntary but well-attended.

**The "good engineering" working group.** Cross-team engineers meeting monthly to refine the framework, the rubric, and the cadences. The group is what keeps the program from going stale.

```
+--------------------------------------------------------------+
|         SalisAuto Engineering Excellence Cadences            |
+--------------------------------------------------------------+
|                                                              |
|  Quarterly                                                   |
|    +-- Team self-assessment                                  |
|    +-- Engineering leadership review                         |
|    +-- Peer benchmarking circles                             |
|                                                              |
|  Monthly                                                     |
|    +-- "Good engineering" working group                      |
|    +-- Cross-team capability discussions                     |
|                                                              |
|  Annually                                                    |
|    +-- Capability deep-dive (one domain)                     |
|    +-- External benchmarking (industry peers)                |
|    +-- Program retrospective and framework update            |
|                                                              |
|  Continuous                                                  |
|    +-- DORA-style metrics collection                         |
|    +-- Post-incident learning capture                        |
|    +-- Engineering excellence dashboard                      |
|                                                              |
+--------------------------------------------------------------+
```

## 5. Tying Excellence to Outcomes

Engineering excellence is meaningful only if it produces outcomes customers feel. The program ties excellence signals to outcome metrics:

- Code health and quality signals correlate with customer-reported defect rates.
- Delivery cadence and lead time correlate with feature-velocity metrics.
- Operational excellence correlates with customer-perceived uptime and incident impact.
- Developer experience correlates with time-to-first-commit for new engineers and engineering productivity self-reports.

The team's commitment: the program does not exist for its own sake. If a year of investment in a domain does not produce measurable customer-outcome improvement, the investment is reviewed. The discipline keeps the program honest.

The dashboard for the engineering organisation surfaces both excellence signals and outcome metrics side-by-side. The correlations (and the gaps where they break down) inform the next cycle's investment.

## 6. Governance — Avoiding the Bureaucracy Trap

The program's biggest risk is bureaucratisation. A framework with too many domains, a rubric with too many questions, a cadence with too many meetings — all paths to the program becoming a tax rather than a benefit.

The team's discipline:

- **The rubric is the rubric.** Adding questions requires removing questions. Total question count is capped at 50.
- **Self-assessments cap at 90 minutes per team.** A team taking longer is signal that the rubric is too detailed or the team's tooling needs work.
- **Meetings cap at the documented cadences.** No ad-hoc "excellence" meetings.
- **Results inform investment, not punishment.** A team scoring low in a domain triggers support, not blame. The discipline preserves the honest-assessment culture.
- **Annual program review.** The program itself is assessed against its purpose. Elements that aren't producing value are removed.

The annual review is the program's safety mechanism. The first three annual reviews produced removals — questions that no team interpreted consistently, a cadence that overlapped with other meetings, a domain that turned out to be better measured through other means. The discipline is to be ruthless about what stays.

## 7. The Excellence Investment Lever

The program is the engineering organisation's primary lever for investment decisions. When the program identifies a capability gap, the question becomes: what investment closes the gap?

Investment options:

- **Tooling investment.** Better tools that make the practice easier.
- **Process investment.** Better workflows that produce the practice.
- **Hiring investment.** Specialists who lead the practice and exemplify it.
- **Training investment.** Bringing the existing team's practice up to standard.
- **Architectural investment.** Removing structural impediments to the practice.

Each investment option is costed and prioritised against the gap it closes. The cumulative annual investment in engineering excellence (across tooling, platform engineering, and training) was approximately 12% of total engineering investment in the most recent year — a substantial but defensible figure given the program's documented outcomes.

The investment lever is what differentiates the program from a paperwork exercise. A program that identifies gaps but doesn't drive investment is decorative. A program that drives investment that doesn't close gaps is wasteful. The team's discipline is to do both — identify gaps and drive investment that closes them, measured in subsequent assessments.

| Investment Pattern | Typical Annual Cost | Typical Outcome Cycle |
|---|---|---|
| Tooling improvement (CI, dev experience) | SAR 800K-1.5M | 2-4 quarters |
| Platform-engineering capability | SAR 1.8M-3.5M | 3-6 quarters |
| Specialist hire (SRE, security) | SAR 480K-720K each | 4-8 quarters |
| Cross-team training program | SAR 320K-650K | 2-3 quarters |
| Architectural refactor (large) | SAR 1.5M-4M | 4-8 quarters |

## 8. Use Cases

**Use Case 1 — Operational Excellence Domain Deep-Dive.** The annual deep-dive on operational excellence identified a gap: post-incident reviews happened but action items rarely closed. The team launched a structured post-incident programme with documented owners, due dates, and quarterly reviewer accountability. Twelve months later, action-item closure rate increased from 38% to 87%; mean time to recover improved by 28%.

**Use Case 2 — Code Health Investment for a Mid-Tier Team.** A backend services team self-assessed at level 2 across code health and identified slow code review as the binding constraint. The team adopted a review-SLA discipline (24-hour first response, 48-hour completion) and a pair-rotation practice (every PR has two assigned reviewers). Three quarters later, the team self-assessed at level 3 with measurable improvement in review-cycle time and a smaller number of older-than-week PRs.

**Use Case 3 — Cross-Team Pattern Adoption.** A frontend team's React performance practice (documented in 19_react_performance_optimization.md) was identified as level 4 in the year's assessment. The pattern was packaged into a one-day workshop and a documented runbook; three other frontend teams adopted the practice over the subsequent quarter. The cross-team adoption pattern is what turns one team's excellence into organisational capability.

## 9. Related Topics

- Developer experience (06_developer_experience_dx.md)
- Code review culture (07_code_review_culture.md)
- Incident postmortems culture (10_incident_postmortems_culture.md)
- Dev productivity metrics (14_dev_productivity_metrics.md)
- DORA metrics and SPACE framework
- Engineering ladder and capability mapping

## 10. Sources

- DORA / Accelerate research (Forsgren, Humble, Kim)
- SPACE framework for developer productivity (Microsoft Research)
- Google SRE practices and capability framing
- Engineering Excellence frameworks from peer organisations
- "Team Topologies" (Skelton, Pais)
- SalisAuto internal engineering excellence working group notes

## 11. Audiences

- Engineering managers and directors
- VP of Engineering and CTO
- Tech leads driving practice within their teams
- SRE and platform engineering leads
- Heads of specialised disciplines (security, frontend, infra)
- New engineering hires onboarding to the organisation's practice
