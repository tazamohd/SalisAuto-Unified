# Discovered Additional Opportunities — Engineering Practice

**Document type:** Discovery / expansion-backlog document
**Audience:** Engineering leadership, SRE, DevOps, platform architects, content engineering
**Status:** Living document; surfaces topics worthy of dedicated documentation
**Related canonical topic:** `_TOPIC_EXPANSION_FULL/theme_03_devops_engineering/`

---

## Executive Summary

The eleven deep-dive documents in Theme 3 cover the engineering practice surface that most directly affects customer-facing SLAs, enterprise procurement reviews, and acquirer due diligence. During their authoring, twenty-six additional engineering-practice topics surfaced that warrant dedicated documentation but did not fit the scope of any single companion document. Each entry below is a one-paragraph rationale for the topic, the audience it serves, and the rough scope. The intent is to make these topics visible so that future expansion work can prioritise them.

---

## Table of Contents

1. Topics 01–10 — Pipeline and Delivery
2. Topics 11–20 — Data, State, and Performance
3. Topics 21–26 — Cross-Cutting and Cultural
4. Prioritisation Notes
5. Audiences

---

## 1. Topics 01–10 — Pipeline and Delivery

### 1. Feature Flag Platform Design

The lightweight Postgres-backed feature-flag layer described briefly in the CI/CD document deserves a full document: schema for flag definitions, the cohort-targeting model (percent rollout, tenant cohort, role cohort, geo cohort), the kill-switch pattern for instant disabling, the audit log of flag changes, the integration with the deploy pipeline (every flag has an owner and a sunset date), and the SDK ergonomics on frontend and mobile. Roughly 4,500 words. Audience: product engineers, platform engineers, product managers.

### 2. Branch Protection and Repository Hygiene

The discipline of branch protection, CODEOWNERS, signed commits, required reviews, required status checks, linear history, merge queue, and the supply-chain controls (signed releases, SLSA framework adoption, Dependabot configuration, Renovate configuration) deserves dedicated treatment. Roughly 4,000 words. Audience: DevOps engineers, security engineers.

### 3. Mobile App Release Pipeline

The React Native release pipeline — Fastlane configuration, App Store and Play Store automation, TestFlight and Internal Testing channels, code signing on macOS runners, the staged-rollout pattern via App Store Connect's phased release, the dSYM symbolication for Sentry — is its own engineering surface. Roughly 4,500 words. Audience: mobile engineers, DevOps engineers.

### 4. The Internal Developer Platform

The platform-engineering concept of an internal developer platform (IDP) — self-service environment provisioning, scaffolded project templates, golden-path workflows for common tasks (new microservice, new database, new module), the Backstage-style developer portal — is the Phase-4 destination from the theme overview. Roughly 5,000 words. Audience: platform engineers, engineering managers.

### 5. Performance Budget Discipline

The discipline of setting and enforcing performance budgets per route (size budget on the bundle, latency budget on the API, memory budget on the worker), the CI integration that fails builds violating the budget, and the budget-review cadence. Roughly 4,000 words. Audience: frontend engineers, backend engineers, SRE.

### 6. CI Self-Service Test Environments

Per-PR ephemeral environments (the "preview deployment" pattern) — Vercel-style auto-spawned environments for every PR, with a real backend (Neon-branched Postgres, Redis container), tearing down on PR close. Roughly 4,000 words. Audience: DevOps engineers, product engineers.

### 7. Software Composition Analysis Beyond CVEs

The supply-chain risk surface beyond CVE scanning: typosquatting detection (npm packages with suspicious names), dependency-confusion attacks, suspicious post-install scripts, transitive-dependency review for high-risk packages (anything touching authentication, payments, crypto), and the npm audit + Snyk + Trivy + Phylum stack. Roughly 4,500 words. Audience: security engineers, DevOps engineers.

### 8. Documentation-as-Code Pipeline

