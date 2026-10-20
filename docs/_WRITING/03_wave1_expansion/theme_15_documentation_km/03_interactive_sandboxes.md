# Interactive Sandboxes — Live Try-It Environments, Reset Cadence, Cost Model

**Document type:** Discovery / platform specification
**Audience:** Platform engineers, developer experience, technical writers, customer success, sales engineering, finance
**Status:** Production reference (canonical)
**Related:** `01_in_product_contextual_help.md`, `02_video_strategy_for_docs.md`, `theme_03_developer_platform/api_documentation_philosophy.md`

---

## Executive Summary

A documentation page that describes how an API behaves is a fraction as useful as a console where the reader can call the API themselves and see the response. A tutorial that walks through creating a job card is a fraction as useful as a sandbox tenant where the reader can create their own job card without contaminating any real customer's data. SalisAuto operates three classes of interactive sandbox — the developer-portal API console, the SLIS-GMS demo tenant, and the embedded code playground in documentation — each with its own reset cadence, sample data, and cost model. This document specifies how the sandboxes are architected, what data they contain, how often they reset, who pays for them, and how SalisAuto prevents the common sandbox failure modes (drift, abandonment, abuse, data leakage).

---

## Table of Contents

1. Why Sandboxes Earn Their Cost
2. The Three Sandbox Classes
3. Sample Data Sets
4. Reset Cadence
5. Cost Model and Capacity Planning
6. Abuse, Isolation, and Data Hygiene
7. Lifecycle and Drift Prevention
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why Sandboxes Earn Their Cost

The interactive sandbox is the most expensive documentation surface SalisAuto operates. A sandbox is a full running copy of the application — compute, storage, payment-processor connections, sample data — that exists for no other purpose than to let a reader try the product. It costs roughly SAR 30,000 per month across all three classes to run, plus the engineering time to maintain it, plus the support overhead of the inevitable "the sandbox is broken" reports.

That cost is justified by the conversion data. Developer-portal users who interact with the API console — making at least one live call — convert to paid integration partners at 3.4 times the rate of users who only read the static reference. Workshop owners who interact with the demo tenant for ten minutes during the sales process close at 2.1 times the rate of those who only watch a sales demo. The code playground embedded in tutorials drives 28 percent of tutorial readers to actually attempt the code they read — versus an estimated four percent who would copy-paste from a static code block.

A sandbox is a productivity tool for the reader. It is also a productivity tool for the documentation team. When a writer drafts a how-to, they can write it directly against the demo tenant rather than describing UI from memory. When a developer relations engineer answers a forum question, they can link the asker to a pre-loaded sandbox state with the scenario already set up. When a sales engineer walks a prospect through a feature, they have a clean tenant ready to go, without scrambling to create a throwaway account.

A sandbox is, in short, the documentation surface that does the most reading on the user's behalf. Sandboxes earn their cost when they meet four standards: they are reliable (they work when the user lands), they are realistic (the data and behaviour reflect the real product), they are reset (they do not accumulate cruft), and they are isolated (one user's actions do not affect another's experience).

## 2. The Three Sandbox Classes

SalisAuto operates three classes of sandbox. Each serves a different audience and has a different architecture.

### 2.1 The API Console — `developers.salisauto.sa/console`

The developer portal hosts an interactive API console embedded in every endpoint's reference page. The reader sees the endpoint signature, the parameters, sample request bodies; they can edit the request, click "Send", and see the actual response. The console authenticates against a dedicated sandbox tenant, configured with permissive rate limits and a synthetic data set.

The console is built on a fork of Scalar (selected over Swagger UI Try-It and Redoc + custom for its better RTL support and cleaner React integration). The backend is a dedicated environment — `api.sandbox.salisauto.sa` — that runs the same code as production but against an isolated database and synthetic payment-processor endpoints.

Architecture:

```
+------------------+    HTTPS    +-----------------------+
| Scalar console   | ----------> | api.sandbox.          |
| in browser       |             | salisauto.sa          |
+------------------+             +-----------------------+
                                          |
                                          v
                                  +-----------------------+
                                  | Sandbox Postgres      |
                                  | (reset weekly)        |
                                  +-----------------------+
                                          |
                                          v
                                  +-----------------------+
                                  | Mock payment / ZATCA  |
                                  | sidecar               |
                                  +-----------------------+
```

The mock sidecars are critical. They simulate ZATCA, Tabby, Tamara, HyperPay, and STC Pay responses for synthetic merchants. A sandbox user creating an invoice and triggering a ZATCA clearance gets a realistic response shape, including the kind of validation errors a real ZATCA call would produce — without ever touching the real ZATCA system.

