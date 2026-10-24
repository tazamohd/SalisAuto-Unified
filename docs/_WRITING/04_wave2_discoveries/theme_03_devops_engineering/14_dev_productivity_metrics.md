# Developer Productivity Metrics — DORA in Detail, SPACE Framework, and Engineering Health at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Engineering managers, directors, SRE, platform engineers, application engineers, finance leadership, executive team
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/22_release_engineering.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

Engineering productivity is the question every leadership team wants to measure and the question every measurement under-serves. The wrong metrics — lines of code, story points shipped, hours worked — produce gameable signals that erode the culture that produces real productivity. The right metrics — DORA's four delivery metrics, augmented by the SPACE framework's five dimensions — produce signals that are systemic, actionable, and resistant to gaming. SalisAuto's engineering health dashboard tracks deployment frequency, lead time for changes, change failure rate, time to restore service (the DORA four), and adds dimensions of developer satisfaction, performance, activity, communication, and efficiency (SPACE). This document specifies the metric definitions, the instrumentation that produces them, the dashboards that surface them, the practices that prevent them from degrading into theatre, and the conversations the metrics are designed to support — not replace.

---

## Table of Contents

1. Why Engineering Productivity Resists Measurement
2. The DORA Metrics in Detail
3. The SPACE Framework — Five Dimensions Beyond Throughput
4. Instrumentation — Capturing Signal Without Theatre
5. The Engineering Health Dashboard
6. The Conversations Metrics Should Support
7. Anti-Patterns and Gaming Risks
8. Operational Discipline and Quarterly Review
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Engineering Productivity Resists Measurement

Engineering productivity sits at the intersection of three difficulties: the work product is intangible (no widgets to count), the work is creative (output is non-linear with input), and the team is the unit of value (individual measurement misattributes credit). Every classical productivity-measurement approach the team has seen produces either obvious gameability or obvious irrelevance.

The failures the team has personally witnessed (at prior employers and in industry):

- **Lines of code.** Easily gamed by writing more lines. Engineers who refactor away duplication produce negative output. The most productive engineers are sometimes the ones who remove the most code.
- **Commits per day.** Gamed by splitting commits. Penalises engineers who batch related work into single commits for review clarity.
- **Story points.** Gamed by inflating estimates. Different teams' points are not comparable. Tied to estimation, which is itself a flawed activity.
- **Hours worked.** Penalises efficient engineers. Encourages performative presence. Correlates negatively with quality past a moderate threshold.
- **Tickets closed.** Gamed by splitting tickets. Conflates difficulty with throughput.

Each of these metrics is plausible on first inspection and disastrous in practice. The team has rejected each.

The metrics worth measuring share three properties:

- **Systemic, not individual.** Measure the system's output, not a particular engineer's. Individual measurement creates incentives against collaboration.
- **Outcome-tied, not activity-tied.** Measure what the team produced (working software delivered to customers) not what the team did (typed code).
- **Resistant to short-term gaming.** A metric that can be moved by a one-time hack within a sprint is a metric that will be moved by a one-time hack.

The DORA metrics and the SPACE framework, taken together, satisfy these properties. They are not perfect — no productivity measurement is — but they are the best the industry has produced and they are the team's standard.

## 2. The DORA Metrics in Detail

### 2.1 The Four Metrics

DORA (DevOps Research and Assessment) is the research programme behind Accelerate (Forsgren, Humble, Kim) and the annual State of DevOps reports. The programme established that four delivery metrics, measured together, distinguish high-performing engineering organisations from low-performing ones:

- **Deployment frequency** — how often the team deploys to production.
- **Lead time for changes** — time from code commit to production.
- **Change failure rate** — percentage of deployments causing a production incident or rollback.
- **Time to restore service** — time from incident detection to resolution.

The first two measure throughput; the second two measure quality. Together they describe how well the team turns code into running production behaviour.

### 2.2 The Performance Tiers