The pipeline that builds and publishes the customer-facing documentation portal (`docs.salisauto.com`), the engineering-internal documentation portal, the API reference rendered from OpenAPI, the architecture decision record (ADR) workflow, the runbook portal, and the cross-linking between all four. Roughly 4,500 words. Audience: documentation engineers, technical writers, engineering managers.

### 9. Architecture Decision Records

The practice of ADRs as a lightweight architectural decision-capture mechanism — what they are, when to write one, the template (context, decision, consequences, alternatives considered), the review process, the storage and searchability, and the cultural pattern of "don't make a non-trivial architectural decision without an ADR." Roughly 3,500 words. Audience: engineers at all levels.

### 10. The Engineering Onboarding Path

The full onboarding programme for a new engineer: week-1 setup checklist, week-2 first-PR rotation, week-3 first-feature flag, week-4 paired on-call shadow, the buddy programme, the documentation portal walkthrough. Roughly 4,000 words. Audience: engineering managers, HR, new engineers.

## 2. Topics 11–20 — Data, State, and Performance

### 11. Migration Tooling at Scale

Beyond the per-migration patterns documented in the database doc, the broader tooling: Drizzle Kit's `push` vs `migrate` modes, the long-running migration runner for backfills, the migration status dashboard, the rollback-decision matrix. Roughly 4,000 words. Audience: backend engineers, DBRE.

### 12. Multi-Region Data Strategy

The Phase-3 multi-region story: cross-region replication, regional write affinity, conflict resolution, data residency per regulatory regime (PDPL for KSA data, UAE Data Protection Law for UAE data), the failover playbook. Roughly 5,500 words. Audience: platform architects, DBRE, compliance.

### 13. Cold Storage and Archival

The data archival pipeline: lifecycle policies on S3, Glacier tier choices, retrieval cost management, the partitioning that makes archival surgical (ZATCA-relevant tables to 10-year archive, others to 1-year), the restore-from-archive runbook. Roughly 4,000 words. Audience: DBRE, compliance engineers.

### 14. Storage Capacity Forecasting

The discipline of forecasting storage growth (Postgres rows, S3 backup volume, S3 image volume) and capacity-planning the cost. The model that ties customer adoption to storage growth. Roughly 3,500 words. Audience: SRE, finance, engineering leadership.

### 15. Background Job Architecture Beyond BullMQ

The BullMQ queue topology in depth: the queue catalogue, the worker concurrency tuning, the dead-letter queue pattern, the job-priority lanes, the cron scheduler, the job-progress reporting, the operational dashboards. Roughly 5,000 words. Audience: backend engineers, SRE.

### 16. Streaming and CDC

The change-data-capture pattern (Debezium against Postgres, Kafka or Kinesis as the bus) for replicating events to external integrators and the data warehouse. Currently SalisAuto uses Redis Streams; CDC is the natural next step at scale. Roughly 5,000 words. Audience: data engineers, backend engineers.

### 17. Data Warehouse and Analytics Pipeline

The pipeline that extracts data from the OLTP database to the analytics warehouse (planned Snowflake or BigQuery), the dbt-style transformation layer, the BI tool integration (Power BI is the customer-facing surface; Looker or Metabase for internal). Roughly 5,000 words. Audience: data engineers, analytics engineers.

### 18. Machine Learning Operations

The MLOps surface for the AI features (Failure Prediction, Service Advisor, Fraud Detection): model versioning, model deployment, model monitoring, drift detection, retraining cadence, A/B testing of model variants. Significant overlap with Theme 4 (AI/ML Ops Governance). Roughly 5,500 words. Audience: ML engineers, SRE.

### 19. Frontend Performance Engineering

The frontend performance discipline beyond the RUM coverage in the observability doc: bundle splitting strategy, lazy-loading patterns, the Critical Rendering Path optimisation, the Resource Hints (preconnect, preload, prefetch), the React profiler-driven optimisation, the third-party-script budget. Roughly 5,000 words. Audience: frontend engineers, performance engineers.

### 20. Frontend Caching and Offline-First

