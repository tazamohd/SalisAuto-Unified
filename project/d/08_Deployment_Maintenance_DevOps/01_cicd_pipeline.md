# CI/CD Pipeline

| | |
|---|---|
| **Audience** | Engineers, DevOps, release managers, technical due-diligence reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_deployment_runbook.md](02_deployment_runbook.md) · [03_observability_and_incident_response.md](03_observability_and_incident_response.md) · [../07_Quality_Assurance_and_Testing/01_qa_strategy.md](../07_Quality_Assurance_and_Testing/01_qa_strategy.md) · [../02_Project_Management_and_Strategy/01_project_management_methodology.md](../02_Project_Management_and_Strategy/01_project_management_methodology.md) |

## Summary

This document describes how a change moves from a developer's branch to production: branch policy, the CI gates that must pass on every pull request, the nightly and pre-release jobs, the container build, the deployment strategy, rollback, and the DORA metrics used to judge the pipeline. It also records where the engineering practice sits on the platform-engineering maturity path.

## Principles

1. `main` is always shippable; every merge is a candidate release.
2. The pipeline is the gate. A red pipeline fails the branch; nobody merges around it.
3. Compliance code (ZATCA, billing, auth, tenant isolation) gets extra reviewers and extra gates.
4. Deploys are boring: same image, same commands, one-click rollback.
5. Every alert has a runbook; every incident adds a test.

## Branch and review policy

- Feature branches off `main`; pull requests only; trunk-based with short-lived branches and feature flags for unfinished work.
- One reviewer by default; two for changes touching billing, ZATCA, authentication, or tenant isolation.
- Conventional Commits drive the changelog.
- Release train every four weeks; hotfix branches cut from the release tag.
- Style enforced by Prettier and ESLint; TypeScript strict mode with no undocumented `any`.

## Pull-request gates

| Stage | What runs | Blocking |
|---|---|---|
| Lint and type check | Prettier check, ESLint, `tsc --noEmit` (zero-error target) | Yes |
| Unit tests | Jest (or Vitest per planning docs) with coverage thresholds at 70% | Yes |
| Integration tests | Supertest against the Express app with test containers | Yes |
| Contract tests | Pact for API consumers | Yes for API changes |
| End-to-end smoke | Playwright on P0 journeys | Yes |
| Visual regression and accessibility | Playwright snapshots, axe-core | Yes for UI changes |
| Security | npm audit, Trivy image scan | Zero high findings |
| ZATCA schema validation | xmllint against reference schemas | Yes for invoicing changes |
| Multi-tenant fuzz | Custom isolation suite | Yes for isolation-touching changes |

Target PR suite time is under 15 minutes; if exceeded, optimisation is prioritised. PR merge-time targets are under 24 hours at the median and under 72 hours at the 95th percentile.

## Nightly and pre-release jobs

- Full Playwright suite and ZATCA conformance suite.
- OWASP ZAP dynamic scan.
- Audit-log hash-chain immutability check.
- Dependency freshness report.
- Before each release: k6 load test with a no-regression rule (P95 latency must not degrade more than 10%).

## Container build

The Dockerfile is a two-stage Alpine build on Node 20:

1. **Builder.** Installs dependencies with `npm ci` and runs `npm run build` (Vite client plus esbuild server bundle into `dist/`).
2. **Runner.** Production environment; copies `dist/`, `node_modules`, `package.json`, `migrations/`, `server/scripts/`, and the server config; exposes port 5000.

The image entrypoint runs the database migration script and then starts the server. The deployment guide flags that the `db:migrate` script must be present in `package.json` (the migration runner exists under `server/scripts/`) or the container exits at startup. Build locally with `docker build -t salis-gms .`.

## Environments in the pipeline

| Environment | Trigger | Data |
|---|---|---|
| ci | Every PR | Ephemeral fixtures |
| dev | Merge to `main` | Synthetic, refreshed daily |
| staging | Release candidate tag | PDPL-cleansed production snapshot, weekly |
| sandbox | Promoted with staging | Tenant-isolated customer test mode |
| prod | Approved release | Live |

## Deployment strategy

- Production deploys run from CI (GitHub Actions per the DevOps theme) using the same image that passed staging.
- Startup order on the compose stack is enforced by health conditions: Postgres healthy → migration job completes → app healthy → Caddy starts. A failed migration blocks the rollout rather than booting a half-migrated app.
- Target state (standardise phase): blue/green deploy with one-click rollback; later canary analysis with automatic rollback on SLO regression.
- Heightened-risk releases require a pre-release smoke test the evening before and a written rollback plan.
- Release notes are published in Arabic and English.

## Rollback

1. Re-point Caddy or the compose service to the previous image tag.
2. If a migration must be reverted, apply the compensating migration; never hand-edit shipped migrations.
3. Confirm readiness health and P0 smoke tests.
4. Open an incident record and schedule the post-mortem.

## DORA and engineering metrics

| Metric | Target |
|---|---|
| Deployment frequency | Weekly or better after GA |
| Lead time for changes | Under 72 hours at P95 |
| Change failure rate | Under 5% (defect escape rate) |
| Mean time to restore | Under 8 hours for Sev-1; incidents per quarter 1 or fewer |
| CI green rate on `main` | Above 95% |
| Sprint commitment hit rate | Above 80% |

## Maturity path

| Phase | Timing | Content |
|---|---|---|
| 1 Stabilise | Completed Q4 2025 | CI-driven deploys, structured logging, basic dashboards, on-call between two senior engineers, post-mortem template |
| 2 Standardise | Q1 to Q2 2026 (current) | Trunk-based development, automated gates, blue/green with rollback, distributed tracing, SLI/SLO per service, dashboards and infrastructure as code, game days |
| 3 Scale | Q3 to Q4 2026 | Multi-region for Premium, automated canary analysis, monthly chaos programme, automated alert routing and escalation, drift detection |
| 4 Optimise | 2027+ | Platform engineering team, self-service deploys, ML-assisted incident detection |

## Open items

- Confirm the production `db:migrate` script exists in `package.json` before the next image build `[to confirm]`.
- Confirm the CI provider and whether blue/green is live or still planned `[to confirm]`.
