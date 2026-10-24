# 37 — API Strategy & Developer Relations Plan

## 1. Principles

1. APIs are products — they have product managers, roadmaps, and SLAs.
2. Public APIs are versioned, documented, and deprecated honestly.
3. Webhooks are first-class; outbound integrations are not afterthoughts.
4. We do not break integrators silently.
5. DevRel is a customer-facing function, not a marketing function.

## 2. Audience

- Customer-side developers (chain IT teams integrating SLIS-GMS to corporate ERP)
- Channel resellers building thin custom UIs
- Accounting partners syncing books
- Insurance partners attaching claims data
- Parts suppliers integrating catalogs
- Future marketplace developers

## 3. API surface

- Public REST API (GA M16)
- Webhooks for state-change events
- OAuth 2.0 + API key authentication
- Granular scopes mapped to in-product roles
- Rate limiting per tier with documented limits
- Idempotency keys on writes
- Pagination via cursors
- Errors with structured codes + remediation links

## 4. Resource model

- Tenants
- Users
- Customers
- Vehicles
- Job cards (with sub-resources: services, parts, photos)
- Invoices
- Payments
- Appointments
- Parts master + inventory
- Suppliers + purchase orders
- Reports (subset)

## 5. Versioning policy

- Date-based versioning (e.g. `2026-06`)
- Minimum 12 months of overlap per major change
- Deprecation announced via console, email, and changelog
- Sunset emails T-180 / T-90 / T-30 / T-7
- Backwards-compatible minor changes do not bump version

## 6. SLAs

- Availability: 99.9%
- Latency: GET P95 < 300 ms; POST P95 < 800 ms
- Webhook delivery: 99% within 60 seconds; 99.99% within 24 hours with retries
- Status page: status.salisauto.com
- Incident notifications to subscribers

## 7. Developer portal

- developers.salisauto.com
- Documentation (English primary, Arabic for key sections)
- Reference (OpenAPI auto-generated)
- Guides (quickstart, common integrations, security)
- Recipes (popular use-cases)
- Sandbox tenant access
- API key + OAuth client management
- Webhook tester
- Changelog
- Status feed

## 8. SDKs

- Official SDKs:
  - Node / TypeScript
  - Python
- Community-supported:
  - PHP (encouraged via partner)
  - .NET (encouraged via partner)
- Versioning aligned with API version

## 9. Webhooks

- Event types tied to lifecycle moments
- Delivery: signed payloads (HMAC-SHA256)
- Retries with exponential backoff (up to 24 hours)
- Dead-letter visibility for failed events
- Replay tool for last 7 days

## 10. Authentication & authorization

- OAuth 2.0 (auth code, client credentials)
- API keys for server-to-server with limited scopes
- Tenant isolation enforced server-side; clients can't escape
- Scopes mapped to roles, not features (least privilege)

## 11. Rate limiting

- Per-tier limits documented
- 429 response with `Retry-After`
- Burst allowance
- Optional concurrency limits for write endpoints

## 12. Errors and observability for integrators

- Standard error envelope
- Request IDs for support
- Per-tenant usage analytics in console
- Webhook delivery logs
- Audit log of API key usage

## 13. DevRel programs

- Public quickstart and tutorial library (Arabic + English)
- Integration spotlight: monthly post highlighting partner integrations
- Hackathons (Y2+): 2 per year
- Office hours: weekly drop-in for partners
- Partner certification (plan 17)
- Conference sponsorships where developer audiences are present

## 14. Beta program

- New endpoints ship behind a "beta" flag
- Beta SLA: best-effort; possible breaking changes
- Graduation criteria documented
- Beta sunset never silent

## 15. Pricing

- Public API access included in Pro tier and above
- High-volume usage metered above tier ceiling
- Webhook usage free up to fair-use limit
- Sandbox is free

## 16. Internal API discipline

- Public API standards apply to internal APIs as well (eventual consistency)
- Internal-only endpoints prefixed `/internal/`
- Internal endpoints documented and reviewed

## 17. Security

- TLS 1.2+
- Mutual TLS for high-trust partners (optional)
- IP allow-listing per tenant request
- Anomaly detection on API key usage
- Rotation reminders for long-lived keys

## 18. KPIs

| KPI | Target |
|---|---|
| Active integrations | >= 25 by Y2 |
| API uptime | >= 99.9% |
| Latency P95 (GET) | < 300 ms |
| Webhook delivery success | >= 99% within 60s |
| Documentation NPS | > 50 |
| Time-to-first-call from sandbox signup | < 30 min |
| Breaking changes outside policy | 0 |
| Beta-to-GA cycle (median) | < 6 months |
