# Product Analytics and Experimentation

| | |
|---|---|
| **Audience** | Product, engineering, growth, data, leadership |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_data_analytics_strategy.md`, `02_report_catalogue.md`, `../12_Innovation_AI_and_Future_Trends/` |

## Summary

How SALIS AUTO learns from its own product: what is instrumented, what questions the instrumentation answers, how experiments are run and stopped, and the privacy constraints that shape all of it. The purpose is to replace opinion about what users do with evidence.

## What we instrument, and why

Instrumentation is a deliverable of the feature, not an afterthought. A feature ships with the events that will tell us whether it worked, or it does not ship.

| Event family | Question it answers |
|---|---|
| Activation events | Did a new tenant reach the point where the product is doing its job? |
| Workflow completion | Do users finish the flows they start, and where do they abandon? |
| Feature adoption | Who uses each capability, how often, and does usage persist? |
| Error and friction | Where do users hit validation failures, permission walls, and dead ends? |
| Performance | What does the user actually experience, not what the server measures |
| Assisted actions | When a model suggests something, is the suggestion accepted? |

## The activation question

The single most important product question is whether a new tenant activates. Activation is not signing in; it is the point at which the platform is genuinely running the shop. For SALIS AUTO that means job cards created daily, invoices issued and cleared, and technicians clocking time. Onboarding targets activation inside the first 30 days, so the instrumentation must be able to say, on day 31, whether it happened and which step blocked it if not.

| Activation signal | Why it is the right signal |
|---|---|
| Job cards created on consecutive working days | The workshop has switched, not trialled |
| Invoices issued and cleared | The compliance driver is satisfied |
| Technicians clocking against jobs | The floor has adopted, not just the counter |
| Customer notifications sending | The customer-facing half is live |

A tenant with users signing in but no job cards is not activated, however good the login numbers look.

## Funnels worth watching

- **Onboarding.** Invitation sent, first sign-in, first customer, first job card, first invoice, first clearance.
- **Estimate to approval.** Estimate created, sent, viewed, approved, work started. The drop between sent and viewed is a channel problem; between viewed and approved it is a content problem.
- **Parts request.** Requested, sourced, received, consumed.
- **Customer portal.** Link delivered, opened, action taken.

## Experimentation

Experiments follow a fixed discipline, because the alternative is shipping changes and telling a story about the result afterwards.

1. **Hypothesis.** A single sentence stating what will change and by how much: not "improve the estimate flow" but "attaching a video to an estimate raises approval rate by five points".
2. **Metric.** One primary metric decided before the experiment starts, plus the guardrail metrics that must not degrade.
3. **Population and unit.** Which tenants or users, randomised at the right unit. Randomising by user inside a shared workshop leaks between arms; randomise by tenant where the behaviour is collective.
4. **Duration and stopping rule.** Decided in advance. Peeking and stopping when the number looks good is how false results ship.
5. **Result.** Recorded whether positive, negative, or flat. Flat and negative results are the ones that save the most engineering time later.

## Guardrails

Every experiment carries guardrails that override the primary metric: clearance success rate, invoice accuracy, error rate, page load, and support ticket volume. A change that lifts adoption while breaking compliance is a failed experiment regardless of the primary number.

## Qualitative alongside quantitative

Numbers say what happened; they do not say why. The qualitative sources are onboarding call notes, support ticket themes, the customer advisory board, and site visits. A site visit reveals in an hour what a funnel cannot: the advisor who keeps a paper list beside the screen because one step is slower than paper.

## Privacy and governance

| Constraint | Practice |
|---|---|
| Personal data minimisation | Analytics events carry identifiers, not customer personal detail |
| Tenant isolation | Cross-tenant analysis is aggregate only; no tenant sees another's data, and neither do reports shared externally |
| Consent and lawful basis | Instrumentation operates within the data protection commitments made to tenants |
| Retention | Event data has a defined retention period rather than being kept indefinitely |
| Model-assisted features | Acceptance of suggestions is measured; the content of tenant data used for a suggestion is not repurposed |

## Cadence

| Rhythm | Activity |
|---|---|
| Weekly | Funnel review, active experiments, anomalies |
| Monthly | Adoption by feature, activation cohort review |
| Quarterly | Retention cohorts, experiment retrospective, instrumentation debt |

## Open items

- Confirm the analytics tooling in use and whether event data is stored inside the primary database or separately. `[to confirm]`
- Confirm the defined retention period for product event data. `[to confirm]`
- Confirm whether feature flagging supports tenant-level randomisation today. `[to confirm]`