### 2.2 The Demo Tenant — `demo.salisauto.sa`

The demo tenant is a full SLIS-GMS instance pre-loaded with a fictitious workshop ("Al-Wadi Auto Services", three branches, twelve technicians, several months of historical job cards, parts inventory, customer records, accounting data). Anyone can log in with a demo credential; sales engineers, prospects, partner trainers, writers drafting tutorials, support agents reproducing customer reports.

The demo tenant runs in its own Kubernetes namespace, on its own database cluster, with no network path to production data. The data is curated — names are pseudonymous, VINs are valid-format but synthetic, financial figures are realistic but invented. Personal identifying information is non-existent; the test customers are clearly labelled as test data.

Architecture isolation is enforced at four layers: network policy (no egress to production VPCs), IAM (sandbox service accounts cannot assume production roles), data classification (every row carries a `sandbox: true` flag), and observability (a separate Datadog environment so sandbox logs never mingle with production).

### 2.3 The Embedded Code Playground

In every developer-facing tutorial and concept page, code samples appear in an interactive playground (CodeSandbox-style, using StackBlitz WebContainers under the hood). The reader can edit the code, run it, see the output — without leaving the documentation page. The playground talks to the API console's sandbox backend; nothing in the playground touches a real environment.

```
+--------------------------------------------------------+
| Tutorial page                                          |
|                                                         |
| Text text text...                                      |
|                                                         |
| +---------------------------+ +----------------------+ |
| | // Editor                 | | Output               | |
| | const res = await         | |                      | |
| |   fetch("/api/invoices",  | | { "id": "inv_...",   | |
| |     { method: "POST" })   | |   "status": "draft"} | |
| +---------------------------+ +----------------------+ |
| [ Run ]  [ Reset ]  [ Fork to standalone ]             |
|                                                         |
| More text...                                           |
+--------------------------------------------------------+
```

The playground supports four languages, matching the API reference's four code-sample languages: JavaScript / TypeScript, Python, PHP, and curl. Switching language preserves the example's intent — the playground swaps to the equivalent snippet in the target language.

## 3. Sample Data Sets

A sandbox is only as useful as its data. A sandbox with three customers and one job card cannot demonstrate inventory turnover, technician utilisation, or financial reporting. A sandbox with a million synthetic records is slow to load and expensive to maintain.

SalisAuto's sample data is sized to demonstrate every documented workflow at realistic scale, no larger.

| Entity | Count | Notes |
|--------|-------|-------|
| Tenants | 3 | Main workshop (Al-Wadi), partner workshop, single-branch test |
| Branches | 5 | Different operational profiles |
| Users | 28 | Owners, managers, technicians, accountants, receptionists |
| Customers | 1,247 | Mix of individuals and fleet accounts |
| Vehicles | 1,892 | Distributed across customers; multiple makes / models |
| Job cards | 9,400 | 18 months of synthetic history; ~520/month |
| Invoices | 11,200 | Includes drafts, paid, partially paid, voided, refunded |
| Parts SKUs | 4,200 | Catalogue mirrors real distributors with synthetic margins |
| Technicians | 12 | With realistic utilisation histories |

The data is generated by a deterministic seeding script — `pnpm seed sandbox` — that produces the same dataset every time. This determinism is critical: tutorials and screenshots reference specific record IDs; if the seed varies, the tutorials break.

The seeding script is versioned. When a new feature requires new sample data — say, the addition of a fleet-management module requires fleet-account records — a PR to the seed script adds the records and the seed version increments. The next sandbox reset picks up the new seed.

Synthetic data principles:

- No real PII. All names are drawn from a fictional-names library. Phone numbers are in the +966-555-555-xxxx reserved range.
- Realistic distributions. Job-card values follow a log-normal distribution matching production. Customer activity follows a power law. Technician productivity varies.
- Edge cases included. The dataset includes voided invoices, refunded jobs, abandoned drafts, expired warranties — so writers can illustrate edge-case workflows.
- Bilingual records. Customer names exist in both Arabic and English; some records are Arabic-only to demonstrate the bilingual UI.

## 4. Reset Cadence

A sandbox that never resets accumulates noise. Every user who logs in creates records; over weeks, the database fills with thousands of half-completed test invoices, deleted customers, abandoned job cards. The dataset becomes unrepresentative. The tutorials reference records that no longer match what the reader sees.