DORA's published thresholds (as of the 2023 report, adjusted in 2024):

| Tier | Deploy frequency | Lead time | Change failure | Time to restore |
|------|-----------------|-----------|----------------|-----------------|
| Elite | On-demand (multiple per day) | Less than 1 hour | 0-5% | Less than 1 hour |
| High | Daily to weekly | 1 day to 1 week | 0-5% | Less than 1 day |
| Medium | Weekly to monthly | 1 week to 1 month | 5-10% | 1 day to 1 week |
| Low | Monthly to bi-annually | 1 month to 6 months | 10-15% | 1 week to 1 month |

SalisAuto's Q1 2026 measured values:

- Deployment frequency: 4.2 per day (Elite).
- Lead time for changes: 6.3 hours median (High; targeting Elite).
- Change failure rate: 6.8% (boundary between High and Medium; investigating).
- Time to restore: 47 minutes median (Elite).

The team's improvement target for 2026 is to drive change failure rate below 5%; the other three are stable in their bands.

### 2.3 Deployment Frequency, Defined

"Deployment" means a code change reaches production. Not every push, not every CI run — a deployment.

The team's instrumentation: every production deployment is recorded by the deployment controller (Argo CD) with a timestamp and the deployed Git SHA. The metric is the count of distinct deployments per unit time, aggregated daily and rolled up to a 7-day moving average.

Edge cases the team has resolved:

- **Multiple services deployed together.** Counted as one deployment per service. A coordinated multi-service deploy contributes multiple to the count.
- **Configuration-only changes.** Counted as deployments. A feature-flag change that produces production behaviour change is a deployment.
- **Rollbacks.** Counted as deployments. A rollback is a code change reaching production.
- **Failed deployments.** Not counted. A deployment that did not reach a steady state is not a deployment.

### 2.4 Lead Time for Changes, Defined

Lead time is the elapsed time from `git commit` (first commit on the branch that delivered the change) to the deployment's completion in production. Not from "ticket created"; from "code written."

The instrumentation: every PR has a creation time and a merge time. The merge time joins with the deployment-controller event log to find the deployment that included the merged SHA. Lead time = deployment timestamp − first commit timestamp on the branch.

Edge cases:

- **Long-lived feature branches.** The first commit's timestamp may be weeks before the deployment. The team's view: this is correct. A long-lived branch is a long lead time. The metric should surface it.
- **Reverts.** Treated as a new change with a fresh commit timestamp.
- **Hotfixes.** Counted normally. Hotfix lead times are typically very low and pull the median down.

### 2.5 Change Failure Rate, Defined

The percentage of deployments that result in a degraded user experience and require remediation (rollback, hotfix, or operational intervention).

The instrumentation: every deployment is correlated with the incident log over the following 24 hours. If the deployment is named as a contributing factor in any incident postmortem, it is counted as a failed change.

Edge cases:

- **Multiple incidents from one deployment.** Counted as one failed change.
- **Incidents not caused by a deployment.** Not counted (e.g. an upstream provider outage). The postmortem's "contributing factors" determines attribution.
- **Slow-burn issues.** A deployment that produces an incident more than 24 hours later is a judgement call; the SRE team's protocol is to attribute it to the deployment if the change can be reasonably linked.

The team's change failure rate at 6.8% is being investigated. Two hypotheses are under test: (1) the rate is correct and the team needs better pre-merge testing for a specific class of changes; (2) the rate is inflated by attribution to deployments that were correctly causally linked but where the deployment was reasonable.

### 2.6 Time to Restore Service, Defined

The elapsed time from incident detection to incident resolution. Not from "incident started"; from "we noticed."

The instrumentation: every incident has a `detected` timestamp and a `resolved` timestamp in the incident registry. The metric is the difference, aggregated as median (P50) and as P95.

The team's targets:

- P50 under 30 minutes (currently 47 — work to do).
- P95 under 4 hours (currently 3.2 — meeting target).

