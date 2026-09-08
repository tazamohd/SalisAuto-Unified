# Product and Operations Analytics

| | |
|---|---|
| **Audience** | Product managers, analysts, data engineers, engineering leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_kpi_framework.md](01_kpi_framework.md), [02_weekly_and_monthly_reporting.md](02_weekly_and_monthly_reporting.md), [../16_Continuous_Improvement_and_Innovation/02_innovation_and_experimentation.md](../16_Continuous_Improvement_and_Innovation/02_innovation_and_experimentation.md), <../../Lettered_Project_Structure/M Performance and Optimization/> |

## Summary

This document describes the analytics machinery behind the KPI framework: the data architecture, the event taxonomy and tracking-plan governance, the funnels and cohorts tracked, the experimentation framework with its decision and roll-out rules, and the engineering measurement using the DORA four keys and the SPACE framework. It is the reference for anyone instrumenting a feature or reading an experiment result.

## Data architecture

```
Sources: application Postgres, PostHog product events, CRM, marketing platforms, finance system, support tool
   -> Ingest (managed ELT or in-house)
   -> Warehouse (Postgres in Year 1; BigQuery or Snowflake to decide at ~400 tenants)
   -> Transform (dbt) into modelled marts: revenue, activation, health
   -> Reverse ETL into operations tooling; BI (Metabase or Looker Studio early, Lightdash if dbt-centric)
   -> Operating dashboards
```

PostHog is self-hosted in-Kingdom for PDPL reasons. The cheapest credible Year 1 stack is dbt against Postgres plus Metabase, revisited at 400 tenants.

## Event taxonomy and tracking plan

- Verbs in the past tense (`job_card_created`, not `create_job_card`).
- Consistent properties: tenant, user, surface, version; group properties for tenants.
- No personal data in event payloads.
- The tracking plan file is the source of truth, reviewed at sprint planning, updated per release with versioning and deprecation discipline.
- The definition of ready lists telemetry events for every story and the definition of done requires them firing in staging.

## Funnels and cohorts

Funnels tracked: owner activation; service-advisor adoption; customer-portal usage; mobile PWA adoption; ZATCA invoicing volume per tenant.

Cohorts: acquisition (sign-up month); activation (activated month); plan (tier); geography; use case (single-bay, multi-bay, multi-branch, fleet-partner); behaviour (custom from events). The unit-economics model tracks activation by Day 14 and 30, retention at months 3, 6, 12 and 24, ARR expansion at months 6, 12 and 24, and loss-reason distribution, with the hypothesis that each successive cohort retains better as the product, the activation playbook and the brand mature.

Reporting cadence: weekly product readout, monthly funnel deep dive, quarterly retention deep dive, annual strategic insights review.

## Experimentation framework

| Element | Rule |
|---|---|
| Hypothesis | "If we change X, we expect Y because Z." |
| Primary metric | Defined before the experiment; secondary metrics tracked |
| Power | Sample size and power computed in advance |
| Stopping rules | Predefined; stop weak experiments early, let strong ones run |
| Runtime | Windowed, at least 14 days unless the effect is unambiguous |
| Types | A/B on shipped features (10/90 ramps common); server-side feature flags; multi-arm tests reserved for pricing and UX; quasi-experiments where randomisation is impossible; pre/post analyses with caveats |

Decision rules: significant and materially positive on the primary metric, ship; significant and negative, keep off; inconclusive, extend, redesign or kill; surprising secondary regressions, investigate before shipping. Principles: every product decision has a metric; experiments answer questions but do not replace judgment; decision quality beats experiment count; privacy by default.

## Roll-out discipline

10% canary for 24 hours, 25% for 48 hours, 50% for 48 hours, then 100% with monitoring and rollback on alert. Pricing experiments follow the stricter pricing-laboratory rules in stage 04 (new customers only, legacy pricing honoured).

## Engineering measurement: DORA

| Key | Q4 2024 | Q4 2025 | 2026 target |
|---|---|---|---|
| Deployment frequency (core monolith) | Weekly | Two to three a week | Daily, with feature flags decoupling deploy from release |
| Lead time for changes | — | About three days median | Under 12 hours by limiting manual QA gating to security-sensitive changes |
| Change failure rate | About 22% | About 9% | Under 5% |
| MTTR, Sev-1 | — | 47 minutes across four events | Under 30 minutes |
| MTTR, Sev-2 | — | About three hours | Under two hours |

The profile places the team in the High band with Elite MTTR, with a two-quarter plan to Elite across the board. The marketing site deploys on demand; mobile wrappers are limited by store review to roughly fortnightly.

## Engineering measurement: SPACE

Satisfaction and well-being (quarterly engineering survey with eNPS, which scored +44 in 2025, plus weekly 1:1s; on-call burden and slow CI flagged as friction), performance (outcomes), activity, communication and collaboration, and efficiency and flow. No single metric is pulled in isolation.

## Operations analytics

Operations tracks ZATCA clearance success, DSO, vendor cycle time, support first-response and first-contact resolution, and health-band distribution, all from the same warehouse marts. The customer-facing reporting engine (previous document) exposes the tenant-level equivalents.

## Instrumenting a feature: checklist

- [ ] Metric and decision named in the story.
- [ ] Events added to the tracking plan with past-tense names and no PII.
- [ ] Events verified in staging before merge.
- [ ] Dashboard or cohort updated for the owning audience.
- [ ] If an experiment: hypothesis, primary metric, sample size and stopping rule recorded before launch.
- [ ] Result reviewed at the weekly product readout and archived.

## Open items

- Confirm the warehouse decision (Postgres, BigQuery or Snowflake) at the current tenant count `[to confirm]`.
- Confirm whether the tracking-plan file exists in the repository as described.