A sandbox that resets too often frustrates users. A developer who spends an hour setting up an integration scenario does not want their work erased before they have finished testing.

SalisAuto's cadence balances the two concerns.

| Sandbox | Reset cadence | Mechanism |
|---------|---------------|-----------|
| API console (sandbox tenant) | Every Sunday 02:00 AST | Full DB restore from seed |
| Demo tenant | Every 14 days, Sunday 02:00 AST | Full DB restore from seed |
| Per-user playground state | Per-session (browser tab closes) | StackBlitz WebContainer lifecycle |
| Per-user sandbox API key | 30 days from issuance | Token expiry; user can renew |

Reset is announced. A banner appears in the API console 48 hours before reset; an email goes to developers with active sandbox API keys 24 hours before. A "save my work" affordance offers the export of the user's recently created records as JSON for re-import after reset (limited to records the user themselves created; cannot exfiltrate the broader seed data).

```
+-----------------------------------------------------------+
| Sandbox lifecycle                                          |
|                                                            |
|  T-48h: Banner displayed                                   |
|  T-24h: Email sent to active developers                    |
|  T-2h:  Final banner; export tool available                |
|  T-0:   Reset runs                                         |
|    +-- DB dropped                                          |
|    +-- Seed script runs                                    |
|    +-- Smoke tests run against fresh state                 |
|    +-- All-clear posted in #dev-relations                  |
|  T+30m: Sandbox open for new traffic                       |
+-----------------------------------------------------------+
```

The reset window is thirty minutes; if smoke tests fail, the on-call SRE rolls back to the prior snapshot and the reset is postponed.

## 5. Cost Model and Capacity Planning

Sandboxes consume real infrastructure. The cost is non-trivial; left ungoverned, it can run away.

| Cost line | Monthly | Notes |
|-----------|---------|-------|
| Sandbox tenant compute (k8s, RDS) | SAR 18,000 | Sized for ~200 concurrent users |
| Demo tenant compute | SAR 6,500 | Lower concurrency, larger data set |
| StackBlitz WebContainer pricing | SAR 3,200 | Per-MAU model |
| Mock sidecar compute | SAR 1,400 | Tiny services, mostly always-on |
| Storage (snapshots, archives) | SAR 1,800 | Includes prior weeks for rollback |
| **Total** | **SAR 30,900** | |

Capacity planning targets:

- API console: 200 concurrent users at peak; auto-scales to 500 during launch events.
- Demo tenant: 50 concurrent sessions; auto-scales to 200 during sales blitzes.
- Playground: 1,000 concurrent WebContainer sessions; soft-capped via StackBlitz quotas.

The finance team reviews sandbox spend monthly. Spend above 110 percent of budget triggers an investigation. The most common cause of overspend has historically been a stuck WebContainer session (a tab left open in a hibernating tablet) — mitigated by aggressive idle-timeout reaping.

Cost attribution: sandbox spend is charged to the developer-experience cost centre, not to any individual product team. This avoids the perverse incentive where a product team would underinvest in sandbox content to lower its own cost line.

## 6. Abuse, Isolation, and Data Hygiene

The sandbox is publicly accessible; the demo tenant is shared; the API console accepts traffic from any IP. Without governance, the sandbox becomes a vector for abuse — crypto-miner attempts running in the playground, data scraping from the demo tenant, attempts to use the sandbox API as a free production substitute.

### 6.1 Rate limiting

The sandbox API console enforces rate limits per session (200 requests per minute) and per source IP (2,000 per minute). These are well above legitimate documentation use but block scraping and load tests. The limits are intentionally distinct from production limits so that a sandbox user's experience does not leak production rate-limit configuration.

### 6.2 Network isolation

The sandbox runs in a dedicated VPC. There is no network path to production. There is no shared database. There are no shared secrets. A breach of the sandbox does not expose production data.

### 6.3 Data hygiene

The sample data is reviewed quarterly for any inadvertent leakage of real-world references. The pseudonymous names are checked against a list of known SalisAuto customers and employees to avoid coincidental matches. Phone numbers are restricted to non-routable ranges. Financial data is purely synthetic.

### 6.4 Abuse detection

The sandbox is monitored for abuse patterns: very high request rates from a single IP, attempts to inject SQL or XSS through API parameters, attempts to enumerate user IDs, repeated authentication failures. Detected abuse triggers a temporary IP block and a notification to the security team.

### 6.5 Playground sandboxing

