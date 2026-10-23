# API Versioning Strategy — Contracts, Deprecation, Client Compatibility

**Document type:** Engineering practice deep dive
**Audience:** Backend engineers, mobile engineers, integration partners, API consumers, customer-success engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/28_api_surface.md`, `_TOPIC_FULL/11_mobile_apps.md`

---

## Executive Summary

SalisAuto's API surface — 1,198 endpoints across the core monolith, plus webhooks, plus the public partner API, plus the React Native mobile contract — is large enough that ad-hoc evolution would produce constant breakage. A garage that integrated against a job-card endpoint two years ago expects that integration to keep working when SalisAuto ships v15 next month. A mobile app installed on a service-advisor's phone last year cannot be field-updated overnight. An enterprise customer's ERP integration was paid for; breaking it without warning is a contract violation. This document is the deep reference for how SalisAuto evolves the API without breaking its consumers: URI versioning for the public surface, internal-evolution conventions for the private surface, the 12-month deprecation sunset policy, the client compatibility matrix, the mobile-app version pinning approach, and the contract-management discipline that keeps the API a product rather than an implementation detail. It is written for an engineer who is about to make a change that affects an API consumer.

---

## Table of Contents

1. The API Surfaces and Their Audiences
2. Versioning Approaches — URI vs Header vs Date
3. SalisAuto's Chosen Approach Per Surface
4. The Breaking-Change Definition
5. The Deprecation and Sunset Policy
6. The Client Compatibility Matrix
7. Mobile App Version Pinning
8. Contract Management for Enterprise Integrators
9. Versioning Events and Webhooks
10. The OpenAPI Spec as the Source of Truth
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The API Surfaces and Their Audiences

### 1.1 The Four Surfaces

SalisAuto exposes APIs to four distinct audiences:

| Surface | Consumer | Stability requirement |
|---|---|---|
| Internal API (`/api/*`) | The SalisAuto React frontend | Co-deployed; can change with the frontend |
| Mobile API (`/api/mobile/v*/`) | React Native iOS/Android apps | Must support multiple installed versions |
| Public API (`/v*/public/*`) | Enterprise customers, partners, integrators | 12-month deprecation; high stability |
| Webhooks (outbound) | Enterprise customers' systems | Versioned per subscription |

The stability requirement differs dramatically across surfaces. The internal API can change daily; the public API must be stable for years.

### 1.2 The Internal API — Co-Deployed Discipline

The internal `/api/*` surface (the 1,198 endpoints the monolithic React frontend uses) is co-deployed with the frontend. They ship together. Backwards compatibility is not a property of individual endpoints; it is a property of the deploy. A change that breaks an endpoint and the frontend together is fine.

That said, the team enforces a "no breaking changes mid-deploy" rule. During a blue/green deploy, BLUE and GREEN must serve overlapping requests; a breaking change between them would cause user-facing errors. Backwards-compatible changes (adding fields, adding optional parameters) are safe; renames and removals require a multi-deploy migration.

### 1.3 The Mobile API — Multi-Version Support

The mobile API (`/api/mobile/v1/`, `/api/mobile/v2/`) supports multiple installed app versions in the wild. A field service technician's iPad may run v18.2 of the iOS app, which speaks `/api/mobile/v2/`. The same backend serves the React Native app's v19.0 which speaks `/api/mobile/v3/`. Both versions must work simultaneously.

The mobile API supports the previous three major versions at any time. Older versions are sunset with a 90-day in-app warning followed by a hard cut-off.

### 1.4 The Public API — Enterprise Contracts

The public API (`/v1/public/*`, `/v2/public/*`) is what enterprise customers and partners integrate against. It carries explicit contracts: an enterprise SOW may guarantee API stability for the contract term. Breaking changes go through a 12-month deprecation cycle.

### 1.5 Webhooks — Versioned Subscriptions

Outbound webhooks are versioned per subscription. A customer registers a webhook with `version=2`; they continue to receive v2 payloads until they upgrade their subscription. New versions ship without disturbing existing subscribers.

## 2. Versioning Approaches — URI vs Header vs Date

### 2.1 The Three Approaches

**URI versioning** — `/v1/customers`, `/v2/customers`. Pros: visible, cacheable, browsable. Cons: cluttered URLs, version is a routing concern.

**Header versioning** — `Accept: application/vnd.salisauto.v2+json`. Pros: clean URLs, separation of concerns. Cons: harder to test (every curl needs the header), invisible in browser dev tools.

**Date versioning** — `Accept-Version: 2025-11-01` (Stripe's approach). Pros: precise pinning, granular evolution. Cons: complex to implement, hard to communicate.

### 2.2 The Trade-Off Analysis

| Property | URI | Header | Date |
|---|---|---|---|
| Discoverability | High | Low | Low |
| Cacheability | High (URL is the cache key) | Requires Vary | Requires Vary |
| Browser-friendly | Yes | No | No |
| Test-friendly | Yes | Moderate (header required) | Moderate |
| Granularity | Coarse | Coarse | Fine |
| Implementation complexity | Low | Moderate | High |
| Adoption by major APIs | Twitter, GitHub | GitHub (also offers), Stripe (deprecated) | Stripe, Twilio |

### 2.3 SalisAuto's Choice

SalisAuto uses **URI versioning** for the public API and **header versioning** for the internal API:

- **Public API:** `/v1/public/*`, `/v2/public/*`. Major versions only; minor evolution is additive within a major version.
- **Mobile API:** `/api/mobile/v2/*`, `/api/mobile/v3/*`. Major versions only.
- **Internal API:** Single namespace `/api/*`; version negotiated via the optional `X-Api-Version` header (defaults to current). Used only when an internal endpoint needs a parallel-shape evolution.
- **Webhooks:** Subscription-level version with payload header `X-SalisAuto-Webhook-Version`.

The decision favours URI versioning for predictability and partner-friendliness. The internal API's header versioning is rarely used in practice.

## 3. SalisAuto's Chosen Approach Per Surface

### 3.1 Public API Detail

```
https://api.salisauto.com/v1/public/customers
https://api.salisauto.com/v1/public/job-cards
https://api.salisauto.com/v1/public/invoices

https://api.salisauto.com/v2/public/customers
https://api.salisauto.com/v2/public/job-cards
```

Major version bumps happen when:

- A field is removed or renamed.
- A field's semantic changes (a string becomes an enum, a number's unit changes).
- An endpoint is removed.
- The authentication scheme changes.
- The error response shape changes.

Major version bumps do NOT happen for:

- Adding a new endpoint.
- Adding a new field to a response.
- Adding a new optional parameter.
- Adding a new error code (provided the error code is in a structured place clients can ignore).

### 3.2 Mobile API Detail

The mobile API is divergent from the internal API for two reasons:

- It is optimised for mobile constraints (smaller payloads, fewer round-trips, offline-tolerant).
- It must support multiple app versions in production simultaneously.

```
/api/mobile/v2/job-card/list
/api/mobile/v3/job-card/list
```

Each mobile API version is implemented as a separate set of route handlers. Common business logic lives in shared service layer functions; the route handlers translate between mobile-specific shapes and the canonical shapes.

### 3.3 Internal API Detail

The internal API is single-namespace:

```
/api/customers
/api/job-cards
/api/invoices
```

Header-based versioning is reserved for endpoints that need parallel evolution within the same release. Example: a major shape change to `/api/job-cards/:id/state` is shipped as `X-Api-Version: 2` while the frontend is being migrated; the default `X-Api-Version: 1` continues to serve the previous shape until the migration completes; then the v1 handler is removed.

## 4. The Breaking-Change Definition

### 4.1 What Counts as Breaking

A change is breaking if it could cause a previously-working client to fail or to receive incorrect data. The team has a precise checklist:

| Change | Breaking? |
|---|---|
| Add a new endpoint | No |
| Add a new optional query parameter | No |
| Add a new optional body field | No |
| Add a new field to a response | No (clients should ignore unknown fields) |
| Add a new value to an enum (response only) | Borderline — must be documented |
| Add a new required query parameter | Yes |
| Add a new required body field | Yes |
| Rename a field | Yes |
| Change a field's type (string → number, etc.) | Yes |
| Change a field's unit (cents → minor units) | Yes |
| Remove a field | Yes |
| Remove an endpoint | Yes |
| Change the URL of an endpoint | Yes |
| Change the HTTP method | Yes |
| Change the authentication scheme | Yes |
| Change pagination shape | Yes |
| Change error response shape | Yes |
| Change rate-limit headers | Borderline — document |
| Tighten input validation (reject previously-accepted input) | Yes |
| Loosen input validation (accept previously-rejected input) | No |
| Add a new error code | Yes if clients switch on code; document |

### 4.2 The Borderline Cases — Documented

The "borderline" cases are handled via explicit documentation. Enum additions, for example, are listed in the changelog with a note like "clients should treat unknown enum values gracefully." Clients written defensively (the standard guidance) won't be affected.

### 4.3 The Code Review Gate

PR review includes a checkbox: "Is this a breaking change?" If yes, the PR requires:

- Documentation of the breaking change in the version's changelog.
- A migration guide for clients.
- Confirmation that the major version is being bumped (or that the change is internal-only).
- Sign-off from the API product manager (one of the senior engineers, in SalisAuto's small org).

## 5. The Deprecation and Sunset Policy

### 5.1 The 12-Month Sunset Window

The default deprecation policy for the public API:

```
Day 0:     Deprecation announced. Endpoint marked deprecated in OpenAPI;
           Sunset header added; changelog published; email sent to all
           customers using the deprecated endpoint.

Day 30:    Reminder email; in-app banner shown to admins of affected garages.

Day 180:   "Six months remaining" email; account manager outreach for
           enterprise customers.

Day 270:   "Three months remaining" email; CSV report of remaining
           consumers sent to product team.

Day 330:   "30 days remaining" email; daily reminder; per-customer
           outreach for any still-active integrations.

Day 365:   Sunset. Endpoint returns 410 Gone. Customers still
           integrating are notified individually.
```

For changes specifically about security (a vulnerable authentication scheme), the timeline is compressed; the team has accelerated to 90 days in past incidents.

### 5.2 The Deprecation Signals

Multiple signals notify clients of deprecation:

**HTTP headers:**

```
Deprecation: true
Sunset: Sun, 31 May 2027 00:00:00 GMT
Link: <https://docs.salisauto.com/migration/v1-to-v2/customers>; rel="deprecation"
```

These follow IETF draft `draft-ietf-httpapi-deprecation-header` for `Deprecation` and RFC 8594 for `Sunset`.

**OpenAPI spec:** Deprecated endpoints are marked `deprecated: true` with an `x-sunset` extension.

**Changelog:** Every release includes a deprecation section listing what's newly deprecated.

**Email:** Customer's API admin contact receives email notifications at each milestone.

**In-app:** Garage admins see a banner if their tenant's integrations use deprecated endpoints.

### 5.3 The Usage Tracking

The team tracks deprecated-endpoint usage:

- Per-endpoint counter of requests.
- Per-tenant counter of requests to the deprecated endpoint.
- Last-call timestamp per (tenant, endpoint).

The dashboard surfaces who is still calling deprecated endpoints, by tenant. The customer-success team uses this for outreach.

### 5.4 The Sunset Itself

At sunset, the endpoint returns:

```
HTTP/1.1 410 Gone
Content-Type: application/json
Link: <https://docs.salisauto.com/migration/v1-to-v2/customers>; rel="deprecation"

{
  "error": "endpoint_sunset",
  "message": "This endpoint was deprecated on 2026-05-31 and sunset on 2027-05-31. See the migration guide.",
  "migration_url": "https://docs.salisauto.com/migration/v1-to-v2/customers",
  "replacement_endpoint": "/v2/public/customers"
}
```

For tenant-specific extensions (an enterprise customer with a contractual extension), the endpoint continues to work for that tenant only, with a longer sunset date.

## 6. The Client Compatibility Matrix

### 6.1 The Matrix

The compatibility matrix documents which client versions work against which API versions:

| Client | Min API | Max API | Sunset of client |
|---|---|---|---|
| Web app v14.0+ | internal-current | internal-current | n/a (always current) |
| iOS app v18.0 | mobile/v2 | mobile/v3 | 2026-09-30 |
| iOS app v19.0 | mobile/v3 | mobile/v3 | 2027-06-30 |
| iOS app v20.0 | mobile/v3 | mobile/v4 | 2028-06-30 |
| Android app v18.0 | mobile/v2 | mobile/v3 | 2026-09-30 |
| Android app v19.0 | mobile/v3 | mobile/v3 | 2027-06-30 |
| React Native app v1.0 | mobile/v3 | mobile/v4 | 2028-12-31 |
| Public API consumer (any version) | tier-dependent | tier-dependent | per-version sunset |

The matrix is published in the developer documentation.

### 6.2 Client Identification

Every client request carries identification headers:

```
User-Agent: SalisAuto-iOS/19.2.1 (iPhone15,3; iOS 17.4)
X-Client-Id: salisauto-mobile-ios
X-Client-Version: 19.2.1
X-Build: 19021
```

The server logs these. The dashboard surfaces the distribution of client versions in flight; this drives the "should we sunset v2 mobile yet?" decision (we won't sunset if there's still 5% of traffic on v2).

### 6.3 Forced Upgrades

For security-critical bug fixes, the client may receive a forced-upgrade response:

```
HTTP/1.1 426 Upgrade Required
X-Force-Upgrade: 1
X-Minimum-Version: 18.5.0
X-Upgrade-URL: https://apps.apple.com/app/salisauto/id...

{
  "error": "client_upgrade_required",
  "message": "This version of the app contains a security issue. Please update to continue.",
  "minimum_version": "18.5.0"
}
```

The mobile app handles this by showing a non-dismissable upgrade prompt linking to the App Store.

## 7. Mobile App Version Pinning

### 7.1 The Problem

Mobile apps update on the user's terms. Some users update daily; some never update unless forced. A field deployment may have iPads frozen at a specific version because a workshop admin doesn't want change. SalisAuto must accommodate the long tail without supporting it forever.

### 7.2 The Strategy

- **Support the current major and the previous two** — at any time, three major versions of the mobile API are in service.
- **Soft-deprecate the third-oldest** when the newest ships — show an in-app upgrade prompt; do not block.
- **Hard-sunset the fourth-oldest** at 12 months after its release.

Currently in 2026, this means iOS 18, iOS 19, and iOS 20 are all supported (mobile/v2, v3, v4 respectively). iOS 17 would be hard-sunset.

### 7.3 The Per-Version Endpoint Implementation

Each mobile API version has its own route handlers, importing shared service-layer functions:

```typescript
// server/routes/mobile/v3/job-cards.ts
router.get('/job-card/list', authenticateMobile, async (req, res) => {
  const cards = await jobCardService.listForUser(req.user, req.query);
  res.json({
    items: cards.map(toMobileV3Shape),
    has_more: cards.length === req.query.limit,
  });
});

// server/routes/mobile/v2/job-cards.ts
router.get('/job-card/list', authenticateMobile, async (req, res) => {
  const cards = await jobCardService.listForUser(req.user, req.query);
  res.json({
    job_cards: cards.map(toMobileV2Shape),  // different shape than v3
    total: cards.length,
  });
});
```

The shape conversion is the boundary; the business logic is shared.

### 7.4 Feature Gating by Client Version

A new feature ships in the API only when the client that needs it has reached majority adoption. The team uses a feature-flag check on the client version:

```typescript
const supportsRealTimeJobCardSync = compareVersions(req.clientVersion, '19.1.0') >= 0;
if (supportsRealTimeJobCardSync) {
  // emit the realtime subscription
}
```

This pattern prevents server-side features from racing ahead of client capability.

## 8. Contract Management for Enterprise Integrators

### 8.1 The Enterprise Integrator Profile

A typical enterprise integrator: a multi-branch dealer-service group whose internal ERP system pulls SalisAuto data nightly into their data warehouse, with a subset of operations pushed back into SalisAuto (creating job cards from their customer-relationship system, etc.). The integration was set up by their IT team and is rarely touched.

### 8.2 The Contractual Commitments

Enterprise contracts typically include:

- **Stability commitment.** The major API version they integrate against will be supported for at least the contract term (often three years).
- **Notice of deprecation.** At least 12 months' written notice before any breaking change affecting their integration.
- **Migration support.** A SalisAuto engineer is available to support migration to a new major version (limits in the contract).
- **Test environment.** A staging environment matching production where the customer can validate before promoting.
- **SLA on the API.** Same 99.5% / 99.95% / 99.99% tier as the platform overall.

### 8.3 The Per-Customer API Key

Enterprise integrators use long-lived API keys (rather than per-request JWTs). Each key:

- Is scoped to one tenant.
- Carries a name (the integrating system).
- Carries a list of permitted scopes (e.g., `read:job-cards`, `write:customers`).
- Has a rotation cadence (annual by default; tightened on incident).

API key usage flows through structured audit logs.

### 8.4 The Customer-Facing Changelog

The public API has its own changelog at `docs.salisauto.com/api/changelog`. Every entry includes:

- Version.
- Release date.
- New features (additive).
- Deprecations.
- Breaking changes (with major-version association).
- Bug fixes.

The customer's API admin contact can subscribe to changelog emails (one per release).

### 8.5 Pre-Release Access

For major API versions, enterprise integrators can access a pre-release version 90 days before GA:

- Available on a staging environment matching the future production behaviour.
- Their integration can be tested.
- Feedback shapes the final shape (within reason; the team won't bend the data model for one integrator).

## 9. Versioning Events and Webhooks

### 9.1 Webhook Subscription Versioning

When a customer creates a webhook subscription, they specify the version:

```http
POST /v2/public/webhooks
Content-Type: application/json

{
  "url": "https://customer.example.com/webhooks/salisauto",
  "version": "2",
  "events": ["job-card.state-changed", "invoice.paid"],
  "secret": "..."
}
```

The subscription is pinned to version 2. New event versions ship without affecting this subscription.

### 9.2 The Webhook Version Header

Every delivered webhook carries the version header:

```
POST /webhooks/salisauto HTTP/1.1
Host: customer.example.com
Content-Type: application/json
X-SalisAuto-Signature: ...
X-SalisAuto-Webhook-Version: 2
X-SalisAuto-Event-Type: job-card.state-changed
X-SalisAuto-Delivery-Id: dly_abc123

{
  "id": "evt_xyz",
  "type": "job-card.state-changed",
  "version": "2",
  ...
}
```

### 9.3 Webhook Migration

When a new webhook version ships:

- Existing subscriptions continue with the pinned version.
- New subscriptions can opt for the new version.
- Subscriptions can be migrated via API call to a new version.
- Old versions are sunset on the same 12-month cycle as the public API.

## 10. The OpenAPI Spec as the Source of Truth

### 10.1 Spec-Driven Development

For the public API and the mobile API, the OpenAPI spec is the source of truth. The workflow:

1. PR proposes a change to the OpenAPI spec (`openapi/public-v2.yaml` or `openapi/mobile-v3.yaml`).
2. Spec change is reviewed.
3. PR merges; CI generates TypeScript types from the spec.
4. PR implements the change in route handlers, validated against the generated types.
5. PR adds tests verifying the implementation matches the spec.
6. PR ships.

The codegen approach (using `openapi-typescript`) means the types are guaranteed to match the spec.

### 10.2 Spec Validation

CI runs `swagger-cli validate` and `redocly lint` against every spec change. The team enforces:

- Every endpoint has a description.
- Every parameter has a description.
- Every response has examples.
- Every endpoint has an `operationId`.
- Authentication is declared per endpoint.
- Error responses are documented.

### 10.3 Generated SDKs

The OpenAPI spec is the input to generated client SDKs:

- TypeScript SDK (`@salisauto/api-client`) — used by the React Native app and some internal tooling.
- Python SDK (`salisauto-python`) — used by data-engineering consumers.
- Postman collection — generated automatically; published for ad-hoc API exploration.

### 10.4 The Documentation Portal

`docs.salisauto.com/api/v2` renders the OpenAPI spec via Redocly's documentation portal. The portal includes:

- Per-endpoint try-it-now (authenticated against the customer's tenant).
- Code samples in curl, JavaScript, Python, PHP, and Java.
- The changelog.
- The deprecation policy.
- The compatibility matrix.

## 11. Use Cases

### Use Case 1 — Enterprise Customer Notified of v1 Sunset

An enterprise customer integrated against `/v1/public/job-cards` two years ago. The team announces v1 sunset twelve months out. The customer's account manager schedules a kickoff with their IT lead. The CS engineer runs a diff between the customer's actual usage and the v2 spec. The migration scope is bounded (three endpoints affected; field renames are the main change). The customer's IT team budgets eight weeks for the migration; the customer-success engineer is available for questions. The migration completes four months before sunset.

### Use Case 2 — Mobile App Forced Upgrade

A security vulnerability is discovered in iOS v17.3 of the app. The fix ships as v17.4. The server is configured to return 426 to any client below v17.4 — affecting roughly 2% of installed apps. Users see the upgrade prompt; most upgrade within 24 hours. A small number do not (frozen field-deployed devices); their workshop admin is contacted by customer success and the upgrade is coordinated.

### Use Case 3 — Adding a Field to the Customer Object

The team adds `customer.preferred_language` to the customer response. This is non-breaking. The spec is updated, the TypeScript types regenerate, the codegen SDKs update on the next release. No deprecation needed; no consumer impacted. The changelog notes the addition.

### Use Case 4 — Renaming Total to TotalMinorUnits

A field rename — `total: 250.00` (SAR) becomes `total_minor_units: 25000` (halalas). This is a breaking change. The team:

- Adds the new field while keeping the old.
- Documents the old as deprecated.
- Updates the OpenAPI spec.
- Communicates via email to public-API consumers.
- Waits 12 months.
- Sunsets the old field; bumps to v2.

### Use Case 5 — Webhook Version Migration

A customer's webhook subscription is on v1. The team ships v2 webhooks with a richer payload (more fields). The customer evaluates v2 and decides to migrate. They call `POST /v2/public/webhooks/sub_abc/migrate` and specify version 2. From that point, deliveries to that subscription carry v2 payloads. The team's audit log records the migration.

## 12. Related Topics

- `00_theme_overview.md` — Strategic context.
- `01_cicd_pipeline.md` — How API changes deploy.
- `06_realtime_event_driven_architecture.md` — Event taxonomy and versioning.
- `_TOPIC_FULL/28_api_surface.md` — Endpoint inventory.
- `_TOPIC_FULL/11_mobile_apps.md` — Mobile app context.

## 13. Sources

- *API Design Patterns.* JJ Geewax. Manning, 2021.
- IETF `draft-ietf-httpapi-deprecation-header` (current draft 2025).
- RFC 8594 — The Sunset HTTP Header Field.
- OpenAPI Specification 3.1.x (2024–2025).
- Redocly documentation (2025).
- Stripe API versioning case study (public blog, 2017–2025).
- GitHub API versioning case study (public docs, 2025).

## 14. Audiences

- **Backend engineers** — primary owners; reference for every API-shape PR.
- **Mobile engineers** — version-pinning discipline.
- **Customer-success engineers** — migration support.
- **Integration partners** — contract reference.
- **API consumers (enterprise)** — what to expect.
- **Engineering leadership** — public commitment reference.
