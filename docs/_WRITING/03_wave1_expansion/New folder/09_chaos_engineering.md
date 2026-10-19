# Chaos Engineering — Game Days, Failure Injection, Blast Radius

**Document type:** Engineering practice deep dive
**Audience:** SRE engineers, DevOps engineers, on-call engineers, platform architects, engineering leadership
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/23_operations_runbooks.md`, `_TOPIC_FULL/12_security_and_hardening.md`

---

## Executive Summary

The point of chaos engineering is not chaos. The point is to discover, in a controlled and recoverable setting, the failure modes that the team would otherwise discover at 02:00 on a Tuesday with a paying customer waiting. SalisAuto runs chaos engineering as a structured practice: quarterly game days exercising the full incident-response workflow, monthly failure-injection experiments testing specific resilience hypotheses, and a graduated approach to blast-radius limiting that starts in staging and progresses into production only with explicit safeguards. This document is the deep reference for the practice: the game-day format and facilitation guide, the toolchain (AWS Fault Injection Simulator, Chaos Mesh on EKS, custom Node.js fault injectors), the catalogue of failure scenarios SalisAuto has rehearsed, the blast-radius safeguards, the runbook-validation workflow, and the post-game-day review template. It is written for an SRE who will run the next game day.

---

## Table of Contents

1. The Philosophy and the Principles
2. The Maturity Curve and Where SalisAuto Sits
3. The Toolchain
4. Game Day Format and Cadence
5. The Failure Catalogue
6. Blast-Radius Safeguards
7. Runbook Validation Through Chaos
8. Post-Game-Day Review
9. Chaos in Production — When and How
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. The Philosophy and the Principles

### 1.1 The Principles of Chaos

The principles articulated by the Netflix chaos engineering team and codified in the Principles of Chaos Engineering manifesto:

- **Build a hypothesis around steady-state behaviour.** Before injecting failure, define what "the system working" looks like in measurable terms.
- **Vary real-world events.** Inject the failures that actually happen — server crashes, network partitions, dependency outages, certificate expiries — not exotic ones.
- **Run experiments in production.** This is the controversial one. The team's interpretation is graduated: experiments start in staging; only experiments with strong safeguards proceed to production.
- **Automate experiments.** Run them continuously, not as occasional one-offs.
- **Minimise blast radius.** Always be able to stop the experiment quickly; always limit the scope so a worst-case outcome is recoverable.

### 1.2 Why SalisAuto Invests in Chaos

The SalisAuto stack has many dependencies whose failure modes are not obvious until exercised. AWS Riyadh has had region-wide events; the synchronous standby's failover takes a measurable time; Stripe and Tabby have intermittent latency excursions; the OpenAI API has rate-limit moments; PostgreSQL replication can stall under specific workloads. The team's preference is to discover these failure modes in a Wednesday 14:00 controlled experiment rather than at 22:00 on a Friday with the on-call engineer ten minutes into their dinner.

### 1.3 The Honest Limits

Chaos engineering is not a substitute for:

- **A solid test suite.** Chaos finds emergent failures; unit and integration tests find code defects.
- **Strong observability.** Chaos amplifies the value of good observability; it cannot create observability where none exists.
- **Sensible system design.** A monolith with no isolation will fall over the moment chaos enters; chaos engineering does not fix bad architecture.
- **Trained on-call.** Chaos validates runbooks; it does not write them.

SalisAuto invests in chaos as one tool in a portfolio.

## 2. The Maturity Curve and Where SalisAuto Sits

The maturity progression for a chaos engineering practice:

```
   Level 1: Ad hoc           Level 2: Game day          Level 3: Continuous
                              practice                    chaos in CI
   
   No chaos.                  Quarterly game days        Daily chaos in dev
   Discover failures           in staging. Manual         and staging.
   in production.              facilitation.              Selected production
                                                          chaos with safeguards.
   
   Level 4: Production         Level 5: Self-healing
   chaos                       systems
   
   Continuous low-risk         Chaos drives system
   chaos in production.        improvements that
   Automated recovery          eliminate the failure
   tested daily.               modes entirely.
