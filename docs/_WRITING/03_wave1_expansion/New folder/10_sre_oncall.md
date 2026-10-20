# SRE & On-Call — Rotation, Runbooks, Post-Mortems, Paging

**Document type:** Engineering practice deep dive
**Audience:** SRE engineers, engineering managers, on-call engineers, HR (for compensation policy), engineering leadership
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/23_operations_runbooks.md`, `_TOPIC_FULL/12_security_and_hardening.md`

---

## Executive Summary

On-call is the operational contract between the engineering team and its customers. When the system fails, someone gets paged, picks up the phone within five minutes, opens the runbook, executes the mitigation, communicates progress, and writes the post-mortem. The whole apparatus — the rotation, the alerting, the runbooks, the post-mortem culture, the compensation, the burnout-prevention guardrails — is the SRE practice. This document is the deep reference: the rotation structure (primary / secondary / manager escalation), the alerting philosophy (page only when human action is required), the runbook standard, the blameless post-mortem template, the MTTR/MTTD targets, the paging philosophy that prevents alert fatigue, the on-call compensation and well-being practices, and the on-call training programme that ensures every rotation member is confident. It is written for an engineering manager designing or evolving the rotation.

---

## Table of Contents

1. The Purpose and the Contract
2. The Rotation Structure
3. Paging Philosophy and Alert Fatigue Prevention
4. Runbook Standards
5. The Incident Lifecycle
6. The Blameless Post-Mortem
7. MTTR and MTTD Targets
8. On-Call Compensation and Well-Being
9. Training and On-Boarding for On-Call
10. The Severity Definitions
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The Purpose and the Contract

### 1.1 What On-Call Is For

On-call exists because, no matter how good the engineering practice, things break. A dependency degrades. A migration goes wrong. A new feature exposes an edge case. A capacity threshold is crossed. A bad actor probes the API. The customer's experience suffers; the SLO erodes; someone must act.

The on-call engineer is the action. The system is built so that one person, with the right tools and the right preparation, can detect, diagnose, mitigate, and communicate during an incident. The on-call engineer is empowered to make decisions — flipping a feature flag, rolling back a deploy, killing a query, paging a vendor — without waiting for committee.

### 1.2 What On-Call Is Not For

On-call is not for routine work. It is not for "I have a question about the API." It is not for "can you build me a dashboard?" It is not for the customer-success team's overflow queue. The clarity matters: an on-call engineer's attention is reserved for incidents, and the team protects that scope.

### 1.3 The Contract

The contract the on-call engineer signs (figuratively):

- I will be reachable on my designated phone within the response time SLO.
- I will not consume alcohol or other impairing substances during my shift.
- I will stay within range of stable network connectivity.
- I will respond to pages within the response-time SLO.
- I will follow the runbook for known scenarios; I will escalate for unknown scenarios.
- I will document the incident and its resolution.

The contract the company signs:

- On-call duty is compensated.
- On-call duty is bounded (no more than one week per month per engineer).
- On-call duty rotates fairly across the team.
- After a Sev-1 incident, the engineer takes recovery time (no on-call the following weekend).
- Training and runbooks are kept current.
- The on-call schedule is published well in advance.

## 2. The Rotation Structure

### 2.1 The Three-Tier Rotation

```
                  ┌─────────────────┐
                  │  Primary        │
                  │  on-call        │
                  │  Engineer       │
                  └────────┬────────┘
                           │ (no response in 15 min, or
                           │  Sev-1 needs second pair of eyes)
                           ▼
                  ┌─────────────────┐
                  │  Secondary      │
                  │  on-call        │
                  │  Engineer       │
                  └────────┬────────┘
                           │ (Sev-1 sustained > 30 min, or
                           │  no secondary response)
                           ▼
                  ┌─────────────────┐
                  │  Manager        │
                  │  on-call        │
                  └────────┬────────┘
                           │ (Sev-1 > 1 hour, or
                           │  customer-comms needed)
                           ▼
                  ┌─────────────────┐
                  │  Founder /      │
                  │  CTO            │
                  └─────────────────┘
