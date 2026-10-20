# Engineering Metrics Review Cadence at SalisAuto — Weekly Rituals, Monthly Reviews, Quarterly Strategy

**Document type:** Engineering practice deep dive
**Audience:** Engineering managers, directors, VPs of Engineering, platform leads, tech leads, individual contributors
**Status:** Production reference
**Related canonical topic:** `theme_03/14_dev_productivity_metrics.md`, `theme_03/20_engineering_excellence_program.md`

---

## Executive Summary

Metrics without ritual become wallpaper. The team that publishes a metrics dashboard and assumes the team will look at it is the team that, six months later, discovers the dashboard hasn't loaded for a month and nobody noticed. Metrics earn their keep only inside a cadence — weekly rituals where they're examined, monthly reviews where they're discussed, quarterly strategy sessions where they inform investment, and continuous improvement that closes the loop. This document specifies the SalisAuto engineering metrics review cadence: what we examine when, who attends, what decisions emerge, and how the cadence interacts with the broader engineering operating model. The cadence is opinionated about format because the format is what produces the conversations; conversations are what produce the decisions; decisions are what produce the change.

---

## Table of Contents

1. Why Cadence, and Why This One
2. The Weekly Engineering Health Review
3. The Monthly Engineering Operations Review
4. The Quarterly Engineering Strategy Review
5. The Annual Engineering Excellence Assessment
6. Ad-Hoc Reviews and Special-Purpose Cadences
7. The Anti-Patterns to Avoid
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Cadence, and Why This One

### 1.1 The Wallpaper Problem

Metrics that aren't examined become wallpaper. The team scrolls past them. The dashboard breaks and nobody notices. The metric drifts in a concerning direction and nobody flags it. The cadence is what prevents the wallpaper outcome — the metric is examined on a schedule, the conversation is held, the decisions are made.

### 1.2 The Cadence-Frequency Trade-Off

High-frequency metric review (daily, hourly) produces information overload without supporting decision-making for most engineering concerns. Low-frequency review (quarterly only) misses developing situations and produces panic-mode responses. The right cadence matches the metric's natural rhythm: incident-rate review weekly, delivery-cadence review monthly, architecture-investment review quarterly.

### 1.3 The Ritual Discipline

The cadence works because it's ritualised. The weekly meeting happens at the same time, with the same attendees, in the same format. The attendees know what they will see; they prepare for the meeting; the meeting delivers the conversation; the conversation produces the decisions. Skipping a week is exceptional, not normal.

### 1.4 The Cadence as Organisational Pulse

The cadence is also how the engineering organisation feels its own pulse. The weekly review is the heart-rate; the monthly review is the breath; the quarterly review is the sleep cycle. Each cadence is necessary; together they keep the organisation healthy.

## 2. The Weekly Engineering Health Review

### 2.1 The Format

The weekly engineering health review is 45 minutes, Tuesday morning, attended by the engineering leadership group (engineering managers, principal engineers, SRE lead, platform lead, security lead). The agenda is fixed: incident review, on-call pulse, delivery-cadence pulse, blocker review, decisions.

### 2.2 The Incident Review

