# Integrator Journey: Working with the SalisAuto API End-to-End

## Executive Summary

An integrator is a developer (in-house at a customer, at a partner firm, or independent) who builds software that connects SalisAuto / SLIS-GMS to another system: a customer's accounting platform, an OEM telematics feed, a fleet portal, a parts marketplace, a custom mobile app. Integrators are the most technical of our user personas; they want clear APIs, predictable behaviour, sandbox safety, fast support and respect for their time. This document maps the integrator journey end-to-end: discovery and evaluation, account setup, first hello-world, design of the integration, build, test, certification, production deployment, ongoing operations, and the docs/support touch-points that determine whether the integrator becomes a long-term advocate or an angry ex-customer.

## Table of Contents

1. The Integrator Persona
2. Discovery and Evaluation
3. Account Setup and First Hello-World
4. Designing the Integration
5. Build, Test and Certification
6. Production, Operation and Ongoing
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. The Integrator Persona

Three sub-personas:

| Sub-persona | Context | Motivation | Pain |
|---|---|---|---|
| In-house developer | Customer's IT team | Connect SLIS-GMS to existing systems | Limited time, multiple priorities |
| Partner developer | IP or independent | Building deliverables under SoW | Margin pressure, tight schedule |
| Independent / vibe | Startup or freelance | Build a product on SalisAuto | Self-funded, allergic to friction |

They share traits: literate, pragmatic, short-fuse for bad docs, deep loyalty when the experience is good.

### What integrators want

- Clear API reference.
- Predictable behaviour (versioning, backwards compatibility).
- Fast sandbox / dev environment with realistic data.
- Useful error messages.
- Forums or Slack where engineers answer.
- Production-grade SLAs (uptime, response time).

## 2. Discovery and Evaluation

### Touch-point: docs

A prospective integrator typically discovers SalisAuto via:

- Google search ("SLIS-GMS API", "automotive workshop API KSA").
- Word of mouth in dev communities.
- Customer recommendation.

The landing experience is the **developer portal** at `developers.salisauto.sa`:

- 1-paragraph overview.
- "Try it" interactive Curl.
- Quickstart (target: hello-world in 15 minutes).
- API reference.
- Guides and use-case patterns.
- SDKs (TypeScript, Python, Go, .NET, Java).
- Status page.
- Forum link.

### Evaluation criteria they apply

- Can I get an API key in <10 minutes?
- Can I make a successful API call in <30?
- Are the docs structured (concept / tutorial / reference)?
- Are there real code samples in my language?
- Is there a sandbox with realistic data?
- Is there a community where my questions get answered?
- What is the pricing model?

We aim to answer all in their favour.

## 3. Account Setup and First Hello-World

### Account creation

- Email + verification.
- Profile (name, role, organisation).
- Accept terms (developer ToS).
- Verify phone (basic anti-abuse).

### Sandbox provisioning

Auto-provisioned on signup:

- A sandbox SLIS-GMS workspace with sample data (10 workshops, 50 RTOs, 200 vehicles, 100 customers, parts catalog).
- API key (with restricted scope by default).
- Postman collection downloadable.
- OpenAPI 3.x spec downloadable.

### Quickstart

A 5-step quickstart:

1. Get an API key.
2. Make your first call — list RTOs.
3. Create an RTO.
4. Update the RTO with a labour line.
5. Close the RTO and read the invoice.

Each step has a code block in 5 languages (one click to copy). The page tracks completion (cookie-based) and offers a "what's next" — typically a guide on webhooks or pagination.

```
   Sign-up → Sandbox + API key → Quickstart → First call → First commit

   Target Time-To-First-Success: 22 minutes (P50)
                                 45 minutes (P90)
```

### Telemetry

We track:

- Time from signup to first call.
- First call success/fail.
- Time from first call to first non-quickstart call.
- Drop-off points in quickstart.

The data drives docs and SDK improvements (see `theme_15_documentation_km/19_public_docs_roadmap.md`).

## 4. Designing the Integration

### Integration patterns

The most common integration patterns:

| Pattern | Use case |
|---|---|
| Accounting export | Push closed invoices to QuickBooks / SAP |
| Customer portal | Mirror RTO status in a customer's portal |
| Telematics ingest | Pull vehicle data from a telematics provider |
| Parts marketplace | Connect to external parts catalog |
| Fleet sync | Two-way sync of vehicle/customer with fleet system |
| Custom mobile | Branded mobile app on top of SLIS-GMS APIs |

### Architecture guidance

For each pattern, SalisAuto publishes:

- A reference architecture diagram.
- Webhook events to subscribe to.
- Recommended polling intervals (when webhooks aren't a fit).
- Idempotency and retry guidance.
- Backfill strategies.
- Latency expectations.

### Webhooks

Webhooks are first-class. Events:

- `rto.created`
- `rto.status_changed`
- `rto.closed`
- `invoice.created`
- `payment.received`
- `customer.created`
- `parts.stock.low`

Subscriptions filtered by tenant, type, attribute. Retries with exponential backoff; signed payloads (HMAC); replay window 14 days; dead-letter queue inspectable in the developer portal.

### Rate limits

- Sandbox: 60 req/min/key.
- Production: 600 req/min/key default; configurable per agreement.
- Bulk endpoints: separate, lower frequency.

Rate-limit hits return 429 with `Retry-After` header. SDKs handle gracefully.

### Versioning

- API version in URL (`/v2/`).
- New versions backwards-compatible additions for the lifetime of v2 (2-3 years).
- Breaking changes only in v3, with v2 maintained for 18 months overlap.
- Deprecation notices in headers + changelog.

## 5. Build, Test and Certification

### Build environment

- Sandbox API key with realistic sample data.
- Test webhooks via `developer.salisauto.sa/webhooks` debugger.
- Sample-data generator: reset sandbox, generate scenarios on demand.

### Local development

- Docker image of SLIS-GMS API for offline development (yes — engineering provides a stripped-down container).
- ngrok-friendly webhook callback.

### Testing

- Postman collection with assertions.
- Contract tests via OpenAPI spec.
- Soak / load test sandbox available on request (24h booking).

### Certification

A "SalisAuto Certified Integration" badge — earned by:

- Self-attestation against checklist (auth handling, retries, idempotency, error handling, PII handling, accessibility).
- Code review by SalisAuto integration engineer.
- 30-day soak in pre-production with logging.

Certified integrations are listed in the SalisAuto Integration Marketplace and benefit from co-marketing. Not all integrations need certification; only those distributed to other customers.

## 6. Production, Operation and Ongoing

### Production deployment

- Production API key issued on commercial agreement (customer or partner).
- Webhook endpoint registered.
- Rate limits set.
- Monitoring + alerting recommended (SalisAuto provides example dashboards).

### Observability

The developer portal shows per-key:

- Requests/hour.
- Error rate.
- Latency percentiles.
- Webhook delivery rate.
- Rate-limit hits.

SDKs ship with OpenTelemetry support.

### Status page

`status.salisauto.sa` shows:

- API health.
- Webhook delivery latency.
- Known incidents.
- Maintenance windows.

Integrators can subscribe to RSS/email/SMS.

### Support

- Self-service: docs, forum, sandbox debugger.
- Free tier: forum + community.
- Paid tier: developer support contract (response SLAs).

### Changelog

A public changelog of API additions, fixes, deprecations. RSS-able. Each deprecation flagged 18 months ahead.

```
   Changelog feed:

   v2.41 - 2026-05-10
     + New: bulk RTO update endpoint.
     ~ Fixed: webhook signature with empty body.
     - Deprecated: legacy `parts_lookup_v1` (sunset 2027-05-10).
```

### Long-term

The integrator becomes a community contributor — answering forum questions, writing blog posts about patterns, presenting at SalisAuto's developer events. Many our most-loved docs were initiated by integrators (with our writers polishing).

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Accounting integration.** A 50-workshop chain's CFO needs SLIS-GMS invoices in Microsoft Dynamics. Their in-house developer signs up Tuesday afternoon; gets sandbox + API key in 8 minutes; completes hello-world in 26 minutes; builds the integration over 3 weeks; ships to production with webhooks for `invoice.created`. Year-end close cut from 12 days to 4.

**Use case 2 — Independent app published.** A solo developer builds a workshop-customer mobile app on top of SLIS-GMS public APIs. Signs up, builds in 6 weeks, publishes via the Marketplace under SalisAuto Certified. Generates SAR 4k/month in subscriptions year 1; SalisAuto promotes via co-marketing.

**Use case 3 — Breaking change managed gracefully.** v3 deprecates a legacy endpoint. v2 is maintained for 18 months. Integrators receive in-app notifications, changelog posts, email reminders 90 days, 30 days, 7 days before sunset. Of 240 integrations using the legacy endpoint, 233 migrate in time; 7 are personally outreached. Zero unplanned breakages.

### Related topics

- `17_reseller_onboarding_journey.md` — Reseller path.
- `18_implementation_partner_engagement_journey.md` — IP path.
- `theme_15_documentation_km/16_docs_branding_marketing.md` — Dev portal as brand.
- `theme_15_documentation_km/17_community_forum_design.md` — Developer forum.

### Sources

- *Designing Web APIs* (Brajesh De).
- Stripe API design principles (public).
- Twilio developer docs.
- OpenAPI Specification 3.1.
- SalisAuto API Design Guidelines v2.

### Audiences

- Developer relations (DevRel)
- API engineering team
- Docs team (developer-portal owners)
- Solutions engineering
- Customer success (for integrator outcomes)
