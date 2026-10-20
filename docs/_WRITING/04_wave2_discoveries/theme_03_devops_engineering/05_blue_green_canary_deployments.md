# Blue-Green and Canary Deployments — Traffic Shifting, Rollback, and Migration Compatibility

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, SRE, release managers, database engineers, on-call engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/22_release_engineering.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

A deploy is the most dangerous routine event in a software system's life. Most outages are change-induced; most change-induced outages are deploy-induced. The team's deploy strategy is therefore the principal control over availability — and a deploy strategy that requires perfect code to be safe is not a strategy, it is a wish. SalisAuto's deploy pipeline uses blue-green deployments for the API tier with canary traffic shifting layered on top: a new version is brought up alongside the running version, a small percentage of traffic is routed to it, error and latency metrics are continuously evaluated against the baseline, and traffic shifts forward (or rolls back) automatically. This document specifies the deploy strategy in production-engineering depth — the traffic-shifting mechanics on ALB and CloudFront, the rollback automation that runs without human intervention, the database migration compatibility patterns that prevent schema changes from blocking rolling deploys, and the integration with the feature-flag layer that gives the team multiple independent control axes over change. It is written for a platform engineer who will own the deploy pipeline end-to-end.

---

## Table of Contents

1. Deploy Strategies — Recreate, Rolling, Blue-Green, Canary
2. The SalisAuto Architecture — Blue-Green Plus Canary
3. Traffic Shifting at the ALB and CloudFront Layer
4. Rollback Automation — From Signal to Restoration
5. Database Migration Compatibility
6. Coordinating Deploys, Migrations, and Flags
7. Stateful Tier Considerations — WebSocket, BullMQ, Cache
8. Deploy Observability and Post-Deploy Verification
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Deploy Strategies — Recreate, Rolling, Blue-Green, Canary

### 1.1 The Four Strategies

The deployment landscape offers four strategies in increasing order of safety and complexity:

**Recreate.** Stop the old version; start the new version. There is downtime. There is no rollback path other than redeploying the old version. Used only for development environments where downtime is acceptable.

**Rolling.** Replace tasks in the running fleet one at a time (or in small batches). There is no downtime if the application supports running both old and new versions simultaneously. Rollback requires re-rolling to the old version. This is the default ECS deploy strategy.

**Blue-Green.** Bring up the entire new version (green) as a separate fleet alongside the old version (blue). Switch the load balancer's target group to point to green. The old fleet remains running for a defined cool-down period before termination. Rollback is instant — flip the target group back to blue. This is what SalisAuto uses for the API tier.

**Canary.** A specialised form of blue-green (or rolling) where the new version receives only a small percentage of traffic initially, the percentage gradually shifts as confidence grows, and the strategy can integrate continuous metric evaluation to auto-rollback on regression. Canary deployment is layered on top of blue-green at SalisAuto.

### 1.2 The Strategy Choice Drivers

The team's choice — blue-green with canary traffic shifting — was driven by:

- **Rollback speed.** A blue-green flip-back takes seconds. A rolling rollback takes the time of a full re-deploy (typically 5-10 minutes). The seconds matter during an incident.
- **State isolation.** Running blue and green as fully separate fleets means a bad deploy cannot poison shared in-process state. A rolling deploy has both versions live simultaneously, and if they share in-process state (a global Map, an interpreter cache), the bad version can corrupt the good version.
- **Canary validation.** The team wants to validate a new version against real traffic before it serves the majority of users. The canary traffic-shift layer gives this for free.
- **Cost tolerance.** Blue-green requires running two fleets in parallel for the duration of the deploy. At the team's scale (typically 12 tasks per service in production), the duplicate cost is acceptable — perhaps 30 minutes of double-capacity per deploy, several times per week, totalling perhaps $50/month in extra compute.

### 1.3 The Counter-Argument — Rolling