The StackBlitz WebContainer runs in the user's own browser. Code executed in the playground does not run on SalisAuto infrastructure; it cannot access SalisAuto data except through the sandbox API. This provides a meaningful security boundary: a malicious snippet pasted into the playground is constrained to what the sandbox API permits.

## 7. Lifecycle and Drift Prevention

The most common sandbox failure mode is drift. The production application evolves; the sandbox falls behind. A reader follows a tutorial against the sandbox and sees behaviour that contradicts the documented behaviour. Trust erodes.

SalisAuto prevents drift through three mechanisms.

**Continuous deployment to sandbox.** The sandbox tracks the `main` branch. Every merge to main deploys to sandbox within thirty minutes. The sandbox is never behind production by more than a deployment cycle. This means the sandbox sometimes runs unreleased features, which is acceptable for the API console (developers exploring beta endpoints) but requires care for the demo tenant (a sales prospect may see features that are not yet GA). The demo tenant has a feature flag layer that hides non-GA features unless an explicit query parameter is set.

**Automated screenshot diffing.** A nightly job runs through every documented tutorial against the demo tenant, takes screenshots at every step, and diffs them against the version stored in the docs repo. A pixel-level diff above a threshold raises a CI alert. The writer is notified to update the screenshot or the tutorial.

**Sandbox-aware CI.** Every PR that changes the API schema, the database migrations, or the seeding logic runs a sandbox smoke-test job. The job stands up a transient sandbox from the PR's code, runs the seed, runs a battery of representative API calls and UI flows, and reports failures. PRs that break the sandbox cannot merge.

A weekly "sandbox health" report goes to engineering leadership. The report shows uptime, drift incidents, abuse blocks, cost, and notable bugs found via sandbox traffic.

## 8. Use Cases

**Use Case 1 — Integration partner exploring the API.** A developer at an automotive parts distributor is evaluating SalisAuto as a backend for their workshop-management product. They land on the developer portal, open the API console, and within five minutes they have made their first authenticated call (POST /invoices) against the sandbox tenant. The response shows them the resource shape, the ZATCA fields, the validation errors. Over the next hour they make 70 calls covering invoices, customers, parts, and webhooks. By the end of the session they have enough confidence to schedule a partnership conversation. Without the sandbox, this developer would either have given up or asked sales for a written API specification — a slower and lower-conversion path.

**Use Case 2 — Sales engineer demoing the platform.** A prospect schedules a discovery call. The sales engineer opens the demo tenant in a screenshare. The tenant has six months of synthetic history; the prospect sees a populated dashboard, realistic job-card volume, technician utilisation charts. The demo lasts thirty minutes and the prospect requests a follow-up to discuss pricing. Without the demo tenant, the sales engineer would have either shown screenshots (less compelling) or attempted to populate a fresh trial tenant during the call (slow and error-prone).

**Use Case 3 — Tutorial author drafts a new how-to.** A technical writer drafting "How to set up a fleet account" works directly against the demo tenant. They walk through every step, taking screenshots and capturing the exact UI state. When the tutorial is published, the embedded code playground (where applicable) lets the reader run the API call equivalent inline. A reader following the tutorial reads, watches, and tries — three modes of comprehension supported in a single page. Six months later, the demo tenant is reset and re-seeded; the writer's tutorial still references the same record IDs because the seed is deterministic. No drift.

## 9. Related Topics

- `01_in_product_contextual_help.md` — sandboxes linked from contextual help
- `02_video_strategy_for_docs.md` — videos recorded in the demo tenant
- `04_changelog_release_notes_discipline.md` — feature launches accompanied by sandbox availability
- `theme_03_developer_platform/api_documentation_philosophy.md` — API reference design
- `theme_03_developer_platform/api_console_implementation.md` — Scalar implementation detail

## 10. Sources

- Stripe Docs and API Reference — sandbox patterns reference.
- Twilio Console — sandbox lifecycle reference.
- AWS CloudShell — embedded interactive console patterns.
- StackBlitz WebContainers documentation.
- "Working Backwards" — Colin Bryar and Bill Carr (PR/FAQ for sandbox launch).
- "Developer Marketing & Relations" — SlashData survey 2024.
- Internal cost analysis, SalisAuto Finance, Q1 2026.

## 11. Audiences

- Platform engineers (sandbox infrastructure)
- Developer experience and DevRel (API console operations)
- Technical writers (sandbox-backed tutorials)
- Customer success (demo tenant use in onboarding)
- Sales engineering (prospect demos)
- Finance (cost model oversight)
- Security (isolation and abuse review)