Every incident in the past week is reviewed. P1/P2 incidents get full discussion (what happened, what we learned, what we're changing). P3/P4 incidents get headline review. The incident-review section is the meeting's most important — production reality is the conversation.

### 2.3 The On-Call Pulse

The on-call pulse measures the on-call experience: page counts per shift, after-hours pages, time-to-first-touch, time-to-resolution. Trends across teams surface concerns: a team's page rate doubling week-over-week, a service's persistent night-time pages, an on-call rotation showing burnout signals.

### 2.4 The Delivery-Cadence Pulse

The delivery-cadence pulse is the high-level DORA metrics: deployment frequency, lead time, change failure rate, MTTR. Trends are examined; outlier weeks are discussed; investments to address concerning trends are queued.

### 2.5 The Blocker Review

Each engineering team has the opportunity to flag blockers that need cross-team attention. Blockers are discussed, owners assigned, follow-up scheduled. The blocker-review is the cross-functional unblocker; without it, blockers fester.

```
+--------------------------------------------------------------+
|                 Weekly Engineering Health Review             |
+--------------------------------------------------------------+
|                                                              |
|  Tuesday 09:00 - 09:45 KSA                                   |
|                                                              |
|  09:00 - 09:10  Incidents review (P1/P2 full, P3/P4 headline) |
|  09:10 - 09:20  On-call pulse (page counts, after-hours)     |
|  09:20 - 09:30  Delivery cadence (DORA pulse)                |
|  09:30 - 09:40  Blocker review (cross-team coordination)     |
|  09:40 - 09:45  Decisions and follow-ups                     |
|                                                              |
|  Attendees: Engineering managers, principal engineers,       |
|             SRE lead, platform lead, security lead           |
|                                                              |
|  Pre-read: Auto-generated dashboard summary 24h in advance   |
|  Outputs: Decisions log, action items, blocker resolutions   |
|                                                              |
+--------------------------------------------------------------+
```

## 3. The Monthly Engineering Operations Review

### 3.1 The Format

The monthly engineering operations review is 2 hours, first Wednesday of the month, attended by the engineering leadership group plus product and design representation. The format is structured presentation followed by discussion.

### 3.2 The Quality and Reliability Section

The quality-and-reliability section examines: SLO performance per service against commitments, customer-reported issue trends, incident-rate trends with category breakdown, post-incident learning-uptake. The section's question is "are we delivering the reliability our customers depend on?"

### 3.3 The Throughput and Capacity Section

The throughput-and-capacity section examines: feature throughput per team, work-in-progress level, cycle time, capacity utilisation. The section's question is "are we using our capacity well, and where are the bottlenecks?"

### 3.4 The Engineering Health Section

The engineering-health section examines: developer-experience metrics (covered in file 14), on-call sustainability, retention indicators, team-survey results when available. The section's question is "are our engineers in a good place?"

### 3.5 The Technical Investment Section

The technical-investment section examines: tech-debt reduction progress, architecture-investment milestones, platform-investment outcomes. The section's question is "are we investing in the long term in proportion to the short term?"

### 3.6 The Decisions

The monthly review produces decisions: investment-prioritisation adjustments, organisational changes, escalations to leadership beyond engineering. The decisions log is published; the follow-ups are tracked.

## 4. The Quarterly Engineering Strategy Review

### 4.1 The Format

The quarterly engineering strategy review is a half-day session, second week of the quarter, attended by the full engineering leadership including the VP of Engineering, product leadership, and selected senior engineering and architecture voices. The format is structured around the quarter's strategic context.

### 4.2 The Strategic Context Section

The strategic-context section reviews: the company's quarterly priorities, the engineering implications, the constraints and opportunities. The section connects engineering work to company outcome.

### 4.3 The Capability-Gap Assessment

The capability-gap assessment examines: where the engineering organisation needs to grow capabilities for the next quarter and year (hiring profile, training investment, organisational design). The assessment feeds the recruitment and development planning.

### 4.4 The Architecture-Investment Direction

The architecture-investment direction reviews: the architecture roadmap, the prioritisation against business demand, the trade-off conversations. The conversations are the basis for the quarter's architecture allocation.

### 4.5 The Cultural and Practice Review

The cultural-and-practice review examines: how the team is working, what's working well, what needs change. The review produces practice-level commitments — "we will adopt this practice this quarter" or "we will retire this practice that's not serving us."

### 4.6 The Outputs

The quarterly review produces the engineering investment plan for the quarter, the capability-development priorities, the architecture-investment direction, and the practice-evolution commitments. The outputs are communicated to the engineering organisation.

## 5. The Annual Engineering Excellence Assessment

### 5.1 The Format

The annual engineering excellence assessment is the deep multi-week review using the framework documented in `theme_03/20_engineering_excellence_program.md`. The assessment is led by the VP of Engineering with the engineering leadership group.

### 5.2 The Self-Assessment Cycle

Every engineering team completes the self-assessment rubric covering the capability domains. The completed assessments feed the engineering-leadership synthesis.

### 5.3 The Synthesis

The synthesis identifies: domains where the organisation is performing well, domains where investment is needed, capability-maturity trajectory year-over-year. The synthesis is presented to engineering leadership and to executive leadership.

### 5.4 The Annual Engineering Plan

The annual engineering plan, drawing on the assessment, the quarterly strategy reviews, and the company's annual planning, sets the engineering year's direction. The plan is communicated to the engineering organisation as the year's frame.

## 6. Ad-Hoc Reviews and Special-Purpose Cadences

### 6.1 The Post-Incident Review

Post-incident reviews are not on a cadence — they happen after each incident. The post-incident review is the learning instrument for the incident-management practice (covered in `theme_03/10_incident_postmortems_culture.md`).

### 6.2 The Pre-Release Review

Significant releases (major architecture changes, major feature releases, multi-tenant breaking changes) trigger pre-release reviews. The reviews validate readiness, the rollback plan, and the customer-communication coordination.

### 6.3 The Architecture Decision Review

The architecture decision review meets on demand when an architecture decision needs cross-team coordination. The review is structured as the ADR-presentation pattern with formal discussion and decision recording.

### 6.4 The Capability-Investment Review

Major capability investments (a new platform service, a new tooling adoption, a significant engineering hire wave) get their own focused review with the relevant stakeholders.

## 7. The Anti-Patterns to Avoid

### 7.1 The Status-Reporting Meeting

A review meeting that turns into a status-reporting meeting (each team takes its turn reading from its slide; no actual conversation) is dead. The cadence is for conversation, not status. Status belongs in async-written form.

### 7.2 The Theatre Meeting

A review meeting that exists to be seen happening (the CTO's calendar shows the meeting; the meeting is performative; the substance is thin) is dead. The cadence is for substance; if the substance isn't there, retire the cadence.

### 7.3 The Metric-Worship Meeting

A review meeting where the metrics are sacred and any movement is a problem (every metric must always be improving) is dead. Metrics are signals; signals require interpretation; interpretation requires judgment. The cadence is for judgment, not for treating metrics as commands.

### 7.4 The Calibration-Drift Meeting

A review meeting where the same conversation recurs every time (no decisions, no follow-ups, no movement) is dead. The cadence must produce decisions and follow-ups; without them, the cadence is a confirmation ritual.

### 7.5 The Inclusion Failure

A review meeting that excludes the engineers doing the work (only the managers attend; the managers report on the work) is dead. The cadence needs engineering voice at the table; the manager-only meeting reproduces a single perspective.

## 8. Use Cases

**Use Case 1 — Weekly Review Catching a Capacity Pattern.** Over three weeks the weekly review noticed an upward trend in workshop-service team's after-hours page rate (from 1.2 pages per week per engineer to 3.4). The discussion identified the contributing factor — a noisy alert from a downstream dependency that the team had been individually muting rather than investigating. The cross-team action — engaging the dependency team for the underlying noise issue — closed within 2 weeks; the after-hours page rate returned to baseline. Without the cadence the pattern would have continued; with the cadence it was caught early.

**Use Case 2 — Monthly Review Surfacing a Throughput Investment.** The monthly review's throughput section examined the customer-portal team's cycle-time trend: 9.4 days in January, 11.8 days in February, 14.2 days in March. The team's explanation — increasing dependency on the platform-team for shared-component changes — pointed to a platform-team capacity gap. The investment conversation in the monthly review elevated the platform-team's hiring priority; two platform engineers were added by mid-quarter; the customer-portal team's cycle time returned to 9.8 days by quarter end.

**Use Case 3 — Quarterly Review Setting the GraphQL Adoption.** The Q2 strategy review examined the API-strategy investment in the context of the customer-portal performance work. The conversation surfaced the GraphQL opportunity (documented later in file 21 of this theme); the decision in the quarterly review was to fund a 6-month adoption pilot starting in Q3. The decision-making would not have happened at the weekly cadence (too tactical) or the annual cadence (too late); the quarterly strategy review was the right granularity.

## 9. Related Topics

- `theme_03/14_dev_productivity_metrics.md` — Metrics that inform the cadence
- `theme_03/20_engineering_excellence_program.md` — The annual assessment
- `theme_03/10_incident_postmortems_culture.md` — Post-incident learning
- `theme_03/05_blue_green_canary_deployments.md` — Release-readiness reviews
- The Engineering Operating Model
- The OKR cadence and engineering's contribution

## 10. Sources

- DORA research on engineering operations
- SPACE framework for developer productivity
- SalisAuto internal cadence retrospectives
- Industry practice on engineering organisational design
- ADR practice references
- The annual engineering planning playbook

## 11. Audiences

- VP of Engineering and engineering leadership
- Engineering managers running their own cadences
- Platform and SRE leads contributing to the cadence
- Tech leads attending the cadence
- Product leadership coordinating with engineering cadence
- The engineering organisation as the recipient of cadence outputs