```

SalisAuto sits at Level 2 with selective Level 3 capability. Game days run quarterly in staging; specific experiments (database failover, Redis failover, Stripe outage) have been hardened enough to run monthly in staging; production chaos is reserved for the highest-confidence experiments (dropping a single Node instance to verify the load balancer rebalances correctly).

The 2026 programme aims for Level 3 across the board: monthly chaos in staging, weekly chaos in production for safe scenarios, plus quarterly all-team game days.

## 3. The Toolchain

### 3.1 AWS Fault Injection Simulator (FIS)

AWS FIS injects faults at the AWS resource level: stopping instances, throttling network, simulating availability-zone failure. The team uses FIS for:

- EC2 instance stop (simulates a Node host crashing).
- RDS failover (simulates the primary database failing).
- ElastiCache node failure.
- Network latency injection.

FIS experiments are defined as templates:

```json
{
  "description": "Stop one EKS application node",
  "stopConditions": [
    { "source": "aws:cloudwatch:alarm", "value": "arn:aws:cloudwatch:...AppDown" }
  ],
  "targets": {
    "ApplicationNode": {
      "resourceType": "aws:ec2:instance",
      "selectionMode": "COUNT(1)",
      "resourceTags": {
        "kubernetes.io/cluster/salisauto-staging": "owned",
        "NodeGroup": "application"
      }
    }
  },
  "actions": {
    "StopInstance": {
      "actionId": "aws:ec2:stop-instances",
      "parameters": {
        "startInstancesAfterDuration": "PT10M"
      },
      "targets": { "Instances": "ApplicationNode" }
    }
  },
  "roleArn": "arn:aws:iam::...:role/FISExperimentRole"
}
```

The `stopConditions` are blast-radius safeguards: if the application's "down" alarm fires, the experiment aborts.

### 3.2 Chaos Mesh on EKS

Chaos Mesh injects faults at the Kubernetes level: pod kills, network partitions between services, container CPU/memory pressure, file-system delays. The team uses Chaos Mesh for:

- Pod kills (simulates application instance crashes).
- Network partitions between application and database.
- CPU/memory pressure on application pods.
- DNS-resolution failures.

A pod-kill experiment:

```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: PodChaos
metadata:
  name: kill-random-app-pod
  namespace: chaos
spec:
  action: pod-kill
  mode: one
  selector:
    namespaces: [salisauto]
    labelSelectors:
      app: salisauto-api
  scheduler:
    cron: '0 14 * * 3'  # Wednesday 14:00 KSA
  duration: '30s'
```

### 3.3 Custom Node.js Fault Injectors

Some failures are best injected at the application layer — for example, simulating a slow database query, a Stripe API timeout, or a partial OpenAI response. The team has a small library of in-process fault injectors:

```typescript
// server/chaos/injectors.ts
export interface FaultInjector {
  shouldInject(context: RequestContext): boolean;
  inject(): Promise<void>;
}

export class SlowQueryInjector implements FaultInjector {
  constructor(
    private probabilityPercent: number,
    private delayMs: number,
    private targetTenant?: string,
  ) {}

  shouldInject(ctx: RequestContext): boolean {
    if (this.targetTenant && ctx.tenantId !== this.targetTenant) return false;
    return Math.random() * 100 < this.probabilityPercent;
  }

  async inject(): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, this.delayMs));
  }
}
```

Injectors are configured via a chaos-config endpoint (admin-gated). Activating an injector takes effect immediately; deactivating restores normal behaviour.

### 3.4 The Toolbox Summary

| Tool | Level | Use |
|---|---|---|
| AWS FIS | Cloud resource | Stop instances, simulate AZ failure, network latency |
| Chaos Mesh | Kubernetes pod | Pod kills, container chaos, network chaos |
| Node.js injectors | Application | Slow queries, dependency timeouts, response corruption |
| Custom scripts | Per-experiment | One-off "what if" experiments |

## 4. Game Day Format and Cadence

### 4.1 The Game Day Calendar

- **Quarterly all-team game days** in staging — 90 minutes, full team participation, multi-scenario.
- **Monthly small-team game days** in staging — 60 minutes, two engineers, one specific scenario.
- **Quarterly cross-team game days** with customer success and product — practice end-to-end customer-communication during an incident.

### 4.2 The Game Day Format

A typical game-day script:

```
T-7 days: Game day announced. Scenarios kept secret from the on-call rotation
          (so the response is authentic).

