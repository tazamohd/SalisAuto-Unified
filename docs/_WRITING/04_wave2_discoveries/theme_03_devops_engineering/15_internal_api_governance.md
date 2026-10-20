# Internal API Governance — Style Guide, Contract-First Development, and Schema Evolution at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Platform engineers, API engineers, application engineers, architects, SRE, technical leads, engineering managers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

Internal APIs are the connective tissue of the SLIS-GMS platform. They span teams, languages, and release cadences; they outlast their authors; they carry the cost of every poor design choice for years. Without governance, internal APIs drift into inconsistency — different conventions per team, breaking changes that ripple silently, schemas that evolve without contract — and the platform becomes a collection of services that happen to share a network. With governance, internal APIs become a coherent surface: predictable, evolvable, and reliable as integration points. SalisAuto's API governance practice combines a written style guide, a design-review forum, contract-first development with OpenAPI and gRPC schemas as the source of truth, automated breaking-change detection, and a schema evolution discipline that allows the platform to grow without breaking its consumers. This document specifies the practice for senior engineers writing and reviewing APIs.

---

## Table of Contents

1. Why Internal APIs Need Governance
2. The SalisAuto API Style Guide
3. Contract-First Development with OpenAPI and gRPC
4. The API Design Review
5. Schema Evolution and Backward Compatibility
6. Versioning Strategy and Deprecation
7. Tooling — Linting, Mocking, and Breaking-Change Detection
8. Operational Discipline and Anti-Patterns
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Internal APIs Need Governance

A small system has one or two services and a handful of endpoints; consistency is incidental. A growing system has dozens of services, hundreds of endpoints, and many engineers; consistency requires deliberate work. The platform's question is not whether to govern APIs but whether the governance is explicit (a written practice with owners and review) or implicit (whatever each team felt like, with the costs paid by everyone downstream).

The failure modes the team has personally witnessed:

- **Naming inconsistency.** `getUser` in one service, `fetch_user` in another, `users.find` in a third. Every consumer must learn each service's conventions individually. Onboarding cost is high; integration is error-prone.
- **Payload shape drift.** One service returns `{ user: {...} }`; another returns `{ data: {...}, meta: {...} }`; a third returns the user object directly. Consumers must write per-service unwrapping logic.
- **Error model divergence.** One service returns HTTP 400 with `{ error: "string" }`; another returns 200 with `{ success: false, message: "..." }`; a third returns 422 with a structured problem-details document. Consumers cannot write a single error handler.
- **Silent breaking changes.** A service adds a required field to a request payload; consumers' previously-working calls start failing in production with no warning.
- **Schema-as-afterthought.** Endpoints documented by reading the code, not by a published schema. Consumers integrate by guessing; integration tests fail when the implementation drifts from the (mental) documentation.

Each failure pushes the cost from the API author to the API consumers. At a small scale, the cost is absorbed; at the platform's current scale (dozens of services, hundreds of internal consumers, partner integrations), the cost compounds into multi-quarter velocity loss.

The team's governance posture: the platform's APIs are a single design problem, not a collection of independent design problems. The governance practice is what enforces this.

## 2. The SalisAuto API Style Guide

### 2.1 The Document

The style guide is a Git-controlled document in the platform repository. It specifies:

- HTTP API conventions (REST verbs, status codes, URL structure, payload shape).
- gRPC conventions (service naming, method naming, message field conventions).
- Naming conventions (camelCase for JSON, snake_case for path segments, kebab-case for headers).
- Pagination, filtering, and sorting conventions.
- Authentication and authorisation conventions.
- Error model.
- Versioning approach.

The document is the authoritative reference; every API design review checks the proposal against it. Deviations are documented and require explicit justification.

### 2.2 The Core Conventions

A sample of the team's conventions:

- **REST resource URLs are plural, lowercase, kebab-case.** `/api/v1/service-orders/{id}` not `/api/v1/serviceOrder/{id}`.
- **JSON field names are camelCase.** `customerName` not `customer_name`. This is the platform's choice, contrary to some style guides, because the team's primary client languages (TypeScript, Swift, Kotlin) are camelCase-native.
- **Timestamps are ISO 8601 UTC strings with explicit `Z`.** Not Unix epoch, not locale-dependent.
- **Money values are objects.** `{ amount: 12345, currencyCode: "SAR" }` where amount is the smallest currency unit (halalas, in this case). Never floats; never naked numbers without currency.
- **Pagination is cursor-based.** `?cursor=...&limit=N`. Page-number pagination is forbidden for new APIs.
- **Errors use Problem Details (RFC 7807).** `{ type, title, status, detail, instance }`. Custom fields are allowed but must namespace-prefix.
- **HTTP status codes follow the standard semantics.** 200 for success, 201 for creation, 400 for client errors, 401 for missing auth, 403 for insufficient permissions, 404 for missing resources, 409 for conflicts, 422 for validation failures, 500 for server errors. No "200 with success: false."

### 2.3 The Justification for Each Convention

The style guide includes a rationale per convention. This is not pedantry — it is the document's defence against future challenge. When a new engineer asks "why camelCase?", the answer is in the guide; the team does not relitigate the decision.

The rationales serve two audiences: engineers proposing deviations (who must engage with the reasoning) and engineers learning the platform (who get the why, not just the what).

### 2.4 The Living Document

The style guide is versioned. Changes follow the same process as other significant platform changes:

- Proposal as a PR.
- Discussion in the design-review forum.
- Adoption by the architecture committee.
- Communication to all engineering.

Changes apply prospectively. Existing APIs that pre-date a change are grandfathered until they are next revised; the team does not retrofit. This pragma keeps the rate of change manageable.

## 3. Contract-First Development with OpenAPI and gRPC

### 3.1 The Principle

Contract-first means the API's contract — the schema — exists before the implementation. The contract is the design artifact, the documentation, the test target, and the client-generation source. The implementation is verified against the contract, not the other way around.

The alternative — implementation-first, where the schema is generated from code annotations — produces APIs whose contract is whatever the implementation happens to produce. The contract is opaque until the implementation is read; consumer evolution is hostage to implementation refactors.

### 3.2 The Workflow

For a new endpoint:

1. The engineer writes the OpenAPI (or `.proto`) schema for the endpoint.
2. The schema is reviewed in the API design review (next section).
3. The schema is committed to the API repository.
4. The implementation team builds against the committed schema. Consumer teams generate clients from the committed schema in parallel.
5. The implementation's tests verify it against the schema (using OpenAPI validator middleware or gRPC interceptors).
6. The endpoint ships when implementation and schema agree.

The schema is the source of truth at every step. The implementation conforms; the consumers conform; the documentation is the schema.

### 3.3 The OpenAPI Repository

The team maintains a central API repository (`salisauto/apis`) containing every internal HTTP service's OpenAPI document and every gRPC service's `.proto` files. The repository is the single place to find any API contract.

The repository's structure:

```
apis/
├── http/
│   ├── service-orders/
│   │   ├── v1.openapi.yaml
│   │   └── v2.openapi.yaml
│   ├── invoicing/
│   │   └── v1.openapi.yaml
│   └── ...
├── grpc/
│   ├── parts-catalogue/
│   │   └── v1.proto
│   └── ...
├── shared/
│   ├── common-types.yaml      # money, address, pagination
│   └── error-model.yaml
└── README.md
```

Shared types are referenced from individual service schemas; the team's "Money" type, error model, and pagination conventions are defined once.

### 3.4 The Client Generation

From the central repository, the team generates clients for each consumer language. The clients are versioned packages published to the team's internal package registries:

- `@salisauto/api-clients-typescript`
- `salisauto-api-clients-python`
- `com.salisauto.api.clients.kotlin`

Consumer teams import the clients rather than handwriting HTTP calls. The clients carry the schema's types into the consumer's compile-time; a breaking change in the schema is a compile error in the consumer, not a runtime failure in production.

The client generation is part of the API repository's CI; every merge produces a new client release.

## 4. The API Design Review

### 4.1 The Forum

The API design review is a weekly hour-long meeting attended by:

- The API author and their immediate team.
- A platform engineer (representing cross-cutting concerns).
- A senior engineer from each consumer team likely to use the API.
- An architect (rotating).

The meeting reviews schemas submitted in the prior week. The author presents; the attendees critique; the review concludes with one of: approve, approve-with-changes, defer-for-rework.

### 4.2 The Review Criteria

The reviewers check the proposal against:

- The style guide (mechanical conformance).
- The contract's semantic clarity (is it obvious what each endpoint does?).
- The error model (does it cover the realistic failure cases?).
- The evolution path (how will this API grow?).
- The consumer experience (would a new engineer building against this find it intuitive?).
- The performance implications (does the design force N+1 patterns, or does it allow efficient access?).
- The security implications (does the design expose more than it should?).

The criteria are written; the review is not a popularity contest. A schema can pass review with a junior author and fail with a senior author if the design has issues.

### 4.3 The Quality Bar

The team's experience: most schemas pass review with notes; a meaningful minority are deferred for substantive rework; a small fraction are rejected outright (usually because the underlying design needs to be rethought, not because of API-surface issues).

The bar is meant to be high. An API published to the platform is an artifact dozens of teams will read and dozens of consumers will integrate against. The review cost (an hour of review time, perhaps a day of revision) is small compared to the cost of an inconsistent or undebuggable API once shipped.

### 4.4 The Documentation

Every API design review produces a written record: the proposed schema, the discussion notes, the approved or rejected outcome, and the rationale. The record lives in the API repository alongside the schema. Future engineers asking "why does this endpoint have this shape?" have an answer.

## 5. Schema Evolution and Backward Compatibility

### 5.1 The Compatibility Modes

The team distinguishes:

- **Backward-compatible changes** — additions that do not break existing consumers. Adding an optional field. Adding a new endpoint. Adding a new enum value (with caveats — see below). These can ship without coordination.
- **Backward-incompatible changes** — removals or modifications that break existing consumers. Removing a field. Renaming a field. Changing a field's type. Removing an endpoint. Tightening a validation rule. These require coordination and a new major version.

The classification is published in the style guide; engineers know in advance which changes need which process.

### 5.2 The "Required Field" Trap

A common mistake: adding a new required field to a request payload. The author considers it harmless because they own all the callers (they think). The reality: a consumer's pinned client may still be sending requests without the new field, and the change breaks them.

The team's rule: never add a required field to an existing endpoint. Either the field is optional (with a sensible default), or the endpoint is a new version.

### 5.3 The Enum Trap

Adding a new enum value (e.g., a new `OrderStatus` value) seems backward-compatible. It is, for the server adding the value. But for consumers, it may not be — a consumer's switch statement that exhaustively handles known values now encounters an unknown one and may break.

The team's rule: enums are documented as open sets. Consumers must handle unknown values gracefully (default branch, log, continue). New values can be added; consumers' obligation to handle them is in the style guide.

### 5.4 The Field Removal Process

When a field must be removed, the process:

- The field is marked as deprecated in the schema, with a sunset date.
- The deprecation is announced to consumer teams.
- Consumer teams are tracked individually; the API team can see which consumers are still calling with the deprecated field.
- At the sunset date, if all consumers have migrated, the field is removed.
- If consumers have not migrated, the sunset is extended and the consumer teams are escalated.

The sunset is never silent. A field that disappears without notice is a breaking change inflicted by stealth.

### 5.5 The Compatibility Test

The CI pipeline for the API repository runs a compatibility check on every change. The check:

- Compares the changed schema against the prior version.
- Categorises the change as backward-compatible, backward-incompatible, or addition.
- Refuses backward-incompatible changes on the current major version; they must be on a new version.

The team uses `openapi-diff` for HTTP APIs and `buf breaking` for gRPC. The tools catch most issues; edge cases are caught in review.

## 6. Versioning Strategy and Deprecation

### 6.1 The Versioning Approach

The team uses URL versioning for HTTP APIs: `/api/v1/...`, `/api/v2/...`. The choice is contested in industry; the team's reasoning:

- URL versioning is the most visible and least surprising.
- Header-based versioning is harder to debug and harder to cache.
- The team has experienced URL versioning's downsides (multiple versions to maintain) and prefers them to header versioning's debugging cost.

For gRPC, versioning is by package: `salisauto.parts.v1`, `salisauto.parts.v2`. Each major version is a separate `.proto` file, with the underlying service implementing both (or a deprecation shim).

### 6.2 The Major Version Lifecycle

When a major version is introduced:

- v1 enters "maintenance" — bug fixes only, no new features.
- v2 receives new features.
- v1 is announced for sunset with at least 6 months' notice.
- During the overlap, both versions run.
- At sunset, v1 is removed.