```

### 2.2 Shift Length and Cadence

The team has settled on weekly rotations: each engineer is primary for one week (Friday 10:00 KSA to Friday 10:00 KSA), then secondary for one week, then off for two weeks before the next rotation. With four engineers in the rotation, this gives each engineer four primary weeks per year.

Weekly shifts trade some context-switching cost against fewer hand-offs and the engineer being able to "be on-call" for a focused stretch rather than living in perpetual readiness.

### 2.3 The Hand-Off

Friday 10:00 KSA is the formal hand-off. The outgoing primary briefs the incoming primary on:

- Any active incidents.
- Any recent deploys (last 72 hours) and their stability.
- Any planned changes for the coming week.
- Any customer-facing issues being tracked.
- Any system-level concerns (e.g., "we're at 70% database CPU, watch for tomorrow's load spike").

The hand-off is a 15-minute call; the notes are committed to a shared document for reference.

### 2.4 Manager and Founder On-Call

The manager on-call rotation is monthly (each engineering manager covers a month). The founder/CTO is permanent escalation — always paged for Sev-1 incidents lasting over an hour or for any incident with potential PR / regulatory impact.

### 2.5 Specialised Sub-Rotations

For specific domains, the rotation is augmented:

- **Database on-call** — DBRE-focused rotation; paged for database-specific Sev-1.
- **Payments on-call** — Finance-engineering rotation; paged for payment / ZATCA issues.
- **Security on-call** — Security engineer; paged for suspected-intrusion alerts.

These specialised rotations are smaller (often two-engineer rotations) and the engineers in them are also in the general rotation.

### 2.6 The Schedule

The schedule is published a quarter ahead via PagerDuty. Engineers can swap shifts up to 48 hours in advance directly with each other; PagerDuty is updated accordingly. Shorter-notice swaps require manager approval.

### 2.7 Geographic Coverage

SalisAuto's engineering team is primarily in the Riyadh and Jeddah timezones; the on-call shift effectively covers KSA business hours plus the overnight window. Customer-facing services run 24×7; on-call coverage is 24×7. For multi-time-zone enterprise customers, dedicated coverage windows can be negotiated as part of the contract.

## 3. Paging Philosophy and Alert Fatigue Prevention

### 3.1 The Philosophy

The most important principle: a page must require human action. If an alert can be auto-resolved, automate it. If an alert is informational, route it to chat, not the phone. If an alert is unactionable ("CPU is high but everything is fine"), tune or delete it.

The team's goal is fewer than five pages per primary rotation per week. The goal is not "no pages" — the system will fail; the team is paid to respond.

### 3.2 The Three Categories

| Category | Response | Channel | Example |
|---|---|---|---|
| Page | < 5 min ack, < 30 min triage | PagerDuty phone + SMS + push | API error rate > 5% for 2 minutes |
| Notify | < 1 hour ack during business | Slack #oncall-alerts | BullMQ queue depth elevated |
| Digest | Next business day | Email digest | Certificate 30-day expiry warning |
| Ticket | Next sprint | Auto-created Linear ticket | Weekly performance regression |

The category is a tuning lever: an alert that fired five times last month with no actionable response gets downgraded.

### 3.3 The Burn-Rate Approach

Per the SRE Workbook, the team uses multi-window burn-rate alerts for SLO-based paging. The pattern:

- **Fast burn alert** — fires when the error budget would be exhausted within 2 hours at the current rate. Two-window check (1 hour and 5 minutes) prevents false positives.
- **Slow burn alert** — fires when the error budget would be exhausted within 5 days at the current rate. Two-window check (6 hours and 30 minutes).

This produces actionable pages: by the time the fast-burn alert fires, the SLO is in real danger; by the time the slow-burn alert fires, the trajectory needs intervention but the situation is not urgent.

### 3.4 Symptom-Based vs Cause-Based Alerts

Symptom-based alerts target user-visible behaviour: error rate, latency, journey failure. These page.

Cause-based alerts target internal system state: CPU, memory, connection count, queue depth. These notify (Slack) but rarely page.

The exception: cause-based alerts that are leading indicators of imminent user impact (e.g., RDS storage > 90%) do page, because the time-to-impact is short and intervention is required.

### 3.5 Alert Tuning Cadence

Every two weeks, the SRE lead reviews the pages from the previous fortnight:

- How many pages per rotation?
- What was the resolution path?
- Was the page actionable?
- Was the dashboard adequate?
- Was the runbook adequate?

Pages that were false positives or unactionable are tuned. Pages that revealed gaps in observability or runbooks drive follow-up work.

### 3.6 The Alert-Fatigue Red Line

If a rotation member is paged more than eight times in a week (twice the target), the SRE lead is notified automatically. An alert-review session is scheduled within 48 hours. The pattern is treated as an organisational failure to be fixed, not the engineer's burden to bear.

## 4. Runbook Standards

### 4.1 What a Runbook Is

A runbook is a written, executable procedure for handling a specific operational scenario. It tells the on-call engineer:

- How to recognise the scenario.
- What dashboards to open.
- What commands to run.
- What decisions to make and on what criteria.
- When to escalate.
- How to communicate to customers.
- How to document the resolution.

### 4.2 The Standard Template

```markdown
# Runbook — [Scenario Name]

