# Developer Experience (DX) — Internal Platform, Onboarding, and Local-to-Production Parity

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, engineering managers, senior product engineers, IT/SRE, new-hire engineers, hiring leads
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

Developer Experience (DX) is the discipline of making engineering productivity a first-class platform concern. At SalisAuto / SLIS-GMS, DX is owned by the platform team as an explicit product with internal customers (every product engineer), measured outcomes (time-to-first-PR, time-to-green-build, time-to-first-deploy), and a roadmap that competes for prioritisation alongside customer-facing work. This document specifies the internal developer platform (IDP) surface, the day-1 onboarding workflow that gets a new hire from laptop unboxing to merged PR in under 48 hours, the standardised development environment built on Devcontainers and GitHub Codespaces, and the local-to-production parity contract that prevents "works on my machine" from being a legitimate excuse. It is written for the platform engineer who will build and maintain the developer surface, and for the engineering manager who must defend the investment.

---

## Table of Contents

1. Why DX Is a Platform Product, Not a Side Project
2. The Internal Developer Platform (IDP) Surface
3. Day-1 Onboarding — From Laptop to Merged PR in 48 Hours
4. Development Environment Standardisation
5. Local-to-Production Parity
6. The Inner Loop and Build Performance
7. DX Metrics and the Quarterly Review
8. Anti-Patterns and Failure Modes
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why DX Is a Platform Product, Not a Side Project

The historical pattern at most startups is for DX to be a "side project" — something an engineer fixes when frustrated, then the fix decays as the codebase evolves and nobody owns the regression. The pattern at SalisAuto's previous engineering org was the same: every engineer maintained their own local Postgres, their own Node version manager, their own scripts to seed test data. The first day for a new engineer was four days. The first PR was a week. The first deploy was a month.

The reframing was deliberate: DX is a product owned by the platform team, with the same artefacts as any product — a roadmap, a backlog, user research (engineer surveys), KPIs (cycle time, build time, onboarding time), and a charter that names the platform team as the responsible group. The platform team's success is measured not by how many features it ships but by how productive the rest of engineering is.

The argument for this investment is leverage. SalisAuto has 14 product engineers; an hour saved per engineer per day across the team is 14 hours of capacity per day, 70 hours per week, the equivalent of a 1.5-engineer hire — for free. Conversely, an hour wasted per engineer per day on environment fights, slow builds, or undocumented internals is the same loss in reverse. The platform team's roadmap competes with customer-facing work on equal terms; the engineering manager's defence of the investment is that DX work has a higher ROI than most feature work at the current team scale.

The principles guiding the practice:

- **Golden paths, not mandates.** The platform offers an opinionated, well-supported way to do each thing — but engineers can deviate if the golden path does not fit their case. Deviation triggers a conversation about whether the path is wrong or the case is unusual.
- **Self-service over tickets.** A new engineer should be able to provision a development environment, request access to staging, and trigger a deployment without filing a ticket and waiting for a human.
- **Documentation is the product.** A platform feature with no documentation is not shipped.
- **Treat engineers as customers.** Run user research. Listen to complaints. Track NPS-style satisfaction. Prioritise pain.

## 2. The Internal Developer Platform (IDP) Surface

The IDP is the collected surface of self-service tools, golden paths, templates, and automations the platform team offers to product engineers. At SalisAuto, the IDP comprises:

### 2.1 The Service Catalogue (Backstage)

SalisAuto runs Backstage as the canonical service catalogue. Every service (API, frontend, scheduler, worker, ZATCA submission service, etc.) has a Backstage entry with:

- Owning team and on-call rotation.
- Tech stack tags (Node 22, Postgres 16, Redis 7, etc.).
- Repository link, CI/CD pipeline link, observability dashboards link.
- Runbooks, ADRs, and design docs.
- Dependencies (upstream and downstream services).
- API specs (OpenAPI surface).
- SLO targets.

A new engineer's first interaction with the platform is Backstage — it is the directory through which they discover what exists and who owns it.

### 2.2 Software Templates

Backstage's software templates allow an engineer to scaffold a new service or library with a single form submission. The templates produce:

- A new GitHub repository with the correct branch protection, CODEOWNERS, and labels.
- A boilerplate codebase wired into the SalisAuto framework (auth, logging, tracing, error handling).
- A CI/CD pipeline configuration.
- Observability dashboards (Datadog dashboard JSON committed to the repo).
- An on-call rotation entry in PagerDuty.
- An entry in Backstage's service catalogue.

The templates encode the platform's opinions: every new service starts compliant.

### 2.3 The Developer Portal

Beyond Backstage, the portal aggregates:

- **The platform handbook** — markdown docs covering "how we deploy," "how we observe," "how we secure," "how we test."
- **The runbook library** — every operational procedure documented and searchable.
- **The architecture decision records (ADRs)** — every architecturally significant decision recorded with context, options considered, and rationale.
- **The dependency graph** — a visualisation of which service calls which, what the SLOs are, and where the failure cascades flow.

### 2.4 The CLI

The `slis` CLI is the platform's command-line surface. A new engineer installs it on day 1 and uses it for everything:

```
slis init                       # Bootstrap a new laptop
slis env up                     # Start the local dev stack
slis env down                   # Tear it down
slis db seed                    # Seed test data
slis db reset                   # Drop and reseed
slis test unit                  # Run unit tests
slis test integration           # Run integration tests against the stack
slis lint                       # Run all linters and formatters
slis deploy staging             # Deploy current branch to staging
slis logs api --tail            # Stream API logs from the current dev stack
slis flag create my-feature     # Create a feature flag
slis on-call who                # Show the current on-call rotation
```

The CLI wraps Docker, kubectl, terraform, npm, and the platform's bespoke tooling behind a coherent verb/noun surface. It is versioned, has built-in `--help`, and is updated through `slis upgrade`.

### 2.5 The Platform Surface as a Whole

```
┌─────────────────────────────────────────────────────────────┐
│                  Engineer's Daily Surface                   │
├─────────────────────────────────────────────────────────────┤
│  Backstage         — directory, templates, ownership        │
│  Developer Portal  — handbook, runbooks, ADRs, deps         │
│  slis CLI          — every action wrapped in one tool       │
│  Devcontainer      — reproducible dev environment           │
│  Codespaces        — cloud dev environment for off-laptop   │
│  GitHub            — code, PRs, Actions                     │
│  PagerDuty         — on-call, incidents                     │
│  Datadog           — metrics, logs, traces                  │
└─────────────────────────────────────────────────────────────┘
```

The platform's job is to keep this surface coherent so that engineers do not have to learn a different tool for every task.

## 3. Day-1 Onboarding — From Laptop to Merged PR in 48 Hours

The day-1 onboarding workflow is the platform's most visible promise. The goal: a new hire receives their laptop on Monday morning and merges their first non-trivial PR by end of day Tuesday. This is the canary for the platform's health — if the platform cannot ship a 48-hour onboarding, it is broken.

### 3.1 The Pre-Day-1 Setup

Before the new hire's first day, IT and the platform team have prepared:

- A laptop, imaged with the standard macOS or Windows configuration, with management profiles installed.
- GitHub SSO access pre-provisioned (the offer letter triggers the IAM workflow).
- SSO access to Slack, Linear, PagerDuty, Datadog, Backstage, and the AWS console (read-only).
- A welcome packet in the new hire's email inbox with the day-1 quickstart link.

### 3.2 The Day-1 Quickstart