T-1 day:  Reminder. Verify the staging environment is healthy and at production-
          like load (via load generator).

T-0:      Start. Facilitator introduces the scenario set (without revealing
          which one will fire). Observers in the room.

T+5 min:  First injection. The facilitator runs the chaos injector.

T+5 to   The on-call engineer responds as they would in a real incident:
T+45 min: opens the runbook, investigates via dashboards, executes mitigation,
          communicates in the simulated incident channel.

T+45 min: Resolution. The facilitator stops the experiment if not already
          resolved.

T+45 to  Debrief. What worked? What didn't? Were the dashboards adequate? Was
T+90 min: the runbook clear? What follow-ups are needed?
```

### 4.3 The Facilitator's Role

The facilitator is not the on-call engineer being tested. The facilitator:

- Picks the scenario (with leadership review for production game days).
- Sets up the safeguards (the FIS stop conditions, the time bounds, the rollback plan).
- Triggers the injection.
- Observes the response (without coaching).
- Stops the experiment if the safeguards are breached.
- Facilitates the debrief.

### 4.4 The On-Call Engineer's Role

The on-call engineer responds as if it's real. They:

- Receive the page (the facilitator triggers a synthetic page).
- Open the relevant dashboards.
- Investigate via traces and logs.
- Open the runbook.
- Execute the mitigation.
- Communicate updates in the chat channel.
- Resolve the incident.

The on-call engineer is encouraged to surface confusion. Stuck on the runbook? Say so. Dashboard not loading? Say so. The whole point is to find the friction.

### 4.5 The Observer's Role

Other engineers observe silently. They note:

- Where did the on-call engineer get stuck?
- What information did they need that wasn't visible?
- What dashboard could be better?
- What runbook step needs clarification?

Observers do not intervene unless the safeguards are about to be breached.

## 5. The Failure Catalogue

### 5.1 The Catalogue

The team maintains a catalogue of failure scenarios that have been (or should be) exercised:

| # | Scenario | Last exercised | Outcome |
|---|---|---|---|
| 01 | Primary RDS failover | 2026-Q2 | Standby promoted in 47s; PgBouncer reconnected in 8s; no data loss. Found one bug in app reconnection logic. |
| 02 | Read replica lag spike | 2026-Q1 | Reporting endpoints degraded gracefully; OLTP unaffected. Found that a replica-lag alert was missing. |
| 03 | Redis data cache failure | 2026-Q2 | App fell through to database; latency rose 30%; no errors. Database absorbed the load. |
| 04 | Redis queue failure | 2026-Q1 | BullMQ correctly retried; no jobs lost. Found that one cron schedule failed silently — added monitoring. |
| 05 | Redis realtime failure | 2026-Q2 | WebSocket clients reconnected on the new Redis backing; minor blip. |
| 06 | EKS application node terminated | Monthly | ALB rebalanced; no user-visible impact. |
| 07 | EKS worker node terminated | Monthly | Pods rescheduled; in-flight jobs retried. Verified queue depth alarming. |
| 08 | Single AZ unavailable | 2026-Q2 (staging only) | Multi-AZ failover worked correctly; small lag during DNS reconvergence. |
| 09 | Stripe API outage | 2025-Q4 | Application correctly detected; flipped to PayPal via feature flag; manual revert when Stripe recovered. |
| 10 | Twilio outage | 2025-Q4 | SMS queued; alerted; backlog drained when Twilio recovered. Found that high-priority SMS lacked separate queue — added. |
| 11 | OpenAI API rate-limit | 2026-Q1 | AI features degraded gracefully to "AI unavailable" message; non-AI features unaffected. |
| 12 | ZATCA API outage | 2026-Q2 | Invoices queued for retry; warning shown to cashiers; backlog cleared on ZATCA recovery. |
| 13 | TLS certificate expiry | 2025-Q3 | Detected by monitoring 30 days out; rotated cleanly. Verified the alarm fired. |
| 14 | DNS resolution failure | 2026-Q1 | App's resolver cached entries; degraded after TTL. Surface to product. |
| 15 | Sustained CPU pressure on app nodes | Monthly | HPA scaled out; latency rose then recovered. Verified scaling threshold appropriate. |
| 16 | Slow database query (synthetic) | Monthly | Slow-query alert fired; on-call followed runbook to kill the query; restored quickly. |
| 17 | Disk fill on RDS (synthetic 80%) | 2026-Q1 | Auto-scaling kicked in; engineer notified; no impact. Verified auto-scaling bounds. |
| 18 | Cache stampede (forced expiry of hot key) | 2025-Q4 | Single-flight protection held; one DB query, not 100. |
| 19 | WebSocket connection storm (10k new connections in 30s) | 2025-Q4 | ALB throttled; clients backed off; recovered. Found connection-limit headroom. |
| 20 | Slow customer (40Mbps throttled to 0.5Mbps) | 2026-Q1 | App handled gracefully; long-polling fallback activated. UX still usable on slow connection. |
| 21 | Postgres connection saturation | 2026-Q2 | PgBouncer queued; some requests waited; recovered when load dropped. Found that PgBouncer pool size could be larger. |
| 22 | Memcached eviction storm | n/a (no Memcached) | — |
| 23 | Replication lag at 30s | 2026-Q1 | Reporting impact noted; OLTP unaffected. Tuned `max_standby_streaming_delay`. |
| 24 | Out-of-order events (event ID skip) | 2026-Q2 | Consumer correctly detected gap and replayed. |
| 25 | Webhook receiver returning 500s | 2025-Q4 | Exponential backoff retry; eventually dead-lettered after 5 attempts. Verified dead-letter queue monitoring. |

The catalogue grows over time. Each post-mortem from a real incident usually adds a new scenario to ensure the same failure mode is rehearsed going forward.

### 5.2 Scenario Templates

Each scenario in the catalogue has a template:

```markdown
## Scenario 01 — Primary RDS Failover

