# 66 — Product Analytics & Experimentation Framework

## 1. Purpose

How we measure product behavior, run experiments, and decide what to ship — built on the data foundation from plan 16 with stronger discipline on the product side.

## 2. Principles

1. Every product decision has a metric.
2. Experiments answer questions; they don't replace judgment.
3. Stop weak experiments early; let strong ones run.
4. Decision quality > experiment count.
5. Privacy by default — PDPL applies to product data.

## 3. Event taxonomy

- Use product-tracking-skills workflow
- Verbs past tense ("job_card_created", not "create_job_card")
- Properties consistent: tenant_id, user_id, surface, version
- Group properties for tenants
- No PII in event payloads

## 4. Tracking plan governance

- Tracking plan (`.telemetry/tracking-plan.yaml`) is source of truth
- Reviewed at sprint planning
- Schema-aware updates per release (plan auto-instruments per the plugin)
- Versioning + deprecation discipline

## 5. Funnels and journeys

- Owner activation funnel
- Service-advisor adoption
- Customer-portal usage
- Mobile-PWA adoption
- ZATCA invoicing volume per tenant

## 6. North-star and inputs

- North-star: weekly active garages issuing ZATCA-cleared invoices
- Input metrics: tenant activation, weekly invoices per tenant, retention, expansion

## 7. Cohorts

- Acquisition cohort (signup month)
- Activation cohort (activated month)
- Plan cohort (Starter / Growth / Pro)
- Geography cohort
- Use-case cohort (single-bay, multi-bay, multi-branch, fleet-partner)
- Behavior cohort (custom from events)

## 8. Reporting cadence

- Weekly product readout
- Monthly funnel deep-dive
- Quarterly retention deep-dive
- Annual strategic insights review

## 9. Experimentation framework

- Hypothesis: "If we change X, we expect Y because Z."
- Primary metric defined ex ante
- Secondary metrics tracked
- Sample size and power computed
- Stopping rules predefined
- Runtime windowed (e.g., 14 days minimum unless effect is unambiguous)

## 10. Experiment types

- A/B tests on shipped features (10% / 90% ramp common)
- Server-side feature flags
- Multi-arm experiments (rare; reserved for pricing/UX)
- Quasi-experiments where randomization is impossible
- Pre/post analyses with caveats

## 11. Decision rules

- Significant + materially positive on primary metric: ship
- Significant + negative: keep off
- Inconclusive: extend, redesign, or kill
- Surprising secondary regressions: investigate before shipping

## 12. Roll-out discipline

- Canary 10% for 24 h
- 25% for 48 h
- 50% for 48 h
- 100% with monitoring
- Rollback on alert

## 13. Pricing experiments

- Quasi-experimental (geographic / time-window / new-customer-only)
- Never A/B existing customers on price without notice
- Documented end-of-experiment behavior (legacy pricing honored)

## 14. PDPL and experimentation

- Subjects consented via terms
- No special-category data used as variables
- Documentation maintained

## 15. Tooling

- PostHog for events + feature flags + cohorts
- Warehouse (Postgres → BigQuery later) for cross-source analytics
- dbt for modeling
- Notebook environment for analysis
- Experimentation results in a shared doc per experiment

## 16. Analysis quality

- Pre-registered analysis plans
- Hold-out periods
- Sensitivity checks
- Bias awareness (selection, survivorship)
- Peer review for material decisions

## 17. Roadmap connection

- Experiments tied to roadmap themes
- Kill criterion stated for every feature
- Quarterly review against criteria; features without lift are sunset

## 18. Culture

- Honest reporting beats favorable spin
- "We were wrong" is a celebrated finding
- Stop-don't-ship is praised when warranted
- Replication of surprising results before product commitment

## 19. KPIs

| KPI | Target |
|---|---|
| Tracking-plan coverage at release | 100% |
| Experiments live per quarter | >= 6 |
| Experiments stopped at predetermined criteria | >= 90% |
| Experiments that influenced shipping decisions | >= 75% |
| Feature kill-criterion compliance | >= 90% |
| Data-quality issues per quarter | < 5 |
| Median time from question to answer | < 5 BD |
