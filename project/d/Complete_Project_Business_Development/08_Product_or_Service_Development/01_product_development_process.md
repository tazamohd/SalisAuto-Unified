# Product Development Process

| | |
|---|---|
| **Audience** | Engineering, product, design, QA, new engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_release_history_and_phases.md](02_release_history_and_phases.md), [03_engineering_handbook_summary.md](03_engineering_handbook_summary.md), [../09_Operations_and_Infrastructure_Setup/02_cloud_infrastructure_and_devops.md](../09_Operations_and_Infrastructure_Setup/02_cloud_infrastructure_and_devops.md), <../../Lettered_Project_Structure/H Product Development/> |

## Summary

This document describes how SALIS AUTO turns roadmap themes into shipped software: the delivery model, the team shape, the sprint rituals, the branch and release policy, the definitions of ready and done, the environment ladder and the engineering KPIs. It also summarises the architecture the process serves, because several rules (two reviewers on hot paths, tenant-scoped storage) only make sense against it.

## Delivery model

Two-week sprints with a demo at the end of every sprint and a hard release every four weeks. The product roadmap drives sprint themes; this process covers how teams execute. Trunk-based development with feature flags means unfinished work can merge without shipping.

## Team shape (Year 1 plan)

| Role | Headcount | Reports to |
|---|---|---|
| Tech Lead / Architect | 1 | Founder |
| Senior full-stack | 2 | Tech Lead |
| Mid full-stack | 2 | Tech Lead |
| Junior full-stack | 1 | Tech Lead |
| QA / test automation | 1 | Tech Lead |
| DevOps / platform | 1 | Tech Lead |
| Product designer (Arabic-fluent) | 1 | Founder |
| Product manager | 1 | Founder |
| Customer success / pilot manager | 1 | Founder |

Eleven people in engineering and product in the Year 1 plan. The founder narrative records 8 of the first 12 hires being engineers and roughly 25 engineers within a 70-person company by Q1 2026.

## Sprint cadence

| Ritual | When | Length |
|---|---|---|
| Sprint planning | Monday of week 1 | 90 min; backlog locked |
| Daily stand-up | Daily | 15 min; async-first in chat threads, sync only when needed |
| Mid-sprint grooming | Thursday of week 1 | 60 min |
| Sprint review | Friday of week 2 | 60 min; demo to design partners when relevant |
| Retrospective | Friday of week 2, after review | 45 min |

## Branch and release policy

- `main` is always shippable.
- Feature branches off `main`; merges only through reviewed pull requests.
- Two reviewers for any change touching billing, ZATCA, authentication or row-level-security policy; one reviewer otherwise.
- Release train every four weeks; hot-fix branches off the release tag.
- Conventional Commits for changelog automation.
- Release pipeline: tag, build, deploy to staging, smoke test, deploy to production with a canary; rollback in one command.

## Definition of ready

A story can enter a sprint when it has acceptance criteria, drafted Arabic copy, an RTL screenshot for any UI work, documented data-model impact, listed telemetry events and a test-plan summary.

## Definition of done

A story can merge when it is code-reviewed (two reviewers on hot paths), unit tests pass, integration tests pass on CI, linter and type check are clean, a component preview is attached for UI, the Arabic copy is reviewed by an Arabic-fluent reviewer, telemetry events fire in staging, and documentation is updated in the writing library.

## Environments

| Environment | Purpose | Data | Refreshed |
|---|---|---|---|
| local | Developer workstations | Generated fake data | On checkout |
| ci | Per-PR ephemeral | Snapshot fixtures | Per build |
| dev | Integration | Synthetic | Daily |
| staging | Pre-production | Anonymised, PDPL-cleansed production copy | Weekly |
| sandbox | Customer-facing test mode | Tenant-isolated | Never |
| prod | Live | Live | Never |
| audit | Read-only mirror for auditors | Last full month | Monthly |

## Engineering KPIs

| KPI | Target |
|---|---|
| PR merge time, median | Under 24 h |
| PR merge time, 95th percentile | Under 72 h |
| Code review turnaround | Approve or request changes within 24 h |
| TypeScript errors | Zero |
| Sev-1 incidents | At most two a year (Year 1 OKR); zero a month post-launch target |
| P95 page TTFB | Under 400 ms by month 9 |
| Customer-reported defect escape rate | Under 5% |
| Deployment frequency, lead time, change failure rate, MTTR | DORA four keys tracked per the analytics plan |

## The architecture the process serves

SALIS AUTO ships as a modular monolith: a React 18 + TypeScript + Vite single-page app, an Express + Node 20 backend, PostgreSQL via Drizzle ORM (Neon-compatible), Redis for cache, rate limiting and BullMQ queues, and WebSockets for real-time chat, notifications, bay updates and job status. The repository splits into `client/`, `server/` and `shared/` (Drizzle schema, Zod types, VAT, ZATCA and Hijri utilities), and Vite and Express serve from one port. End-to-end type safety is enforced: Zod schemas in `shared/` validate on both sides, and `drizzle-zod` derives them from tables.

Multi-tenancy is enforced by `garageId` at four layers (storage repository methods, API handlers reading the session, the session store binding user to garage, and indexed tenant columns on every multi-tenant table), with branch-level scoping via user-role-branch joins and RBAC middleware across 24 roles. This is why hot-path changes get two reviewers.

The backend uses a hybrid router: 17+ modular domain route files load first and the legacy monolithic route file (about 22,000 lines and ~1,198 endpoints) remains as fallback while it is decomposed. Business logic sits in service modules; storage is an interface with a tenant-scoped database implementation.

## How a feature moves through the process

1. Product writes the story to the definition of ready, with Arabic copy and an RTL mock.
2. Engineering estimates in grooming and the story enters a sprint at planning.
3. The engineer branches, implements behind a feature flag if incomplete, and opens a PR under 400 lines with context, screenshots and a test plan.
4. Reviewers respond within 24 hours; hot paths get two approvals.
5. CI runs lint, types, unit, integration, security scan, build and a preview deploy; `main` adds E2E, visual regression and performance checks.
6. The story demos at sprint review and ships on the next four-week release train, canaried in production.

## Open items

- Confirm the current sprint length and release-train interval; the plan was written for Year 1 and the team has since grown `[to confirm]`.
- The `audit` read-only environment is planned; confirm it exists in production `[to confirm]`.
