# CI/CD Pipeline — Branch Strategy, Test Gates, Build, Deploy, Rollback

**Document type:** Engineering practice deep dive
**Audience:** Engineering leadership, DevOps engineers, platform architects, security architects auditing change management
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/23_operations_runbooks.md`, `_TOPIC_FULL/24_testing_and_qa.md`

---

## Executive Summary

SalisAuto's continuous integration and continuous deployment pipeline is the operational backbone of the engineering practice. It is what makes the difference between an engineering team that ships with confidence multiple times per week and one that treats every deploy as a controlled crisis. The pipeline is built on GitHub Actions, integrates with Docker Hub and the Replit / Railway / Render deploy targets, enforces automated quality gates through Jest, Supertest, Playwright, and ESLint, manages secrets through GitHub Actions secrets backed by Doppler for shared configuration and AWS Secrets Manager for production credentials, deploys through a blue/green strategy with a one-click rollback path, and produces signed, content-addressed Docker images as the canonical build artefact. This document is the full reference: branch strategy (trunk-based with short-lived feature branches), test stages (unit, integration, smoke, regression), artefact production (Docker images, npm packages, Vite static bundles), deploy strategies (blue/green, canary, rolling), rollback procedures, and secret management. It is written for a senior DevOps engineer who will adopt and extend this pipeline.

---

## Table of Contents

1. Pipeline Goals and Constraints
2. Branch Strategy — Trunk-Based With Short-Lived Feature Branches
3. Pull Request Workflow
4. Build Stage — From Source to Artefact
5. Automated Test Gates
6. Security and Compliance Gates
7. Build Artefacts — Docker Images, npm Packages, Static Bundles
8. Deploy Strategies — Blue/Green, Canary, Rolling
9. Rollback Procedures
10. Secret Management — GitHub Actions, Doppler, AWS Secrets Manager
11. Pipeline Observability and Metrics
12. Pipeline-as-Code — The Workflow Files
13. Use Cases
14. Related Topics
15. Sources
16. Audiences

---

## 1. Pipeline Goals and Constraints

The CI/CD pipeline serves four constituencies whose interests sometimes conflict:

**Product engineers** want fast feedback: under five minutes from `git push` to test results, under ten minutes from merge to deployable artefact, under thirty minutes from merge to production deploy on a green pipeline.

**SRE and on-call** want safe deploys: every change must be auditable, every deploy must be rollbackable in under sixty seconds, every production change must produce traceable evidence (who deployed, what changed, what tests passed).

**Compliance and audit** want documented change management: NCA-ECC IAM-3 and SAMA Cyber Security Framework both require auditable production change controls. ZATCA does not directly regulate the deployment pipeline but does require auditable VAT-relevant changes (invoice format, calculation, signing) — which means the pipeline must produce evidence of which code touched the VAT subsystem.

**Customers** want the absence of disruption: a deploy at 14:00 KSA on Sunday (the middle of the Saudi workshop day) must be invisible to a service-advisor scanning a VIN.

The pipeline reconciles these by separating "deployable" from "deployed". Every merged PR produces a deployable artefact; deployment to production is a separate, gated, observable step that respects deploy windows and feature flags.

## 2. Branch Strategy — Trunk-Based With Short-Lived Feature Branches

SalisAuto uses trunk-based development with short-lived feature branches. The `main` branch is the trunk; every feature, fix, and chore lives in a branch off `main` that closes within (target) three days and (hard ceiling) seven days.

### 2.1 Why Trunk-Based

The alternative — GitFlow with `develop`, `release/*`, and `hotfix/*` branches — solves problems that no longer apply for a SaaS that ships continuously to a single production environment. GitFlow's release branches exist to allow stabilisation while feature work continues on `develop`; SalisAuto stabilises in CI, in staging, and in feature-flagged production rollout. The merge-back overhead of GitFlow becomes a tax with no benefit.

Trunk-based development requires a strong test suite (because `main` must always be releasable) and feature flags (because half-built features can land on `main` if hidden behind a flag). Both are in place.

### 2.2 Branch Naming Convention

```
<type>/<scope>/<short-description>

Examples:
  feature/parts-network/b2b-rfq-creation
  fix/job-card/state-transition-race
  chore/deps/upgrade-drizzle-0.42
  refactor/observability/structured-logs-customer-portal
  perf/db/customer-search-gin-index
  docs/runbook/payment-webhook-failure
```

Type values: `feature`, `fix`, `chore`, `refactor`, `perf`, `docs`, `test`, `ci`, `security`.

Scope values match the route/module taxonomy (`job-card`, `customer`, `vehicle`, `parts-inventory`, `parts-network`, `accounting`, `hr`, `reporting`, etc.).

### 2.3 Commit Conventions

Conventional Commits format is enforced via a commit-msg hook (Husky + commitlint) on local development and a CI check on PR:

```
<type>(<scope>): <subject>

<body>

<footer>
```

Examples:
```
feat(parts-network): add B2B RFQ creation flow

Implements the RFQ creation endpoint and the React form. Wires
to the parts_network_rfq table. Sends Twilio SMS notification
to the matched suppliers via the BullMQ supplier-notification
queue.

Refs: SLIS-1247
```

```
fix(job-card): prevent duplicate state transition on rapid clicks

The state-transition button did not debounce. Rapid clicks could
race the transaction and insert two state-change rows into
job_card_history. Adds optimistic locking via the version column
and a 500ms debounce on the React button.

Fixes: SLIS-1331
```

The commit type drives release-note categorisation; release-notes-generator picks up `feat:` as "Added", `fix:` as "Fixed", `perf:` as "Performance", etc.

### 2.4 Direct Pushes to Main — Forbidden

Direct pushes to `main` are forbidden by GitHub branch protection. Every change must go through a PR. The protection rules:

- Require pull request reviews before merging — at least one approval.
- Dismiss stale pull request approvals when new commits are pushed.
- Require status checks to pass before merging — the `ci-test`, `ci-lint`, `ci-security`, `ci-build` checks are required.
- Require branches to be up to date before merging.
- Require linear history (no merge commits — squash or rebase only).
- Include administrators — no bypass.

### 2.5 Hotfix Path

True hotfixes (production-breaking issues) follow the same branch-and-PR flow with a `fix/hotfix/<description>` prefix. They are not exempt from review or tests. The expedited path is that the on-call engineer can self-approve a hotfix PR if a second reviewer is genuinely unavailable, provided the PR is annotated with a `hotfix-justification` comment that becomes part of the audit trail. Self-approved hotfixes trigger an automatic post-incident review item.

## 3. Pull Request Workflow

### 3.1 The PR Template

The PR template (committed at `.github/PULL_REQUEST_TEMPLATE.md`) requires the author to fill in:

```
## What changed

(One-paragraph summary of the change.)

## Why

(Link to the issue, RFC, or ticket motivating the change.)

## How to test

(Steps a reviewer can follow to verify the behaviour manually.
Required for product-facing changes.)

## Risk and rollback

(What could break? What does rollback look like?)

## Checklist
- [ ] Tests added or updated
- [ ] Migrations are backwards-compatible OR coordinated with deploy plan
- [ ] Feature flag added if behaviour change is user-facing
- [ ] i18n keys added for ar/en/fr/es/de/zh/hi
- [ ] Documentation updated (runbook / API surface / ADR)
- [ ] Security review requested if change touches auth, payments, RBAC, ZATCA
```

The checklist items that are not satisfied must be explicitly justified.

### 3.2 Review Assignment

CODEOWNERS routes PRs to the right reviewer:

```
# .github/CODEOWNERS

# Default review: any engineer
*                                       @salisauto/engineers

# Auth and RBAC require security review
server/auth/                            @salisauto/security
server/middleware/auth.ts               @salisauto/security
server/middleware/rbac.ts               @salisauto/security
client/src/contexts/AuthContext.tsx     @salisauto/security

# Payments require finance-engineering review
server/routes/payments.ts               @salisauto/finance-eng
server/integrations/stripe/             @salisauto/finance-eng
server/integrations/tabby/              @salisauto/finance-eng
server/integrations/tamara/             @salisauto/finance-eng

# ZATCA and tax require ZATCA-specialist review
server/integrations/zatca/              @salisauto/zatca
shared/schema/invoicing.ts              @salisauto/zatca

# Database schema requires DBRE review
shared/schema/                          @salisauto/dbre
migrations/                             @salisauto/dbre

# Infrastructure-as-code requires DevOps review
terraform/                              @salisauto/devops
.github/workflows/                      @salisauto/devops
Dockerfile                              @salisauto/devops
```

### 3.3 Review SLA

Target review turnaround during business hours (08:00–18:00 KSA Sun–Thu) is four hours for routine PRs, one hour for hotfixes, and eight hours for large refactors. Outside business hours, no SLA except for hotfixes (eight hours).

### 3.4 Squash Merge

All PRs are squash-merged to `main`. The squash commit's title is the PR title (conventional-commit format), and the squash body is the PR description. This produces a clean, linear `main` history where each commit is a self-contained, reviewed change.

## 4. Build Stage — From Source to Artefact

### 4.1 Trigger Events

The GitHub Actions workflow triggers on:

- `push` to any branch — runs the fast feedback loop (lint, type-check, unit tests).
- `pull_request` to `main` — runs the full PR pipeline (above plus integration tests, security scans, build).
- `push` to `main` — runs the full pipeline plus build and publish artefact, plus the auto-deploy to staging.
- `workflow_dispatch` — manual trigger for ad-hoc runs (e.g., production deploy initiated by SRE).

### 4.2 The Pipeline Stages

```
┌─────────────────────────────────────────────────────────────────┐
│                       Push or PR Event                          │
└─────────────────────────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
        ▼                       ▼                       ▼
   ┌────────┐             ┌──────────┐            ┌──────────┐
   │  Lint  │             │  Type    │            │ Secret   │
   │ ESLint │             │  Check   │            │ Scan     │
   │        │             │  tsc     │            │ gitleaks │
   └────┬───┘             └─────┬────┘            └─────┬────┘
        │                       │                       │
        └───────────┬───────────┴───────────────────────┘
                    │
                    ▼
              ┌────────────┐
              │  Unit      │
              │  Tests     │
              │  Jest      │
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
              │ Integration│
              │  Tests     │
              │ Supertest  │
              │ +Postgres  │
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
              │  Build     │
              │  Vite +    │
              │  esbuild   │
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
              │  Docker    │
              │  Build &   │
              │  Sign      │
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
              │  Smoke     │
              │  Tests     │
              │ Container  │
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
              │  E2E       │
              │  Playwright│
              └─────┬──────┘
                    │
                    ▼
              ┌────────────┐
              │  Publish   │
              │  Artefact  │
              │ to Registry│
              └────────────┘
```

Stages run in parallel where possible. Lint, type-check, and secret scan run concurrently; unit tests block on type-check (because typed code must compile to test); integration tests block on unit tests; build blocks on unit tests; Docker build blocks on build; smoke and E2E tests block on Docker build. The whole pipeline targets twelve minutes end-to-end on a representative PR.

### 4.3 Cache Strategy

The pipeline aggressively caches to hit the twelve-minute target:

- `actions/setup-node` with `npm` cache keyed on `package-lock.json`.
- `actions/cache` for `node_modules/` keyed on `package-lock.json`.
- Docker layer cache via `docker/build-push-action` with `cache-from: type=gha` and `cache-to: type=gha,mode=max`.
- Playwright browser cache keyed on the Playwright version.
- Vite's transform cache, keyed on the source tree hash.

Cold cache: full pipeline runs 22 minutes. Warm cache: 8–10 minutes.

## 5. Automated Test Gates

### 5.1 The Test Pyramid

SalisAuto's test pyramid (per `_TOPIC_FULL/24_testing_and_qa.md`) targets 60% unit, 30% integration, 10% E2E. The pipeline runs all three layers; only the E2E layer is gated separately from PR merge (E2E failures block production deploy, not PR merge — too slow and too flaky to gate every PR).

### 5.2 Unit Tests — Jest

```yaml
- name: Unit tests
  run: npm run test:unit -- --coverage --maxWorkers=2 --ci
  env:
    NODE_ENV: test

- name: Coverage gate
  run: npx jest --coverage --coverageThreshold='{
      "global": {
        "branches": 70,
        "functions": 70,
        "lines": 70,
        "statements": 70
      }
    }'
```

Failing tests block the pipeline. Coverage under threshold blocks the pipeline.

### 5.3 Integration Tests — Supertest + Postgres

Integration tests spin up a real Postgres instance (via service container) and the Express app, then exercise endpoint-database integration:

```yaml
services:
  postgres:
    image: postgres:16-alpine
    env:
      POSTGRES_USER: salisauto_test
      POSTGRES_PASSWORD: test_password
      POSTGRES_DB: salisauto_test
    ports:
      - 5432:5432
    options: >-
      --health-cmd pg_isready
      --health-interval 10s
      --health-timeout 5s
      --health-retries 5

steps:
  - name: Apply migrations
    run: npm run db:push
    env:
      DATABASE_URL: postgresql://salisauto_test:test_password@localhost:5432/salisauto_test

  - name: Seed test data
    run: npm run db:seed:test
    env:
      DATABASE_URL: postgresql://salisauto_test:test_password@localhost:5432/salisauto_test

  - name: Integration tests
    run: npm run test:integration -- --ci
    env:
      DATABASE_URL: postgresql://salisauto_test:test_password@localhost:5432/salisauto_test
      SESSION_SECRET: ci-test-secret-not-for-production
      NODE_ENV: test
```

### 5.4 Smoke Tests — Built Container

After the Docker build, a smoke test step boots the container, hits the health endpoint, and exercises a small set of critical endpoints:

```bash
docker run --rm -d \
  --name salisauto-smoke \
  -p 5000:5000 \
  -e DATABASE_URL="${SMOKE_TEST_DATABASE_URL}" \
  -e SESSION_SECRET="${SMOKE_TEST_SESSION_SECRET}" \
  -e NODE_ENV=production \
  salisauto:${{ github.sha }}

# Wait for the container to come up
for i in {1..30}; do
  if curl -s http://localhost:5000/api/health | grep -q '"status":"ok"'; then
    echo "Container is healthy"
    break
  fi
  sleep 2
done

# Exercise critical endpoints
curl -f http://localhost:5000/api/health
curl -f http://localhost:5000/api/version
curl -f -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"smoke_test_user","password":"smoke_test_password"}'

# Tear down
docker stop salisauto-smoke
```

Smoke tests are a last line of defence against the "the code compiled but the container won't start" class of failures.

### 5.5 Regression Tests — Playwright E2E

Playwright tests run nightly on a deployed staging environment plus on `push` to `main`. They cover:

- Authentication flow (login, MFA, password reset, session expiry).
- Job-card creation and state progression (Estimate → Approved → In Progress → QC → Ready → Delivered).
- Invoice creation and ZATCA QR generation.
- Customer self-service portal (booking, status check, payment).
- Workshop calendar drag-and-drop.
- Inventory stock-take.
- Reporting export to PDF and Excel.

E2E failures on `main` page the on-call engineer and block the production deploy. E2E failures on PR are surfaced as a check but do not block merge.

### 5.6 Load Testing — k6

Load tests do not run on every PR (too expensive). They run weekly against staging with a representative load profile (50 RPS sustained, 200 RPS peak, simulating a 100-branch enterprise customer at lunchtime). The k6 results are tracked over time; a regression of more than 15% in p95 latency triggers a follow-up investigation.

## 6. Security and Compliance Gates

### 6.1 Static Analysis

ESLint (with `eslint-plugin-security`, `eslint-plugin-no-secrets`) runs on every push. The security ruleset checks for:

- Hardcoded secrets (API keys, passwords) — though gitleaks below is the more thorough check.
- Unsafe regex (catastrophic backtracking).
- `eval` and `Function` constructor usage.
- Insecure crypto (`Math.random` for cryptographic purposes).
- SQL string concatenation (the codebase uses Drizzle ORM, which generates parameterised queries; raw SQL via `sql\`...\`` template tags is allowed but flagged for review).

### 6.2 Secret Scanning

gitleaks runs on every PR and every push, scanning the diff and the repository for:

- AWS keys (`AKIA...`, `ASIA...`).
- Stripe keys (`sk_live_...`, `pk_live_...`).
- GitHub tokens (`ghp_...`, `ghs_...`).
- Generic API key patterns (`api_key`, `apikey`, `secret`, `password` followed by long alphanumeric strings).
- Private keys (the PEM `BEGIN PRIVATE KEY` and `BEGIN RSA PRIVATE KEY` header lines, dashes included).

A gitleaks hit blocks the pipeline. The remediation is to rotate the leaked secret (immediately, regardless of whether the repository is private) and to amend or rewrite the commit history.

### 6.3 Dependency Scanning

`npm audit` runs in CI; high and critical vulnerabilities block the pipeline. Snyk runs nightly across the dependency graph (deeper than `npm audit`, which only reads `package-lock.json`); high and critical Snyk findings open a PR with the fix (Snyk's auto-PR feature) or assign the on-call DevOps engineer to triage.

### 6.4 Container Image Scanning

Built Docker images are scanned by Trivy as part of the pipeline:

```yaml
- name: Scan image with Trivy
  uses: aquasecurity/trivy-action@master
  with:
    image-ref: salisauto:${{ github.sha }}
    format: sarif
    output: trivy-results.sarif
    severity: HIGH,CRITICAL
    exit-code: 1
```

High and critical CVEs block the pipeline. Medium CVEs are surfaced in a weekly digest for triage.

### 6.5 SBOM Generation

A Software Bill of Materials (SBOM) is generated for every build using Syft, in CycloneDX format, and attached as a release artefact. Enterprise buyers (notably Aramco, Tawuniya) increasingly require SBOM delivery as part of procurement. The SBOM lists every dependency, version, and license, providing the basis for supply-chain risk review.

### 6.6 License Scanning

`license-checker` enumerates the licenses of every dependency. The allowlist permits MIT, Apache-2.0, ISC, BSD-2-Clause, BSD-3-Clause, MPL-2.0. GPL, LGPL, AGPL, and "UNKNOWN" trigger a manual review.

### 6.7 ZATCA-Sensitive Code Path Markers

A custom CI check identifies PRs that touch files under `server/integrations/zatca/`, `shared/schema/invoicing.ts`, `server/services/invoicing/`, or `server/services/vat/`. These PRs require an additional reviewer from the `@salisauto/zatca` team plus a label `zatca-sensitive` that ZATCA-trained engineers monitor.

## 7. Build Artefacts — Docker Images, npm Packages, Static Bundles

### 7.1 The Docker Image

The canonical build artefact is a Docker image tagged with the git SHA, pushed to the registry (GitHub Container Registry, `ghcr.io/salisauto/salisauto`). The Dockerfile is a multi-stage build:

```dockerfile
# Stage 1 — Build
FROM node:20-alpine AS builder

WORKDIR /app

# Install dependencies (cached if package*.json unchanged)
COPY package*.json ./
RUN npm ci --include=dev

# Copy source
COPY . .

# Build
RUN npm run build

# Stage 2 — Production
FROM node:20-alpine

WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy built artefacts from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/migrations ./migrations
COPY --from=builder /app/scripts ./scripts

# Non-root user
RUN addgroup -g 1001 salisauto && \
    adduser -D -u 1001 -G salisauto salisauto && \
    chown -R salisauto:salisauto /app
USER salisauto

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -q --spider http://localhost:5000/api/health || exit 1

CMD ["node", "dist/server/index.js"]
```

### 7.2 Image Tagging

Every successful build produces three tags:

- `ghcr.io/salisauto/salisauto:<git-sha>` — the canonical immutable tag.
- `ghcr.io/salisauto/salisauto:<branch>` — moving tag for branch-tip builds (used for staging deploys).
- `ghcr.io/salisauto/salisauto:latest` — moving tag for `main` tip (used only for documentation; never for deploys).

Production deploys always reference the SHA tag, never `latest`. The SHA tag is immutable; the moving tags are mutable.

### 7.3 Image Signing

Images are signed with Cosign (keyless via GitHub OIDC):

```yaml
- name: Sign the published image
  env:
    COSIGN_EXPERIMENTAL: "1"
  run: cosign sign ghcr.io/salisauto/salisauto@${{ steps.build.outputs.digest }}
```

Production deploys verify the signature before launching the container:

```bash
cosign verify ghcr.io/salisauto/salisauto@${DIGEST} \
  --certificate-identity-regexp "^https://github.com/salisauto/salisauto/.github/workflows/.*" \
  --certificate-oidc-issuer "https://token.actions.githubusercontent.com"
```

### 7.4 Static Bundle

The Vite-built static bundle (`dist/public/`) is also published to S3 as a versioned artefact:

```
s3://salisauto-static-prod/<git-sha>/index.html
s3://salisauto-static-prod/<git-sha>/assets/...
```

CloudFront fronts the bucket. Bundle hashing means every change produces a new file path; combined with one-year `Cache-Control` headers, this gives effectively free CDN cacheability with instant invalidation on deploy.

### 7.5 npm Packages — Shared Types

`@salisauto/types` is published to GitHub Packages on every release tag. This package re-exports the Drizzle-derived Zod schemas and the API contract types, enabling external integrators (notably the React Native mobile app and partner integrations) to type-check against the canonical contract.

## 8. Deploy Strategies — Blue/Green, Canary, Rolling

### 8.1 The Three Strategies

| Strategy | Use Case | Pros | Cons |
|---|---|---|---|
| Blue/Green | Standard production deploys | Instant rollback; zero-downtime; safe | Doubles infrastructure cost during deploy |
| Canary | High-risk changes; AI feature rollouts; payment changes | Limits blast radius; surfaces problems on small population | Requires traffic splitting; harder to set up |
| Rolling | Internal services without sticky sessions | Standard Kubernetes pattern; familiar | Slower rollback; mixed-version state during deploy |

SalisAuto's default strategy is Blue/Green for the main monolith and Rolling for stateless workers (the BullMQ workers, the WebSocket fan-out tier). Canary is used selectively for changes flagged as high-risk.

### 8.2 Blue/Green Implementation

The blue/green setup runs two identical environments behind an ALB (or CloudFront origin group, depending on deploy target):

```
                  ┌───────────────┐
                  │   CloudFront  │
                  │   / ALB       │
                  └───────┬───────┘
                          │
              ┌───────────┴───────────┐
              │      Listener         │
              │   weighted target     │
              │   group(s)            │
              └───────────┬───────────┘
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
        ▼                 ▼                 ▼
   ┌──────────┐      ┌──────────┐      ┌──────────┐
   │  BLUE    │      │  GREEN   │      │  CANARY  │
   │  fleet   │      │  fleet   │      │  fleet   │
   │  (100%)  │      │  (0%)    │      │  (off)   │
   │  v14.2.1 │      │  v14.3.0 │      │          │
   └──────────┘      └──────────┘      └──────────┘
```

Deploy sequence:

1. Build artefact and verify all tests green.
2. Deploy new version to GREEN fleet (currently 0% traffic).
3. Run smoke tests against GREEN directly via internal DNS (`green-internal.salisauto.com`).
4. Run a subset of E2E tests against GREEN.
5. Shift 100% traffic from BLUE to GREEN atomically by updating the ALB target group weights.
6. Monitor GREEN for ten minutes; if SLO regression, shift traffic back to BLUE.
7. After thirty minutes of stable GREEN operation, mark BLUE as the next deploy target.

Rollback in step 6 takes under sixty seconds — it is an ALB weight change, not a redeploy.

### 8.3 Canary Implementation

Canary deploys split a small percentage of traffic to the new version before promoting to full traffic. SalisAuto uses Flagger (a progressive delivery operator) when running on Kubernetes; on the Replit / Railway / Render targets, canary is implemented at the application level via a feature-flag-aware reverse proxy layer.

Canary stages, typically:

| Stage | Traffic to new version | Duration | Success criteria |
|---|---|---|---|
| 1 | 1% | 10 minutes | Error rate < 0.1%, p95 latency within 110% of baseline |
| 2 | 5% | 30 minutes | Error rate < 0.1%, p95 latency within 110% of baseline |
| 3 | 25% | 1 hour | Error rate < 0.1%, p95 latency within 110% of baseline |
| 4 | 50% | 2 hours | Error rate < 0.1%, p95 latency within 110% of baseline |
| 5 | 100% | n/a | Promoted to GA |

Each stage's success criteria are evaluated automatically against Prometheus metrics. Failure at any stage triggers an automatic rollback to 0% traffic on the canary fleet.

### 8.4 Rolling Deploys for Workers

The BullMQ workers, the WebSocket fan-out tier, and the cron-scheduled report-generation workers all run as stateless replicas behind a Kubernetes deployment (when running on EKS). The default deployment strategy is RollingUpdate with `maxSurge: 25%` and `maxUnavailable: 25%`:

```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 25%
    maxUnavailable: 25%
```

A four-replica deployment will run with five replicas during the deploy (one extra) and tolerate one replica unavailable.

### 8.5 Database Migrations and Zero-Downtime Deploys

Database migrations are the hardest part of zero-downtime deploys. SalisAuto's rule is: every migration must be backwards-compatible with the previous code version.

Patterns:

- **Adding a column.** Add as nullable. Backfill in batch. Make NOT NULL in a follow-up migration after all writers have been deployed.
- **Renaming a column.** Add the new column, deploy code that writes to both old and new, backfill, deploy code that reads from new, drop the old column in a follow-up migration.
- **Dropping a column.** Deploy code that no longer reads the column. Wait two release cycles. Then drop the column.
- **Adding an index.** Use `CREATE INDEX CONCURRENTLY` to avoid locking the table.
- **Dropping an index.** Use `DROP INDEX CONCURRENTLY`.
- **Adding a table.** Always safe.
- **Dropping a table.** Same pattern as dropping a column — deprecate writes first, drop after two release cycles.

A migration that cannot be made backwards-compatible (rare) requires a coordinated deploy with a brief maintenance window.

### 8.6 Feature Flags Decoupling

SalisAuto uses a lightweight feature-flag layer (PostgreSQL-backed, with in-process caching) that decouples deploy from release. A new feature is deployed disabled, then enabled by garage cohort (often starting with internal staff garages, then beta customers, then general availability). This pattern means most "deploys" do not change user-visible behaviour; they ship the code that the flag controls.

```typescript
// shared/feature-flags.ts
export async function isFeatureEnabled(
  flag: string,
  context: { garageId?: string; userId?: string }
): Promise<boolean> {
  // Check the cache first
  const cached = featureFlagCache.get(`${flag}:${context.garageId ?? 'any'}`);
  if (cached !== undefined) return cached;

  // Query the database
  const flagRow = await db.query.featureFlags.findFirst({
    where: eq(featureFlags.name, flag),
  });
  if (!flagRow) return false;

  // Evaluate cohort rules
  const enabled = evaluateCohort(flagRow, context);
  featureFlagCache.set(`${flag}:${context.garageId ?? 'any'}`, enabled, { ttl: 60_000 });
  return enabled;
}
```

## 9. Rollback Procedures

### 9.1 Rollback Decision Tree

```
            Sev-1 incident detected
                     │
                     ▼
       ┌─────────────────────────────┐
       │ Was a deploy in the last    │
       │ 30 minutes?                  │
       └─────────────────────────────┘
            yes │              │ no
                ▼              ▼
       ┌──────────────┐  ┌──────────────────┐
       │ ROLL BACK    │  │ Investigate root  │
       │ first        │  │ cause; deploy is  │
       │ (likely      │  │ unlikely to be    │
       │ culprit)     │  │ culprit          │
       └──────────────┘  └──────────────────┘
                │
                ▼
       ┌──────────────┐
       │ Shift ALB    │
       │ weights      │
       │ BLUE 100%    │
       │ GREEN 0%     │
       └──────────────┘
                │
                ▼
       ┌──────────────┐
       │ Verify       │
       │ recovery     │
       │ via SLO      │
       │ dashboard    │
       └──────────────┘
                │
                ▼
       ┌──────────────┐
       │ Open         │
       │ post-mortem  │
       │ ticket       │
       └──────────────┘
```

### 9.2 The Rollback Command

The on-call engineer initiates rollback via a single command:

```bash
salisauto-deploy rollback --env production --confirm
```

Under the hood, this:

1. Queries the deploy log for the previous-known-good deploy.
2. Updates the ALB target group weights to shift 100% traffic to the BLUE fleet (which is still running the previous version).
3. Annotates the Grafana dashboards with the rollback event.
4. Notifies `#deploys` in Slack.
5. Opens a post-mortem ticket in Linear with a template pre-filled.

### 9.3 Database Rollback

Database rollback is harder than code rollback. The principle is that we do not roll back schema; we roll forward with a corrective migration. If the most recent migration broke production, the on-call engineer:

1. Rolls back the application code (immediate).
2. Pages the DBRE on-call (within five minutes).
3. With the DBRE, drafts a corrective migration.
4. Applies the corrective migration in a coordinated change-window.

Drizzle's migration system does not natively support down-migrations; this is by design. Production schema changes are forward-only.

### 9.4 Rollback Drills

The team runs a rollback drill monthly against staging — a deliberately-broken deploy is shipped to staging, the on-call engineer is paged, and the rollback procedure is executed end-to-end. The drill validates the runbook, the tooling, and the on-call engineer's familiarity. Drill MTTR is targeted at under five minutes.

## 10. Secret Management — GitHub Actions, Doppler, AWS Secrets Manager

### 10.1 The Three Tiers

SalisAuto manages secrets across three tiers:

| Tier | Use Case | Tool | Rotation |
|---|---|---|---|
| CI secrets | Secrets needed by GitHub Actions (registry tokens, deploy credentials) | GitHub Actions Secrets | 90 days |
| Application config | Non-secret config plus shared secrets used across environments | Doppler | 90 days |
| Production credentials | Database passwords, third-party API keys, signing keys | AWS Secrets Manager | 30–90 days depending on sensitivity |

### 10.2 GitHub Actions Secrets

CI-only secrets are stored as repository or organisation secrets:

```yaml
- name: Push to registry
  env:
    REGISTRY_TOKEN: ${{ secrets.GHCR_TOKEN }}
  run: |
    echo "$REGISTRY_TOKEN" | docker login ghcr.io -u salisauto-ci --password-stdin
    docker push ghcr.io/salisauto/salisauto:${{ github.sha }}
```

Repository secrets are visible only to the repository's CI runs; organisation secrets are scoped to specific repositories. No secret is ever logged (GitHub Actions automatically redacts secret values from logs, but the team enforces this in code review as belt-and-braces).

### 10.3 Doppler

Doppler manages the configuration tree for each environment:

```
salisauto/
├── dev/
│   ├── DATABASE_URL=...
│   ├── SESSION_SECRET=...
│   ├── OPENAI_API_KEY=...
│   └── ...
├── staging/
│   └── ...
└── prod/
    └── ...
```

The application reads configuration at startup via the Doppler CLI or the Doppler SDK:

```bash
# Local dev
doppler run -- npm run dev

# Production container entrypoint
ENTRYPOINT ["doppler", "run", "--"]
CMD ["node", "dist/server/index.js"]
```

Doppler's audit log records every secret read; this becomes part of the audit trail for NCA-ECC and SAMA compliance.

### 10.4 AWS Secrets Manager

Production-only secrets (the actual production database password, the production Stripe secret key, the ZATCA signing certificate private key) live in AWS Secrets Manager. The application's IAM role permits reading specific secrets only; no human routinely reads these.

```typescript
// server/config/secrets.ts
import { SecretsManager } from '@aws-sdk/client-secrets-manager';

const secretsManager = new SecretsManager({ region: 'me-south-1' });

export async function getProductionSecret(name: string): Promise<string> {
  const result = await secretsManager.getSecretValue({ SecretId: name });
  return result.SecretString ?? '';
}
```

Secret rotation is automated:

- Database passwords rotate every 30 days, with the rotation Lambda updating the secret in Secrets Manager and the PostgreSQL user password atomically.
- API keys for third-party services rotate every 90 days via a manual procedure (the third-party service is contacted, a new key issued, the old key deactivated after the new key is verified live).
- The ZATCA signing certificate has a separate rotation cycle aligned with the certificate's validity period (typically one year).

### 10.5 Secret Bootstrap on Containers

The production container does not embed secrets in the image. At runtime, the container's IAM role (via EKS IRSA on Kubernetes, or the equivalent on the Replit / Railway / Render targets) grants access to Secrets Manager. The application reads the required secrets at startup, caches them in process memory, and refreshes on rotation events.

### 10.6 Local Development

Local development uses `.env` files that are committed to `.gitignore`. A `.env.example` is committed to the repository with the keys present but the values empty or pointing to safe defaults (e.g., a local Postgres URL). New engineers run `doppler login && doppler setup` to pull the dev environment's values.

## 11. Pipeline Observability and Metrics

### 11.1 Pipeline Metrics

The pipeline emits its own metrics to Prometheus via a CI exporter:

- `ci_pipeline_duration_seconds` — histogram, labelled by stage and outcome.
- `ci_pipeline_failure_total` — counter, labelled by stage.
- `ci_test_count` — gauge, labelled by suite (unit, integration, smoke, E2E).
- `ci_test_duration_seconds` — histogram, labelled by suite.

A Grafana dashboard surfaces:

- Pipeline duration (p50, p95) over time.
- Failure rate per stage.
- Slowest tests in the suite (used to drive test optimisation).
- Cache hit rate.

### 11.2 DORA Metrics Exporter

A dedicated exporter computes the DORA Four Keys from GitHub and PagerDuty data:

- Deployment frequency from GitHub deployment events.
- Lead time for changes from PR-merge-to-deploy timestamps.
- Change failure rate from PagerDuty incidents within 48 hours of a deploy.
- MTTR from PagerDuty incident open-to-close timestamps.

The exporter publishes these to Prometheus weekly; the engineering leadership reviews the trend monthly.

## 12. Pipeline-as-Code — The Workflow Files

The complete workflow files live in `.github/workflows/`:

- `ci.yml` — runs on every push and PR; lint, type-check, unit, integration, security scans.
- `build.yml` — runs on `main` push; builds Docker image, runs smoke tests, publishes artefact.
- `deploy-staging.yml` — runs on successful `build.yml` completion; deploys to staging.
- `deploy-production.yml` — runs on `workflow_dispatch` only; deploys to production with manual approval gate.
- `e2e-nightly.yml` — runs on schedule (02:00 KSA daily); runs full Playwright suite against staging.
- `load-test-weekly.yml` — runs on schedule (Friday 03:00 KSA); runs k6 load tests against staging.
- `dependency-update-weekly.yml` — runs on schedule (Monday 09:00 KSA); opens PRs for non-major dependency updates.

Each workflow is reviewed under CODEOWNERS by the DevOps team. Changes to workflows are themselves subject to the same review and test process.

## 13. Use Cases

### Use Case 1 — Tuesday Afternoon Feature Ship

A product engineer finishes a feature (B2B parts RFQ creation, behind a flag), opens a PR at 14:30 KSA Sunday. The PR pipeline runs: 11 minutes to green. Two reviewers approve by 16:00. PR is squash-merged. The `build.yml` workflow produces the Docker image by 16:08. The auto-deploy to staging completes by 16:12. Nightly Playwright passes overnight. Wednesday morning the engineer (with the engineering manager) triggers the production deploy via `workflow_dispatch`. Blue/Green deploy completes in eight minutes. The feature flag is enabled for internal staff garages on Wednesday afternoon, expanded to beta cohort on Friday, and to GA the following week.

### Use Case 2 — Hotfix at 22:00 KSA

The on-call engineer is paged at 22:14: payment failures spiking for tenants using Tabby. Investigation in five minutes reveals a regex in the Tabby webhook signature verification that does not match the new format Tabby rolled out earlier in the day. The engineer drafts a fix in ten minutes, opens a hotfix PR with the `hotfix-justification` annotation, the PR pipeline runs in eleven minutes (green), the engineer self-approves citing the no-second-reviewer-available clause, squash-merges, and the auto-deploy reaches staging in twelve minutes. The engineer runs an expedited smoke test against staging, then triggers the production deploy. Time from page to production fix: 51 minutes.

### Use Case 3 — Canary Deploy of a Pricing Change

The team is shipping a change to the parts pricing engine that affects every quote. The change has been tested extensively but has high blast radius if wrong. The team chooses canary deploy: stage 1 (1% traffic for 10 minutes), stage 2 (5% for 30 minutes), stage 3 (25% for 1 hour), stage 4 (50% for 2 hours), stage 5 (100%). Stage 1 surfaces a 0.3% error rate spike from a corner case in the parts-network lookup; canary auto-rolls back. The team debugs, ships the fix, restarts the canary. The next attempt promotes cleanly through all five stages.

### Use Case 4 — Database Migration in Two Phases

The team wants to denormalise `customer.preferred_language` from a join on `customer_settings` to a column on `customer` directly. Migration 1: add the column as nullable, deploy code that writes to both locations, backfill from `customer_settings` in batches (1,000 rows at a time, paused on replication lag). Migration 2 (two weeks later): make the column NOT NULL, deploy code that reads from the column only, drop the `customer_settings.preferred_language` column. Both migrations are zero-downtime; the gap between them is the deliberate safety margin.

### Use Case 5 — Compliance Audit Evidence

An NCA-ECC audit reviewer asks for evidence of change management. The audit team pulls the last quarter's `main` branch history, the corresponding PR records (every PR has the reviewers and the timestamp), the CI run history, the Cosign signature audit log, and the production deploy log (the GitHub deployment events). Every production change can be traced from the deployed artefact through the PR back to the commit and the author. The audit reviewer signs off ECC-IAM-3 (change management) on the spot.

## 14. Related Topics

- `00_theme_overview.md` — DORA / SPACE framework context.
- `02_observability_architecture.md` — Pipeline observability detail.
- `09_chaos_engineering.md` — Game days that validate the deploy and rollback procedures.
- `10_sre_oncall.md` — On-call rotation that owns the deploy process.
- `_TOPIC_FULL/24_testing_and_qa.md` — Test pyramid and frameworks.
- `_TOPIC_FULL/23_operations_runbooks.md` — Deployment guide and release-notes chronology.
- `_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/03_nca_ecc_cybersecurity_controls.md` — NCA-ECC change-management mapping.

## 15. Sources

- Humble, Farley. *Continuous Delivery.* Addison-Wesley, 2010.
- Forsgren, Humble, Kim. *Accelerate.* IT Revolution, 2018.
- Kim et al. *The DevOps Handbook.* IT Revolution, 2016 / 2nd ed. 2021.
- GitHub Actions documentation (2025).
- Cosign and Sigstore documentation (2025).
- AWS Secrets Manager documentation (2025).
- Doppler documentation (2025).
- Trivy scanner documentation (2025).
- Flagger progressive delivery documentation (2025).
- Internal: `_TOPIC_FULL/24_testing_and_qa.md`.

## 16. Audiences

- **DevOps engineers** — primary owners; this is the reference for the pipeline they maintain.
- **Product engineers** — workflow expectations and pipeline behaviour.
- **Security engineers** — gates and scanning detail.
- **Engineering leadership** — DORA metrics and pipeline metrics for performance management.
- **Compliance auditors** — change-management evidence.
- **Enterprise buyers' principal engineers** — technical-trust evidence.
