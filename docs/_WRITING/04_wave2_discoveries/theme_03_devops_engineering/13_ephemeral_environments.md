# Ephemeral Environments — Per-PR Preview, On-Demand Staging, and Cost Discipline at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, SRE, application engineers, QA, product managers, designers, engineering managers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/22_release_engineering.md`, `_TOPIC_FULL/04_platform_architecture.md`

---

## Executive Summary

Static, shared, long-lived test environments are a bottleneck. They are scheduled, contended, drift from production, and become the place where bugs hide and merge conflicts manifest. Ephemeral environments — full-stack instances of the SLIS-GMS platform brought up per pull request, used for a few hours, and torn down — replace the shared staging coordination overhead with a per-change isolation guarantee. Reviewers click a link in the PR and see the running change against a realistic data set. QA runs against a stable target without contending with other teams. Designers preview behaviour before merge. This document specifies the platform that provisions ephemeral environments, the data-seeding strategy that makes them representative without exposing production data, the cost controls that keep the bill from running away, and the operational discipline that prevents the system from becoming the new pre-production bottleneck.

---

## Table of Contents

1. Why Static Staging Is a Bottleneck
2. The Per-PR Preview Environment Model
3. Provisioning Architecture and Tooling
4. Data Seeding — Synthesised, Snapshotted, Anonymised
5. Cost Control and Resource Governance
6. Developer Experience and the Preview Link
7. On-Demand Long-Lived Environments
8. Operational Discipline and Anti-Patterns
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Static Staging Is a Bottleneck

For most of the platform's history, the team had three environments: development (each engineer's laptop), staging (a single shared cluster), and production. The shared staging environment was meant to be the integration point — a place where in-flight changes from multiple engineers could be validated together before promotion.

The staging environment failed at this job in predictable ways:

- **Contention.** Two engineers deploying competing changes to staging at the same time produced unclear results. Whose change broke the integration test? Whose deployment is currently up?
- **Drift.** Staging diverged from production over time. Configuration changes were made in staging to support a particular debug session, never reverted, and persisted. The environment became its own special snowflake.
- **Stale data.** Staging's database was loaded from a production snapshot months ago. The state did not represent today's production.
- **Booking overhead.** Engineers asked in chat, "is staging free?" The booking process — Slack threads, calendars, ad-hoc claims — consumed time without producing outcomes.
- **The fix-on-staging anti-pattern.** A bug found in staging was fixed in staging directly, then the fix had to be back-ported to the main branch. Sometimes it was; sometimes it was not.

Each failure pushes a real cost into the team. The staging environment becomes the place where the team's velocity is throttled and where the trust that "if staging is green, production will be green" gradually erodes.

The team's response: replace shared staging with per-PR ephemeral environments. Every pull request gets its own full-stack environment, brought up automatically on PR open, refreshed on each push, and torn down when the PR closes. The shared staging becomes a long-lived environment retained only for cross-team integration tests and tied to the main branch.

## 2. The Per-PR Preview Environment Model

### 2.1 The Properties

A per-PR ephemeral environment, as the team defines it:

- **Full-stack.** API, frontend, workers, databases, caches, message queues. Not just a single service.
- **Isolated.** No cross-talk with other PRs' environments or with the main staging.
- **Reproducible.** The environment for PR #1234 is reproducible — closing it and re-opening from the same commit produces the same environment.
- **Realistic.** Seeded with a representative data set that matches production's shape.
- **Externally accessible.** Each environment has a URL the team can share with stakeholders.
- **Short-lived.** Brought up in minutes, torn down within hours of PR close.

### 2.2 The Lifecycle

```
PR opened
  -> CI triggered
  -> Image built and pushed
  -> Ephemeral env provisioned (5-8 min)
  -> Preview URL posted as PR comment
  -> Reviewers click link, see running change
  -> Each push to PR rolls the env to new image (90s)
  -> PR merged or closed
  -> Env decommissioned (5 min)
```

The total developer-perceived overhead per PR is the 5-8 minutes from open to URL. The team's measurement: from a developer's perspective, this is shorter than the historical "is staging free?" Slack thread.

### 2.3 What the Preview Environment Is Not

The preview environment is not a load-test environment. It runs on smaller infrastructure (typically 1-2 worker pods, a single database replica). It is not production.