Rolling deploys have a real advantage: lower cost (no duplicate fleet), simpler infrastructure (no separate target group management). The team accepts the higher cost of blue-green because the operational virtues (rollback speed, state isolation, canary integration) are worth more than the marginal compute cost.

The team's pragmatic admission: for non-critical, low-traffic services (the cron worker fleet, for example), rolling is used. The blue-green pattern is reserved for tiers where the operational virtues pay off.

## 2. The SalisAuto Architecture — Blue-Green Plus Canary

### 2.1 The Deploy Topology

```
                       ┌─────────────────┐
                       │   CloudFront    │
                       │     (CDN)       │
                       └────────┬────────┘
                                │
                       ┌────────▼────────┐
                       │      ALB        │
                       │   Listener      │
                       └────────┬────────┘
                                │
              ┌─────────────────┼─────────────────┐
              │                                   │
       ┌──────▼──────┐                    ┌──────▼──────┐
       │   Blue TG   │                    │  Green TG   │
       │  (v1.42.0)  │                    │  (v1.43.0)  │
       │   (90%)     │                    │   (10%)     │
       └──────┬──────┘                    └──────┬──────┘
              │                                   │
       ┌──────▼──────┐                    ┌──────▼──────┐
       │ Blue tasks  │                    │ Green tasks │
       │   (12)      │                    │    (12)     │
       └─────────────┘                    └─────────────┘
```

The ALB listener uses weighted target-group routing. The "blue" target group serves the running version; the "green" target group serves the new version. Weights shift over time as the canary progresses.

### 2.2 The Canary Stages

Each deploy progresses through five stages:

| Stage | Blue weight | Green weight | Duration | Exit criterion |
|---|---|---|---|---|
| 1. Initial | 100% | 0% | — | Green fleet healthy |
| 2. Canary | 95% | 5% | 5 min | No regression |
| 3. Early | 75% | 25% | 5 min | No regression |
| 4. Half | 50% | 50% | 10 min | No regression |
| 5. Full | 0% | 100% | — | — |

Total deploy time from start to full traffic on the new version: approximately 25 minutes, of which the application is fully observable in production from minute 0.

### 2.3 The Metric Watchdog

During canary stages, a watchdog process compares green-fleet metrics against blue-fleet metrics:

- p95 latency on each endpoint family.
- Error rate (5xx) on each endpoint family.
- p99 latency on each endpoint family.
- Resource utilisation (CPU, memory) per task.
- Custom business metrics (job-card creation success rate, payment success rate).

The comparison uses statistical significance testing — the watchdog does not panic on a single outlier; it triggers when the green metric is meaningfully and consistently worse than the blue metric.

The deploy advances to the next stage if all metrics pass. The deploy pauses (or rolls back, configurable per service) if any metric fails.

### 2.4 What "Worse" Means

The watchdog's threshold for "worse" is configurable per metric:

- p95 latency: green within 110% of blue.
- Error rate: green within 110% of blue (relative) AND absolute error rate under the SLO threshold.
- p99 latency: green within 120% of blue (more permissive, p99 is noisier).
- Resource utilisation: green within 130% of blue.

The thresholds are tuned against historical data — too tight produces false rollbacks; too loose produces missed regressions. The team revisits the thresholds quarterly.

## 3. Traffic Shifting at the ALB and CloudFront Layer

### 3.1 ALB Weighted Routing

The ALB listener's default rule uses a weighted target group:

```json
{
  "Type": "forward",
  "ForwardConfig": {
    "TargetGroups": [
      {
        "TargetGroupArn": "arn:aws:elasticloadbalancing:.../blue-tg",
        "Weight": 95
      },
      {
        "TargetGroupArn": "arn:aws:elasticloadbalancing:.../green-tg",
        "Weight": 5
      }
    ],
    "TargetGroupStickinessConfig": {
      "Enabled": true,
      "DurationSeconds": 300
    }
  }
}
```

The stickiness setting matters: without it, a user's sequential requests might hit different versions, producing inconsistent behaviour. With 5-minute stickiness, a user lands on one version and stays there for at least the duration of their immediate interaction.

