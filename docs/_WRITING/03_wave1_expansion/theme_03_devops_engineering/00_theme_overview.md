# Theme 3 — DevOps, Engineering Practices & Reliability: Overview

**Document type:** Theme overview / navigation document
**Audience:** Engineering leadership, SRE/DevOps engineers, platform architects, CTO, VP Engineering, technical due-diligence reviewers, enterprise security architects
**Status:** Production reference
**Related canonical topics:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/12_security_and_hardening.md`, `_TOPIC_FULL/23_operations_runbooks.md`, `_TOPIC_FULL/24_testing_and_qa.md`

---

## Executive Summary

SalisAuto (SLIS-GMS) ships a monolithic TypeScript stack — React 18 + Vite, Express + Node 20, PostgreSQL via Drizzle ORM — into a market where ZATCA compliance and SAR-denominated invoicing are table stakes but where operational excellence increasingly decides enterprise deals. A 290+ table multi-tenant schema, 1,198 API endpoints, 174+ portal pages, and 24 distinct roles cannot be reliably operated by a single founder pushing to `main` and praying. The platform's operational contract — 99.5% uptime baseline rising to 99.95% on Premium, sub-200 ms median API latency, sub-3 s cold-load on 3G mobile, point-in-time recovery RPO under sixty seconds, RTO of one to two hours — only holds if engineering practices match.

This theme documents how SalisAuto operationalises engineering excellence around the DORA Four Keys (deployment frequency, lead time for changes, change failure rate, mean time to restore) and the SPACE framework (satisfaction, performance, activity, communication, efficiency), and where the practice sits today on the Accelerate maturity curve. The eleven companion documents in this folder unpack continuous integration and deployment pipelines, observability architecture, database performance operations, caching strategy, search architecture, real-time event-driven systems, API versioning, infrastructure-as-code, chaos engineering, and site-reliability on-call practice. Each is written for senior engineers who will audit our claims against their own production systems. The intent is to make SalisAuto's engineering practice answerable, not just demonstrable — answerable to the buyer's principal engineer, to the audit partner reviewing IT general controls, and to the SRE team that will adopt the runbook on day-one of acquisition.

---

## Table of Contents

1. Why Engineering Excellence Beyond Product
2. The DORA Four Keys Applied to SalisAuto
3. The SPACE Framework Applied to SalisAuto
4. The Accelerate / Westrum Maturity Curve — Where We Sit
5. The Eleven Engineering Practice Pillars
6. SalisAuto's Operational Contract
7. From Founder-Mode to Platform Engineering — The Transition Plan
8. How To Use This Theme — Navigation Guide
9. Related Topics & Cross-References
10. Sources & Further Reading
11. Audiences

---

## 1. Why Engineering Excellence Beyond Product

A common pattern among vertical SaaS vendors — and SalisAuto is no exception — is that the early product wins customers because it solves the domain problem with insight and care, while the operational story trails behind. Workshop owners in Riyadh, Jeddah, and Dammam adopted SalisAuto because the job-card flow finally matched how a Saudi service-bay actually works: bilingual estimates, ZATCA-compliant invoices, Tabby and Tamara payment options, NHTSA VIN decoding wired into a Saudi vehicle registration record, neural-network failure prediction across the 290-table service history. These are product wins. They do not, on their own, get the platform past a Tawuniya insurance-network procurement committee, an Aramco fleet integration team, or a SAMA-regulated buy-now-pay-later partner's third-party risk review.

What gets the platform past those gates is engineering practice. Specifically:

**Deployment confidence.** Can we ship a change on a Tuesday afternoon without inducing an incident on Tuesday evening? An enterprise buyer's principal engineer will ask for our deployment frequency and our change failure rate. They will ask whether we run blue/green or canary. They will ask how a rollback is initiated and who is authorised to call it.

**Observability.** When a customer reports that their invoice email did not arrive, can we trace the request from the React click, through the Express endpoint, into the BullMQ queue, out to the SendGrid SMTP relay, and back? Can we do it in under five minutes? Or do we ask the customer to wait while we grep logs?

**Database operability.** PostgreSQL is the heart of the system. A 290-table multi-tenant schema with hundreds of indexes is a database that can be ruined by a single missing index on a hot reporting query. Do we know our top twenty slowest queries this week? Do we have read replicas separated from the primary so a Power BI export against the warehouse does not page the on-call engineer at 02:00?

**Resilience.** AWS Riyadh region, STC Cloud, Twilio's regional endpoint, OpenAI's API, Stripe's connect API — every one of these is a dependency that can degrade. Have we injected the failures in a game-day so the runbooks are tested, or are we discovering the failure modes in production for the first time?

**Velocity.** Can a new engineer ship a meaningful change to production in their first week? Or does the on-boarding take six weeks because the build is fragile, the secrets are scattered, and the test suite flakes?

These are the qualities that compound into enterprise readiness. They are also the qualities that an acquirer's technical due-diligence team will value when they assign a multiple to the engineering organisation. The DORA / Accelerate research published since 2014 (and continuously updated through 2025) is clear: organisations that perform highly on the four key metrics also have substantially better business outcomes (revenue growth, profitability, market share). The State of DevOps Report's elite cluster ships multiple times per day with a change failure rate under 5% and an MTTR under one hour. The low-performing cluster ships less than monthly with change failure rates above 60%. The gap is not skill; it is practice.

This theme is the practice.

## 2. The DORA Four Keys Applied to SalisAuto

DORA's Four Keys — deployment frequency, lead time for changes, change failure rate, and time to restore service — are the most widely adopted DevOps metrics in the industry, validated across hundreds of organisations and tens of thousands of survey respondents in the annual State of DevOps Report. They map naturally onto SalisAuto.

### 2.1 Deployment Frequency

The frequency with which the organisation deploys code to production. DORA categorises performers as:

| Performer | Deployment Frequency |
|---|---|
| Elite | On-demand (multiple per day) |
| High | Between once per day and once per week |
| Medium | Between once per week and once per month |
| Low | Less than once per month |

SalisAuto's current cadence varies by surface. The marketing site deploys on demand, frequently multiple times per day, through a static-site CI on the `marketing` branch. The core monolith — Express + React served as a single process — deployed weekly through 2024 and has accelerated to two-to-three deploys per week through 2025 as the test suite hardened. The mobile applications (iOS and Android wrappers around the PWA, with the React Native mobile app on the Premium tier) deploy through App Store and Play Store review, which limits frequency to roughly every two weeks regardless of engineering cadence.

The target by end of 2026 is daily deployment of the core monolith with a feature-flag layer that decouples deployment from release. The `cicd_pipeline.md` document specifies how.

### 2.2 Lead Time for Changes

The time from code commit to code running in production. DORA's bands:

| Performer | Lead Time |
|---|---|
| Elite | Less than one hour |
| High | Between one day and one week |
| Medium | Between one week and one month |
| Low | More than one month |

SalisAuto's median lead time, measured across the last quarter, is approximately three days for typical merged pull requests. This is a "high" performer score by DORA's bands and is a credible result for a small team. The constraint is not the build — Vite + esbuild produces a production bundle in under two minutes — but the manual QA gate that the team enforces between merge and production deploy. The target is to reduce manual QA gating to security-sensitive changes only (authentication, payments, RBAC, ZATCA) and to allow product changes to flow through the automated pipeline on green, dropping median lead time to under twelve hours.

### 2.3 Change Failure Rate

The percentage of changes to production that result in degraded service and require remediation (hotfix, rollback, patch).

| Performer | Change Failure Rate |
|---|---|
| Elite | 0–15% |
| High | 16–30% |
| Medium | 16–30% |
| Low | 46–60% |

SalisAuto's change failure rate, measured by deployments that required a follow-on hotfix within forty-eight hours, was approximately 22% in Q4 2024 and dropped to approximately 9% in Q4 2025 as the integration test suite expanded and the staging environment achieved parity with production. The target for 2026 is sub-5%.

### 2.4 Mean Time to Restore (MTTR)

The time from incident detection to service restoration.

| Performer | MTTR |
|---|---|
| Elite | Less than one hour |
| High | Less than one day |
| Medium | Between one day and one week |
| Low | More than one week |

SalisAuto's measured MTTR for Sev-1 incidents (full platform unavailability, payment failure for all tenants, data corruption) was 47 minutes in 2025 across four Sev-1 events, which is an elite score; for Sev-2 (degraded service, partial feature unavailability) it was approximately three hours, which is a high score. The improvement programme for 2026 targets sub-30-minute MTTR for Sev-1 and sub-2-hour MTTR for Sev-2, achieved through the observability programme (`02_observability_architecture.md`) and the chaos engineering programme (`09_chaos_engineering.md`).

### 2.5 The Composite Picture

SalisAuto's current DORA profile places the team firmly in the High performer band with selective Elite performance on MTTR. The two-quarter improvement plan moves the team into the Elite band across the board.

```
                     SalisAuto DORA Profile (Q4 2025 → Q4 2026)

  Deployment Frequency:    [=== High ===]  →  [=== Elite ===]
  Lead Time for Changes:   [=== High ===]  →  [=== Elite ===]
  Change Failure Rate:     [== High =]     →  [=== Elite ===]
  Mean Time to Restore:    [=== Elite ===] →  [=== Elite ===]