The team's discipline: at most two major versions per API are live at once. A third version means v1 is sunset before v3 ships. The discipline avoids the "we have v1, v2, v3, v4 all active" sprawl.

### 6.3 The Deprecation Notice

Deprecation is announced via:

- The schema (using OpenAPI's `deprecated: true`).
- The runtime response (a `Deprecation` and `Sunset` HTTP header, per RFC 8594).
- The API repository's changelog.
- A direct notification to consumer teams.

The runtime headers mean a consumer's monitoring catches deprecation usage even if the team did not read the changelog. The team's dashboards aggregate deprecated-API-usage by consumer, surfacing teams whose migration is overdue.

### 6.4 The Sunset Discipline

Sunset dates are not aspirational. The team has, on occasion, extended a sunset by one quarter to accommodate a consumer's legitimate constraint. The team has not extended a sunset indefinitely. Indefinite extension would erode the credibility of every future sunset.

## 7. Tooling — Linting, Mocking, and Breaking-Change Detection

### 7.1 The Linter

A schema linter runs on every API repository PR. The linter checks:

- Style guide conformance (naming conventions, status codes, payload shapes).
- Schema completeness (every endpoint has a summary, every parameter has a description, every response has an example).
- Reuse (shared types are referenced, not redefined).

The linter catches mechanical issues before the design review; the review's time is spent on design, not pedantry.

### 7.2 The Mock Server

The API repository's CI publishes a mock server for every API. The mock server:

- Serves the OpenAPI document's example responses.
- Validates incoming requests against the schema.
- Returns the documented status codes.

Consumer teams develop against the mock server before the real implementation is ready. The mock is the contract's executable form; if the consumer works against the mock, it will work against the real service (assuming the real service conforms to the schema).

### 7.3 The Compatibility Checker

The compatibility checker runs on every schema change. The check is split:

- `openapi-diff` for HTTP: compares against the prior version, categorises changes.
- `buf breaking` for gRPC: runs the buf toolchain's breaking-change rules.
- Custom rules for SalisAuto-specific conventions (e.g., money objects, problem-detail errors).

The combined output is a per-PR comment summarising what changed and whether it requires a new major version. The PR cannot merge if a breaking change is proposed on the current major.

### 7.4 The Documentation Site

The API repository publishes a documentation site (built from the OpenAPI documents using Redoc) accessible internally. The site is the team's "what APIs do we have?" surface. Search, navigation, and example payloads are all there.

The documentation site is the single answer to "where do I find the API for X?" — superseding the prior model of asking in chat or reading code.

## 8. Operational Discipline and Anti-Patterns

### 8.1 The Anti-Patterns

- **The schema-as-decoration.** A schema is checked in but the implementation deviates from it freely. Countermeasure: server-side schema validation (the OpenAPI middleware), tested in CI.
- **The "internal API doesn't need a contract" mistake.** Engineers assume internal APIs are easier because the team controls both sides. The team controls both sides at any given moment; over a year, teams change, consumers change, the schema is the only stable artifact. Countermeasure: every internal API has a contract.
- **The "small change" exception.** A "small" tweak to a payload that turns out to break a consumer. Countermeasure: every change to a published schema runs the compatibility check.
- **The undocumented consumer.** A consumer integrating against an API without registering. When the API evolves, the consumer is not notified. Countermeasure: consumer registration is part of the integration workflow; the API team can see who calls each endpoint.
- **The "we'll version it later" promise.** An API is published with no version; later, when a breaking change is needed, there is no versioning structure to graceful-migrate. Countermeasure: every API is v1 from day one. No unversioned APIs.

### 8.2 The Architecture

```
              API authors                Consumer teams
                  |                            |
                  v                            v
              Schema (PR)                Client (generated)
                  |                            ^
                  v                            |
            +--------------+                   |
            | Lint + Diff  |                   |
            +------+-------+                   |
                   |                           |
                   v                           |
              API design                       |
                review                         |
                   |                           |
                   v                           |
              Merge to                         |
              apis repo                        |
                   |                           |
                   +----> generate clients ----+
                   |
                   +----> publish mock server
                   |
                   +----> publish docs site
```

### 8.3 The Quarterly API Audit

Each quarter, the platform team audits:

- Every API's version count (how many majors are live?).
- Every deprecated field's consumer usage (who hasn't migrated?).
- Every API's schema-vs-implementation conformance (are servers validating?).
- Every consumer's client version (who's on stale clients?).

