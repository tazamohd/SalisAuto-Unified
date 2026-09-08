# Project Governance and Methodology

| | |
|---|---|
| **Audience** | Project sponsors, PMO, engineering managers, auditors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_phased_delivery_history.md`, `03_strategic_plan_summary.md`, `../07_Testing & Quality Assurance/`, `../09_Security & Compliance/` |

## Summary

SALIS AUTO is delivered with an agile operating model built on two-week Scrum sprints, a four-week release train, and explicit gates for readiness and completion. This document records the methodology, the ceremonies, the quality gates, the environment ladder, and the governance frameworks for risk, incidents, and AI oversight, so that new teams can join the rhythm without re-deriving it.

## Methodology choice

The programme uses agile as the umbrella methodology and Scrum as the team-level framework. The PM methodology library summarises the fit as follows.

| Methodology | Used for | Not used for |
|---|---|---|
| Agile (umbrella) | Discovery-mode features, evolving requirements, fast user-feedback loops | Fixed-bid public-sector contracts, hard regulatory waterfalls |
| Scrum | Core product teams: 2-week sprints, Product Owner held by the product lead, Scrum Master rotates | Solo developers, hardware-bound deliveries |

Regulatory deliverables (ZATCA conformance, PDPL controls) are handled as non-negotiable acceptance criteria inside sprints rather than as a separate waterfall track, which keeps compliance continuous.

## Delivery cadence and ceremonies

| Ceremony | When | Duration | Purpose |
|---|---|---|---|
| Sprint planning | Monday of week 1 | 90 min | Lock the sprint backlog |
| Daily standup | Every day | 15 min | Async-first via chat threads; synchronous only when needed |
| Mid-sprint grooming | Thursday of week 1 | 60 min | Refine upcoming stories |
| Sprint review | Friday of week 2 | 60 min | Demo, including to design partners when relevant |
| Retrospective | Friday of week 2 | 45 min | Improve the process |
| Release train | Every 4 weeks | n/a | Hard release; hot-fix branches off the release tag |

## Definition of Ready and Definition of Done

A story may enter a sprint only when it is Ready, and may merge only when it is Done.

**Definition of Ready**

- [ ] Acceptance criteria written
- [ ] Arabic copy drafted
- [ ] RTL screenshot attached for any UI work
- [ ] Data model impact documented
- [ ] Telemetry events listed
- [ ] Test plan summary listed

**Definition of Done**

- [ ] Code reviewed by one engineer (two for billing, ZATCA, authentication, and row-level security changes)
- [ ] Unit tests passing
- [ ] Integration tests passing on CI
- [ ] Linter and type check clean (0 TypeScript errors target)
- [ ] Storybook or component preview attached for UI
- [ ] Arabic copy reviewed by an Arabic-fluent reviewer
- [ ] Telemetry events firing in staging
- [ ] Documentation updated

## Branch and release policy

1. `main` is always shippable.
2. Work happens on feature branches; changes land only through reviewed pull requests.
3. Two reviewers are required for anything touching billing, ZATCA, auth, or RLS policy.
4. Trunk-based development with feature flags for unfinished work.
5. Conventional Commits drive changelog automation.
6. Release every four weeks; hot-fixes branch from the release tag.

## Environment ladder

| Environment | Purpose | Data | Refreshed |
|---|---|---|---|
| local | Developer workstations | Faker-generated | On checkout |
| ci | Per-PR ephemeral | Snapshot fixtures | Per build |
| dev | Integration | Synthetic | Daily |
| staging | Pre-production | Anonymised production copy, PDPL-cleansed | Weekly |
| sandbox | Customer-facing test mode | Tenant-isolated | Never |
| prod | Live | Live | Never |
| audit | Read-only mirror for auditors | Last full month | Monthly |

## Team shape and decision rights

The Year-1 engineering and product team is planned at 11 people: a Tech Lead/Architect, two senior and two mid full-stack engineers, one junior, one QA/test automation engineer, one DevOps/platform engineer, an Arabic-fluent product designer, a product manager, and a customer success/pilot manager, all reporting to the Tech Lead or the Founder.

| Decision | Owner |
|---|---|
| Strategy, fundraising, board, hiring of leads, brand | Founder |
| Functional roadmaps, hiring within function, vendor selection | Leads (Tech, Product, GTM, Ops) |
| Budget, equity grants above threshold, M&A, strategic pivots | Board, once formed |
| Contract discount above 10% | Founder sign-off |
| Contract discount above 20% | Founder plus board acknowledgement |

## Risk and incident governance

**Risk register.** Risks are scored on three factors (decision autonomy, data sensitivity, impact scope) into Low, Medium, and High. The register tracks five categories: technical, ethical, operational, plus likelihood-and-impact-rated specific entries. The platform overall scores low-to-medium because AI is advisory only. Examples: technician over-reliance on AI (Medium likelihood, High impact, Critical priority); OpenAI outage (Low, High); AI parts inaccuracy for obscure vehicles (Medium, Medium); Arabic AI quality gap (Medium, Medium).

**Incident response.** Five phases with time boxes: Detection 0 to 1 h, Containment 1 to 4 h, Investigation 4 to 24 h, Notification within 72 h per PDPL, Recovery and post-mortem 72 h onward. The security brief names the phases Detection, Containment, Eradication, Recovery, Review; the time boxes are the same.

**AI oversight.** AI Governance v2.0.0 (March 2025) with legal documents effective April 2026. Controls include a 5% weekly manual review of AI recommendations by senior technicians, mandatory human approval, quarterly internal compliance audits, an annual staff-autonomy survey, and an external human-rights audit. Standards alignment: SDAIA AI Ethics, ISO/IEC 27001:2022 (certification planned Q2 2026), ISO/IEC 23894:2023, OECD AI Principles, Saudi PDPL, IEEE 7000-2021.

## Review cadence

| Cadence | Content |
|---|---|
| Weekly | KPIs |
| Monthly | Business review with leads |
| Quarterly | Strategic review against the three-year plan; risk register refresh; compliance audit |
| Annually | Re-baseline the strategic plan and all supporting plans |

## Open items

- The Scrum Master rotation rule and Product Owner assignment should be confirmed against the current team roster `[to confirm]`.
- ISO 27001 certification (planned Q2 2026) and SDAIA assessment (planned Q4 2025) outcomes are not recorded in the sources `[to confirm]`.