### 3.2 The Stickiness Trade-Off

Stickiness creates a subtle problem: at any moment during canary, some users see the new version and others see the old. If the new version's frontend asset has been deployed to CloudFront but a user lands on the old API, the asset's API expectations may mismatch the API's response shape.

The team's mitigation: backwards-compatible APIs. The new API version is required to handle the old frontend's requests; the new frontend is required to handle the old API's responses. The canary stage exposes this — if the new API breaks the old frontend, the integration tests in CI catch it before deploy.

### 3.3 CloudFront and the Frontend

The frontend tier (Vite-built React app) deploys differently. CloudFront serves immutable hashed assets — `app.a1b2c3.js`, `vendor.d4e5f6.js`. The HTML entry point (`index.html`) references the current hashed asset names. A deploy:

1. Uploads the new hashed assets to S3 (the old assets remain in place).
2. Updates `index.html` to reference the new hashes.
3. Invalidates `index.html` in CloudFront.

The old assets remain accessible for users whose page loaded before the deploy completed. They never see a mismatch. Stale tabs still work for hours after a deploy until the user refreshes.

For canary frontend deploys, the team uses CloudFront Functions to bucket users by a cookie — a small percentage receive the new `index.html`; the rest receive the old. This is the frontend equivalent of the API canary.

### 3.4 The Tenant-Pinned Canary

For high-stakes deploys, the team can pin canary exposure to specific tenants — internal tenants only, then friendly customers, then a percentage of production. The implementation uses ALB rules with header inspection: a JWT claim (`tenant_tier=canary-cohort`) routes the request to the green target group regardless of weight.

The tenant-pinned canary lets the team validate a deploy against real but consented users before exposing it to the broader population.

### 3.5 Geographic Canary

For changes that may interact with regional behaviour (a new ZATCA submission path, an Arabic-language change), the team can canary by region: route only Saudi-IP traffic to the new version initially. CloudFront's geolocation headers feed an ALB rule that decides target group.

## 4. Rollback Automation — From Signal to Restoration

### 4.1 The Rollback Trigger

Rollback fires automatically on any of:

- Metric watchdog declares a regression (per the thresholds in section 2).
- Sentry error rate from the green fleet exceeds 2× the blue rate over a 2-minute window.
- The deploy job times out at any stage.
- A specific synthetic-monitoring journey fails on the green fleet.
- A human operator explicitly triggers rollback via the Slack `/rollback` command.

The automation is biased toward rollback — false rollbacks are cheap (re-deploy after fixing); missed regressions are expensive.

### 4.2 The Rollback Mechanism

A rollback is the inverse of the canary advance. The ALB weighted-routing config is updated to send 100% of traffic back to the blue target group. Green tasks remain running but receive no traffic; they are terminated after a 30-minute cool-down (during which the team can inspect their state for forensics).

The mechanism in practice:

```bash
# Triggered by the watchdog or the /rollback command:
aws elbv2 modify-listener \
  --listener-arn $LISTENER_ARN \
  --default-actions Type=forward,TargetGroupArn=$BLUE_TG_ARN

# Notify
post_slack_alert "$DEPLOY rolled back at $(date)"
create_linear_ticket --severity P2 "Investigate failed deploy $DEPLOY"
```

Total time from trigger to traffic restoration: under 30 seconds.

### 4.3 The Rollback Post-Mortem

Every automatic rollback opens a Linear ticket with severity P2 and assigns it to the engineer whose PR was in the failing deploy. The investigation:

- What metric tripped?
- What is the root cause?
- Was the regression catchable in CI? If so, what test should have caught it?
- What is the fix?
- When does the fix re-deploy?

The post-mortem ships within 5 business days. The engineering team's quarterly review tracks the rollback rate — a healthy pipeline rolls back perhaps 1-2% of deploys; a rate higher than 5% indicates process issues (insufficient testing, over-aggressive thresholds, ambient instability) that warrant attention.