```

The composite picture is what enterprise buyers ask for, and it is what acquirers value.

## 3. The SPACE Framework Applied to SalisAuto

The SPACE framework (Forsgren, Storey, Maddila, Zimmermann, Houck, Butler, 2021) complements DORA by addressing what the Four Keys cannot — the experience of being an engineer in the system. SPACE stands for Satisfaction and well-being, Performance, Activity, Communication and collaboration, and Efficiency and flow.

SPACE is deliberately multi-dimensional. The thesis is that no single metric captures developer productivity — pulling on any one metric in isolation will distort behaviour. (The classic anti-pattern: optimising for activity alone, measured in commits per day, produces lots of small commits that fragment review and break the build.)

### 3.1 Satisfaction and Well-being

Are engineers fulfilled by the work and the environment? Are they burned out? SalisAuto's small team makes this dimension critical — burnout in a four-engineer team is an existential risk. The instrumentation is qualitative: a quarterly engineering survey (eNPS, with free-text comments) plus a weekly one-on-one cadence between each engineer and the engineering manager. The 2025 eNPS score was +44 (the trade-off being that engineers love the product domain and the autonomy, while flagging the on-call burden and the slow CI as friction).

### 3.2 Performance

The outcomes of the work. SalisAuto measures performance against a combination of:

- DORA Four Keys (above).
- Customer-reported bug count per release.
- p95 API latency per endpoint family (authentication, queries, mutations, AI-backed routes).
- Frontend Core Web Vitals (LCP, FID, CLS) measured by Real-User Monitoring on the production portal.

### 3.3 Activity

The volume of work. SalisAuto tracks pull request count, commits per engineer per week, code review turnaround time, and lines-of-code changed. These are tracked as health indicators, not productivity targets — a sudden drop in PR count for a specific engineer is a signal to check in, not a stick to wield.

### 3.4 Communication and Collaboration

How well the team works together. SalisAuto's instrumentation is light: PR review turnaround time (target: under four hours during business hours), the ratio of solo-authored PRs to pair- or mob-authored PRs, the count of "stuck" PRs (PRs older than seven days waiting on review or revision), and the frequency of cross-engineer reviews (engineer A reviewing engineer B's code, not just the same pair).

### 3.5 Efficiency and Flow

Can engineers achieve deep work without interruption? SalisAuto tracks two proxies: the number of meetings per engineer per week (target: under six hours of meetings for IC engineers) and the proportion of time spent on planned versus unplanned work. The 2025 baseline had IC engineers losing 23% of their week to unplanned work (incident response, urgent customer requests, ad-hoc reporting); the target for 2026 is sub-15%, achieved by deploying a designated "incident commander of the day" rotation and a customer-success engineer who fields the ad-hoc reporting requests without paging the product engineering team.

## 4. The Accelerate / Westrum Maturity Curve — Where We Sit

The Westrum organisational culture model — Pathological, Bureaucratic, Generative — is the cultural backdrop that the Accelerate research uses to explain why high-performing engineering organisations sustain their performance. The maturity curve maps cleanly to engineering practice maturity:

```
  Pathological      Bureaucratic       Generative
  (power-oriented)  (rule-oriented)    (performance-oriented)

  Low cooperation   Modest cooperation High cooperation
  Messengers shot   Messengers ignored Messengers trained
  Responsibilities  Narrow             Risks shared
   shirked          responsibilities
  Bridging          Bridging tolerated Bridging encouraged
   discouraged
  Failure leads     Failure leads to   Failure leads to
   to scapegoating   justice            inquiry
  Novelty crushed   Novelty creates    Novelty implemented
                     problems
