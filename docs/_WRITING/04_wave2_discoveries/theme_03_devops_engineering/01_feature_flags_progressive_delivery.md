# Feature Flags and Progressive Delivery — Targeting, Rollout, and Kill-Switch Discipline

**Document type:** Engineering practice deep dive
**Audience:** Product engineers, platform engineers, SRE, release managers, product managers, security engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

SalisAuto's feature-flag practice is the seam between trunk-based development and safe production change. Without it, the engineering team is forced into a false choice: ship slowly through long-lived branches and big-bang releases, or ship quickly and pray. Feature flags resolve this — code merges to trunk continuously, but exposure to users is controlled by runtime configuration that targets tenants, garages, countries, roles, and percentage cohorts. This document specifies SalisAuto's flag platform decision (Unleash self-hosted as the production state, with a documented LaunchDarkly evaluation path), the flag taxonomy that disciplines what becomes a flag and for how long, the targeting rules that map flags to the multi-tenant model, the rollout patterns that progressively expose change, the kill-switch discipline that turns flags into incident-response tools, and the tech-debt management that prevents flag bankruptcy. It is written for a senior product engineer who will both author flags and reason about their lifecycle.

---

## Table of Contents

1. Why Feature Flags — The Trunk-Based Argument
2. Flag Taxonomy — Release, Experiment, Permission, Operational
3. Platform Decision — Unleash vs LaunchDarkly vs In-House
4. Targeting Rules and the Multi-Tenant Model
5. Progressive Rollout Patterns
6. Kill-Switch Discipline and Incident Response
7. Flag Lifecycle and Tech-Debt Management
8. Observability and Audit
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Feature Flags — The Trunk-Based Argument

Trunk-based development is the modern norm: every engineer commits to `main` daily, branches are short-lived, and `main` is always releasable. The argument is well-rehearsed — long-lived feature branches accumulate merge debt, hide integration problems until the last possible moment, and produce risk-concentrated releases that fail in ways nobody predicted. Trunk-based development trades that for continuous, small, low-risk integrations.

But trunk-based development creates a problem: half-finished features merge to `main` while still half-finished. The product team is not ready to expose the new invoice editor to all garages; the engineering team is still iterating on the second-stage validation; the regulatory team is still confirming the ZATCA Phase 2 path. The feature must be live in `main` (so other engineers can integrate against it, so CI runs against it, so the design system absorbs its new components) but invisible to users until ready.

Feature flags are the resolution. The new invoice editor is wrapped in a flag (`invoice-editor-v2-enabled`). The flag defaults to `false`. In `main`, in staging, in production, the flag is off, and the new editor is dark code — present in the binary, exercised in CI, but never executed at runtime for end users. When the team is ready, the flag flips on for an internal test garage, then for a friendly-customer cohort, then for 10% of garages, then for 50%, then for 100%. At any point, the flag can be flipped back off — instantly, without a deploy, without a rollback.

The SalisAuto codebase has used feature flags for two years; the practice documented here formalises the patterns that have emerged and corrects the failure modes (orphan flags, untested off-paths, ambiguous ownership) that the team has observed.

## 2. Flag Taxonomy — Release, Experiment, Permission, Operational

Not every conditional is a feature flag. The taxonomy below disciplines what becomes a flag, who owns it, and how long it lives.

### 2.1 Release Flags

Release flags wrap a new feature during its rollout from "merged to main" to "fully shipped." They have a short lifetime — days to weeks — and they are removed once the feature is at 100% rollout.

Examples: `invoice-editor-v2-enabled`, `vehicle-history-graph-enabled`, `arabic-keyboard-shortcuts-enabled`.

Owner: the product engineer who shipped the feature. Expiry: 14 days at 100% before cleanup is required.

### 2.2 Experiment Flags