### 4.4 The "Forward-Fix" Anti-Pattern

A trap: when a deploy fails, the temptation is to push a fix-forward commit rather than rolling back. The team's policy: rollback first, investigate second. Forward-fix is acceptable only when:

- The bug is fully understood within 5 minutes.
- The fix is trivial (a one-line constant change).
- The on-call lead agrees.

Otherwise, rollback restores the known-good state, the investigation happens in calm conditions, and the fix re-deploys through the normal canary pipeline. The forward-fix temptation is correlated with rushed post-incident decisions; the rollback discipline counteracts it.

### 4.5 The Backwards-Compatibility Tax

Every deploy must be rollback-safe. This means the new version must be backwards-compatible with the old version in all the surfaces they share — database schema, queue message formats, cache key formats, API contracts with the frontend. A deploy that ships a backwards-incompatible change forecloses on rollback.

The team's approach to this constraint is the subject of the next section: every change ships in compatible stages.

## 5. Database Migration Compatibility

### 5.1 The Migration Problem

A database migration runs once. If the deploy fails and rollback occurs, the migration cannot be unrolled cleanly — there may be data written under the new schema that the old code does not understand.

The team's resolution: every migration is forwards-compatible. The old code can run against the migrated schema. The migration is independent of the deploy that uses the new schema.

### 5.2 The Expand-Migrate-Contract Pattern

Schema changes follow the expand-migrate-contract pattern:

**Expand.** The migration adds the new schema element without removing the old. A new column is added with a default; a new table is added; a new index is created. The old code continues to work against the unchanged surface.

**Migrate.** The application code is updated to write to the new schema (and the old, transitionally). Existing data is backfilled.

**Contract.** Once the new schema is established and the application has stopped depending on the old schema, a later migration removes the old schema element.

Each phase deploys independently. Each phase is rollback-safe. The expand phase is invisible to the application; the migrate phase is the active change; the contract phase is cleanup.

### 5.3 The Renaming Pattern

A common case: renaming a column. The naive migration (`ALTER TABLE ... RENAME COLUMN`) breaks every deployed version that referenced the old name. The expand-migrate-contract pattern:

1. **Expand.** Add the new column (`new_name`). Add a trigger that keeps the columns synchronised. Deploy.
2. **Migrate.** Application code is updated to read and write the new column. Deploy. Confirm no code path references the old column.
3. **Contract.** Drop the synchronisation trigger. Drop the old column. Deploy.

Each step is small, rollback-safe, and shippable in isolation.

### 5.4 The Migration Tooling

The team uses a TypeScript-based migration tool — every migration is a TypeScript file in `migrations/` with `up()` and `down()` functions, although `down()` is rarely used in production (rollback is by forward migration, not by reverse migration).

```typescript
// migrations/20260315_add_vehicle_engine_type.ts
import type { Migration } from '../lib/migration';

export const migration: Migration = {
  id: '20260315_add_vehicle_engine_type',
  description: 'Expand: add engine_type column to vehicles',
  up: async (db) => {
    await db.execute(`
      ALTER TABLE vehicles
      ADD COLUMN engine_type TEXT
    `);
    await db.execute(`
      CREATE INDEX CONCURRENTLY idx_vehicles_engine_type
      ON vehicles (engine_type)
      WHERE engine_type IS NOT NULL
    `);
  },
  // No 'down' — we forward-migrate, not reverse-migrate.
};
```

The migration runs before the deploy that depends on it. CI requires that every deploy's migrations have already been applied to production before the deploy is allowed to advance to the canary stage.

### 5.5 Long-Running Migrations

A backfill across 50 million rows cannot run inline during a deploy — it takes hours. The team's pattern:

- The migration that creates the new schema element runs at deploy time (instant or quick).
- A separate worker job runs the backfill — possibly over hours or days, processing batches of rows.
- The application reads from the old schema until backfill is complete; reads from new schema after.
- A "backfill complete" feature flag toggles the application's read path.

