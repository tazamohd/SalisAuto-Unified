# API Documentation Philosophy — OpenAPI as Source of Truth

**Document type:** Practice / architectural reference
**Audience:** Backend engineers, API designers, technical writers, integration partners, developer-relations engineers, acquirer technical diligence reviewers
**Status:** Production reference
**Related:** `01_documentation_as_code.md`, `02_docs_style_guide.md`, `_TOPIC_FULL/19_api_reference.md`

---

## Executive Summary

SalisAuto exposes 1,198 API endpoints across the core platform, the BNPL integrations, the ZATCA submission flows, the workshop-management APIs, and the neural-network failure-prediction service. Documenting this surface area by hand — keeping a Markdown reference in sync with a quarterly-shipping codebase — is intractable. The only sustainable approach is generation: the OpenAPI specification is the single source of truth, the runtime contract, and the input to the documentation site.

This document establishes the philosophy. OpenAPI 3.1 lives in the application repository as `docs/api/openapi.yaml`, generated incrementally from TypeScript types via `ts-rest`, `tRPC-to-OpenAPI`, or hand-authored where types alone cannot express the semantics. The OpenAPI feeds three downstream consumers: the generated reference site (Redoc, Stoplight Elements, or Docusaurus's OpenAPI plugin), the SDK generation pipeline (OpenAPI Generator producing client libraries in TypeScript, Python, PHP), and the contract-testing suite (Dredd or Schemathesis verifying that the running API matches the spec). Around the generated reference, technical writers maintain handwritten guides — concept pages, integration tutorials, code-sample collections in curl, JavaScript, Python, and PHP. The result is an API documentation surface that is provably current, versioned, and complete, and that scales without proportional documentation headcount.

---

## Table of Contents

1. Why OpenAPI as Source of Truth
2. The OpenAPI Specification — Authoring Workflow
3. Generated Reference vs Handwritten Guides
4. The Four-Language Code Sample Policy
5. API Versioning and Deprecation
6. Changelog Discipline
7. Error Documentation
8. Webhooks and Event Documentation
9. Authentication and Authorization Documentation
10. Rate Limits and Quota Documentation
11. Idempotency, Pagination, and Cursor Semantics
12. SDK Documentation
13. Tooling Stack
14. Common Failure Modes
15. Use Cases
16. Related Topics
17. Sources
18. Audiences

---

## 1. Why OpenAPI as Source of Truth

The alternative to OpenAPI-as-source-of-truth is hand-maintained documentation. Hand-maintained documentation has three failure modes that compound:

**Drift.** An engineer changes a response field. The documentation does not change. The next integration partner reads the documentation, codes against it, and fails in production. The cost of the drift is paid by the partner and ultimately by SalisAuto in support escalations, broken integrations, and reputational damage.

**Incompleteness.** The most-visited endpoints are documented. The long tail is not. A partner trying to use endpoint number 847 finds a half-empty page and either guesses or files a support ticket. Either way is expensive.

**Inconsistency.** Endpoint A's documentation says "returns the invoice object". Endpoint B says "returns a JSON document containing invoice properties". Endpoint C provides no schema. A reader cannot predict the format from page to page, which slows comprehension and erodes trust.

OpenAPI resolves all three. The specification *is* the contract. When the contract changes, the documentation regenerates. When a new endpoint ships, it appears in the documentation by default. When the team enforces a schema requirement on every endpoint, every endpoint has one. The cost of maintaining the documentation is the cost of maintaining the specification — which is, in any well-engineered API, a cost the team is paying anyway for type-safety and SDK generation.

The trade-off is up-front investment. Adopting OpenAPI requires that the engineering team treat the specification as a first-class artefact, write it as carefully as the code, and accept the discipline of keeping it current. The pay-off is a documentation surface that requires near-zero ongoing maintenance for its reference layer, freeing technical writers to focus on the high-judgement work: concept pages, integration guides, tutorials, code samples.

## 2. The OpenAPI Specification — Authoring Workflow

The OpenAPI specification lives at `slis-gms/docs/api/openapi.yaml` (the monorepo path; see `01_documentation_as_code.md` for repository organisation). It is version-controlled, reviewed in PRs, and is the input to every downstream documentation, SDK, and testing process.

How does it get authored? Three patterns are common.

**Pattern A — Code-first.** Engineers write code; type annotations and route decorators generate the OpenAPI specification automatically. Tools: `ts-rest`, `tRPC-to-OpenAPI`, FastAPI's automatic generation, NestJS's `@nestjs/swagger`. Pros: minimal duplication, the spec cannot drift from the code. Cons: the spec is constrained by what the framework can express; some semantics (rich examples, conditional schemas) require manual augmentation.

**Pattern B — Spec-first.** Engineers write the OpenAPI spec by hand; code is either generated from it or validated against it. Pros: the spec is the design document, forces upfront thinking. Cons: heavier authoring burden, requires discipline to keep code in sync.

**Pattern C — Hybrid.** Code generates a base specification; engineers augment with manual descriptions, examples, deprecation notes, and richer schemas via decorators or sidecar files. The augmented file is the source-of-truth published artefact.

SalisAuto uses **Pattern C**. The Express + Zod-based API generates a baseline OpenAPI document from Zod schemas via `zod-to-openapi`. Engineers then add:

- `summary` and `description` for every operation.
- `example` and `examples` for every schema.
- `x-codeSamples` entries for curl, JavaScript, Python, PHP (see section 4).
- `deprecated: true` with a `x-deprecation-date` and `x-replacement` for retiring endpoints.
- `x-internal: true` for endpoints that are part of the API surface but not part of the public contract.

The augmented spec is the file committed. CI validates it on every PR with Spectral (an OpenAPI linter), runs Schemathesis against staging to verify the spec matches the running API, and rebuilds the generated reference on merge.

## 3. Generated Reference vs Handwritten Guides

A common mistake is to treat the generated reference as if it were the entire API documentation. It is not. The generated reference answers "what does endpoint X do?". It does not answer:

- "Where do I start as a new integrator?" — that is a tutorial.
- "How do I implement a refund flow end-to-end?" — that is a how-to.
- "What is idempotency and why does my code need to handle it?" — that is a concept page.
- "How do webhooks work, what are the delivery semantics, what do I do when my server is down?" — that is a concept page with a how-to.
- "What changed in v2 versus v1, and how do I migrate?" — that is a migration guide.

The handwritten guides — concept, tutorial, how-to, migration — wrap the generated reference. They give context. They explain trade-offs. They give the integration partner the mental model they need to use the reference effectively.

SalisAuto's API documentation site is structured as:

```
docs.salisauto.com/api/
├── overview/               (concept)
│   ├── authentication
│   ├── pagination
│   ├── idempotency
│   ├── errors
│   ├── rate-limits
│   └── webhooks
├── tutorials/              (tutorial)
│   ├── first-integration
│   ├── implementing-checkout
│   └── handling-webhooks
├── guides/                 (how-to)
│   ├── refund-flow
│   ├── partial-payments
│   └── customer-management
├── reference/              (generated from OpenAPI)
│   ├── invoices/
│   ├── customers/
│   ├── payments/
│   ├── webhooks/
│   └── ...
├── changelog/
└── migration/
    └── v1-to-v2
```

The reference section is regenerated on every spec change. The other sections are hand-maintained and live in `salisauto-docs/`.

## 4. The Four-Language Code Sample Policy

Every public endpoint has code samples in four languages: **curl**, **JavaScript** (Node + browser-friendly), **Python**, and **PHP**.

Why these four:

- **curl** — the universal lingua franca. Every developer can read it. Demonstrates the raw HTTP contract without language-specific abstractions.
- **JavaScript** — the dominant language for modern integrations. Used by Node backends, by frontend embeds, by serverless functions.
- **Python** — the dominant language for data integrations, scripting, and ML pipelines. Used by analysts, data engineers, automation engineers.
- **PHP** — required for the Saudi and broader MENA market. WordPress, Laravel, custom PHP shops are still the dominant pattern for many workshop-tech integrators and ERP customisations.

(Java, Ruby, Go, .NET are considered but deferred. We add them based on partner demand.)

The samples are stored in the OpenAPI document using the `x-codeSamples` vendor extension:

```yaml
paths:
  /invoices:
    post:
      x-codeSamples:
        - lang: curl
          source: |
            curl -X POST https://api.salisauto.com/v2/invoices \
              -H "Authorization: Bearer $TOKEN" \
              -H "Content-Type: application/json" \
              -H "Idempotency-Key: $(uuidgen)" \
              -d '{"customer_id":"cus_123","amount":15000,"currency":"SAR"}'
        - lang: javascript
          source: |
            const invoice = await salisauto.invoices.create({
              customer_id: 'cus_123',
              amount: 15000,
              currency: 'SAR',
            }, { idempotencyKey: crypto.randomUUID() });
        - lang: python
          source: |
            invoice = salisauto.Invoice.create(
              customer_id='cus_123',
              amount=15000,
              currency='SAR',
              idempotency_key=str(uuid.uuid4()),
            )
        - lang: php
          source: |
            $invoice = $salisauto->invoices->create([
              'customer_id' => 'cus_123',
              'amount' => 15000,
              'currency' => 'SAR',
            ], ['idempotency_key' => $idempotencyKey]);
```

The samples render as a tabbed widget in the reference. The reader can switch tabs without losing scroll position.

Authoring discipline: every new endpoint PR must include the four samples. CI fails if any are missing for a public endpoint. The samples are themselves tested — a separate CI job extracts each sample, replaces variables with test values, and runs against staging.

## 5. API Versioning and Deprecation

SalisAuto's public API is versioned in the URL: `/v1/`, `/v2/`. Major-version increments only. We do not version with headers (too easy to forget), nor with query parameters (too easy to lose during caching).

The lifecycle of a version:

1. **Beta.** Available at `/v3-beta/` with a banner indicating instability. Used by early-access partners. Breaking changes allowed.
2. **General availability (GA).** Promoted to `/v3/`. Backwards-compatibility guarantee starts.
3. **Maintenance.** A newer version is GA. The version receives bug fixes only. Documentation banner indicates "v3 is in maintenance; new integrations should use v4."
4. **Deprecated.** Sunset date announced six months in advance. Documentation flagged. Existing integrations notified via email and dashboard.
5. **Sunset.** Endpoints return 410 Gone. Documentation moves to an "archived" section.

Each version has its own documentation site segment: `docs.salisauto.com/api/v1/`, `/v2/`, `/v3/`. The default landing is the current GA version. Versions in maintenance and deprecated states are clearly marked.

### 5.1 Field-level deprecation

A field within an endpoint can be deprecated without deprecating the endpoint. The OpenAPI schema includes:

```yaml
properties:
  legacy_total:
    type: integer
    deprecated: true
    description: |
      Deprecated as of v2.4. Use `total_amount` instead.
      Will be removed in v3.0 (planned: 2027-01-01).
```

The generated reference renders this with a strikethrough and a callout box.

### 5.2 Endpoint deprecation notices

```yaml
paths:
  /invoices/legacy:
    get:
      deprecated: true
      x-deprecation-date: 2026-04-01
      x-sunset-date: 2027-04-01
      x-replacement: /v2/invoices
      summary: List invoices (legacy)
      description: |
        Deprecated. Use [GET /v2/invoices](/api/v2/reference/invoices/list) instead.
        See the [v1 to v2 migration guide](/api/migration/v1-to-v2).
```

The runtime API includes the deprecation in its response headers, allowing client libraries to surface warnings:

```
Sunset: Sat, 01 Apr 2027 00:00:00 GMT
Deprecation: true
Link: </api/v2/reference/invoices/list>; rel="successor-version"
```

## 6. Changelog Discipline

The API changelog is its own first-class document. It is the single resource a partner consults to determine "what changed since I last looked?".

Structure:

```markdown
# API Changelog

## 2026-05-15 — v2.7

### Added
- `POST /invoices/{id}/refund` — initiate a refund.
- `cursor` parameter on `GET /invoices` for keyset pagination.

### Changed
- `GET /customers` — added `created_after` filter.
- `POST /invoices` — `currency` is now optional; defaults to tenant default.

### Deprecated
- `legacy_total` field on `Invoice` — use `total_amount`.

### Fixed
- `GET /invoices` no longer returns soft-deleted invoices by default.

### Security
- Rotated API key prefix from `sk_` to `sa_live_` (existing keys still work).

## 2026-04-22 — v2.6
...
```

Changelog entries are generated from PR labels and Conventional Commit messages. A PR labelled `api-change` and merged with `feat(api):` produces a changelog entry automatically; the writer reviews and refines before publish.

The changelog is published as:
- A page on the docs site.
- An RSS feed.
- An email digest for opted-in partners.
- A webhook event (`api.changelog.published`) for partners running their own changelog mirror.

## 7. Error Documentation

Every error code that the API can return is documented in a single canonical place: `docs.salisauto.com/api/errors`. The page lists:

| Code | HTTP Status | Description | Typical Cause | Resolution |
|------|-------------|-------------|---------------|------------|
| `invalid_request` | 400 | Request body or params malformed | Missing required field | Check the request schema |
| `unauthorized` | 401 | Token missing or invalid | Expired token | Refresh token |
| `forbidden` | 403 | Token valid but lacks scope | Wrong scope | Request scope |
| `not_found` | 404 | Resource does not exist | Wrong ID | Verify ID |
| `conflict` | 409 | Conflict with existing resource | Duplicate | Use idempotency |
| `rate_limited` | 429 | Quota exceeded | Burst | Retry with backoff |
| `zatca_unavailable` | 503 | ZATCA platform unreachable | Upstream | Retry; we requeue |
| `invalid_zatca_payload` | 422 | ZATCA rejected the invoice | Schema | See details field |

Each row links to a longer page with examples of the error response body, the situations that produce the error, and the recommended client behaviour.

The error catalog is itself generated from a `errors.yaml` file that is the source of truth for both runtime (the API serialises errors from this file) and documentation. A new error cannot be introduced without an entry; CI enforces this.

## 8. Webhooks and Event Documentation

Webhooks have their own documentation surface because they invert the client-server relationship. A webhook reader needs to know:

- **What events exist.** Every event type, with payload schema.
- **What triggers each event.** The user action or system condition.
- **Delivery semantics.** At-least-once, ordering, retry, dead-letter.
- **Signature verification.** How to verify webhook authenticity.
- **Testing.** How to use the webhook simulator or replay-from-dashboard.

The events are catalogued in OpenAPI under `webhooks` (OpenAPI 3.1 supports this natively):

```yaml
webhooks:
  invoice.paid:
    post:
      summary: Sent when an invoice is paid
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/InvoicePaidEvent'
            example:
              id: evt_abc123
              type: invoice.paid
              data:
                invoice_id: inv_xyz789
                amount: 15000
                currency: SAR
                paid_at: '2026-05-15T10:23:00Z'
```

A concept page documents the broader semantics — delivery guarantees, signature format, retry schedule, idempotency keys on the event side.

## 9. Authentication and Authorization Documentation

A page covers:

- The authentication methods available (Bearer token, OAuth 2.0, partner-signed JWT).
- How to obtain a token (dashboard, OAuth flow, partner credentials).
- Scopes — every scope and what it grants.
- Token rotation and revocation.
- Security best practices (server-side only, environment variables, no commit to repo).

This page is referenced from every endpoint's reference page via the "Authentication" section.

## 10. Rate Limits and Quota Documentation

A page documents:

- The rate-limit tiers per plan.
- The headers the API returns (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`).
- The behaviour on limit exhaustion (429 with `Retry-After`).
- The recommended client implementation (exponential backoff, jitter, circuit breaker).

Code samples show the recommended retry loop in each of the four languages.

## 11. Idempotency, Pagination, and Cursor Semantics

Concept pages cover the API-wide patterns:

- **Idempotency.** What it is, why it matters, how to use the `Idempotency-Key` header, what happens on replay.
- **Pagination.** Cursor-based, not offset-based. How to use `cursor` and `limit`. How the response includes `next_cursor`.
- **Filtering.** The supported filter syntax. How to combine filters. The escape rules.
- **Expansion.** How to use `expand[]` to include related objects inline.

These pages are linked from every endpoint reference where the pattern applies.

## 12. SDK Documentation

The SDKs (TypeScript, Python, PHP) are auto-generated from the OpenAPI specification using OpenAPI Generator's customised templates. Each SDK has its own documentation surface:

- Getting started (installation, authentication).
- Reference (auto-generated from spec).
- Examples (hand-written, mirroring the API code samples).
- Migration guides per SDK version.

The SDK documentation lives at `docs.salisauto.com/sdk/<language>/`. It is consistent with the API documentation but tuned to the language idioms — Python documentation uses `snake_case`, TypeScript documentation uses `camelCase`, both refer back to the canonical API reference for the underlying contract.

## 13. Tooling Stack

| Layer | Tool |
|-------|------|
| Specification | OpenAPI 3.1 |
| Spec authoring | Zod schemas + `zod-to-openapi` (codegen baseline), then hand-augmented YAML |
| Spec linting | Spectral with custom SalisAuto ruleset |
| Spec validation | Schemathesis (property-based contract testing) |
| Reference rendering | Docusaurus OpenAPI plugin + Redoc fallback |
| Sample testing | Custom CI job — extract, substitute, execute against staging |
| SDK generation | OpenAPI Generator with custom templates |
| Changelog | Conventional Commits + custom generator |
| Search | Algolia DocSearch with custom faceting |

## 14. Common Failure Modes

**Symptom: The spec says one thing; the API does another.** Cause: hand-authored spec without contract tests. Fix: Schemathesis in CI; differential staging tests.

**Symptom: A new endpoint shipped without docs.** Cause: spec was not updated. Fix: CI step that diffs the running route table against the spec and fails on missing entries.

**Symptom: Samples are out of date with the SDK signature.** Cause: samples hand-maintained separately. Fix: sample-test job runs samples against staging on every PR.

**Symptom: Partners complain that deprecation surprised them.** Cause: no proactive notification. Fix: deprecation pipeline that emails partners six months out, sixty days out, seven days out.

**Symptom: The error reference is incomplete.** Cause: runtime errors not catalogued. Fix: `errors.yaml` as source of truth; runtime uses it; CI enforces coverage.

**Symptom: Webhook signature verification examples don't work.** Cause: implementation diverged. Fix: the webhook page renders a live example using a real key and a real payload, generated at build time from the production signing logic.

## 15. Use Cases

**Use Case 1 — A BNPL partner integrates.** They land on `/api/v2/`. They read the overview, the authentication page, the checkout tutorial. They use the curl samples to verify the contract. They switch to PHP samples for their Laravel implementation. They subscribe to the changelog RSS for ongoing updates.

**Use Case 2 — An internal engineer adds an endpoint.** They write the route handler with Zod schemas. The spec generates automatically. They add a `summary`, `description`, and code samples. CI verifies the spec passes Spectral. The PR merges; the docs site updates; the changelog gets an entry.

**Use Case 3 — A v2 endpoint is deprecated.** The team marks it `deprecated: true` with sunset dates and a replacement reference. The runtime adds Sunset headers. The docs render with a deprecation banner. Partners receive a deprecation email immediately and reminder emails over the six-month horizon.

**Use Case 4 — An acquirer evaluates API quality.** They visit the docs, browse the reference, click through code samples, read the changelog. They observe that every endpoint has full documentation, code in four languages, error responses listed, deprecation policy explicit. They mark API documentation as a strength in the diligence report.

**Use Case 5 — A partner asks for a Java SDK.** The team weighs against the four-language policy. If the demand justifies the additional CI overhead, they add Java to the policy. The OpenAPI Generator produces the Java SDK. Java samples are added to all endpoints. The change is announced in the changelog.

## 16. Related Topics

- `01_documentation_as_code.md` — the CI pipeline that enforces this
- `02_docs_style_guide.md` — voice and tone for API content
- `04_internal_wiki_vs_public_docs.md` — what stays private
- `theme_03_devops_engineering/07_api_versioning.md` — engineering-side versioning practice
- `_TOPIC_FULL/19_api_reference.md` — the API surface itself

## 17. Sources

- OpenAPI Specification 3.1: https://spec.openapis.org
- Spectral: https://stoplight.io/open-source/spectral
- Redoc: https://redocly.com
- Schemathesis: https://schemathesis.readthedocs.io
- Stripe API documentation as exemplar.
- Twilio API documentation as exemplar.
- "Designing Web APIs" — Brenda Jin, Saurabh Sahni, Amir Shevat.
- "The Design of Web APIs" — Arnaud Lauret.

## 18. Audiences

- Backend engineers and API designers
- Technical writers
- Developer-relations engineers
- Integration partners
- Acquirer technical diligence reviewers
- Internal SDK maintainers
