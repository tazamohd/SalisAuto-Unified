# Partner API Onboarding

| | |
|---|---|
| **Audience** | Partner and customer developers, technology partners, integration consultants, developer-relations staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_integration_catalogue.md`, `03_payments_sms_and_whatsapp_integrations.md`, `../../salisauto_Partner_Enablement_Bundle19/03_integrator_technical_onboarding.md` |

## Summary

This is the technical onboarding path for anyone building against the SALIS AUTO API: how authentication works today, how the API is organised, the limits and conventions, how webhooks and the sandbox behave, and the versioning and support commitments from the API strategy. It distinguishes what the platform exposes now (session and JWT auth, OpenAPI at `/openapi.json`) from what the API strategy commits to at general availability (OAuth 2.0 scopes, date-based versions, developer portal, SDKs), so partners plan against the right target.

## 2. What exists today

| Item | Current state |
|---|---|
| Base URL | Production `https://salisauto.app/api`; development `http://localhost:5000/api` |
| Specification | OpenAPI 3.0, version 14.0.0 at `GET /openapi.json`; AI plugin manifest at `/.well-known/ai-plugin.json` |
| Authentication | Session cookie (`connect.sid`) for the web app; JWT bearer for mobile and API clients, minted at `POST /api/auth/generate-token`; OAuth 2.0 for Google services |
| Mobile namespace | `/api/mobile/*`, JWT only (technician jobs, time entries, uploads) |
| Tenant isolation | Enforced server-side by garage identifier at storage, API, session, and database layers; a client cannot escape its tenant |
| Roles | 24 professional roles in product; the OpenAPI user schema enumerates admin, manager, technician, customer |
| Public endpoints | `/api/public/track/:token`, `/openapi.json`, the plugin manifest, `/robots.txt`, `/sitemap.xml`, `/api/health` |
| Pagination | `?page=1&limit=20`, maximum 100; responses wrap `data` plus `pagination { page, limit, total, pages }` |
| Rate limits | Auth 5/min; authenticated 1,000/hour (100/min); unauthenticated 100/hour; AI 20/min; uploads 100/hour; exports 10/hour; headers `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` |
| Errors | 400 validation (Zod), 401, 403 insufficient role, 404, 409, 422, 429 rate limited, 500 |

## 3. Resource map

| Domain | Key endpoints |
|---|---|
| Customers | `/api/customers` CRUD, `/api/customers/:id/vehicles`, notes, reviews; portal `/api/customer-portal/me`, `/api/customer-portal/appointments`; feedback with sentiment |
| Vehicles | `/api/vehicles` CRUD, `/api/vehicles/:id/history`, `/api/decode-vin/:vin`, maintenance schedules, service reminders |
| Appointments | `/api/appointments` CRUD, `/check-availability`, time slots, workshop events and resources |
| Job cards | `/api/job-cards`, `/:id/tasks`, `/:id/parts`, `/:id/transition`, `/:id/eta`, `/:id/tracking/generate`, `/:id/tracking/events` |
| Inventory | `/api/spare-parts`, `/api/inventory`, adjust, reorder rules, forecasts, auto-reorder, tools |
| Invoices | `/api/invoices` CRUD, `/with-items`, finalize, void, send, pdf |
| Payments | `/api/payments`, initiate or create-intent, confirm, PayPal create and capture, webhooks, refunds |
| Accounting | `/api/accounting/*` and `/api/financial/*`: ledger, chart of accounts, journals, trial balance, statements, AR and AP, cost centres, budgets |
| HR | Employees, attendance, leave, performance reviews, payroll, shifts, time clock |
| AI | `/api/ai/chat` (streaming), predict-maintenance, recommend-parts, smart-assignment, diagnostics, estimate-job, schedule, damage-assessment, vision analyze-image; some plan-gated |
| Compliance | `/api/saudi/*` (ZATCA validate, QR, submit, VAT summary, labour compliance), `/api/vat/config`, `/api/zakat/calculations`, `/api/compliance/*` |
| Reports and BI | `/api/reports/*`, `/api/analytics/business-intelligence`, `/api/bi/*` (profitable services, peak hours, technician utilisation, CAC, CLV) |

## 4. Real-time and webhooks