Time to restore is the metric most sensitive to operational practice — runbooks, alerting quality, on-call training. The team's improvement projects are largely targeted at this metric.

## 3. The SPACE Framework — Five Dimensions Beyond Throughput

### 3.1 The Framework

SPACE (Forsgren, Storey, Maddila, Zimmermann, Houck, Butler; ACM Queue, 2021) is a framework for developer productivity that responds to DORA's narrow throughput focus. SPACE's argument: developer productivity is multi-dimensional, and any single-dimension measurement will miss critical factors.

The five dimensions:

- **Satisfaction and well-being** — how engineers feel about their work, tools, and team.
- **Performance** — the outcomes of the team's work (DORA is a subset).
- **Activity** — what engineers do (carefully — easy to misuse).
- **Communication and collaboration** — how the team works together.
- **Efficiency and flow** — how easily engineers stay in productive states.

### 3.2 Why SPACE Augments, Not Replaces, DORA

DORA is excellent at measuring delivery throughput and quality. DORA is silent on:

- Whether engineers enjoy their work.
- Whether the team is overworking.
- Whether collaboration is healthy.
- Whether the engineering experience is degrading even as throughput holds steady.

A team can have Elite DORA metrics while burning out, hating its tooling, and shedding talent. Without SPACE, the team would not see the deterioration until the throughput finally collapsed.

The team's SPACE instrumentation:

- **Satisfaction:** quarterly survey, anonymised, 8 questions on a 1-5 scale (tooling, team, workload, growth, autonomy, recognition, alignment, energy).
- **Performance:** DORA metrics plus customer satisfaction metrics plus incident-rate.
- **Activity:** PR count, review count, deploy count — surfaced as team aggregates, never as individual rankings.
- **Communication:** PR review latency, cross-team PR frequency, mentor-pairing frequency.
- **Efficiency:** focus time (uninterrupted blocks), meeting load, PR cycle time.

The combined view is the team's quarterly engineering health report.

### 3.3 The Satisfaction Signal

Engineering satisfaction is the leading indicator the team watches most closely. The quarterly survey produces 8 scores per team plus free-text comments. The scores by themselves are noisy; the trend matters more than the absolute value, and the trend across all teams matters more than any single team.

The team's threshold for action: a team-level score below 3.0 on any dimension, or a quarter-over-quarter drop of more than 0.5, triggers a manager review. The free-text comments often surface the cause; the manager's job is to act on what the comments name.

### 3.4 The Activity Trap

SPACE explicitly warns against misusing activity metrics. Activity is correlated with productivity but is not productivity. The team's discipline:

- Activity metrics are reported as team aggregates only.
- Activity metrics never appear in individual performance reviews.
- Activity metrics are read alongside the other dimensions; activity alone is meaningless.

The trap the team avoids: ranking engineers by PR count. The engineer with the lowest PR count may be the most valuable contributor (mentoring, design, the difficult-but-rare problems). PR count alone misses this entirely.

## 4. Instrumentation — Capturing Signal Without Theatre

### 4.1 The Sources

The metrics are computed from existing sources, not from a new logging effort:

- **Git (GitHub):** PR open, push, merge, close events.
- **CI (GitHub Actions):** build, test, deploy events.
- **Deployment controller (Argo CD):** deployment start, complete, fail.
- **Incident registry (Linear):** incidents with detected and resolved timestamps.
- **Postmortems:** contributing-factor analyses linking deployments to incidents.
- **Engineering survey:** quarterly anonymous survey.
- **Calendar:** focus-time analysis (meeting density).
- **Slack / chat:** review-response latency (with privacy guards; aggregated, never per-person).

Each source produces a stream consumed by the metrics pipeline; no metric requires engineers to log their work.

### 4.2 The Pipeline

```
GitHub events --+
CI events ------+--> stream collector --> warehouse (Snowflake)
Argo CD events -+                              |
Incident log ---+                              v
                                       metrics computation
                                              |
                                              v
                                       dashboard (Datadog / internal)
```