The preview environment is also not a compliance test environment. ZATCA-relevant flows are mocked; the environment does not produce real e-invoices. Engineers testing compliance-relevant behaviour use a dedicated long-lived integration environment.

The discipline matters. Engineers must know what the preview environment guarantees and what it does not, lest they conclude from a passing preview test that the production-equivalent behaviour will work.

## 3. Provisioning Architecture and Tooling

### 3.1 The Architectural Choice — Kubernetes Namespaces

The team's preview environments run as namespaces inside a dedicated EKS cluster (the "previews" cluster). Each namespace contains the full SLIS-GMS stack as Helm releases, with namespace-scoped DNS and ingress.

The architectural alternatives the team considered and rejected:

- **Separate clusters per PR.** Too slow (10+ minutes to provision a cluster) and too expensive (each cluster carries control-plane and add-on overhead). Used by some companies for stronger isolation; SalisAuto's threat model does not require it.
- **Local docker-compose stacks.** Cannot be shared with reviewers. No realistic externally accessible URL. Useful for individual developer iteration but does not serve the preview-environment use case.
- **Cloud-provider PaaS preview environments.** Vercel, Netlify, AWS Amplify offer preview environments for the frontend; they do not support full backend stacks. The team uses Vercel previews for the marketing site, not for SLIS-GMS.

### 3.2 The Provisioning Pipeline

The pipeline that brings up a preview environment:

```
on: pull_request
jobs:
  preview:
    runs-on: ubuntu-latest
    steps:
    - checkout
    - build-and-push-image (tags: pr-${{ pr.number }}-${{ sha }})
    - provision-namespace
    - helm-upgrade-install slis-gms ./chart \
        --namespace pr-${{ pr.number }} \
        --create-namespace \
        --values ./chart/preview.values.yaml \
        --set image.tag=pr-${{ pr.number }}-${{ sha }} \
        --set ingress.host=pr-${{ pr.number }}.preview.slis-gms.com \
        --wait
    - seed-data --target pr-${{ pr.number }}
    - smoke-test --target https://pr-${{ pr.number }}.preview.slis-gms.com
    - post-pr-comment --url https://pr-${{ pr.number }}.preview.slis-gms.com
```

Each step is idempotent. A push to the same PR reuses the namespace, replaces the image, re-seeds the data, and re-smokes. The full re-roll takes about 90 seconds because the namespace already exists.

### 3.3 Networking and Ingress

The previews cluster has a wildcard DNS entry (`*.preview.slis-gms.com`) routed to the cluster's ingress controller. The ingress controller routes requests to the appropriate namespace based on the hostname.

TLS is provided by a wildcard certificate issued via Let's Encrypt and managed by cert-manager. The certificate is rotated automatically; the preview hostnames inherit the valid certificate.

Authentication: preview environments are not publicly accessible. The ingress controller enforces an OAuth proxy (oauth2-proxy) that requires SalisAuto Google Workspace authentication. The PR link is shareable, but only to authenticated team members and approved stakeholders.

### 3.4 The Reusable Database

The team's database strategy for previews: a shared RDS Aurora cluster with per-environment database (schema) isolation. Provisioning a new database is a `CREATE DATABASE` rather than a new RDS instance. Provisioning is fast (seconds, not minutes) and the cost is much lower than per-PR dedicated instances.

The trade-off: a noisy-neighbour PR can affect other previews' database performance. The team mitigates with per-database resource limits and with a separate "noisy preview" Aurora instance for environments that need heavier load.

## 4. Data Seeding — Synthesised, Snapshotted, Anonymised

### 4.1 The Three Strategies

A preview environment without data is useless — the reviewer cannot click around an empty application. The team has three data-seeding strategies, used in combination:

- **Synthesised data.** Generated from a faker library against a known schema. Covers basic CRUD and listing scenarios.
- **Snapshotted data.** A scrubbed snapshot of production, cleaned of PII and customer-specific identifiers. Covers complex relationships and edge cases.
- **Scenario fixtures.** Hand-crafted data sets that exercise specific workflows (e.g. "a garage with three open service orders, two pending parts arrivals, one ready for invoicing").

The seeding script consumes a combination of all three; the resulting environment has thousands of synthesised records, hundreds of scrubbed-snapshot records, and a handful of scenario fixtures.