### Hypothesis
The application detects the primary failure and reconnects to the promoted standby within 60 seconds, with no data loss and a brief user-visible latency spike.

### Steady-state metrics
- API success rate > 99.5%
- API p95 latency < 500 ms
- Database connection count stable
- Replication lag < 1 s

### Injection
AWS FIS template: `rds-primary-stop`. Stops the primary instance, triggering Patroni-managed failover.

### Safeguards
- Stop condition: CloudWatch alarm `AppDown` (API success rate < 50% for 1 minute).
- Maximum experiment duration: 10 minutes.
- Manual abort: `aws fis stop-experiment ...`

### Expected outcome
- Patroni detects primary failure within 10s.
- Synchronous standby promoted within 45s.
- PgBouncer reconnects to new primary within 10s.
- Application sees ~30s of elevated error rate.
- No data loss (synchronous replication guaranteed RPO=0).

### Runbook
Refer to `runbooks/db-failover.md`. The on-call engineer should:
1. Acknowledge the page within 5 minutes.
2. Open the database dashboard.
3. Verify Patroni status via `patronictl list`.
4. Confirm new primary is serving writes.
5. Communicate status in the incident channel.

### Post-experiment checks
- All in-flight transactions either committed or rolled back cleanly.
- No orphaned database connections.
- Replication re-established between new primary and former primary (which becomes the standby).
```

## 6. Blast-Radius Safeguards

### 6.1 The Safeguard Hierarchy

```
   Hardest safeguard:                Softer safeguard:
   The experiment can't run.          The experiment runs but
                                       is bounded.
   
   - Environment scope                - Time-bounded duration
     (only staging)                   - Tenant scope (canary
                                       tenant only)
   - Stop conditions                  - Probability sampling
     (CloudWatch alarms)               (only 1% of requests
                                       affected)
   - Maintenance window               - Geographic scope
     (only 14:00 KSA Wed)              (only one AZ)
   - Approval gates                   - Reversibility check
                                       (manual abort works)