The metrics are recomputed daily. The dashboard reflects the prior day's data; trends are over rolling windows of 7, 28, and 90 days.

### 4.3 The "No Logging" Principle

A core team principle: engineers do not log their own metrics. Every signal is captured from an existing artifact (a PR, an incident, a survey). Asking engineers to log their hours or activities produces noise (because engineers misreport) and harm (because the reporting is itself a tax).

When a metric cannot be computed from existing signals, the team considers either (a) instrumenting the underlying system to produce the signal, or (b) accepting that the metric is not computable. The team has explicitly declined to compute several proposed metrics on these grounds.

## 5. The Engineering Health Dashboard

### 5.1 The Top-Level View

The dashboard's home screen shows, per team and aggregated for engineering:

```
+--------------------------------------------------+
| Deployment frequency  | 4.2/day  ↑ 8% vs Q4 2025 |
| Lead time             | 6.3h     ↓ 12% (better)  |
| Change failure rate   | 6.8%     ↑ 0.4 (worse)   |
| Time to restore (P50) | 47m      ↓ 6m (better)   |
+--------------------------------------------------+
| Satisfaction          | 4.1/5    → flat          |
| Focus time / week     | 18h      ↑ 2h (better)   |
| Meeting load / week   | 11h      ↓ 1h (better)   |
| PR review latency P50 | 4.2h     ↓ 0.8h          |
+--------------------------------------------------+
```

The view is the team's at-a-glance. The detail screens drill into each metric's distribution, trend, and component teams.

### 5.2 The Distribution View

Medians and averages hide the tail. The dashboard's distribution view shows the full histogram of, e.g., lead time across all PRs in the period. The median is fine; the P95 reveals the long-tail PRs that are stuck.

The team's quarterly review focuses on the P95 — the slowest decile of changes are usually the most informative. Why was the P95 PR 9 days from commit to deploy? The answer is often actionable.

### 5.3 The Health Score

The team has resisted the temptation to produce a single "productivity score." A single number invites comparison across teams that should not be compared (different surface areas, different staffing, different work types). The dashboard presents the metrics individually; the team's interpretation is qualitative.

### 5.4 The Anti-Surveillance Posture

The dashboard does not show:

- Individual engineer activity counts.
- Individual engineer review counts.
- Individual engineer code-line counts.
- Individual engineer working-hours analysis.

The dashboard's only individual-level data is the engineer's own self-view (each engineer can see their own activity), and that view is private to the engineer. Managers see team-level data only. Leadership sees engineering-wide and per-team data only.

The discipline is essential. The metric framework's legitimacy depends on engineers trusting that it will not be used against them.

## 6. The Conversations Metrics Should Support

### 6.1 The Metrics as Conversation Inputs

The team's principle: metrics inform conversations; metrics do not replace them. A change failure rate of 6.8% is not a verdict on the team; it is an invitation to ask "why?" — and to investigate without prejudgment.

The conversations the dashboard is designed to support:

- "Lead time is creeping up. What's slowing us down?"
- "Change failure rate spiked in March. What changed?"
- "Satisfaction is down in the platform team. What's happening?"
- "Meeting load is high for senior engineers. Are we using their time well?"

Each conversation is opened by the metric and answered by the team's qualitative judgement. The metric is the lens; the team is the eye.

### 6.2 The Quarterly Engineering Review

Each quarter, the team holds an engineering review:

- 30 minutes: walk the dashboard, name the trends.
- 30 minutes: discuss two or three trends in depth. Why did they happen? What does the team want to do about them?
- 30 minutes: revisit prior quarter's action items.
- 30 minutes: write the new quarter's improvement priorities.

The review is led by the engineering manager and includes tech leads from each team. The output is a one-page summary distributed to all engineers and to leadership.

### 6.3 The Metric-Driven Improvement

Recent examples from SalisAuto:

- **Q3 2025:** Lead time was at 9 hours median; the review identified PR review latency as the dominant contributor. Improvement: review SLA of 4 working hours on the first response; review-load rebalancing. Q4 lead time dropped to 6.3 hours.
- **Q4 2025:** Time to restore was at 58 minutes median. The review identified runbook quality as the dominant contributor. Improvement: runbook authoring sprint; on-call simulation drills. Q1 dropped to 47 minutes.
- **Q1 2026:** Change failure rate ticked up to 6.8% from 5.2%. Investigation is in flight; preliminary finding is that two specific service areas account for most of the failures. Targeted improvement for Q2.

## 7. Anti-Patterns and Gaming Risks

### 7.1 The Gaming Risks

Every metric is gameable. The team's posture: be honest about the risks and design countermeasures.

- **Deployment frequency gamed by trivial deployments.** Engineer makes a one-line change just to ship a deployment. Countermeasure: deployments are correlated with lead time and change failure rate; a sudden spike in deployment frequency without changes in the other metrics is a flag for review.
- **Lead time gamed by squash-and-merge from a long-lived branch.** Engineer rebases the branch immediately before merge, resetting the timestamp. Countermeasure: lead time is computed from the first commit on the branch, not from the merge-time HEAD.
- **Change failure rate gamed by avoiding postmortems.** A team that does not write postmortems for failed deployments produces a low change failure rate. Countermeasure: postmortem cadence is itself audited (see `10_incident_postmortems_culture.md`); a team with low postmortem count is investigated, not rewarded.
- **Time to restore gamed by marking incidents resolved prematurely.** Countermeasure: customer-visible resolution timestamps are validated against monitoring; the resolution timestamp is the time the customer impact ended, not the time the engineer thought it did.

### 7.2 The Anti-Patterns

- **Metrics-as-target.** Goodhart's law applies. A team told to "improve lead time by 20%" will find a way, possibly without producing real improvement. Countermeasure: metrics are not OKRs. The team's commitments are to outcomes (e.g. "reduce P1 incidents by 30%") that are measured by the metrics but not identical to them.
- **The team comparison.** Comparing team A's DORA to team B's invites context-blind judgements. The platform team's surface is different from the application team's; their metrics are not comparable. Countermeasure: comparisons are within-team over time, not cross-team at a point in time.
- **The leadership obsession.** Leadership that asks for the dashboard daily creates a pressure cooker. Countermeasure: the dashboard is presented at the quarterly review and on demand; leadership does not have routine pulse-checks on it.
- **The metric without a story.** A metric movement reported without an explanation invites speculation. Countermeasure: every quarterly trend is paired with a narrative — the team's understanding of why it moved.

### 7.3 The "Productivity Theatre" Risk

A team that focuses on the metrics at the expense of the work produces productivity theatre. The team's countermeasure is cultural: leadership repeatedly affirms that the metrics are diagnostic, not the goal, and that the goal is software that serves customers.

## 8. Operational Discipline and Quarterly Review

### 8.1 The Cadence

- **Daily:** dashboard refreshes. No human action required.
- **Weekly:** SRE team reviews change failure rate and time to restore. Anomalies trigger investigation.
- **Monthly:** engineering managers review their teams' trends in their 1:1s with their tech leads.
- **Quarterly:** the engineering review.
- **Annually:** the engineering survey runs; the SPACE dimensions are refreshed.

### 8.2 The Survey Discipline

The engineering survey is the input to the satisfaction dimension. Its discipline:

- Anonymous. The platform tool guarantees anonymity; managers cannot identify respondents.
- Voluntary. Response rate is reported, not enforced.
- Action-tied. Every survey's findings produce specific actions in the next quarter; the next survey reports back on whether the actions landed.

The team's response rate has been above 75% consistently; the team attributes this to the action-tied follow-through. A survey that asks and never acts gets fewer responses over time.

### 8.3 The Health Score Visualisation

