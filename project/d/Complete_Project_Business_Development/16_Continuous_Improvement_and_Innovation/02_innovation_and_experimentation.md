# Innovation and Experimentation

| | |
|---|---|
| **Audience** | Founder, product, engineering, strategy |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_continuous_improvement_framework.md`, `../../12_Innovation_AI_and_Future_Trends/`, `../../24_Analytics_Data_and_Reports/03_product_analytics_and_experimentation.md` |

## Summary

How SALIS AUTO decides what to build next when the answer is not obvious. The framework separates improving what exists from exploring what does not, allocates attention deliberately between them, and sets the discipline for killing ideas early rather than letting them consume a roadmap.

## Three horizons

Attention is allocated across three horizons, because a company that spends everything on the first has no future and one that spends everything on the third has no present.

| Horizon | Focus | Indicative share of effort |
|---|---|---|
| One: run and improve | The core platform customers use daily. Reliability, performance, workflow depth, compliance currency | The majority |
| Two: adjacent expansion | Capabilities that extend the core into neighbouring value: hardware integration, marketplace depth, vertical-specific workflow, new geographies | A meaningful minority |
| Three: exploration | Bets whose value is uncertain: emerging vehicle technology, new interaction models, adjacent industries | A small, protected slice |

The slice for horizon three must be protected explicitly. It is always the first thing sacrificed under delivery pressure, and sacrificing it repeatedly is how a company becomes a maintenance operation without noticing.

## The pipeline

| Stage | Question | Exit criterion |
|---|---|---|
| Idea | Is there a real problem here? | Named problem, named affected group, evidence it costs them something |
| Investigation | Is it worth solving, and could we? | Rough size of the opportunity and a feasibility view, in days not months |
| Prototype | Does the solution work at all? | Something a real user can react to |
| Pilot | Does it work for real customers? | Run with a small number of tenants against a defined success metric |
| Scale | Does it work for everyone? | Rollout plan, support readiness, documentation, pricing decision |

Ideas move forward on evidence and are killed on evidence. An idea that cannot state what would prove it wrong is not ready to leave the investigation stage.

## Where SALIS AUTO's exploration sits

Current areas where the exploration slice is spent, drawn from the technology roadmap:

- Vehicle technology change, particularly electric-vehicle service patterns and the diagnostic tooling they require.
- Deeper hardware integration: diagnostic devices, tyre pressure sensors, bay sensors, workshop kiosks.
- Model-assisted work beyond suggestion, where the system can safely act rather than propose.
- Marketplace network effects: what becomes possible when enough garages trade parts through one network.
- Adjacent verticals that share the workshop shape, such as heavy equipment and marine service.

## Experimentation discipline

Every experiment states, in advance:

1. The hypothesis, in one sentence with a number in it.
2. The primary metric and the guardrail metrics that must not degrade.
3. The population and the unit of randomisation. In a shared workshop, randomise by tenant rather than by user, because behaviour is collective.
4. The duration and the stopping rule.

Results are recorded whether positive, negative, or flat. The negative and flat results are the valuable ones, because they prevent the same idea returning in a new costume next year.

## Guardrails that override any result

A change that improves its primary metric while degrading any of these has failed, regardless of the headline number:

- E-invoicing clearance success rate.
- Invoice and financial record accuracy.
- Error rate and page load.
- Support ticket volume in the affected flow.
- Tenant data isolation, which is not negotiable at any price.

## Deciding to kill

Killing well is the hardest part of the discipline. The conditions for killing an idea:

| Condition | Signal |
|---|---|
| The problem was not real | Nobody affected can describe the cost of it |
| The solution does not solve it | Pilot customers do not change behaviour |
| It solves it but not enough to matter | Improvement is real but below the threshold worth supporting forever |
| We are not the right company to build it | It requires capability or position we do not have and will not acquire |
| The cost of supporting it exceeds its value | Common with features that serve very few tenants |

A killed idea is documented with why, so it can be revisited if the conditions change rather than re-argued from scratch.

## Protecting innovation from the roadmap

Two practices keep exploration alive under delivery pressure: a protected allocation that is not raided for delivery, and a separate review forum, so that an early-stage bet is never judged against the delivery metrics of a mature feature. Judging a horizon-three idea by horizon-one criteria kills it every time.

## Open items

- Confirm the current effort allocation across the three horizons. `[to confirm]`
- Confirm whether feature flagging supports tenant-level randomisation for pilots today. `[to confirm]`