- WebSocket channels: `/ws/chat`, `/ws/service-bays`, `/ws/notifications`; session-cookie authenticated.
- Outbound webhooks today centre on payment events; tracking events and sentiment callbacks follow an event-post pattern.
- API strategy commitments for webhooks at GA: event types tied to lifecycle moments; HMAC-SHA256 signed payloads; retries with exponential backoff for up to 24 hours; dead-letter visibility; a 7-day replay tool; delivery of 99% within 60 seconds and 99.99% within 24 hours.

## 5. Onboarding steps

1. **Apply.** Technology partners apply through the partner programme (Foundation tier is self-service and free; see the partner bundle). Customer developers request access through their account manager.
2. **Sign.** Accept the API terms and the Data Processing Addendum (PDPL); name a technical and a business contact.
3. **Sandbox.** Receive a sandbox tenant pre-loaded with realistic Saudi data (customers, vehicles, parts), refreshed daily, with no write-back to production. Sandbox is free.
4. **Credentials.** Generate a JWT for the sandbox via the token endpoint (today) or an API key and OAuth client in the developer console (at GA). Keys are scoped to roles, not features; rotate long-lived keys when reminded.
5. **First call.** Target under 30 minutes from sandbox signup to first successful call: `GET /api/health`, then an authenticated `GET /api/customers?page=1&limit=5`.
6. **Build.** Use idempotency keys on writes (a GA commitment), respect rate limits and `Retry-After` on 429, and page with the documented parameters.
7. **Webhooks.** Register an endpoint, verify signatures, make handlers idempotent, and test with the webhook tester at GA.
8. **Certify.** Complete the Foundation certification (about 4 hours) and, for marketplace listing, the review of your integration.
9. **Go live.** Switch credentials to production; confirm tenant isolation behaviour and error handling with a production smoke test.

## 6. Versioning and deprecation policy (API strategy)

- Public REST API general availability is planned for month 16 of the plan.
- Date-based versions (for example `2026-06`); backwards-compatible minor changes do not bump the version.
- At least 12 months of overlap for any major change; deprecation announced in console, email, and changelog; sunset notices at T-180, T-90, T-30, T-7.
- New endpoints ship behind a beta flag with best-effort SLA and documented graduation criteria; beta sunsets are never silent.
- Internal-only endpoints are prefixed `/internal/` and are not for partner use.

## 7. Service levels and support

| Commitment | Target |
|---|---|
| API availability | 99.9% |
| Latency | GET p95 under 300 ms; POST p95 under 800 ms |
| Status page | status.salisauto.com |
| Developer portal | developers.salisauto.com with reference, guides, recipes, sandbox, key management, webhook tester, changelog, status feed |
| SDKs | Official Node/TypeScript and Python; community PHP and .NET encouraged |
| Support | Request IDs on every response for support tickets; per-tenant usage analytics; webhook delivery logs; audit log of key usage; weekly partner office hours |
| Documentation | English primary, Arabic for key sections; documentation NPS target above 50 |

Pricing: public API access is included from the Pro tier upward (Premium in the fact-sheet naming); high-volume usage is metered above the tier ceiling; webhooks are free within fair use; sandbox is free.

## 8. Security expectations for integrators

- TLS 1.2 or higher; optional mutual TLS for high-trust partners; IP allow-listing per tenant on request.
- Store credentials in your own secret manager; never in source control or tickets.
- Least privilege: request only the scopes your integration needs.
- Anomaly detection runs on key usage; unexpected volume triggers a review.
- Personal data of Saudi data subjects must be processed under the DPA; do not export it outside the agreed hosting region.

## 9. Partner checklist

- [ ] Terms and DPA signed; contacts named.
- [ ] Sandbox tenant received; first call succeeded.
- [ ] Idempotency, pagination, and rate-limit handling implemented.
- [ ] Webhook signature verification and idempotent handlers in place.
- [ ] Error envelope and request IDs surfaced in your logs.
- [ ] Foundation certification complete.
- [ ] Production credentials issued; smoke test passed.

## Open items

- Date of public API general availability and developer-portal launch `[to confirm]`.
- Whether the OpenAPI role enumeration will be expanded to the full 24-role model `[to confirm]`.
- Current list of webhook event types available before GA `[to confirm]`.