The audit surfaces the platform's API debt: where versions linger, where deprecations are stale, where consumers should be nudged. The output is a small set of follow-ups for the next quarter.

### 8.4 The Maturity Curve

- **Stage 0:** No style guide; every API is a snowflake.
- **Stage 1:** Style guide exists but is poorly enforced.
- **Stage 2:** Style guide enforced via review; contracts are written.
- **Stage 3:** Contract-first is the default; clients are generated; mocks are published.
- **Stage 4:** Schema evolution is disciplined; deprecation is observed.
- **Stage 5:** API debt is actively retired; the platform's API surface is coherent.

SalisAuto is at Stage 4, with Stage 5 emerging as the team retires the last unversioned APIs from the early platform.

## 9. Use Cases

### Use Case 1 — The Parts Catalogue Versioning

The parts catalogue API was rebuilt in Q2 2025. The v2 schema introduced richer query semantics, a new pagination model, and a structured pricing object. The team published v2 alongside v1, generated new clients, announced v1's sunset for Q1 2026, and tracked consumer migration via the deprecated-usage dashboard. Three of seven consumer teams migrated in the first quarter; the team's outreach in Q3 2025 brought three more; the final consumer migrated in Q4 2025; v1 was sunset on schedule. No consumer was surprised.

### Use Case 2 — The Breaking-Change Refusal

In Q3 2025, an engineer proposed adding a required `customerId` field to a service order creation endpoint. The CI's compatibility check flagged the change as breaking; the PR was refused. The engineer revisited: made the field optional with a default value derived from the existing `garageId` field, and the change merged compatibly. A consumer team that was still in development would have broken; the check prevented the breakage from reaching them.

### Use Case 3 — The Schema-First Onboarding

A new engineer joined the team in Q4 2025 and was tasked with building a feature that consumed the invoicing API. Before writing code, they read the OpenAPI schema and the documentation site, generated a TypeScript client, and ran their first integration against the mock server. By the end of week one, their code was making calls against the real service. The prior model — read someone's code, ask in chat, integrate by guessing — would have taken longer and produced more bugs.

## 10. Related Topics

- `03_dependency_management.md` (this theme) — Generated clients as managed dependencies.
- `06_developer_experience_dx.md` (this theme) — API documentation as a DX investment.
- `08_database_migration_safety.md` (this theme) — Schema evolution parallels.
- `09_test_pyramid_strategy.md` (this theme) — Contract tests against published schemas.
- `12_compliance_as_code.md` (this theme) — Policies that enforce style-guide conformance.
- `_TOPIC_FULL/04_platform_architecture.md` — Platform architecture the APIs structure.
- `_TOPIC_FULL/22_release_engineering.md` — Release of the API repository's artifacts.

## 11. Sources

- Google. *AIP (API Improvement Proposals).* https://google.aip.dev
- Microsoft. *REST API Guidelines.* https://github.com/microsoft/api-guidelines
- Zalando. *RESTful API Guidelines.* https://opensource.zalando.com/restful-api-guidelines
- Stripe and Twilio. *Public API design patterns* (the team's reference for consumer-friendly design).
- OpenAPI Initiative. *OpenAPI Specification v3.1.*
- buf.build. *Protobuf style guide and breaking-change rules.*
- IETF. *RFC 7807 Problem Details for HTTP APIs.*
- IETF. *RFC 8594 Sunset HTTP Header.*
- Geoffrey Sparks. *Designing Data-Intensive Applications* (chapter on schema evolution). O'Reilly, 2017.
- Internal: SalisAuto API style guide and design-review records.

## 12. Audiences

- **Platform engineers** — own the API repository, the tooling, the style guide.
- **API engineers** — author schemas; participate in design review.
- **Application engineers** — generate and consume clients; participate in design review.
- **Architects** — review high-impact APIs and own cross-cutting consistency.
- **Technical leads** — represent consumer teams in design review.
- **SRE** — operate the runtime validation and the deprecation-usage dashboards.
- **Engineering managers** — defend the design-review cadence against pressure to skip.
- **New-hire engineers** — read the style guide and consume the docs site during onboarding.
