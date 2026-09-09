# Engineering Handbook Summary

| | |
|---|---|
| **Audience** | Engineers, tech lead, DevOps, QA, engineering managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_development_process.md](01_product_development_process.md), [../09_Operations_and_Infrastructure_Setup/02_cloud_infrastructure_and_devops.md](../09_Operations_and_Infrastructure_Setup/02_cloud_infrastructure_and_devops.md), [../16_Continuous_Improvement_and_Innovation/03_retrospectives_and_learning_loops.md](../16_Continuous_Improvement_and_Innovation/03_retrospectives_and_learning_loops.md), <../../Lettered_Project_Structure/H Product Development/> |

## Summary

This document condenses the engineering excellence handbook: the principles, coding and code-review standards, architecture decision records, testing, CI/CD, observability, on-call, incident management, performance and security disciplines that make SALIS AUTO engineering consistently fast, safe and pleasant. It is the day-one read for a new engineer.

## Principles

1. Simplicity is the highest virtue; complexity must justify itself.
2. Production safety first, clever second.
3. Boring technology for plumbing.
4. Pay back debt every sprint.
5. Strong opinions, loosely held; data resolves disagreements.

## Coding standards

| Standard | Rule |
|---|---|
| Language | TypeScript strict mode; no `any` except documented escape hatches; 100% TypeScript with a zero-error target |
| Formatting | Prettier and ESLint presets; no hand formatting |
| Naming | Verbs for functions, nouns for types, kebab-case files, camelCase symbols |
| Size | Files soft-capped at 300 lines, functions at 60 lines; split when they grow |
| Comments | Explain intent, not code |
| Logging | INFO for state changes, DEBUG for diagnostics; structured with a trace ID |
| Errors | Carry codes that map to remediation |
| Validation | Zod schemas shared between client and server; validate at every boundary |

## Code review

Two reviewers for hot paths (billing, ZATCA, authentication, row-level security); one otherwise. Pull requests under 400 lines preferred, with context, screenshots and a test plan. Approve or request changes within 24 hours. "Looks good" only after reading and running. The author addresses every comment.

## Architecture decision records

Required for any non-trivial decision. Format: title, status, context, decision, alternatives, consequences. Stored under a docs ADR directory, linked from the code that depends on the decision, reviewed quarterly. The company-level Strategic Decision Records (stage 03) are the business-side counterpart.

## Testing

- Unit tests with mocked boundaries.
- Integration tests against test containers.
- End-to-end tests for P0 journeys (job card to ZATCA invoice, check-in, estimate approval, payment).
- Performance and accessibility budgets enforced in CI.
- The definition of done requires unit and integration tests passing and telemetry firing in staging.

## CI/CD pipeline

| Pipeline | Steps |
|---|---|
| Pull request | Lint, type check, unit, integration, security scan, build, preview deploy |
| Main | All of the above plus E2E, visual regression and performance |
| Release | Tag, build, deploy staging, smoke test, deploy production with canary; rollback in one command |

Roll-out discipline for risky changes: 10% canary for 24 hours, 25% for 48 hours, 50% for 48 hours, then 100% with monitoring, rolling back on alert.

## Observability

Every service exposes a health endpoint (the production stack uses general, readiness and liveness health routes), Prometheus-format metrics, structured logs with a trace ID, and OpenTelemetry traces. Dashboards per service; alerts mapped to runbooks; SLOs published. The DevOps theme frames the goal as tracing a request from a React click through Express and the BullMQ queue to the email relay in under five minutes.

## On-call

Primary and secondary engineers on a weekly rotation; 24/7 coverage after GA; 15-minute acknowledgement SLA; compensation or time off in lieu for on-call burden; a friendly hand-off at shift change.

## Incident management

Severity definitions come from the security plan. Each incident has an incident commander, a scribe and a communications lead, a war-room channel, status updates every 30 minutes, and a blameless post-mortem within five business days. The company-wide incident spine for data incidents is detection 0 to 1 h, containment 1 to 4 h, investigation 4 to 24 h, notification within 72 h under PDPL, recovery and post-mortem after 72 h.

## Performance discipline

Budget per surface (initial load under 3 seconds, PWA under 2 seconds on 3G, API under 200 ms average and under 100 ms on hot paths, frontend bundle about 244 KB gzipped); regression flags in CI; a quarterly performance audit; slow queries surfaced and indexed within the sprint.

## Security discipline

Threat modelling on new features touching sensitive surfaces; penetration test before GA and annually (scheduled each January); secret rotation cadence; dependency scanning in CI; privileged-access reviews quarterly. Platform controls include Passport.js session authentication with hashed passwords, optional TOTP two-factor, RBAC middleware, security headers, rate limits (200 requests per 15 minutes globally, 10 per 15 minutes on authentication), audit logging and tenant isolation by `garageId`. Secrets are referenced by environment-variable name only (for example `DATABASE_URL`, `SESSION_SECRET`) and never committed.

## New-engineer first week

1. Read this summary, the process document and the ADR index.
2. Get the local environment running with generated data.
3. Ship a small change through the full PR pipeline in the first week.
4. Shadow one on-call hand-off and one customer-success call.
5. Pick up a hot-path change only after a second reviewer is assigned.

## Open items

- Confirm the ADR directory exists in the repository and lists the modular-monolith and hybrid-router decisions `[to confirm]`.
- Confirm the current on-call rotation size now that the engineering team is about 25 people.
