# How We Plan and Ship

| | |
|---|---|
| **Audience** | Project sponsors, customer IT leads, partners, new product and engineering staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_roadmap_and_release_cadence.md`, `../01_Introduction & Overview/01_welcome_to_salis_auto.md`, `../../2/SALIS_AUTO_EXECUTION_PLAN.md`, `../../2/architecture.md` |

## Summary

This article describes the delivery model behind SALIS AUTO: how work is planned, what has to be true before a story enters a sprint, what has to be true before it merges, how releases reach production, and how the programme is governed. It also records what the launch retrospective taught the team. Read it to understand why a feature lands when it does and what "done" means here.

## Delivery model at a glance

| Element | Practice |
|---|---|
| Sprint length | Two weeks |
| Demo | End of every sprint, to design-partner garages when relevant |
| Release train | Hard release every four weeks; hot-fix branches off the release tag |
| Planning input | The product roadmap drives sprint themes |
| Debt allowance | 15% of every sprint is reserved for technical debt |
| Commit convention | Conventional Commits, used to automate the changelog |
| Documentation rule | A story is not done until its documentation brief or topic file is updated |

## Sprint cadence

| Ceremony | When | Length | Purpose |
|---|---|---|---|
| Sprint planning | Monday of week 1 | 90 min | Lock the sprint backlog |
| Daily standup | Every day | 15 min | Async-first in chat threads; synchronous only when needed |
| Mid-sprint grooming | Thursday of week 1 | 60 min | Refine upcoming stories |
| Sprint review | Friday of week 2 | 60 min | Demo working software |
| Retrospective | Friday of week 2 | 45 min | Improve the process |

Quarterly, the team also runs a technical-debt review that ranks items by impact times reach divided by cost; the top five enter the next quarter.

## Definition of Ready

A story can enter a sprint only when all of the following exist:

- [ ] Acceptance criteria written
- [ ] Arabic copy drafted
- [ ] RTL screenshot attached for any UI work
- [ ] Data-model impact documented
- [ ] Telemetry events listed
- [ ] Test plan summary listed

## Definition of Done

A story can merge only when all of the following are true:

- [ ] Code reviewed by one reviewer; two reviewers for anything touching billing, ZATCA, authentication, or row-level security policy
- [ ] Unit tests passing
- [ ] Integration tests passing on CI
- [ ] Linter and type check clean (the stated target is zero TypeScript errors)
- [ ] Storybook or component preview attached for UI work
- [ ] Arabic copy reviewed by an Arabic-fluent reviewer
- [ ] Telemetry events firing in staging
- [ ] Documentation updated

## Branch and release policy

1. `main` is always shippable.
2. Feature branches are cut from `main`; changes land only through reviewed pull requests.
3. Development is trunk-based, with feature flags hiding unfinished work.
4. A release train departs every four weeks. Hot fixes branch from the release tag, not from `main`.
5. Conventional Commits feed changelog automation, which in turn feeds the customer-facing release notes described in `02_roadmap_and_release_cadence.md`.

## Environments

| Environment | Purpose | Data | Refreshed |
|---|---|---|---|
| local | Developer workstations | Generated fake data | On checkout |
| ci | Per-pull-request, ephemeral | Snapshot fixtures | Per build |
| dev | Integration | Synthetic | Daily |
| staging | Pre-production | Anonymised production copy, PDPL-cleansed | Weekly |
| sandbox | Customer-facing test mode | Tenant-isolated | Never |
| prod | Live | Live | Never |
| audit | Read-only mirror for auditors | Last full month | Monthly |

The production stack runs under Docker Compose with Caddy, PostgreSQL, Redis, and Uptime Kuma for monitoring. Customers who need a safe place to train staff should ask for the sandbox environment rather than practising on live data.

## Engineering KPIs

| KPI | Target |
|---|---|
| Pull-request merge time, median | Under 24 hours |
| Pull-request merge time, 95th percentile | Under 72 hours |
| CI green rate on `main` | Above 95% |
| Sprint commitment hit rate | Above 80% |
| Defect escape rate | Below 5% |
| Severity-1 incidents per quarter | One or fewer |
| Production deploy frequency after general availability | At least weekly |

## Team shape in year one

The year-one product and engineering group is eleven people: a tech lead and architect, two senior and two mid-level full-stack engineers, one junior engineer, one QA and test-automation engineer, one DevOps engineer, an Arabic-fluent product designer, a product manager, and a customer-success or pilot manager, plus the founder. Engineers report to the tech lead; product, design, and customer success report to the founder.

## Governance and programme history

The programme record consolidates five engineering handoffs across three groups, two folder-health reviews in April 2026, a post-launch closure report, and an AI governance package (v2.0.0, with legal documents effective April 2026). Three completed engineering phases stand out:

1. **Security.** Removal of the development authentication bypass, WebSocket hardening, security headers, rate limiting, and a first automated test suite covering authentication, customers, vehicles, job cards, invoices, and inventory.
2. **Backend decomposition.** The single large schema file and storage file were split into domain modules, and the legacy monolithic route file is being progressively decomposed into domain route files behind a hybrid router.
3. **Frontend fixes.** Reversed API call signatures were corrected across dozens of files, a generic mutation hook was introduced, and duplicate pages were merged.

Change management follows a five-phase incident response: detection within 1 hour, containment within 4 hours, investigation within 24 hours, notification within 72 hours as PDPL requires, then recovery and post-mortem.

## What the launch taught us

The closure report records targets that were met or exceeded:

| Metric | Target | Achieved |
|---|---|---|
| Monthly recurring revenue | $100K | $120K |
| Uptime | 99.5% | 99.7% |
| Customer satisfaction | 85% or more | 88% |
| Feature adoption | 70% | 75% |
| Support first response | Under 4 hours | 3.5 hours |
| Three-month retention | 85% | 90% |

Three lessons are now standing policy:

1. Invest heavily in role-based user training and onboarding; it drove the adoption gains.
2. Run a longer early-beta phase; it caught critical improvements before launch.
3. Plan infrastructure scalability from the start; it prevented bottlenecks as usage grew.

## Open items

- The closure report's year-one revenue ($1.6M) exceeds the financial plan's year-one figure ($1.1M); the plan figure is used elsewhere in this knowledge base as the forward-looking baseline `[to confirm which is current]`.
- Confirm the current on-call rota and escalation contacts for severity-1 incidents `[to confirm]`.