## Trigger
[What alert fires? What symptoms might the engineer observe?]

## Severity
[Default severity; conditions that escalate it.]

## Diagnostic Steps
1. Open dashboard X. Look for Y.
2. Check trace search for Z.
3. Run command `...` to determine W.

## Decision Tree
- If A, then [mitigation A].
- If B, then [mitigation B].
- If unclear, escalate to [secondary / manager].

## Mitigation Steps
### Option 1: [Description]
[Step-by-step.]

### Option 2: [Description]
[Step-by-step.]

## Communication
- [Internal channel where to post updates.]
- [External communication template if customer-facing.]
- [Status page update template if applicable.]

## Verification
[How to confirm the mitigation worked.]

## Post-Incident
- [What to log.]
- [What to file.]
- [What to monitor for in the next 24 hours.]

## Related Runbooks
- [Adjacent scenarios.]

## Last validated
YYYY-MM-DD by [engineer] in [game day / real incident].
```

### 4.3 The Runbook Repository

Runbooks live in the documentation repository at `docs/runbooks/`. They are versioned in Git, reviewed in PR, and rendered to a web portal that on-call engineers can search.

### 4.4 The Freshness Standard

Every runbook has a `Last validated` date. The standard:

- < 90 days old: green.
- 90–180 days old: yellow; prioritised for next game day.
- > 180 days old: red; the SRE lead schedules a review immediately.

The dashboard surfaces runbook freshness. Stale runbooks degrade the team's response quality.

### 4.5 Runbook Improvement During Incidents

During a real incident, if the on-call engineer finds the runbook unclear or incomplete, they make a note. After the incident, the runbook is updated. This is the primary mechanism by which runbooks improve.

## 5. The Incident Lifecycle

```
   ┌─────────────────────────────────────────┐
   │   Detection                              │
   │   - Alert fires                          │
   │   - Customer reports                     │
   │   - On-call discovers                    │
   └────────────────┬────────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────────┐
   │   Acknowledgement                        │
   │   - Engineer ack within 5 min            │
   │   - Page silences                        │
   └────────────────┬────────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────────┐
   │   Diagnosis                              │
   │   - Open dashboards                      │
   │   - Follow runbook                       │
   │   - Identify scope and severity          │
   └────────────────┬────────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────────┐
   │   Communication                          │
   │   - Internal channel                     │
   │   - Customer-facing status page          │
   │   - Direct customer outreach if relevant │
   └────────────────┬────────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────────┐
   │   Mitigation                             │
   │   - Apply the fix per runbook            │
   │   - Verify recovery                      │
   │   - Continue monitoring                  │
   └────────────────┬────────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────────┐
   │   Resolution                             │
   │   - All metrics back to baseline         │
   │   - Customer communication closed out    │
   │   - Page closed                          │
   └────────────────┬────────────────────────┘
                    │
                    ▼
   ┌─────────────────────────────────────────┐
   │   Post-Mortem                            │
   │   - Within 48 hours for Sev-1            │
   │   - Within 1 week for Sev-2              │
   │   - Action items tracked                 │
   └─────────────────────────────────────────┘