```

### 6.2 Stop Conditions

Every experiment has at least one stop condition — an automated abort signal that ends the experiment if defined safety thresholds are breached.

For RDS chaos: `app_success_rate < 50% for 1 minute`.
For network chaos: `p99_latency > 30 s for 30 seconds`.
For application chaos: `5xx_rate > 10% for 30 seconds`.

The stop conditions are tuned per experiment based on what "out of bounds" means.

### 6.3 Time Bounds

Every experiment has a maximum duration. Even if no other safeguards trigger, the experiment ends automatically. A network-latency injection won't run for 24 hours by accident.

### 6.4 Production-Tenancy Safeguards

For the rare production experiments, blast radius is bounded by tenant:

- **Canary tenants only.** Production chaos affects only volunteer canary tenants (typically internal staff garages or specific beta-tier customers who have opted in).
- **Off-peak windows.** Only during low-traffic windows (typically 03:00–05:00 KSA).
- **Live opt-out.** Affected tenants can call a "stop chaos" endpoint at any time, halting the experiment immediately.

### 6.5 The Communication Plan

Before any production chaos, the team:

- Posts in `#engineering` 24 hours in advance.
- Posts in `#customer-success` 24 hours in advance.
- Pages the on-call manager (who is informed but does not need to be in the war-room).
- Has a dedicated facilitator at the controls.

## 7. Runbook Validation Through Chaos

### 7.1 Why Runbooks Need Validation

A runbook that hasn't been executed is a runbook of unknown quality. The team finds, every time, that even well-written runbooks have ambiguities, dead links, or missing prerequisites — discovered only by following them.

### 7.2 The Runbook Catalogue

SalisAuto's runbook catalogue (in `_TOPIC_FULL/23_operations_runbooks.md` and the operational extension) covers:

- Database failover and recovery.
- Redis failover.
- Application pod failure.
- Disk-fill incidents.
- Slow-query mitigation.
- Webhook delivery failures.
- Payment-gateway outage failover.
- Twilio outage and SMS queuing.
- ZATCA submission failures.
- DDoS mitigation.
- Certificate expiry.
- DNS misconfiguration.

Each runbook is mapped to a chaos scenario.

### 7.3 The Validation Workflow

When a runbook is followed during a chaos experiment, the observers note:

- **Steps that were unclear.** Reworded.
- **Steps that were missing.** Added.
- **Commands that didn't work as documented.** Fixed.
- **Prerequisites the engineer didn't have.** Documented.
- **Decision points that took too long.** Decision-aiding criteria added.

The post-experiment update to the runbook is committed to the docs repository before the next experiment.

### 7.4 The Runbook Freshness Metric

Each runbook carries a `last_validated_at` field. The team's standard is that no runbook should be older than 90 days without validation. The dashboard surfaces stale runbooks; the next game day prioritises the scenarios that exercise them.

## 8. Post-Game-Day Review

### 8.1 The Template

```markdown
# Game Day — [Date] — [Scenario]

## Summary
[Two-paragraph summary of what was injected and what happened.]

## Hypothesis
[What was the expected behaviour?]

## Actual Behaviour
[What did the system actually do?]

## Steady-state Recovery
[How quickly did metrics return to baseline?]

## Observability Gaps
[What information did the on-call engineer need that wasn't easily available?]

## Runbook Gaps
[What was missing or unclear in the runbook?]

## System Gaps
[What needs to be fixed in the system itself?]

## Action Items
| # | Owner | Description | Due | Status |
|---|---|---|---|---|
| 1 | | | | |

## What Went Well
[Celebrate the wins; reinforce the practices that worked.]
```

### 8.2 The Action-Item Pattern

Action items from a game day are tracked in Linear with a `chaos-followup` label and a target due date typically two weeks out. The next game day starts by reviewing the previous game day's action items — open items get prioritised.

### 8.3 The Pattern Detection

Across many game days, patterns emerge. Recurring observations:

- "The dashboard for X is missing a panel for Y."
- "The runbook for Z assumes the engineer knows W."
- "The component X has no circuit breaker."

Recurring patterns drive systemic improvements rather than per-incident fixes.

## 9. Chaos in Production — When and How

### 9.1 The Production Chaos Catalogue

The team has a small list of experiments deemed safe enough for production:

- **EKS pod kill.** A random application pod is killed; the ALB rebalances. Daily, automated.
- **Read replica disconnect.** A read replica is briefly disconnected from the primary; the application falls through to the primary. Weekly.
- **CDN cache flush.** A specific CDN cache path is flushed; the origin sees a brief load spike. Weekly.
- **Slow-query injection on a canary tenant.** A synthetic 1-second delay on one tenant's query; the slow-query alert verifies. Monthly.

### 9.2 The Approval Gate

Every production chaos run goes through:

- Approval by the SRE on-call lead.
- Posted in `#chaos` channel with the time, scenario, expected impact, and safeguards.
- Manual confirmation that no incident is in progress.
- Stop conditions wired to the on-call paging.

### 9.3 The Daily Pod Kill — Example

A daily automated production chaos: Chaos Mesh kills one random application pod at 14:00 KSA. The pod's session is drained over 30 seconds; new requests route to other pods; the killed pod is rescheduled. The expected metric impact is zero — the team has tuned the deploy strategy and the ALB health checks to handle this case.

Over a year, this daily chaos has caught three subtle issues that would have been incidents in a real partial outage:

1. A websocket disconnect race condition.
2. A connection-pool leak that surfaced only on graceful shutdown.
3. A stale in-process cache that served slightly-wrong data for ~10 seconds after pod replacement.

Each of these was fixed within two days of detection.

## 10. Use Cases

### Use Case 1 — Quarterly Multi-Scenario Game Day

The Q2 2026 game day combines three scenarios over 90 minutes. (1) The primary RDS fails; the on-call engineer resolves in 8 minutes. (2) Concurrently, the Stripe API begins returning 500s; the engineer notices via the payment dashboard, flips to PayPal via feature flag. (3) Mid-resolution, the WebSocket Redis cluster has a node failure; clients reconnect successfully. Post-mortem produces five action items, including a runbook update for the multi-failure case.

### Use Case 2 — Monthly Stripe Failover Drill

A monthly drill simulates Stripe API failure for 15 minutes. The on-call engineer is paged; the runbook is followed; PayPal becomes the active gateway; reverts cleanly when "Stripe recovers." The drill has now been routine enough that it completes in 6 minutes; the team is confident in the failover path.

### Use Case 3 — Production Pod Kill Catches Bug

The daily 14:00 KSA pod kill terminates an app pod. The engineer's pager doesn't fire (the experiment is expected to be silent). The next morning, a Sentry alert surfaces: "in-process feature flag cache returned wrong value for 8 seconds after pod restart." The bug is fixed by moving the feature-flag check off the in-process cache for the affected code path.

### Use Case 4 — Cross-Team Game Day

The cross-team game day simulates a 60-minute payment outage and includes customer success and product. CS practices customer communication, drafting the status-page update, fielding inbound concern from customers via WhatsApp and chat. Product practices the prioritisation call: which features stay up, which are deferred? The engineering team practices the technical mitigation. The full team learns where the seams are.

### Use Case 5 — Game Day Reveals Missing Observability

A game day injects sustained slow queries on the customer search endpoint. The on-call engineer struggles to diagnose because the slow-query log shows the queries but doesn't show the calling endpoint. Post-game-day action: instrument the slow-query log with the originating HTTP route via the trace context. Two weeks later, the change ships; the next game day shows the engineer resolving the same scenario in half the time.

## 11. Related Topics

- `00_theme_overview.md` — DORA / SPACE framework context.
- `01_cicd_pipeline.md` — Pipeline-validation chaos.
- `02_observability_architecture.md` — Observability gaps discovered through chaos.
- `03_database_performance_operations.md` — Database failover.
- `10_sre_oncall.md` — Runbooks and on-call response.
- `_TOPIC_EXPANSION_FULL/theme_12_dr_bcp_tabletop/` — DR tabletop exercises.
- `_TOPIC_FULL/23_operations_runbooks.md` — Operational runbook source.

## 12. Sources

- Casey Rosenthal, Nora Jones. *Chaos Engineering: System Resiliency in Practice.* O'Reilly, 2020.
- The Principles of Chaos Engineering (principlesofchaos.org, current 2025).
- *Drift Into Failure.* Sidney Dekker. CRC Press, 2011.
- Netflix Tech Blog: Chaos Monkey, Chaos Kong, ChAP (2015–2024).
- AWS Fault Injection Simulator documentation (2025).
- Chaos Mesh documentation (2025).
- Internal: `_TOPIC_FULL/23_operations_runbooks.md`.

## 13. Audiences

- **SRE engineers** — primary owners; game-day facilitators.
- **On-call engineers** — participants and learners.
- **DevOps engineers** — toolchain operators.
- **Engineering leadership** — programme sponsors.
- **Customer success engineers** — cross-team participants.
- **Compliance auditors** — resilience evidence.