```
Day 1 — Morning (3 hours)
─────────────────────────
 1. Open the welcome email, click the quickstart link.
 2. Follow the bootstrap script (one curl command):
       curl -fsSL https://platform.salisauto.com/bootstrap | sh
    This installs:
       - Homebrew / scoop
       - Docker Desktop
       - Git, GitHub CLI
       - The slis CLI
       - Devcontainers CLI
       - VS Code with the required extensions
 3. Run `slis init` — interactive wizard:
       - Authenticates with GitHub
       - Clones the meta-repository
       - Configures the dev stack
 4. Run `slis env up` — starts the local stack
       - Postgres, Redis, Unleash, LocalStack (S3, SQS)
       - The API, the frontend dev server
       - Seeded data including test garages, jobs, invoices

Day 1 — Afternoon (4 hours)
─────────────────────────────
 5. Self-paced "first PR" tutorial:
       - Fix a real, small, labelled bug from the
         `good-first-issue` queue.
       - The tutorial guides the engineer through:
           * checkout
           * change
           * test
           * lint
           * commit (with conventional-commits format)
           * PR (with the standard template)
 6. Buddy 1:1 — walk through the codebase with a
    senior engineer for 30 minutes.
 7. End-of-day: PR opened, CI green, awaiting review.

Day 2 — Morning (4 hours)
──────────────────────────
 8. Review feedback addressed, PR approved, merged.
 9. The platform automatically deploys to staging.
10. The new engineer verifies the fix in staging.
11. Begin the second task — a slightly larger feature.

Day 2 — Afternoon
──────────────────
12. Continued feature work.
13. Onboarding retro: what was painful?
    The platform team captures the friction.
```

The exit criterion: at end of day 2, a merged PR is in production. The platform team treats every onboarding miss as a P2 incident — a postmortem captures what broke and adds the fix to the platform backlog.

### 3.3 The Buddy System

Every new engineer is paired with a buddy from the same team. The buddy is responsible for:

- The day-1 codebase walkthrough.
- Being the first answerer of "stupid questions" so the engineer feels safe asking.
- Reviewing the first three PRs with extra attention to coaching, not just correctness.
- A 30-day check-in.

The buddy receives lightweight recognition (a Slack shoutout, a small budget). The role rotates.

### 3.4 The Onboarding Checklist

The platform-side onboarding checklist tracks 40 items across IT, security, payroll, engineering access, and culture. The checklist is a Linear template; each item has an owner and an SLA. The new engineer can see their progress in real time.

## 4. Development Environment Standardisation

### 4.1 The "Works on My Machine" Problem

In the legacy environment, every engineer had a subtly different setup. Engineer A's Postgres was version 14; engineer B's was 16. Engineer C had a custom hosts file overriding the API domain. Engineer D had an old Node version pinned because they had not upgraded. Bugs reproduced on some laptops and not others. The team lost hours per week to environmental drift.

The Devcontainer migration was the platform team's most disruptive change in 2025 and the highest ROI.

### 4.2 The Devcontainer Definition

Every repository ships a `.devcontainer/devcontainer.json`:

```json
{
  "name": "slis-api",
  "image": "ghcr.io/salisauto/devcontainer-node22:2026.1",
  "features": {
    "ghcr.io/devcontainers/features/docker-in-docker:2": {},
    "ghcr.io/devcontainers/features/github-cli:1": {},
    "ghcr.io/devcontainers/features/aws-cli:1": {}
  },
  "postCreateCommand": "slis env bootstrap",
  "postStartCommand": "slis env health",
  "customizations": {
    "vscode": {
      "extensions": [
        "dbaeumer.vscode-eslint",
        "esbenp.prettier-vscode",
        "ms-azuretools.vscode-docker",
        "ms-azuretools.vscode-containers",
        "GitHub.copilot",
        "salisauto.slis-vscode"
      ],
      "settings": {
        "editor.formatOnSave": true,
        "editor.codeActionsOnSave": {
          "source.fixAll.eslint": "explicit"
        }
      }
    }
  },
  "forwardPorts": [3000, 3001, 5432, 6379, 4318],
  "remoteUser": "node"
}
```

The container image is built and published by the platform team. It pins exact versions of Node, npm, the SalisAuto framework, the build tooling, and the developer tools. The image is rebuilt monthly with security patches.

### 4.3 The Reproducibility Contract

The contract: any engineer who clones any SalisAuto repository, opens it in VS Code with the Devcontainers extension, and clicks "Reopen in Container" gets a working development environment within 5 minutes — no manual setup, no per-machine configuration, no version mismatches. The platform team's job is to keep this true.

When the contract is broken — a Devcontainer fails to build, a tool inside it is missing, a port forward does not work — the affected engineer files a P2 issue against the platform team and the on-call platform engineer responds within 4 business hours.