```

### 5.1 Incident Commander

For Sev-1, the on-call engineer becomes the incident commander. Their responsibilities:

- Drive the mitigation.
- Communicate updates every 15 minutes in the incident channel.
- Decide on escalations.
- Decide on customer-facing communication.
- Hand off if their shift ends mid-incident.

The incident commander is not necessarily the one typing commands — they may be coordinating other engineers who are. Their role is leadership of the response.

### 5.2 Customer Communication

For Sev-1 affecting more than one tenant, the status page is updated within 15 minutes of incident declaration. The template:

```
[Investigating] We are investigating reports of [symptom]. Updates to follow.

[Identified] We have identified an issue affecting [scope]. We are working on resolution.

[Monitoring] A fix has been applied; we are monitoring for stability.

[Resolved] The incident is resolved. A post-mortem will be published within X days.
```

For enterprise customers with dedicated CSMs, direct outreach (email or phone) supplements the status page.

### 5.3 Internal Communication

The incident channel (`#incident-YYYYMMDD-HHmm`) is the canonical record of the incident response. Every action, observation, and decision is posted. After resolution, the channel transcript becomes a primary input to the post-mortem.

## 6. The Blameless Post-Mortem

### 6.1 The Blameless Principle

Blameless means the post-mortem does not assign blame to individuals. The focus is on systemic causes — what conditions allowed the failure to happen, and what changes prevent recurrence.

This is not about politeness. It is about effectiveness. A post-mortem culture that punishes mistakes drives engineers to hide problems; a blameless culture surfaces issues for fixing.

### 6.2 The Template

```markdown
# Post-Mortem — [Incident Title]

**Date:** YYYY-MM-DD
**Severity:** Sev-1 / Sev-2 / Sev-3
**Duration:** [start] to [end] ([total duration])
**Author:** [Name]
**Reviewers:** [Names]

## Summary
[One-paragraph executive summary.]

## Impact
- Affected services: [...]
- Affected tenants: [count or "all"]
- User-facing impact: [description]
- Revenue impact: [estimate]
- SLO impact: [error budget consumed]

## Timeline
| Time (KSA) | Event |
|---|---|
| HH:MM | [Initial symptom; what alerted whom] |
| HH:MM | [First response; what was tried] |
| HH:MM | [Decision points] |
| HH:MM | [Mitigation applied] |
| HH:MM | [Recovery verified] |
| HH:MM | [Communication closed out] |

## Root Cause
[The deepest cause we can identify. May be multi-layer: a proximate cause + a contributing factor + an enabling condition.]

## What Went Well
- [...]
- [...]

## What Could Have Gone Better
- [...]
- [...]

## Where We Got Lucky
[Acknowledge near-misses — things that could have made it worse but didn't.]

## Action Items
| # | Owner | Description | Type | Due | Status |
|---|---|---|---|---|---|
| 1 | | | Prevent / Detect / Mitigate | | |
| 2 | | | Prevent / Detect / Mitigate | | |

## Process Notes
[Did the runbook help? Did the dashboards help? Did the comms work?]

## Lessons
[For the team to remember.]
```