The frontend's own caching layer: TanStack Query's cache, the service worker for offline-tolerant flows (the customer-portal can browse cached vehicles even offline), the IndexedDB for larger client-side state, the React Native offline-replay pattern. Roughly 4,500 words. Audience: frontend engineers, mobile engineers.

## 3. Topics 21–26 — Cross-Cutting and Cultural

### 21. The Engineering Career Ladder

The career-ladder document that defines IC and management tracks, the expectations at each level (associate, mid, senior, staff, principal), the promotion criteria, the calibration process, the compensation framework. Adjacent to Theme 9 (HR & Talent Strategy) but engineering-specific. Roughly 5,000 words. Audience: engineers, engineering managers, HR.

### 22. Engineering Hiring Practice

The interview loop, the take-home assessment design, the system-design interview format, the on-site or remote-virtual loop, the calibration of interviewers, the candidate-experience commitments, the time-to-hire targets. Roughly 4,500 words. Audience: engineering managers, recruiting, candidates.

### 23. Code Review Culture and Standards

The code review standards beyond the CI gates: the size limit on PRs (target: under 400 lines), the timeliness expectation, the "ask vs require" distinction in comments, the cross-team review pattern for high-risk areas, the review-quality metric (does the reviewer find issues, or rubber-stamp?). Roughly 4,000 words. Audience: engineers at all levels.

### 24. Pair Programming and Mob Programming

When pair programming pays back (incident response, security-critical code, on-boarding), when mob programming pays back (greenfield architecture, debugging a hard issue), the tooling that supports it (Tuple, Code With Me, VS Code Live Share), and the cultural disposition that makes the team willing to pair. Roughly 3,500 words. Audience: engineering managers, engineers.

### 25. The Engineering Wiki / Knowledge Base

The internal knowledge base for engineering: how it's structured (Diátaxis framework: tutorials, how-tos, reference, explanation), how it's maintained (every document has an owner; every document has a freshness date), the search experience, the link-rot prevention. Roughly 4,000 words. Audience: engineering, documentation engineers, technical writers.

### 26. Vendor Management for Engineering

The pattern for managing the engineering vendor stack — AWS, GitHub, Sentry, PagerDuty, Snyk, Doppler, Twilio, Stripe, OpenAI, Meilisearch, MongoDB Atlas if adopted, and many more. The contract lifecycle, the SLA review, the security review, the renewal calendar, the consolidated-billing pattern, and the vendor-replacement playbook. Roughly 4,500 words. Audience: engineering managers, finance, security.

## 4. Prioritisation Notes

If the next theme-expansion cycle has bandwidth for additional engineering practice documents, the prioritisation would be:

**High priority (clear gap, high audience demand):**
- 01 Feature Flag Platform
- 03 Mobile App Release Pipeline
- 18 Machine Learning Operations (with Theme 4 coordination)
- 22 Engineering Hiring Practice
- 26 Vendor Management

**Medium priority (good content, but lower urgency):**
- 02 Branch Protection and Repository Hygiene
- 05 Performance Budget Discipline
- 09 Architecture Decision Records
- 15 Background Job Architecture
- 19 Frontend Performance Engineering
- 23 Code Review Culture

**Lower priority (specialised audiences or longer-term aspiration):**
- 04 Internal Developer Platform (Phase-4 aspiration)
- 06 CI Self-Service Test Environments
- 12 Multi-Region Data Strategy (Phase-3)
- 16 Streaming and CDC (scaling-driven)
- 17 Data Warehouse Pipeline

The "lower priority" classification is not a quality judgement but a sequencing one — these topics matter, but they will land best after the higher-priority topics have set context.

## 5. Audiences

- **Engineering leadership** — uses this document for content roadmap planning.
- **Content engineering / technical writers** — uses this document for expansion-cycle sourcing.
- **Engineering managers** — uses this document to identify areas where their team would benefit from documentation.
- **New engineers** — uses this document to find areas where they could contribute documentation.
- **Acquirer due-diligence teams** — uses this document as evidence of the engineering practice's awareness of its own surface.