Experiment flags drive A/B tests and bucketed experiments. They evaluate to a variant (`control`, `treatment_a`, `treatment_b`), not a boolean. They are tied to an experiment in the analytics platform; they live as long as the experiment runs (typically 2-6 weeks) and are removed when the winning variant is rolled out at 100%.

Examples: `job-card-form-layout-experiment`, `pricing-page-variant`, `onboarding-wizard-experiment`.

Owner: the product manager who scoped the experiment, with a co-owner engineer. Expiry: end of experiment plus 7 days.

### 2.3 Permission Flags

Permission flags gate features on entitlement — what a tenant has paid for, what tier they sit in, what country they operate in, what regulatory state they qualify for. They are long-lived (they are the product's tiering and packaging model) and they are not removed.

Examples: `ai-failure-prediction-enabled` (enterprise tier only), `zatca-phase-2-enabled` (Saudi tenants on the new ZATCA timeline), `multi-branch-management-enabled` (multi-location plan).

Owner: the product team owns the policy; the platform team owns the implementation. Expiry: never (these are product configuration, not flags).

### 2.4 Operational Flags

Operational flags are kill switches and circuit breakers — toggles the SRE or on-call engineer flips during an incident to disable a dependency, fall back to a degraded mode, or shed load. They are long-lived (they are part of the operational toolkit) and they are tested in chaos drills.

Examples: `stripe-payments-enabled` (kill switch for the primary payment gateway), `ai-recommendations-enabled` (degrade gracefully if OpenAI is down), `websocket-realtime-enabled` (fall back to polling if Socket.IO has issues), `zatca-submission-paused` (pause submissions during a ZATCA-side incident).

Owner: SRE. Expiry: never; reviewed annually.

### 2.5 The Taxonomy as Code

The flag platform tags every flag with its category. The cleanup tooling treats categories differently — release flags older than 14 days at 100% are auto-flagged for cleanup; experiment flags trigger a cleanup ticket when the experiment ends; permission and operational flags are exempted from the cleanup process but must have annual ownership review.

```
┌───────────────────────────────────────────────────────────┐
│                  Feature Flag Taxonomy                    │
├──────────────┬─────────────────┬────────────┬─────────────┤
│ Category     │ Lifetime        │ Owner      │ Cleanup     │
├──────────────┼─────────────────┼────────────┼─────────────┤
│ Release      │ Days-weeks      │ Engineer   │ Auto-flag   │
│ Experiment   │ 2-6 weeks       │ PM + Eng   │ On end      │
│ Permission   │ Permanent       │ Product    │ Exempt      │
│ Operational  │ Permanent       │ SRE        │ Exempt      │
└──────────────┴─────────────────┴────────────┴─────────────┘
```

## 3. Platform Decision — Unleash vs LaunchDarkly vs In-House

### 3.1 The Three Options

SalisAuto considered three platforms for feature-flag infrastructure: LaunchDarkly (the market-leading SaaS), Unleash (an open-source platform with self-hosted and cloud options), and an in-house build using PostgreSQL plus Redis.

| Dimension | LaunchDarkly | Unleash (self-hosted) | In-house (PG + Redis) |
|---|---|---|---|
| Time to first flag | Hours | Days | Weeks |
| Targeting capability | Best-in-class | Good | What you build |
| SDK quality | Excellent | Good | What you build |
| Operational burden | None | Moderate | High |
| Data residency | US (or EU/regional add-on) | Self-controlled | Self-controlled |
| Cost at SalisAuto scale | $20-40k/year | $0 license + ops | Engineer time |
| Audit trail | Built-in | Built-in | What you build |
| Experiment integration | Native | Plugin | What you build |
| Lock-in risk | Vendor | Low (OSS, OSI-licensed) | None |

### 3.2 The Decision — Unleash Self-Hosted

The team selected Unleash self-hosted, deployed on the same Kubernetes cluster as the API, with PostgreSQL as the persistence backend. The decision drivers:

- **Data residency.** Saudi tenants prefer to know that their targeting attributes (including `garage_id`, `region`, and potentially personal-data adjacent attributes) do not leave the operational AWS region (`me-south-1`). LaunchDarkly's regional offerings are improving but the simpler answer is "we host it next to the API."
- **Cost.** At the current scale, LaunchDarkly's seat-based and event-based pricing would consume roughly $25k/year. Unleash on the existing cluster costs marginal compute (under $200/month).
- **Lock-in posture.** SalisAuto's product strategy emphasises open standards. The OpenAPI surface, the PostgreSQL stack, the choice of open-source observability — all are part of an "engineer trust" message that paid-SaaS lock-in for flag config undermines.
- **Targeting is sufficient.** Unleash's targeting rules (custom attributes, strategies, segments, gradual rollout) cover the team's current and projected needs. LaunchDarkly's edge in targeting sophistication is real but not required for SalisAuto's product surface.

### 3.3 What the Team Gave Up

The Unleash decision has real costs:

- **Experiment infrastructure.** LaunchDarkly's experimentation product is more mature than Unleash's. The team built a custom integration with PostHog for experiment tracking; experiment analysis is more manual than it would be on LaunchDarkly.
- **SDK breadth.** LaunchDarkly SDKs are more mature in some languages (Swift, Go). SalisAuto's TypeScript-first stack does not feel this, but a future mobile-native development effort would re-open the platform decision.
- **The operational burden of one more service.** Unleash is one more thing to upgrade, monitor, and run. The on-call rotation must include it.

### 3.4 The LaunchDarkly Re-Evaluation Trigger

The decision is reviewed if any of:

- Flag count exceeds 500 (we are at ~140 today).
- Experimentation cadence exceeds 5 concurrent experiments (we run 1-2).
- A mobile-native client launches (the LaunchDarkly mobile SDKs would carry significant value).
- Enterprise prospects demand the LaunchDarkly audit certificate as a procurement gate.

### 3.5 Architecture

```
Application code
    │
    │ getFlag('invoice-editor-v2-enabled', context)
    │
    ▼
Unleash SDK (Node.js / Browser)
    │
    │ Local in-memory cache (15-second refresh)
    │
    ▼
Unleash Edge (Redis-backed proxy)
    │
    ▼
Unleash Admin API
    │
    ▼
PostgreSQL (flag config, audit log)
```

The Unleash Edge sits between SDKs and the Admin API, caching flag config in Redis and serving SDK requests with minimal latency. The architecture means application code evaluates flags in microseconds (in-memory) without network round trips on the hot path.

## 4. Targeting Rules and the Multi-Tenant Model

### 4.1 Targeting Attributes

Every flag evaluation receives a context object — the attributes Unleash uses to decide whether the flag is on for this user. The SalisAuto context includes:

```typescript
interface FlagContext {
  // User identity
  userId: string;
  email?: string;
  role: 'owner' | 'manager' | 'service-advisor' | 'technician' | 'cashier' | 'customer';

  // Tenant identity
  tenantId: string;
  garageId: string;
  garageTier: 'starter' | 'professional' | 'enterprise';
  country: 'SA' | 'AE' | 'KW' | 'BH' | 'OM' | 'QA';

  // Regulatory state
  zatcaPhase: 'phase-1' | 'phase-2' | 'not-applicable';

  // Operational signals
  deployRing: 'canary' | 'production';
  clientVersion: string;
  platform: 'web' | 'mobile-web' | 'native';

  // Custom
  customFields?: Record<string, string | number | boolean>;
}
```

### 4.2 Targeting Strategies

Unleash uses "strategies" — pluggable rules that combine to evaluate a flag. SalisAuto uses:

- **Default strategy:** percentage rollout based on a stable hash of `userId`. Used for release flags.
- **Tenant strategy:** explicit allow-list of `tenantId`. Used for early-access cohorts and friendly-customer pilots.
- **Garage tier strategy:** match on `garageTier`. Used for permission flags (tier-gated features).
- **Country strategy:** match on `country`. Used for regulatory-driven features (ZATCA, Tabby/Tamara availability).
- **Role strategy:** match on `role`. Used to expose new features to internal users first.
- **Deploy ring strategy:** match on `deployRing`. Used to test in canary before production.
- **Custom strategy: ZATCA phase.** Match on `zatcaPhase`. Used for invoice routing.

Strategies combine with AND semantics within a flag and OR semantics across multiple strategies on the same flag.

### 4.3 The Stable-Hash Pattern

Percentage rollout uses a stable hash, not random selection. The same user always lands in the same bucket for the same flag. Without this, a user would flip between treatment and control on every page load, breaking the user experience and rendering experiment data useless.

```typescript
function isUserInBucket(userId: string, flagName: string, percentage: number): boolean {
  const hash = murmurhash(`${flagName}:${userId}`);
  return (hash % 100) < percentage;
}
```

The hash is keyed on both `flagName` and `userId` so that two flags at 10% rollout do not bucket the same 10% of users into both treatments (which would conflate effects).

### 4.4 Segments

Segments are reusable cohorts referenced by multiple flags. SalisAuto defines:

- `early-access-customers` — the 12 garages that have opted in to preview new features.
- `internal-test-garages` — the 3 internal-use garages run by SalisAuto staff.
- `enterprise-tier` — all garages on the enterprise plan.
- `saudi-tenants-phase-2` — Saudi tenants confirmed on ZATCA Phase 2.
- `arabic-rtl-users` — users whose UI locale is `ar-SA`.

A flag can reference one or more segments; segment definitions update centrally and propagate to every flag that uses them.

## 5. Progressive Rollout Patterns

### 5.1 The Canonical Rollout Ladder

Every release flag follows the canonical ladder unless an explicit case is made otherwise:

| Stage | Audience | Duration | Exit criterion |
|---|---|---|---|
| 1. Dark | Off everywhere; merged to main | Days | Code is integrated; CI green |
| 2. Internal | `internal-test-garages` segment | 1-3 days | Internal acceptance; bugs filed/fixed |
| 3. Friendly | `early-access-customers` segment | 3-7 days | No P1/P2 issues; positive feedback |
| 4. Canary | 5% of remaining production | 1-2 days | Error rate within tolerance |
| 5. Quarter | 25% of remaining production | 1-2 days | Error rate within tolerance |
| 6. Half | 50% of remaining production | 1-2 days | Error rate within tolerance |
| 7. Full | 100% | — | — |
| 8. Cleanup | Flag removed from code | Within 14 days | PR merged removing flag |

### 5.2 Automation and Guardrails

The flag platform integrates with Datadog to automate the ladder:

```yaml
# .unleash/rollouts/invoice-editor-v2.yaml
flag: invoice-editor-v2-enabled
ladder:
  - stage: canary
    percentage: 5
    duration: 24h
    guardrails:
      - metric: api_error_rate{route="/api/invoices"}
        threshold: 0.5%
        action: pause
      - metric: latency_p95{route="/api/invoices"}
        threshold: +50%
        action: pause
  - stage: quarter
    percentage: 25
    duration: 24h
    guardrails: [same as above]
  - stage: half
    percentage: 50
    duration: 24h
    guardrails: [same as above]
  - stage: full
    percentage: 100
```

If any guardrail trips, the rollout pauses (not rolls back — the engineer must decide to roll back or proceed). The on-call channel is notified.

### 5.3 The "Don't Rollout to Yourself" Anti-Pattern

A trap that has bitten the team: the rollout ladder's "internal" stage targets internal users, but the engineers running the rollout are also internal users. They see the feature working perfectly because they sit in the canary cohort permanently. The "5% canary" stage advances and the actual production cohort sees the bug.

The fix: the rollout-management dashboard explicitly shows the flag evaluation from a synthetic external-user perspective. The on-call engineer running the rollout reviews this view, not their own session.

### 5.4 Variant Rollouts

For flags that select among more than two outcomes, Unleash supports variants:

```typescript
const variant = unleash.getVariant('job-card-form-layout-experiment', context);

switch (variant.name) {
  case 'control':
    return <JobCardFormClassic />;
  case 'compact':
    return <JobCardFormCompact />;
  case 'wizard':
    return <JobCardFormWizard />;
  default:
    return <JobCardFormClassic />;
}
```

The variant weights are configured in the flag (e.g. `control: 50%, compact: 25%, wizard: 25%`) and the stable hash ensures a user sees the same variant on every visit.

## 6. Kill-Switch Discipline and Incident Response

### 6.1 Every Risky Dependency Gets a Kill Switch

The operational-flag taxonomy exists because the platform integrates with many external services that can fail independently: Stripe, PayPal, Tabby, Tamara, OpenAI, Twilio, the ZATCA portal. When one of these goes down — and they all have — the platform's response must be sub-minute, not sub-deploy.

Every such integration is wrapped in an operational flag:

```typescript
async function processPayment(invoice: Invoice): Promise<PaymentResult> {
  if (await flags.isEnabled('stripe-payments-enabled', context)) {
    return stripeProcessor.charge(invoice);
  }
  if (await flags.isEnabled('paypal-payments-enabled', context)) {
    return paypalProcessor.charge(invoice);
  }
  throw new PaymentsUnavailableError();
}
```

When Stripe has an incident, the on-call flips `stripe-payments-enabled` off, traffic flows to PayPal. When Stripe recovers, the flag flips back on. The user sees an automatic, transparent failover.

### 6.2 The Kill-Switch Test

A kill switch that has never been exercised is not a kill switch — it is a hypothesis. The team runs quarterly chaos drills:

- During business hours (KSA timezone), the on-call deliberately flips `stripe-payments-enabled` to off.
- The team observes whether payments fall through to PayPal cleanly.
- Any failure modes are filed and fixed.

Without these drills, the kill switches accumulate bit-rot — an upstream code change subtly breaks the fallback path, and nobody knows until the incident.

### 6.3 The Kill Switch Index

The team maintains a dashboard ("kill switch index") that lists every operational flag with:

- Current state (enabled / disabled).
- Last exercised (date of last chaos drill or production use).
- Fallback path documented (link to the runbook section).
- Owner (SRE rotation).

A kill switch that has not been exercised in 180 days is flagged for the next chaos drill.

### 6.4 Incident-Response Integration

The on-call runbook for each integration references the relevant kill switch:

> **Stripe incident response.** If Stripe's error rate exceeds 5% for more than 5 minutes:
> 1. Confirm via Stripe status page.
> 2. Flip `stripe-payments-enabled` to off (Unleash console: [link]).
> 3. Notify `#oncall-payments`.
> 4. Monitor PayPal capacity; PayPal is rate-limited at 100 requests/minute and may need scaling.
> 5. When Stripe recovers, flip `stripe-payments-enabled` back on with 10% rollout, monitor, then 100%.

The runbook is tested in the chaos drill.

## 7. Flag Lifecycle and Tech-Debt Management

### 7.1 The Flag-Debt Problem

Every flag is a conditional in the code. A codebase with 400 active flags is a codebase with 400 forks. The test matrix explodes. The dead off-path accumulates. New engineers cannot reason about behaviour without consulting the flag config. This is "flag bankruptcy" — and it is the failure mode that kills feature-flag practices.

SalisAuto enforces a flag-debt budget: no more than 200 flags active at any time. Above 200, the on-call engineer cannot ship a new flag without first cleaning up an old one.

### 7.2 The Cleanup Workflow

When a release flag reaches 100% rollout, a Linear ticket is auto-created in the originating engineer's backlog with a 14-day SLA. The ticket includes:

- The flag name.
- The PR that introduced the flag.
- A grep of the codebase for `flags.isEnabled('flag-name'` references.
- The recommended cleanup PR scope.

The cleanup PR removes the flag check, removes the off-path code, deletes the flag definition from Unleash, and updates any documentation.

### 7.3 The "Sunset Plan" Discipline

Every release flag is created with an explicit sunset plan: what is the trigger for cleanup, who owns it, what is the deadline. This is enforced at flag creation:

```yaml
# .unleash/flags/invoice-editor-v2-enabled.yaml
name: invoice-editor-v2-enabled
type: release
owner: maria@salisauto.com
created: 2025-11-15
sunset:
  trigger: 100% rollout sustained 14 days
  deadline: 2026-02-15
  pr_to_remove: tracked
```

A flag without a sunset plan cannot be created via the platform's PR-driven config workflow.

### 7.4 The Stale-Flag Audit

A monthly audit job lists:

- Flags at 100% for more than 14 days (cleanup overdue).
- Flags at 0% for more than 90 days (likely abandoned).
- Flags with no evaluations in 30 days (dead code path).
- Flags whose creator has left the company (orphaned ownership).

The audit output goes to the engineering manager weekly. Overdue cleanup is a sprint priority.

### 7.5 Permission Flag Re-Evaluation

Permission flags are exempt from cleanup, but they accumulate their own debt — a flag that gated a feature in 2024 may no longer reflect the current tiering model in 2026. The annual review re-evaluates every permission flag against the current product packaging, and consolidates where possible (a flag named `multi-branch-management-enabled` and a flag named `branch-analytics-enabled` may both have collapsed into the "enterprise" tier and can be replaced with a `tier:enterprise` strategy directly).

## 8. Observability and Audit

### 8.1 Flag Evaluation Metrics

Every flag evaluation emits a metric:

- `feature_flag_evaluations_total` — counter, labelled by flag name, variant (or `enabled`/`disabled`), and reason (which strategy matched).
- `feature_flag_evaluation_duration_seconds` — histogram, labelled by flag name.

These metrics surface:

- **Which flags are hot.** A flag evaluated 100k times per minute should be cached aggressively.
- **Which flags are dead.** A flag with zero evaluations in 30 days is a candidate for removal.
- **Which flags have evaluation latency.** A flag that takes more than 5 ms to evaluate has likely picked up a network round trip — the local cache is failing.

### 8.2 The Audit Log

Every flag change — creation, edit, percentage adjustment, deletion — is logged with:

- Who made the change (SSO identity).
- What changed (diff of the before/after config).
- When (ISO timestamp).
- Why (a required free-text reason).
- The PR or incident reference, if applicable.

The audit log is immutable, retained for 2 years, and exposed in the Unleash UI. It is referenced in post-incident reviews ("the rollout that caused the incident — when did it advance from 25% to 100%, and on whose authority?").

### 8.3 SOC 2 Posture

The audit trail satisfies the SOC 2 CC8.1 control ("changes to system components are authorised and tracked"). The flag platform's access controls are SSO-integrated; the audit log is exported to the centralised log aggregator for SIEM correlation.

### 8.4 Drift Detection

The Unleash config is checked in as YAML in the repository (`.unleash/`). The CI workflow diffs the repository config against the running Unleash state daily and alerts on drift — somebody changed a flag through the UI without going through the PR workflow. The drift alert is investigated; if legitimate, the YAML is updated to match; if not, the change is rolled back.

## 9. Use Cases

### Use Case 1 — Shipping the New Invoice Editor

The product team commits to a redesigned invoice editor with better Arabic-language support and a unified ZATCA Phase 2 submission flow. The engineering team ships behind `invoice-editor-v2-enabled` over three weeks: week 1 in dark, week 2 to internal test garages and early-access customers, week 3 graduating through the canary ladder. At the 25% stage, the canary guardrail trips — the `latency_p95` on `/api/invoices` is elevated. Investigation reveals a missing index on the new audit-log table. The team adds the index, the metric returns to baseline, the rollout resumes and completes. The cleanup PR removes the flag two weeks later.

### Use Case 2 — Stripe Outage Failover

At 14:32 KSA, Stripe's `me-south-1` gateway latency spikes to 8 seconds. The PagerDuty alert fires; the on-call engineer confirms the Stripe status page incident. At 14:34, the engineer flips `stripe-payments-enabled` to off via the Unleash console. Payment traffic routes to PayPal. The PayPal capacity is sufficient (5% baseline absorbs the load). At 15:18, Stripe announces recovery; the on-call flips `stripe-payments-enabled` back to 10%, monitors for 10 minutes, then 100%. Total user-visible impact: 32 customers saw a payment retry; zero customers saw a payment failure.

### Use Case 3 — Killing a Permission Flag That No Longer Reflects Packaging

The annual permission-flag review identifies that `ai-failure-prediction-enabled` was created in 2024 when AI predictions were enterprise-only. The current packaging (March 2026) includes AI predictions in the Professional tier as well. The team migrates the flag to a `tier:professional OR tier:enterprise` strategy, then removes the flag entirely and inlines the entitlement check against the canonical tier service. The flag count drops by one; the codebase has one fewer fork.

### Use Case 4 — Experiment That Ended With No Cleanup

A Sentry alert surfaces an unhandled `getVariant('onboarding-wizard-experiment')` call returning `null` because the flag was deleted from Unleash when the experiment ended six months ago. The code path was never cleaned up. The team adds the cleanup, files a process improvement to require an "experiment-end cleanup PR" in the experiment template, and audits the codebase for similar orphaned variant calls.

### Use Case 5 — Drift Detection Catches an Unsanctioned Change

The drift-detection job alerts on a Friday afternoon: `multi-branch-management-enabled` changed from `tier:enterprise` to `everyone`. Investigation: a product manager flipped the flag in the Unleash UI to "demo for a prospect" and forgot to revert. The flag is reverted, the audit log shows the change, the process improvement: demo environments will use a separate Unleash project so production config cannot be touched in error.

## 10. Related Topics

- `01_cicd_pipeline.md` (theme 03) — How flag config deploys with code.
- `02_observability_architecture.md` (theme 03) — Flag evaluation metrics.
- `05_blue_green_canary_deployments.md` (this file's neighbour) — Deploy-layer rollout vs flag-layer rollout.
- `_TOPIC_FULL/04_platform_architecture.md` — Multi-tenant context.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering parent.

## 11. Sources

- Pete Hodgson. "Feature Toggles (aka Feature Flags)." martinfowler.com, 2017 (updated 2024).
- Adil Aijaz, Justin Baker. *Effective Feature Management.* Split Software, 2020.
- LaunchDarkly. *The Feature Management Platform.* Vendor documentation, 2025.
- Unleash. *Unleash Documentation v6.* Open-source documentation, 2025.
- Google. *Site Reliability Engineering: Release Engineering chapter.* O'Reilly, 2016.
- Thoughtworks Technology Radar (multiple editions, 2022-2025) on trunk-based development.
- Charity Majors. "Feature flags and operational excellence." Honeycomb blog, 2023.
- Internal: SalisAuto Unleash configuration repository.

## 12. Audiences

- **Product engineers** — primary owners of release and experiment flags.
- **Platform engineers** — owners of the Unleash deployment.
- **SRE** — owners of operational flags and kill switches.
- **Product managers** — owners of experiment flags and permission flag policy.
- **Release managers** — orchestrators of the rollout ladder.
- **Security engineers** — auditors of access controls and the audit log.
- **Enterprise prospects** — technical-trust evidence (we manage change safely).