### 6.3 The Sev-1 Standard

Every Sev-1 incident gets a post-mortem within 48 hours. The post-mortem is published internally (not customer-facing by default) and reviewed in the next engineering all-hands.

### 6.4 Action Item Types

Action items are classified:

- **Prevent** — change that makes the failure mode impossible.
- **Detect** — change that surfaces the failure mode faster.
- **Mitigate** — change that reduces impact when the failure occurs.

The team aims for at least one Prevent action per Sev-1; the others are Detect and Mitigate.

### 6.5 Action Item Tracking

Action items become Linear tickets with the `post-mortem` label and the originating incident's ID. The SRE lead reviews open action items weekly; items overdue by more than 30 days are escalated.

### 6.6 The Post-Mortem Review

For each Sev-1 post-mortem, a 30-minute team review is scheduled:

- The author presents the timeline and root cause.
- The team discusses the lessons.
- Action items are validated and assigned.
- The discussion is recorded for engineers who couldn't attend.

The review is the moment where the team internalises the lesson; without it, the post-mortem document gets forgotten.

## 7. MTTR and MTTD Targets

### 7.1 The Definitions

- **MTTD** — Mean Time To Detect. From the failure occurring to the alert firing.
- **MTTA** — Mean Time To Acknowledge. From the alert firing to the on-call engineer ack-ing the page.
- **MTTR** — Mean Time To Resolve (or Restore). From the alert firing to the system being back to baseline.

### 7.2 The Targets

| Severity | MTTD target | MTTA target | MTTR target |
|---|---|---|---|
| Sev-1 | < 2 min | < 5 min | < 30 min |
| Sev-2 | < 5 min | < 30 min business / < 1 hr off-hours | < 2 hr |
| Sev-3 | < 30 min | < 1 hr business | < 1 day |
| Sev-4 | n/a | next sprint | next quarter |

### 7.3 The 2025 Baseline

| Severity | MTTD median | MTTA median | MTTR median |
|---|---|---|---|
| Sev-1 (4 incidents) | 90 s | 3 min | 47 min |
| Sev-2 (18 incidents) | 4 min | 12 min | 2 hr 50 min |
| Sev-3 (40+ incidents) | 22 min | 35 min | 6 hr |

### 7.4 The 2026 Targets

| Severity | MTTD target | MTTA target | MTTR target |
|---|---|---|---|
| Sev-1 | < 60 s | < 3 min | < 30 min |
| Sev-2 | < 3 min | < 10 min | < 2 hr |
| Sev-3 | < 15 min | < 30 min | < 4 hr |

The MTTR improvement is driven by observability investment (faster diagnosis), runbook improvement (faster mitigation), and chaos engineering (rehearsed response).

### 7.5 Tracking and Review

MTTD/MTTA/MTTR are tracked per incident and aggregated monthly. The dashboard surfaces:

- Trend over time.
- Distribution (where in the response curve is time being spent — detection? diagnosis? mitigation?).
- Comparison to targets.

## 8. On-Call Compensation and Well-Being

### 8.1 The Compensation Model

On-call is compensated above base salary:

- **On-call stipend** — a flat weekly amount for being on the rotation (~5% of weekly base).
- **Per-page compensation** — additional payment per page outside business hours (KSA Sat–Wed evenings, Thu, Fri).
- **Recovery time** — paid time off the day after a Sev-1 incident that consumed > 4 hours of out-of-hours work.

The numbers are calibrated so on-call duty is rewarded fairly without creating a perverse incentive to keep on-call burdensome.

### 8.2 The Burden Limits

- No more than one week of primary on-call per month per engineer.
- No more than two weeks of any on-call (primary + secondary) per month.
- A Sev-1 incident triggers automatic shift relief: the engineer is taken off the next weekend's secondary slot.
- An engineer in burnout (self-declared or manager-noted) is rotated off until ready.

### 8.3 The Well-Being Practices