```
                  Q3 24   Q4 24   Q1 25   Q2 25   Q3 25   Q4 25   Q1 26
Deploy freq        2.1     2.8     3.0     3.4     3.6     3.9     4.2     /day
Lead time (h)      14.2    11.8    10.1    9.4     9.0     7.1     6.3
Change fail %      8.1     7.4     6.2     5.8     5.3     5.2     6.8
Time to restore    72      68      61      58      58      53      47      min
Satisfaction       3.8     3.9     4.0     4.0     4.1     4.1     4.1
Focus h/week       14      15      16      16      17      17      18
```

The progression on most dimensions is steady and slow. The change failure rate's Q1 2026 deterioration is the team's current focus.

## 9. Use Cases

### Use Case 1 — The Lead-Time Investigation

In Q3 2025, the lead time was 9 hours median, up from 7.4 in Q2. The Q3 review surfaced the cause: PR review latency had stretched; reviewers were slower to respond. The team's diagnosis: the engineering manager had de-prioritised review in favour of new feature work, signalling that reviews could wait. The intervention: explicit review SLA, weekly reporting of review latency by team, and a manager-level commitment to model the behaviour. Q4 lead time recovered to 7.1 hours.

### Use Case 2 — The Satisfaction Decline That Predicted Attrition

In Q4 2024, the platform team's satisfaction score on "tooling" dropped from 4.2 to 3.4. The free-text comments named a specific frustration: the CI pipeline's reliability was below par; flaky tests were costing hours per week. The team prioritised a CI reliability project for Q1 2025. The score recovered to 3.9 by Q2 2025. The team also retained two engineers who had named CI reliability in their 1:1s as a deciding factor in considering external offers.

### Use Case 3 — The Change Failure Rate Investigation

The Q1 2026 change failure rate spike to 6.8% is under investigation as this document is written. The preliminary finding: two specific services (the parts-pricing service and the ZATCA submission service) account for 60% of failed deployments despite producing 25% of the deploys. The hypothesis: these services have insufficient pre-merge integration testing for their failure modes. The Q2 2026 improvement: add integration tests for both services and remeasure. The investigation, not the metric, is what produces the improvement.

## 10. Related Topics

- `06_developer_experience_dx.md` (this theme) — DX investments measured through SPACE.
- `09_test_pyramid_strategy.md` (this theme) — Testing strategy that lowers change failure rate.
- `10_incident_postmortems_culture.md` (this theme) — Incidents that feed time-to-restore.
- `13_ephemeral_environments.md` (this theme) — Preview environments that lower lead time.
- `_TOPIC_FULL/22_release_engineering.md` — Release pipeline that produces the deployment events.

## 11. Sources

- Nicole Forsgren, Jez Humble, Gene Kim. *Accelerate: The Science of Lean Software and DevOps.* IT Revolution, 2018.
- Google. *Annual State of DevOps Report.* 2014-2024.
- Nicole Forsgren et al. *The SPACE of Developer Productivity.* ACM Queue, 2021.
- Will Larson. *An Elegant Puzzle: Systems of Engineering Management.* Stripe Press, 2019.
- Camille Fournier. *The Manager's Path.* O'Reilly, 2017.
- LinearB. *Engineering Benchmarks Report.* 2023, 2024.
- DX (the company). *Developer experience research.* 2022-2024.
- Internal: SalisAuto quarterly engineering reviews and the engineering survey results.

## 12. Audiences

- **Engineering managers** — primary consumers; own team-level trends.
- **Engineering directors** — own engineering-wide trends and cross-team comparisons (carefully).
- **SRE** — own time-to-restore and change failure rate.
- **Platform engineers** — own the instrumentation pipeline and the dashboard.
- **Application engineers** — see their team's trends and participate in the quarterly review.
- **Finance leadership** — consume DORA metrics as evidence of engineering investment ROI.
- **Executive team** — see the quarterly summary, not the dashboard.
- **New-hire engineers** — learn the framework during onboarding; understand why the team measures what it measures.