The backfill is observable: its progress is in a dashboard, its completion triggers the cutover flag.

### 5.6 The `CREATE INDEX CONCURRENTLY` Discipline

PostgreSQL's default `CREATE INDEX` locks the table against writes for the duration of the index build. On a large table, this is minutes of write-locked behaviour — an effective outage.

The team's discipline: every index creation in production uses `CREATE INDEX CONCURRENTLY`. The trade-off (slower build, requires no transaction wrapper) is worth it. A pre-commit hook in CI flags non-concurrent index creation and requires explicit override.

## 6. Coordinating Deploys, Migrations, and Flags

### 6.1 The Three Axes of Change

The team controls change through three independent axes:

- **The deploy.** A new code version replaces the old.
- **The migration.** A schema change runs against the database.
- **The flag.** A runtime configuration change exposes (or hides) behaviour.

Each axis has its own cadence and its own rollback path. They combine to allow safe shipping of complex changes.

### 6.2 The Canonical Pattern for a Complex Change

A complex change — for example, adding a new "predictive maintenance" feature — ships in five separate change events:

1. **Migration (expand):** add the schema for predictive-maintenance data. No application change. Deploys are unaffected because the new schema is unused.
2. **Deploy (dark):** application code learns to read and write the new schema, but behind a feature flag (`predictive-maintenance-enabled`) defaulted off. Production sees no change.
3. **Flag (canary):** the feature flag is enabled for the internal test garage. The team validates the new feature against real (low-stakes) use.
4. **Flag (rollout):** the feature flag advances through the canary ladder.
5. **Cleanup:** weeks later, after the flag is at 100% for 14 days, the flag is removed in a follow-up deploy.

Each step is rollback-safe in isolation. A bug discovered at step 3 turns off the flag without deploys or migration reversal. A bug discovered at step 1 (rare; expand migrations rarely have user-visible behaviour) can be addressed by a follow-up migration. A bug discovered at step 2 (more common) rolls back the deploy without affecting the migration.

### 6.3 The Deploy Cadence

The team deploys multiple times per day on average — typically 5-10 deploys per workday during active development sprints. The cadence is enabled by:

- The blue-green-canary pipeline (each deploy is a controlled event).
- The flag-gated dark deploys (deploys can carry incomplete code without exposing it).
- The migration discipline (deploys do not depend on synchronised migration releases).

A pipeline that allows daily deploys is intrinsically safer than one that requires monthly deploys: the change set per deploy is smaller, the regression surface is bounded, the on-call is fresh from the recent deploy and remembers the change.

## 7. Stateful Tier Considerations — WebSocket, BullMQ, Cache

### 7.1 WebSocket Connections

WebSocket connections (via Socket.IO) are stateful — they outlive a single request. A blue-green flip terminates blue tasks, dropping their WebSocket connections.

The team's mitigation:

- The Socket.IO client implements automatic reconnection. A disconnected client reconnects within 5 seconds, lands on the green fleet, and resubscribes.
- Subscription state is held server-side in Redis (the Socket.IO adapter). A reconnecting client immediately receives any messages emitted to its room during the disconnection window.
- The deploy job's "drain" step gives blue tasks 30 seconds to gracefully close their connections (sending a `disconnect` event with a hint to reconnect) before terminating.

The user experience during deploy: a brief "reconnecting…" indicator in the UI for users with active WebSocket subscriptions, followed by transparent resumption.

### 7.2 BullMQ Workers

The BullMQ worker fleet processes background jobs from a Redis-backed queue. Workers are not request-driven; they pull jobs and process them.

The deploy pattern:

- The new worker version comes up (green workers).
- The new workers immediately start pulling jobs.
- The old workers (blue) finish their current jobs but are signaled to not pull new ones.
- Once blue workers' in-flight jobs complete (or time out), the blue workers terminate.