- Pre-shift hand-off includes a "how are you feeling" check between outgoing and incoming.
- Post-shift retrospective: the engineer briefs the SRE lead on any difficult moments.
- Quarterly mental-health survey for the on-call rotation.
- Anonymous channel for raising on-call concerns.

### 8.4 The Sleep Considerations

KSA's culture and the Friday-rest-day pattern affect on-call comfort. The team has chosen:

- Hand-off on Friday morning (not Sunday evening) so weekend pages fall to the engineer who already has the context.
- Recovery time the day after an overnight Sev-1.
- Manager-approved sleep-debt deferrals (the engineer can request to be moved out of the next rotation if a previous shift was sleep-disrupting).

## 9. Training and On-Boarding for On-Call

### 9.1 The On-Boarding Path

A new engineer joining the on-call rotation goes through:

1. **Week 1–2**: Shadow the current primary. Receive pages but with the primary handling them.
2. **Week 3–4**: Primary while the previous primary is secondary. Pages route to both; the new engineer drives, the previous primary backstops.
3. **Week 5+**: Solo primary, with the rotation's standard secondary pattern.

A new engineer is not put solo-primary until they have:

- Responded to at least three real pages (under shadow).
- Completed two game days as the responder.
- Demonstrated the post-mortem authorship pattern.
- Been signed off by the SRE lead.

### 9.2 The Runbook Drill

Quarterly, every rotation member drills two runbooks they haven't recently used. The drill is timed and observed; gaps in the runbook are surfaced.

### 9.3 The Cross-Module Practice

The team commits to "everyone learns every module" over time. A senior engineer's quarterly rotation may cover database failover one quarter and payment failover the next. The cross-training prevents single-engineer dependency on specific modules.

### 9.4 The On-Call Knowledge Base

The runbook portal is augmented with a wider knowledge base:

- Architecture overviews.
- Module catalogues.
- Past post-mortems searchable by tag.
- Vendor contact details (Stripe support number, Twilio enterprise hotline, AWS Riyadh team contact).
- The SRE lead's annotated dashboard guide.

## 10. The Severity Definitions

### 10.1 Sev-1 — Critical

Customer impact: significant for many tenants or any tenant whose business is materially disrupted.

Examples:
- Full platform unavailability.
- Payment processing entirely down.
- ZATCA submission failing for all tenants.
- Data corruption or loss.
- Confirmed security breach.

Response: page on-call immediately; incident channel opened; status page updated within 15 minutes; manager paged at 30 min if unresolved; founder informed within 1 hour.

### 10.2 Sev-2 — Major

Customer impact: significant for some tenants or feature impairment for many.

Examples:
- One major feature (e.g., reporting) unavailable.
- Payment processing degraded but not failed.
- Specific tenant tier (e.g., Premium) experiencing issues.
- API latency well above SLO.

Response: page on-call; incident channel opened; status page updated if customer-visible; manager informed within 1 hour.

### 10.3 Sev-3 — Minor

Customer impact: minor; affects a small group or has clear workarounds.

Examples:
- Specific endpoint returning errors at low rate.
- Background job slowdown without customer impact.
- Single-tenant issue not affecting others.

Response: handled during business hours; logged in incident tracker.

### 10.4 Sev-4 — Cosmetic

Customer impact: none or minimal; engineering concern.

Examples:
- Misleading log message.
- Internal-dashboard glitch.
- Documentation gap.

Response: filed as a normal ticket; addressed in next sprint.

## 11. Use Cases

### 11.1 Sev-1 Database Failover

Wednesday 14:33 KSA, primary RDS becomes unreachable. PagerDuty fires at 14:34. On-call engineer Layla acks at 14:35. Patroni has already initiated failover; the standby is promoted at 14:36. PgBouncer reconnects at 14:36. Application error rate spikes to 8% from 14:34–14:37, then returns to baseline at 14:37. Layla opens the incident channel, posts the timeline, updates the status page, and confirms no transaction loss. The page is closed at 14:42; total MTTR was 8 minutes. The post-mortem the next day identifies one action item: tune `server_check_delay` in PgBouncer to reconnect 2 seconds faster.