### 4.4 GitHub Codespaces as Escape Hatch

Some engineers prefer (or need) cloud development:

- The engineer is on a low-powered laptop and the containerised stack is RAM-heavy.
- The engineer is travelling on a poor laptop or borrowed machine.
- The engineer is debugging a problem reproducible only on a Linux kernel feature their Mac lacks.

The same Devcontainer definition powers GitHub Codespaces. An engineer opens the repository in Codespaces and gets an identical environment in the cloud, accessed through a browser-based VS Code or a local VS Code attached over SSH.

Codespaces is opt-in (it costs ~$15/user/month at the team's usage profile) but the platform team funds it for any engineer who requests it.

### 4.5 The "No Local Stack" Boundary

The local stack reproduces the application, but it does not reproduce some integrations:

- The real Stripe is replaced with `stripe-mock`.
- The real ZATCA portal is replaced with a stub server that returns canned responses.
- The real Twilio is replaced with a logger.
- The real OpenAI is replaced with a deterministic mock.

The boundary is documented: "the local stack is not the staging environment." Engineers who need to test against the real third party use staging — the platform provides one-command staging deploys.

## 5. Local-to-Production Parity

### 5.1 The Twelve-Factor Parity Principle

The platform follows the twelve-factor principle "dev/prod parity" — the gap between development and production should be as small as possible, in time (deploys are frequent), personnel (the engineer who wrote it deploys it), and tools (same languages, libraries, services).

### 5.2 The Parity Matrix

| Dimension | Local | Staging | Production | Parity? |
|---|---|---|---|---|
| Node version | 22.x | 22.x | 22.x | yes |
| Postgres version | 16.x | 16.x | 16.x | yes |
| Redis version | 7.x | 7.x | 7.x | yes |
| Container image | dev image | release image | release image | partial |
| Stripe | mock | sandbox | live | broken (necessary) |
| ZATCA | stub | sandbox | live | broken (necessary) |
| OpenAI | mock | live (test key) | live (prod key) | broken (necessary) |
| Auth | local IDP | Auth0 dev tenant | Auth0 prod tenant | partial |
| Datadog | logs to stdout | Datadog (separate env) | Datadog | partial |
| Kubernetes | docker compose | EKS | EKS | broken |

The parity that matters most — runtime versions, framework versions, database engine — is enforced strictly. The parity that cannot be sensibly enforced (no engineer should run a real Stripe charge from their laptop) is documented as a known gap with a mitigation (mocks behave like the real thing; integration tests against staging catch what mocks miss).

### 5.3 The Kubernetes Parity Gap

The most painful gap: local development uses Docker Compose, but production runs on Kubernetes (EKS). A bug in the Kubernetes deployment manifest cannot be caught locally.

The platform mitigates with:

- A staging-clone environment (`scratch.salisauto.com`) that any engineer can deploy any branch to in 90 seconds with `slis deploy scratch <branch>`. The scratch environment is a full Kubernetes deploy with the same Helm charts as production.
- A `kind`-based Kubernetes-in-Docker option for engineers who need to debug Kubernetes-specific behaviour locally. `slis env up --k8s` swaps the Compose stack for a `kind` cluster.

Neither fully closes the gap, but the combination has reduced production-only bugs from 8 per month (2024 baseline) to 1.5 per month (Q1 2026).

### 5.4 Database Parity and Seed Data

The local Postgres uses the same schema, the same migrations, and a representative seed dataset. The seed dataset is a curated subset of anonymised production data (~200 garages, ~5000 jobs, ~10000 invoices) generated by a `slis db generate-seed` command that the platform team runs against the production replica monthly.

The seed dataset includes the gnarly cases that production has but staging-without-seed lacks:

- Arabic-language strings with right-to-left rendering edge cases.
- ZATCA Phase 2 invoices with all the regulatory fields populated.
- Multi-branch garages with cross-branch transfers.
- Customers with edge-case names (one word, four words, hyphenated, with apostrophes).
- Vehicles with non-Latin VINs (historical data).

## 6. The Inner Loop and Build Performance

### 6.1 The Inner Loop Defined

The "inner loop" is the cycle an engineer executes dozens of times per day: edit code, save, see the result. The faster the inner loop, the more productive the engineer. A 1-second inner loop is delightful; a 30-second inner loop is enraging.

The SalisAuto inner-loop targets:

| Action | Target | Current (Q1 2026) |
|---|---|---|
| Hot reload (frontend) | <1s | 0.6s |
| Hot reload (API) | <2s | 1.4s |
| Unit test (single file) | <2s | 1.1s |
| Unit test (full suite) | <90s | 78s |
| Linter | <10s | 6s |
| Type check (full) | <30s | 22s |
| CI pipeline (PR) | <8min | 6.5min |

### 6.2 Investment Pattern

The platform team commits to keeping the inner loop within target. When a metric trends above target, the team treats it as a regression — the engineer or change that introduced it is asked to mitigate, and if the regression is structural, the platform team takes on the work to bring it back into range.

Investments that have paid off:

- **esbuild for the frontend dev server.** Replaced Webpack; reduced hot-reload from 8s to 0.6s.
- **Vitest replacing Jest.** Reduced full unit suite from 4 minutes to 78 seconds.
- **TypeScript project references.** Reduced incremental typecheck from 18s to 4s.
- **Turborepo for the monorepo.** Cached build outputs cut CI time by 50% on no-change branches.

### 6.3 Build Performance Budget

Each repository has a "build performance budget" — a tracked metric in CI. If a PR raises CI time by more than 30 seconds, the bot comments asking for justification. The budget prevents slow drift.

## 7. DX Metrics and the Quarterly Review

### 7.1 Headline Metrics

The platform team tracks and publishes quarterly:

- **Onboarding time-to-first-PR.** Median hours from laptop receipt to merged PR.
- **Time-to-first-deploy.** Median hours from laptop receipt to a personal deploy to staging.
- **Cycle time.** Median hours from first commit on a branch to merge to main.
- **Build time.** Median CI pipeline duration on PR builds.
- **DX NPS.** Quarterly engineer survey: "how likely are you to recommend the SalisAuto developer environment to a friend joining a similar company?" 0-10 scale.
- **Pain ticket count.** Number of "platform pain" issues filed.

### 7.2 The DX Survey

Quarterly, every engineer answers a 12-question survey covering: environment reliability, build speed, documentation quality, deploy ease, observability sufficiency, on-call burden. The survey takes 5 minutes; participation is tracked at the team level (not individual).

The survey results are reviewed by the platform team in a public retrospective. Themes are turned into roadmap items. Improvements are celebrated.

### 7.3 The Quarterly Review

Each quarter, the head of engineering and the platform team review the metrics together and agree the next quarter's investments. The review is a 90-minute session covering:

- Trends in the headline metrics (regression, improvement, plateau).
- Top 5 pain themes from the survey.
- Top 5 wins delivered in the past quarter.
- The proposed roadmap for the next quarter.
- The capacity allocation (the platform team's split between feature work, paying down platform debt, and reactive support).

## 8. Anti-Patterns and Failure Modes

### 8.1 "Platform Team as Ticket Queue"

The platform team starts as helpful problem-solvers, accepts every ticket, and becomes a Tier-2 helpdesk. The team's roadmap evaporates; engineers route around them by building parallel platforms.

The mitigation: a strict ratio of reactive vs proactive work (target 30/70). Tickets above the budget are deferred or refused with a documented "build the self-service for this" plan.

### 8.2 "Golden Path That Doesn't Reach the Customer's Problem"

The platform builds a beautiful service template — but every team that adopts it ends up with a ten-line patch they have to maintain because the template does not cover their case.

The mitigation: the template is owned with the same product rigour as a customer feature — user research with the consuming teams, iteration, and an explicit deprecation policy for things the template should not support.

### 8.3 "Documentation Decay"

The docs that ship a quarterly platform release are immaculate. Six months later, every page is stale. New engineers do not trust the docs.

The mitigation: docs are tested. The "first-PR tutorial" runs in CI weekly against the live platform — if it breaks, the docs are out of date and the platform team is paged.

### 8.4 "Hidden Platform Tax"

Every "improvement" adds a step. Now every engineer must add a feature flag declaration, a Backstage entry, a dashboard, a runbook entry. The on-ramp grows; the team grumbles.

The mitigation: the software template generates all the boilerplate by default. Adding a new step requires deleting an old one. The platform's surface is itself budgeted.

## 9. Use Cases

### Use Case 1 — Onboarding Two Engineers in One Week

In late Q1 2026, SalisAuto hired two product engineers starting the same Monday. The platform team's 48-hour onboarding ran for both in parallel. Engineer A merged her first PR (a fix to the Arabic number formatting in the invoice PDF) at 16:32 on Tuesday. Engineer B merged his first PR (a copy correction in the customer notification email) at 11:15 on Tuesday. The engineering manager declared the milestone in the all-hands; the platform team's onboarding metric was upheld and a small celebration followed. The 30-day NPS from both new hires was 9/10.

### Use Case 2 — The Devcontainer That Wouldn't Build

A platform engineer pushed a Devcontainer image update that pulled in a broken upstream dependency. The next morning, six engineers reported that `slis env up` was failing. The on-call platform engineer rolled back the image tag within 90 minutes, the affected engineers were unblocked, and the postmortem produced two action items: a smoke-test CI job that builds the Devcontainer image on every change, and a staged rollout of image tags through a "canary engineers" cohort before broader propagation.

### Use Case 3 — Slow Build Regression Caught Early

A PR added a new dependency that doubled the bundle analyser step in CI. The build-budget bot commented automatically on the PR: "this change adds 47 seconds to CI; budget impact: +47s above 30s threshold; please justify or mitigate." The engineer investigated, found the dependency was inadvertently importing the entire library when only one function was needed, fixed the import, and the build time dropped to baseline. Total regression caught: 47 seconds across every CI run for every PR for every engineer for the rest of the codebase's lifetime.

### Use Case 4 — Codespaces Save the Travel Sprint

The head of engineering travelled to a customer site in Riyadh with only an iPad for the trip. A P1 customer bug came in. The engineer opened the repository in a Codespace from the iPad's browser, reproduced the bug, wrote the fix, ran the tests, and merged the PR — all from a Bluetooth keyboard on a hotel desk. The Codespace investment paid for itself in one incident.

## 10. Related Topics

- `01_feature_flags_progressive_delivery.md` (theme 03) — Flags as a DX surface.
- `07_code_review_culture.md` (this theme) — The review experience is a DX axis.
- `09_test_pyramid_strategy.md` (this theme) — Test feedback speed is a DX axis.
- `_TOPIC_FULL/04_platform_architecture.md` — The architecture the platform serves.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering as DX consumer.

## 11. Sources

- Abi Noda et al. "DevEx: What Actually Drives Productivity." ACM Queue, 2023.
- Nicole Forsgren et al. *Accelerate: The Science of Lean Software and DevOps.* IT Revolution Press, 2018.
- Camille Fournier. *Platform Engineering.* O'Reilly, 2024.
- Spotify Engineering. *Backstage — The Internal Developer Portal Story.* Open-source documentation, 2025.
- Charity Majors. "Engineering teams are people too." Honeycomb blog, 2022.
- GitHub. *GitHub Codespaces Documentation.* 2025.
- Microsoft. *Development Containers Specification.* containers.dev, 2025.
- Twelve-Factor App methodology, factor X (dev/prod parity).
- Will Larson. *An Elegant Puzzle: Systems of Engineering Management.* Stripe Press, 2019.
- Internal: SalisAuto platform team quarterly reviews and onboarding retros.

## 12. Audiences

- **Platform engineers** — primary builders of the IDP surface.
- **Engineering managers** — defenders of the DX investment.
- **Senior product engineers** — primary consumers and contributors to golden paths.
- **New-hire engineers** — first customers of the onboarding workflow.
- **IT** — owners of the laptop provisioning and SSO surface.
- **Hiring leads** — users of the DX story in candidate conversations.
- **Finance** — auditors of the platform investment ROI.