### 4.2 The Scrubbing Pipeline

The production snapshot is scrubbed nightly by a dedicated pipeline:

```
- Read production snapshot
- Apply scrubbing rules:
  - PII fields (national ID, phone, email) -> faker-generated values
  - Customer business names -> "Test Garage N"
  - Financial values -> scaled and rounded
  - VAT registration numbers -> regenerated to pass format validation
  - Vehicle plate numbers -> regenerated
- Write scrubbed snapshot to the previews data bucket
- Reference scrubbed snapshot in the seeding script
```

The scrubbing pipeline is itself audited — the rules are in Git, the scrubbing is validated by sample comparison, and the scrubbed snapshot is verified to contain no production identifiers before publication.

### 4.3 The "Realistic Data" Discipline

A common failure mode of synthesised data: the data does not represent production's distribution. The synthesised garage has 5 service orders; production garages have anywhere from 0 to 500. A change that performs well on synthesised data degrades unacceptably on production data.

The team's countermeasure: the seeding script targets distributions, not counts. Garages are sampled from a distribution that matches production's tail. The result is a few "large" garages in every preview environment, ensuring the change is exercised against a realistic distribution.

### 4.4 The Privacy Floor

The scrubbed-snapshot path has a fail-safe: the scrubbing pipeline runs a validation step that searches the output for production-identifying patterns (real PII regex, customer-name dictionary, etc.). Any hit aborts publication. The previews environment is verified to contain only synthesised or scrubbed data; production identifiers are technically excluded, not just trusted to have been removed.

The PDPL implications are explicit: preview environments are not "processing personal data" in the regulatory sense because the data is scrubbed. The validation is the team's evidence that the assertion is true.

## 5. Cost Control and Resource Governance

### 5.1 The Cost Profile

Without controls, ephemeral environments are a cost amplifier. A team with 30 active engineers, each opening 1-2 PRs per day, could easily run 60 simultaneous environments. Each environment, at production-equivalent sizing, would cost $5-10/day; the bill compounds quickly.

The team's measured cost (Q1 2026):

- Average concurrent preview environments: 22.
- Cost per environment: $1.20/day.
- Total monthly previews bill: $790.

The cost is held down by aggressive right-sizing and aggressive teardown, both detailed below.

### 5.2 Right-Sizing

Preview environments do not need production sizing. The team's preview values:

- API: 1 pod, 250m CPU, 512Mi memory.
- Workers: 1 pod, 500m CPU, 1Gi memory.
- Database: shared Aurora cluster, isolated schema, no dedicated read replica.
- Cache: small Redis (1 node, 0.5GB memory) shared across all previews via key prefix.
- Object storage: dedicated S3 prefix, lifecycle policy deletes after 7 days.

The right-sizing is encoded in `preview.values.yaml`. Production sizing is in `production.values.yaml`. The Helm chart is the same; the values differ.

### 5.3 Aggressive Teardown

The teardown rules:

- **PR closed or merged:** teardown triggered within 5 minutes.
- **PR with no activity for 48 hours:** automated teardown; the next push re-provisions.
- **PR with no activity for 7 days:** environment is fully removed; the next push starts fresh.
- **Hard cap:** any environment running for more than 14 days continuously is force-decommissioned, regardless of activity.

The hard cap addresses the "long-running feature branch" anti-pattern. Engineers who need a long-lived environment use a separate on-demand long-lived environment (next section) rather than abusing the PR preview path.

### 5.4 The Cost Dashboard

A real-time dashboard shows:

- Current concurrent preview environments.
- Cost-to-date this month.
- Trend (rolling 30-day average).
- Top consumers (which PRs are running the largest environments).

The dashboard is visible in the engineering channel. The team's culture: cost visibility is a feature, not a surveillance. Engineers self-correct when they see their abandoned preview at the top of the consumers list.

### 5.5 The Budget Alert

A monthly budget ($1,500) is set for the previews account. At 80% consumption, an alert fires to the platform team. At 100%, the team's posture is to investigate before approving an override. The team has not hit 80% in 2026 to date; the budget discipline plus right-sizing keeps costs comfortably under target.

## 6. Developer Experience and the Preview Link

### 6.1 The PR Comment

When the preview environment is ready, a bot posts a comment to the PR:

```
🔗 Preview environment ready
   URL: https://pr-1234.preview.slis-gms.com
   Login: SalisAuto SSO required
   Seeded data: garage "Test Garage 7" has 3 open orders
   Cost: $0.08 so far
   Expires: 48h after last push
```

The comment is the developer's primary interface to the preview. The URL is one click. The expiry is visible. The cost is small but present, reminding engineers that the environment is not free.

### 6.2 The Stakeholder Workflow

A common workflow: a product manager wants to see a feature before approving the design. The PR description includes a screenshot; the PM clicks the preview URL, logs in, exercises the feature, comments on the PR. The PM is not asking the engineer to "share your screen on Zoom" or "build something on staging to show me."

The team measured the time-saved-per-PR via stakeholder review: median 35 minutes per PR involving cross-functional review. With ~40 such PRs per week, the saved cycle time is 23 hours per week.

### 6.3 The Designer Workflow

Designers review the preview environment for visual fidelity to the spec. The preview URL is a stable artifact during the design-review cycle. Designers do not need a local dev environment to inspect the feature; the preview is the inspection target.

The team's design-engineering interaction quality improved measurably after preview environments shipped. Friction in the loop decreased; the number of design-review cycles per feature dropped.

### 6.4 The QA Workflow

QA runs an exploratory pass against each PR preview before approval. The preview is the QA target; QA's findings go directly back to the PR as comments. This is a significant change from the prior model (QA against staging, after merge), which compressed the find-fix loop from days to hours.

## 7. On-Demand Long-Lived Environments

### 7.1 The Use Case

Per-PR previews cover most cases. But some scenarios need a longer-lived environment:

- A feature spanning multiple PRs that must be evaluated as an integrated whole.
- A demo environment for a sales conversation, retained for weeks.
- A debugging environment for a production-mirror investigation.
- A partner-integration environment held while the partner runs their own tests.

For these, the team provides on-demand long-lived environments, requested via a `make environment` CLI.

### 7.2 The On-Demand Provisioning

```
make environment NAME=q2-demo PURPOSE=sales-demo TTL=14d
```

The CLI provisions a namespace like a PR preview, but with a longer TTL, the option to pin a specific branch (or main), and an explicit owner. The environment is registered in a "long-lived environments" tracker.

The tracker enforces the same hygiene as the per-PR environments — TTL extension requires re-justification, abandoned environments are reclaimed, the cost is attributed to the owning team.

### 7.3 The Cost Difference

Long-lived environments are sized larger (closer to production) and live longer (weeks rather than hours). The cost per environment is higher; the team aggregates a budget per requesting team and surfaces consumption in the weekly platform report.

### 7.4 The Promotion Path

A long-lived environment can be promoted to a permanent shared environment if the use case warrants. The promotion adds the environment to the team's Terraform-managed inventory and shifts its operation from the on-demand pool to the SRE-owned permanent fleet. The promotion is a deliberate decision and is rare; most long-lived environments expire naturally.

## 8. Operational Discipline and Anti-Patterns

### 8.1 The Anti-Patterns

- **The PR that never closes.** A feature branch sits open for weeks; the preview environment is rebuilt repeatedly, accumulating cost. The team's countermeasure: the hard cap forces teardown; the PR is escalated as stale.
- **The "let's just deploy from this preview to production" temptation.** A preview environment is a tested-feeling artifact; the temptation to skip merge and deploy directly is real. The team's countermeasure: production deploys are gated to the main branch's signed image only. Preview images cannot deploy to production.
- **The "preview works, production breaks" mismatch.** A change passes preview testing but breaks in production. The cause is usually that the preview's data, traffic, or configuration did not match production. The team's countermeasure: the preview values are reviewed quarterly against production; the gap is documented; the high-risk gaps drive the integration-environment use case.
- **The unbounded data growth.** The shared Aurora cluster grows because preview databases are not cleaned. The team's countermeasure: a nightly reclaim job drops databases older than 7 days.
- **The shared-namespace mistake.** Engineers occasionally name their previews with hard-coded values that collide. The team's countermeasure: namespace names are generated, not configurable; the engineer cannot choose.

### 8.2 The Maturity Curve

