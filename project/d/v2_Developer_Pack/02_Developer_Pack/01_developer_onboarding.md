# Developer Onboarding

| | |
|---|---|
| **Audience** | Engineers in their first month on SALIS AUTO; engineering managers running onboarding |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_codebase_tour.md](02_codebase_tour.md), [03_local_setup_and_conventions.md](03_local_setup_and_conventions.md), `../Developer_Pack/01_api_quickstart.md`, `../../11_Team_Training_and_Certification` |

## Summary

This is the plan for a new engineer's first two weeks and the norms they are expected to absorb in that time. It condenses the engineering handbook into what a newcomer needs on day one and points to the codebase tour and setup guide for the mechanics. The goal of the two weeks is a merged production change, not a finished reading list.

## What you are joining

SALIS AUTO is a single full-stack TypeScript application: a React 18 + Vite client served by the same Node/Express process as the API, on one port, backed by PostgreSQL through Drizzle ORM, with Redis for rate limiting and queues. It is multi-tenant (isolation by `garageId`), live in Saudi Arabia, and ZATCA Phase 2 compliant. That last fact shapes engineering culture: billing, e-invoicing, authentication, and tenancy code are "hot paths" with stricter review.

Engineering principles, in the order the handbook lists them:

1. Simplicity is the highest virtue; complexity must justify itself.
2. Production safety first, clever second.
3. Boring technology for plumbing.
4. Pay back debt every sprint (15% of sprint capacity is reserved for it).
5. Strong opinions, loosely held; data resolves disagreements.

## The first two weeks

| When | Do | Done when |
|---|---|---|
| Day 1 | Accounts (repo, issue tracker, secret store, error tracking, uptime dashboard); meet your buddy; read `../../v1_Foundations` | You can explain garage vs branch and name five roles |
| Day 1 to 2 | Local setup per [03_local_setup_and_conventions.md](03_local_setup_and_conventions.md) | App boots, you can log in with a seeded demo account, health endpoints return OK |
| Day 2 to 3 | Codebase tour per [02_codebase_tour.md](02_codebase_tour.md); trace one request from a page through the API to the storage layer | You can point at the route file, the storage method, and the schema table for job cards |
| Day 3 to 5 | First PR: a small, low-risk change (a translation key, a page layout fix, a missing test) | PR merged with all CI checks green |
| Week 2 | A scoped feature or bug from the backlog, paired with your buddy | Second PR merged; you have run the test suite and a local production build |
| End of week 2 | 30/60/90 plan agreed with your manager | Written plan in the onboarding tracker |

The handbook calls for a buddy programme, first-week PRs, and a 30/60/90 plan for every hire. Ask for all three if they have not been offered.

## Working norms you will be held to

**Code.** TypeScript strict mode, no `any` outside documented escape hatches. Prettier and ESLint decide formatting; nobody hand-formats. Files stay under 500 lines (project rule) with a soft target of 300; functions under 60 lines. Comment intent, not mechanics. Log state changes at INFO and diagnostics at DEBUG. Errors carry codes that map to a remediation.

**Reviews.** One reviewer for ordinary changes; two for hot paths (billing, ZATCA, auth, tenancy). PRs under 400 lines preferred. Every PR description carries context, screenshots where UI changes, and a test plan. Reviewers respond within 24 hours and only write "LGTM" after reading and running the change. Authors address every comment.

**Branches and commits.** Trunk-based development with short-lived branches. Incomplete work ships behind feature flags (the platform has a feature-flag table and API). Conventional Commits format: `feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`, `perf:`, `ci:`.

**Decisions.** Non-trivial design decisions get an Architecture Decision Record in `/docs/adr/` with title, status, context, decision, alternatives, and consequences, linked from the code that depends on it. Debt taken on intentionally is recorded in an ADR too.

**Security.** Never commit secrets or `.env` files. Customer PII is never pasted into external LLM tools. Threat-model any feature touching a sensitive surface. Dependency scanning runs in CI.

## Rituals and support

| Ritual | Cadence |
|---|---|
| Async standup | Daily |
| Engineering review | Weekly |
| Internal tech talk | Every two weeks |
| Architecture review | Monthly |
| Tech-debt ranking | Quarterly |
| Process retrospective | Quarterly |

Pairing is encouraged on hard problems, solo work is fine for routine tasks, and incident learning sessions are run as mob sessions.

**On-call.** Primary plus secondary, rotating weekly, 24/7 after general availability, with a 15-minute acknowledgement SLA and time off in lieu. New engineers shadow before joining the rotation. Every alert maps to a runbook, so if you are paged and there is no runbook, that is itself a finding to file.

**Incidents.** Severity definitions come from the security plan. Roles are incident commander, scribe, and comms lead in a war-room channel with status updates every 30 minutes. A blameless postmortem is due within five business days.

## How quality is measured

These are the engineering KPIs the team reports on. Knowing them explains why reviewers push on test time and PR size.

| KPI | Target |
|---|---|
| Deployment frequency | At least weekly after general availability |
| Lead time, commit to production | Under 24 h |
| Change-failure rate | Under 10% |
| Mean time to recovery, Sev-1 | Under 4 h |
| Code-review turnaround (median) | Under 24 h |
| Test-suite latency on PR | Under 5 min |
| Unit coverage | 70% or higher (the Jest config enforces 70% on branches, functions, lines, statements) |
| Sev-1 incidents per quarter | 1 or fewer |
| Defect escape rate | Under 5% |
| Pages per on-call week outside business hours | Under 5 |

## Where to go next

- The layout of the repository and the request lifecycle: [02_codebase_tour.md](02_codebase_tour.md).
- Getting the app running and the conventions checklist: [03_local_setup_and_conventions.md](03_local_setup_and_conventions.md).
- Your first API call and first module: `../Developer_Pack/01_api_quickstart.md` and `../Developer_Pack/02_module_development_guide.md`.
- Product vocabulary: `../../v1_Foundations`.

## Open items

- Confirm the current on-call roster tool and paging channel `[to confirm]`.
- Confirm whether the 300-line handbook soft cap or the 500-line project rule is the one enforced by lint.
- The local "one-command" dev environment install the handbook targets is a goal; confirm the actual command sequence in the setup guide before promising it to hires.