```

SalisAuto's culture aspires to and substantially achieves Generative — failure is treated as a learning opportunity, blameless post-mortems are the standard, and cross-team bridging is encouraged. The honest assessment is that on stress (Sev-1 at 02:00 with a customer escalation hot), the culture drifts toward Bureaucratic — engineers default to the runbook, which is fine, but also default to "this isn't my module" boundaries, which is not. The 2026 programme intentionally invests in cross-training (every senior engineer being on-call for every module quarterly) to reinforce Generative under stress.

The Accelerate maturity curve breaks into four stages: Initial (ad hoc), Managed (process documented), Defined (process standardised across the team), and Optimised (continuous improvement embedded). SalisAuto sits at Defined for most practices (deployment, observability, on-call) and at Managed for some (chaos engineering, IaC drift detection). The plan documented across this theme moves the practice to Optimised by end of 2026.

## 5. The Eleven Engineering Practice Pillars

This theme is structured around eleven companion documents, each unpacking one pillar of engineering practice:

| # | Document | Pillar | Word target |
|---|---|---|---|
| 01 | `01_cicd_pipeline.md` | Continuous integration and deployment | 5,500 |
| 02 | `02_observability_architecture.md` | Metrics, traces, logs, dashboards | 5,500 |
| 03 | `03_database_performance_operations.md` | PostgreSQL operations at scale | 5,500 |
| 04 | `04_caching_strategy.md` | Redis, CDN, application-level caching | 4,500 |
| 05 | `05_search_architecture.md` | Full-text and faceted search, Arabic language | 5,000 |
| 06 | `06_realtime_event_driven_architecture.md` | WebSockets, fan-out, pub/sub | 5,000 |
| 07 | `07_api_versioning_strategy.md` | API contracts, deprecation, client compatibility | 4,500 |
| 08 | `08_infrastructure_as_code.md` | Terraform, environment parity, secrets | 5,000 |
| 09 | `09_chaos_engineering.md` | Failure injection, game days, blast radius | 4,500 |
| 10 | `10_sre_oncall.md` | On-call rotation, runbooks, post-mortems | 5,000 |
| 99 | `99_discovered_additional_opportunities.md` | Adjacent topics surfaced during the deep dive | variable |

Each document is written to be readable on its own — a buyer's principal engineer who only cares about the database story should be able to open `03_database_performance_operations.md` and find the full answer there. Cross-references are explicit.

## 6. SalisAuto's Operational Contract

The contractual SLAs that the engineering practice underwrites:

| SLA dimension | Standard tier | Premium tier | Enterprise |
|---|---|---|---|
| Uptime (rolling 30 days) | 99.5% | 99.95% | 99.99% (negotiated) |
| Maintenance window | 02:00–04:00 KSA Friday, advance-notified | Same, with hot-standby failover | Zero-downtime maintenance |
| P50 API latency | < 200 ms | < 150 ms | < 100 ms |
| P95 API latency | < 800 ms | < 500 ms | < 300 ms |
| Frontend LCP (3G mobile) | < 3 s | < 2 s | < 1.5 s |
| Recovery Point Objective (RPO) | < 5 minutes | < 60 seconds | < 60 seconds + cross-region |
| Recovery Time Objective (RTO) | < 4 hours | < 1 hour | < 30 minutes |
| Sev-1 response | < 30 minutes business hours | 24×7 < 15 minutes | 24×7 < 5 minutes |
| Sev-1 resolution target | < 4 hours | < 2 hours | < 1 hour |
| Sev-2 resolution target | < 24 hours | < 8 hours | < 4 hours |
| Backup retention | 7 days | 30 days | 1 year (ZATCA-aligned: 10 years for invoices) |

The contractual numbers above are what the customer signs. The internal engineering targets are tighter — typically 80% of the customer-facing SLO — so that there is room for variance without breaching contract.

## 7. From Founder-Mode to Platform Engineering — The Transition Plan

Most early-stage SaaS engineering teams operate in "founder mode": the original engineers know everything, deploys are coordinated in Slack, monitoring is grafana-tab-pinned-in-a-browser, and on-call is "ping the founder". SalisAuto has been in this mode through 2024 and substantially through 2025. The transition to "platform engineering" — where the platform self-documents, self-observes, and self-heals to the maximum extent practical — is the through-line of this theme.

The transition has four phases:

**Phase 1 — Stabilise (completed Q4 2025).** Production deploys via GitHub Actions, structured logging via Winston, basic Grafana dashboards, on-call rotation between two senior engineers, post-mortem template adopted. The team made it past the "deploys are scary" phase.

**Phase 2 — Standardise (Q1–Q2 2026).** Trunk-based development with short-lived branches, automated test gates blocking merge, blue/green deploy with one-click rollback, OpenTelemetry distributed tracing across all services, SLI/SLO definitions per service with error budget enforcement, dashboards-as-code in Grafana JSON, Terraform-managed infrastructure for all environments, weekly game days. This is where we are now.

**Phase 3 — Scale (Q3–Q4 2026).** Multi-region deploys for Premium customers, automated canary analysis (Flagger or similar) with automatic rollback on SLO regression, chaos engineering programme running monthly with documented blast-radius limits, alert routing fully automated through PagerDuty with on-call manager escalation, full IaC drift detection with automated remediation PRs.

**Phase 4 — Optimise (2027+).** Platform engineering team distinct from product engineering, self-service deployment platforms for product engineers, machine-learning-assisted incident detection, automated post-mortem analysis with pattern detection, cross-cloud failover.

Where SalisAuto sits today is solidly Phase 2, with selective Phase 3 capability (we run chaos game days quarterly, not yet monthly).

## 8. How To Use This Theme — Navigation Guide

Different audiences will read this theme differently.

**Enterprise prospect's principal engineer** evaluating SalisAuto for a multi-branch dealer-service deal: read `00_theme_overview.md` (this document), `01_cicd_pipeline.md`, `02_observability_architecture.md`, `10_sre_oncall.md`. These four documents answer "can I trust this platform with my customers' data and my technicians' time?"

**Acquirer's technical due-diligence team** doing a deep dive ahead of a term sheet: read all eleven documents. The pattern of practices, the maturity curve assessment, and the documented improvement plan are precisely what a DD team is looking for.

**Internal SRE engineer joining SalisAuto's team:** read `01`, `02`, `10` first (the operational pillars), then `03` and `04` (the data layer), then `06` and `08` (the architectural foundations). The remaining documents fill in as the role specialises.

**Buyer's CISO:** read `10_sre_oncall.md` for incident response, `09_chaos_engineering.md` for resilience, `08_infrastructure_as_code.md` for environment hygiene, and cross-reference with Theme 1's `03_nca_ecc_cybersecurity_controls.md`.

**Internal product engineer:** read `01_cicd_pipeline.md` and `07_api_versioning_strategy.md`. These are the documents that most directly affect day-to-day work.

## 9. Related Topics & Cross-References

- `_TOPIC_FULL/04_platform_architecture.md` — Canonical architecture reference (monolith design, tech stack, modules).
- `_TOPIC_FULL/12_security_and_hardening.md` — Security controls, RBAC, authentication, audit logging.
- `_TOPIC_FULL/23_operations_runbooks.md` — Deployment guide, monitoring guide, backup procedures, release notes.
- `_TOPIC_FULL/24_testing_and_qa.md` — Test pyramid, Jest/Supertest/Playwright frameworks, coverage thresholds.
- `_TOPIC_FULL/28_api_surface.md` — Complete API surface inventory.
- `_TOPIC_FULL/29_data_model.md` — Database schema, 290+ tables, multi-tenant strategy.
- `_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/03_nca_ecc_cybersecurity_controls.md` — NCA-ECC mapping.
- `_TOPIC_EXPANSION_FULL/theme_10_risk_management/` — Risk register and mitigation.
- `_TOPIC_EXPANSION_FULL/theme_12_dr_bcp_tabletop/` — DR/BCP exercises.

## 10. Sources & Further Reading

- Forsgren, Humble, Kim. *Accelerate: The Science of Lean Software and DevOps.* IT Revolution Press, 2018.
- Forsgren et al. *Annual State of DevOps Report.* DORA / Google Cloud, 2024–2025 editions.
- Forsgren, Storey, Maddila, Zimmermann, Houck, Butler. *The SPACE of Developer Productivity.* ACM Queue, 2021.
- Westrum, Ron. *A Typology of Organisational Cultures.* Quality and Safety in Health Care, 2004.
- Beyer, Jones, Petoff, Murphy. *Site Reliability Engineering.* O'Reilly, 2016.
- Beyer, Murphy, Rensin, Kawahara, Thorne. *The Site Reliability Workbook.* O'Reilly, 2018.
- Allspaw, Robbins. *Web Operations: Keeping the Data On Time.* O'Reilly, 2010.
- Skelton, Pais. *Team Topologies.* IT Revolution Press, 2019.
- Internal source: `_TOPIC_FULL/23_operations_runbooks.md` (current operational baseline).
- Internal source: `_TOPIC_FULL/24_testing_and_qa.md` (current QA baseline).

## 11. Audiences

- **CTO / VP Engineering:** strategic framing for the engineering practice; benchmark for hiring and roadmap.
- **SRE / DevOps engineers:** operational baseline and improvement plan.
- **Enterprise prospects' principal engineers:** technical-trust evaluation.
- **Acquirer due-diligence teams:** engineering maturity assessment.
- **Internal product engineers:** practice expectations and workflow.
- **CISOs:** resilience and incident-response posture.
- **Compliance and audit teams:** ITGC mapping (deployment controls, change management).