The pattern means in-flight jobs are never interrupted. A long-running job that started on blue completes on blue, even after the API has fully moved to green.

The constraint: job payload formats must be backwards-compatible between versions. A job enqueued by blue may be processed by green, and vice versa.

### 7.3 Cache State

Redis (the cache) is shared across blue and green fleets. The constraint: cache key formats and value formats must be backwards-compatible.

When a key format changes, the new version uses a different prefix (e.g. `v2:customer:123` instead of `customer:123`), the old version reads from `customer:123`, the new version reads from `v2:customer:123`. The cache is "split" during the deploy window; entries written by one version are not seen by the other.

Once the deploy completes and the old version is gone, a cleanup job removes the stale `v1` entries. The cleanup is opportunistic — Redis's eviction handles most of it naturally.

### 7.4 Background Schedulers

Cron-style scheduled jobs (the daily summary email, the weekly backup verification) must not run twice during a deploy. The team's mitigation: a distributed lock acquired before the job runs, scoped to the job ID plus the date. Whichever fleet (blue or green) wins the lock runs the job; the other skips. The lock has a TTL that bounds the protection window.

## 8. Deploy Observability and Post-Deploy Verification

### 8.1 The Deploy Event Stream

Every deploy emits structured events into the observability pipeline:

- `deploy.started` — service, version, deploy ID, trigger (user or auto).
- `deploy.stage_advanced` — service, version, stage (canary, early, half, full).
- `deploy.metric_check` — metric name, blue value, green value, decision (pass, fail).
- `deploy.completed` — service, version, duration.
- `deploy.rolled_back` — service, version, trigger reason.

These events feed two consumers: the deploy dashboard (which shows the current state of all in-flight deploys) and the metrics overlay (which annotates the standard metric dashboards with deploy markers so engineers debugging an issue can see "did a deploy just happen?").

### 8.2 The Post-Deploy Smoke

After a deploy completes (full traffic on green, blue terminated), a synthetic monitoring suite runs against production:

- Customer-portal login flow.
- Service-advisor job-card creation.
- Technician status transition.
- Cashier invoice generation.
- Customer self-service booking.

A failure opens a P2 incident. The team has not had to use this in months — the canary metric watchdog catches issues earlier — but it remains as a safety net.

### 8.3 The Deploy-Frequency Metric

The DORA metrics include deploy frequency as a leading indicator of engineering health. The team tracks:

- Deploys per day (current average: 6 production deploys per workday).
- Deploys per service per week.
- Time from PR merge to production (median: 47 minutes — automated CI, canary, and full rollout).
- Change failure rate (current: 2.1% — the percentage of deploys that result in rollback or hotfix within 24 hours).
- Mean time to restore (median: 4.2 minutes — measured from incident declaration to restoration).

These numbers are reported quarterly. The targets are "elite" by the DORA framework: deploy frequency multiple times per day, lead time under one hour, change failure rate under 5%, MTTR under one hour.

### 8.4 The "Did The Deploy Cause This?" Question

The most common incident-investigation question is whether a deploy caused a metric change. The team's dashboard overlays deploy markers on every metric chart, with hover-state showing which deploy and what changed.

A metric change correlated with a deploy marker is the primary suspect; the team's incident response considers rollback as the first hypothesis. A metric change not correlated with a deploy marker is investigated under the assumption that it is an external cause or a latent bug.

## 9. Use Cases

### Use Case 1 — Routine Deploy

A PR merges to `main` at 10:14 KSA. The CI pipeline runs (8 minutes), the green fleet boots (3 minutes), the canary stage begins at 10:25 KSA. The metric watchdog observes 5 minutes of green traffic — all metrics pass. The deploy advances to early (25%), then half (50%), then full (100%) by 10:48 KSA. Total elapsed time from merge to production: 34 minutes. No human involvement was required after the merge.

### Use Case 2 — Auto-Rollback Saves the Day