### 11.2 Sev-2 Payment Gateway Latency

A burn-rate alert fires at 09:14: payment success rate has dropped from 99.9% to 99.4% over the last 15 minutes. On-call engineer Hassan acks at 09:16. Stripe's status page shows a regional incident affecting `me-south-1`. Hassan flips the primary gateway to PayPal via feature flag at 09:21. Payment success returns to 99.95% at 09:23. Hassan keeps PayPal as primary until Stripe's status page reports resolved (11:30); reverts at 11:35. The post-mortem identifies one action item: the feature flag flip should be automated when Stripe's success rate drops below 99% sustained.

### 11.3 Routine On-Call Week

A typical week for primary on-call Sarah:

- Monday 10:30: routine deploy; observed without issue.
- Tuesday 14:00: weekly engineering meeting; participated normally.
- Tuesday 22:15: page — disk usage on a worker node above 85%. Sarah expands the disk via AWS console (the runbook says to). 12 minutes total. Back to bed.
- Wednesday 03:40: page — ZATCA submission rate dropped. Sarah checks; the ZATCA endpoint is intermittently timing out. The application's retry logic is working as designed; backlog is small. Sarah notes for the morning. No mitigation needed; the alert auto-resolves at 04:15.
- Thursday: no pages.
- Friday 10:00: hand-off to the next primary.

Five pages would be the cap; Sarah had two. Standard week.

### 11.4 New Engineer Solo Debut

Engineer Mariam completes her on-boarding (six weeks of shadowing). Her first solo week starts. On Wednesday she's paged for a slow-query alert. She follows the runbook: opens the slow-query dashboard, identifies the offending query, finds the customer it traces to, kills the query via `pg_terminate_backend`. The alert clears. She posts in the team channel "first solo page resolved!" — and the team applauds.

### 11.5 Post-Mortem That Changes Practice

A Sev-1 post-mortem reveals that the response was delayed because the engineer couldn't find the runbook (it had been moved without updating the index). The action item is straightforward: fix the index. The deeper lesson is: runbook location is single-source-of-truth; the team commits to "runbooks are only ever moved with a redirect." The team has not had a runbook-not-found incident since.

## 12. Related Topics

- `00_theme_overview.md` — DORA / SPACE context.
- `01_cicd_pipeline.md` — Deploy that may have caused incident.
- `02_observability_architecture.md` — Alerting integration.
- `03_database_performance_operations.md` — Database on-call detail.
- `09_chaos_engineering.md` — Runbook validation through chaos.
- `_TOPIC_FULL/23_operations_runbooks.md` — Operational runbook source.

## 13. Sources

- Beyer, Jones, Petoff, Murphy. *Site Reliability Engineering.* O'Reilly, 2016.
- Beyer, Murphy, Rensin, Kawahara, Thorne. *The Site Reliability Workbook.* O'Reilly, 2018.
- Allspaw, John. "Blameless Post-Mortems and a Just Culture." Etsy code blog, 2012.
- *The Field Guide to Understanding Human Error.* Sidney Dekker. CRC Press, 2014.
- *Team Topologies.* Skelton, Pais. IT Revolution, 2019.
- PagerDuty Incident Response Documentation (2025).
- Internal: `_TOPIC_FULL/23_operations_runbooks.md`.

## 14. Audiences

- **SRE engineers** — primary owners and rotation members.
- **Engineering managers** — rotation design and well-being.
- **On-call engineers** — operational contract.
- **HR** — compensation policy.
- **Engineering leadership** — operational maturity evidence.
- **Compliance auditors** — incident-response control evidence.
- **Enterprise prospects** — operational-trust evidence.