- **Stage 0:** Shared staging, manual booking.
- **Stage 1:** Per-PR previews exist but are unreliable; engineers don't trust them.
- **Stage 2:** Per-PR previews are reliable; the data is realistic; stakeholders use them.
- **Stage 3:** The preview environment is the team's primary review surface. Staging is mostly retired.
- **Stage 4:** On-demand long-lived environments are routine; the cost discipline is in place.
- **Stage 5:** The preview environment is the baseline for cross-functional review (design, QA, product, sales).

SalisAuto is at Stage 4 with Stage 5 practices in design and QA.

### 8.3 The Architecture Visualisation

```
                  GitHub PR
                      |
                      v
                  CI build
                      |
                      v
              Image registry
                      |
              Helm install
              into namespace
                      |
                      v
              previews EKS cluster
              +-----------------+
              | ns: pr-1234     |  <-- API, workers, web
              | ns: pr-1235     |
              | ns: pr-1236     |
              +-----------------+
                      |
                      v
              Aurora (per-PR DB)
              Redis (key prefix)
              S3 (per-PR prefix)
                      |
                      v
              ingress -> OAuth -> internet
                      |
                      v
              https://pr-NNNN.preview.slis-gms.com
```

## 9. Use Cases

### Use Case 1 — The Designer-Engineer Loop

A frontend redesign in Q4 2025: the designer iterated with the engineer over a single PR, opening the preview URL on each push to verify the visual against the Figma spec. Across 14 pushes, the designer left 22 comments on the PR, each tied to a specific URL state. The total elapsed time from first push to merge was 3 days; the prior comparable redesign (using staging-based review) had taken 11 days. The PM's review at the end of the cycle took 20 minutes; she clicked through the same URL.

### Use Case 2 — The QA Find-Fix Compression

In November 2025, QA opened an exploratory test pass against a payment-flow PR preview environment. They found a race condition in the order-confirmation step. The engineer reproduced it on the same environment within an hour, identified the cause, pushed a fix, and the preview rolled to the fixed image in 90 seconds. QA re-tested on the same URL; the issue was closed. The full cycle was four hours. The same cycle pre-previews — fix in main, deploy to staging, schedule QA re-test — typically took 2-3 days.

### Use Case 3 — The Sales Demo Branch

A sales engineer needed a customised demo environment for a Q1 2026 enterprise prospect: a specific dataset, a partial feature flag rollout, and a custom branding tweak. The engineer ran `make environment NAME=acme-demo PURPOSE=sales-demo TTL=21d` and got a stable URL. The prospect reviewed the demo over three weeks across multiple meetings; the URL remained stable. The deal closed; the engineer let the environment expire. No one had to maintain a "demo branch" or a "demo staging" — the on-demand environment fit the use case naturally.

## 10. Related Topics

- `01_feature_flags_progressive_delivery.md` (this theme) — Flag-controlled rollouts validated in previews.
- `05_blue_green_canary_deployments.md` (this theme) — Production deployment after preview review.
- `06_developer_experience_dx.md` (this theme) — Preview environments as a DX investment.
- `09_test_pyramid_strategy.md` (this theme) — Smoke tests run against previews.
- `_TOPIC_FULL/22_release_engineering.md` — Release pipeline that builds and provisions.
- `_TOPIC_FULL/04_platform_architecture.md` — Platform architecture the previews mirror.

## 11. Sources

- Snyk. *Preview Environments: An Engineering Best Practice.* 2023.
- Vercel. *Preview Deployments documentation.*
- Render and Railway preview-environment patterns.
- CNCF. *Argo CD and Helm documentation* (the team's templating and deploy tooling).
- Heroku. *Review Apps documentation* (the original PR-environment pattern).
- AWS. *EKS namespace isolation best practices.* 2024.
- Internal: SalisAuto previews cluster runbook and cost reports.

## 12. Audiences

- **Platform engineers** — own the previews cluster, the provisioning pipeline, the cost dashboards.
- **SRE** — operate the cluster's reliability and the scrubbing pipeline.
- **Application engineers** — consumers; the preview URL is their primary review surface.
- **QA engineers** — run exploratory tests against PR previews.
- **Designers** — verify visual fidelity against PR previews.
- **Product managers** — review feature behaviour without scheduling demo calls.
- **Sales engineers** — operate on-demand demo environments.
- **Engineering managers** — own the cost discipline and the abandoned-environment cleanup.
- **New-hire engineers** — learn the preview workflow during their first week.