A PR introducing a new caching layer is deployed. The canary stage shows green-fleet p99 latency 40% worse than blue — a memory pressure issue in the new cache implementation. The metric watchdog triggers rollback at 10:34 KSA. Within 25 seconds, 100% of traffic is back on blue. The deploy ticket is auto-created with severity P2. The author investigates within the hour, fixes the issue (the cache was unbounded), and re-deploys the next day. No user-visible incident occurred; the worst-case impact was 5 minutes of degraded latency for the 5% canary cohort.

### Use Case 3 — Database Migration Coordinated With Deploy

A new feature requires adding a `customer_consent_settings` JSON column to the `customers` table. The team ships the change in three stages: (1) Monday morning, the expand migration adds the column with a default; (2) Monday afternoon, the application deploy reads and writes the new column, behind the `consent-management-v2` feature flag (off); (3) Tuesday, the flag is enabled for the internal test garage, advancing through the canary ladder over a week. Each step is small and rollback-safe; the migration is unaffected by deploy rollbacks; the deploy is unaffected by flag rollbacks.

### Use Case 4 — Tenant-Pinned Canary for ZATCA Phase 2

A change to the ZATCA Phase 2 submission flow is high-stakes — a regression could break the invoicing pipeline for affected Saudi tenants, with regulatory consequences. The team ships using tenant-pinned canary: only the internal test garage and three pre-consented friendly customers see the new code for 48 hours. The team monitors closely; no issues surface; the canary advances to broader Saudi tenants and then to all tenants over the following week.

### Use Case 5 — WebSocket Survival Through Deploy

A deploy runs during business hours; 400 active WebSocket sessions are live. The deploy proceeds through the canary ladder; at the half stage, half of the WebSocket connections are on green. The full stage terminates blue; the remaining blue WebSocket clients see a graceful close, reconnect within 5 seconds, and resume their session on green. The user-visible impact: a momentary "reconnecting…" indicator. No state is lost; no messages are dropped (Redis pub/sub bridges the gap).

## 10. Related Topics

- `01_feature_flags_progressive_delivery.md` (this folder) — Flag-layer rollout that complements deploy-layer rollout.
- `01_cicd_pipeline.md` (theme 03) — CI pipeline that feeds the deploy.
- `02_observability_architecture.md` (theme 03) — Metrics that drive the watchdog.
- `04_load_testing_capacity_planning.md` (this folder) — Capacity model that informs the green fleet size.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering parent.
- `_TOPIC_FULL/23_operations_runbooks.md` — Rollback runbook.

## 11. Sources

- Jez Humble, David Farley. *Continuous Delivery.* Addison-Wesley, 2010.
- Nicole Forsgren, Jez Humble, Gene Kim. *Accelerate.* IT Revolution Press, 2018.
- Beyer, Jones, Petoff, Murphy. *Site Reliability Engineering: Chapter 8 — Release Engineering.* O'Reilly, 2016.
- Martin Fowler. "Blue Green Deployment." martinfowler.com, 2010 (updated annually).
- Danilo Sato. "Canary Release." martinfowler.com, 2014.
- Pramod Sadalage, Scott Ambler. *Refactoring Databases.* Addison-Wesley, 2006.
- AWS. *Application Load Balancer Weighted Target Groups.* AWS documentation, 2025.
- DORA / Google. *State of DevOps Report.* 2024.
- Internal: SalisAuto deploy pipeline configuration, migration playbook, rollback runbook.

## 12. Audiences

- **Platform engineers** — primary owners of the deploy pipeline.
- **SRE** — owners of the metric watchdog, rollback automation, and post-deploy verification.
- **Release managers** — orchestrators of deploy timing and coordination.
- **Database engineers** — owners of the migration discipline.
- **On-call engineers** — responders to deploy-related incidents.
- **Engineering managers** — consumers of DORA metrics for engineering-health reporting.
- **Enterprise prospects** — technical-trust evidence (we ship safely and recover fast).
- **Acquirer due-diligence** — engineering-maturity evidence.
