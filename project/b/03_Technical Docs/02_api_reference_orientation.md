# API Reference Orientation

| | |
|---|---|
| **Audience** | Backend engineers, integration partners, QA, technical writers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_architecture.md`, `03_database_reference.md`, `../05_Architecture & Design/03_multi_tenant_and_security_design.md` |

## Summary

The SALIS AUTO API is a REST surface (v14.0.0, OpenAPI 3.0) of 1,000+ documented endpoints split between a legacy monolith and about 110 modular route files. This document does not list every route. It explains the authentication modes, the conventions every endpoint follows, the nine documented domains with representative routes, the WebSocket channels, rate limits, and the method for reading any module's exact contract from the source.

## Where the full catalogue lives

| Resource | Location |
|---|---|
| Modular endpoint catalogue by domain (about 483 endpoints) | `/c/DOCWRITR/endpoints/01-auth-platform.md` through `09-compliance-fleet-misc.md` |
| Legacy monolith catalogue | `/c/DOCWRITR/ENDPOINTS-legacy.md` and parts 1 to 5 |
| Worked examples and reading method | `/c/DOCWRITR/ENDPOINTS.md` |
| Machine-readable spec | `GET /openapi.json` on a running instance; AI plugin manifest at `/.well-known/ai-plugin.json` |
| Base URLs | production `https://salisauto.app/api`; development `http://localhost:5000/api` |

## Authentication modes

| Mode | Used by | Mechanism |
|---|---|---|
| Session cookie | Web app | Passport.js Local strategy; `POST /api/login` with email and password sets the `connect.sid` cookie; sessions stored in PostgreSQL with a one-week TTL; `GET /api/user` returns the current user without the password field; `POST /api/logout` ends the session |
| JWT Bearer | Mobile apps and external clients | Token from `POST /api/auth/generate-token`, sent as `Authorization: Bearer`; mandatory for the `/api/mobile/*` namespace |
| OAuth 2.0 | Google services | Connector-managed with automatic refresh |

Clients must send credentials so the cookie is included. Two-factor TOTP is available and mandatory for administrators.

## Conventions

- **Mount path.** Most routers mount at `/api`, so a router path `/job-cards` is served at `/api/job-cards`. A few use a subpath such as `/api/public` or `/api/notification-center`.
- **Guards.** Middleware between path and handler declares access: `isAuthenticated`, `requireRole([...])`, `requireAdmin`, `requireManagerOrAbove`, `requirePlan(PRO)`.
- **Errors.** `{ "message": "..." }` with status 400, 401, 403, 404, 429, or 500. Unauthenticated calls return 401 with "Unauthorized" or "Not authenticated".
- **Validation.** A Zod parse near the top of each handler documents the body or query contract.
- **Pagination.** `?page=1&limit=20` (maximum 100); responses wrap `data` plus `pagination { page, limit, total, pages }`. Modular list routes use the shared pagination helpers.
- **Tenancy.** List endpoints default `garage_id` to the caller's garage; cross-garage reads require platform roles.
- **Tracing.** Every response carries an `x-request-id`; request logs include method, path, status, id, and duration.

## The nine endpoint domains

| # | Domain | Representative routes |
|---|---|---|
| 01 | Auth and platform | `POST /api/login`, `POST /api/logout`, `GET /api/user`, `GET /api/roles`, `GET /api/health`, `GET /api/health/ready`, `GET /api/health/live` |
| 02 | Customers and vehicles | `/api/customers` CRUD and `/:id/vehicles`; `/api/vehicles` CRUD and `/:id/history`; `/api/decode-vin/:vin`; `/api/maintenance-schedules`; `/api/service-reminders` |
| 03 | Operations | `/api/job-cards` list and `/:id`, `/:id/details`, `/:jobCardId/parts`, `/:jobCardId/tasks`, `/:id/tracking/generate`, `/:id/tracking/events`, `/:id/eta`; `/api/appointments` with `/:id/status`, `/:id/check-in`, `/check-availability`; `/api/estimates/:id/convert-to-job-card` and `/convert-to-invoice`; `/api/availability`, `/api/time-slots` |
| 04 | Inventory and purchasing | `/api/spare-parts`, `/api/inventory`, `/api/inventory/adjust`, `/api/inventory/reorder-rules`, `/api/inventory/forecasts`, `/api/inventory/auto-reorder`, `/api/purchase-orders`, `/api/suppliers`, `/api/tools` |
| 05 | Sales and finance | `/api/invoices` CRUD with `/:id/finalize`, `/:id/void`, `/:id/send`, `/:id/pdf`; `/api/payments`, `/api/payments/create-intent`, `/api/paypal/create-order`, `/api/stripe/webhook`, `/api/refunds`; `/api/vat/config`; `/api/zakat/calculations` |
| 06 | Technicians and HR | `/api/technicians/:technicianId/job-cards` and `/time-clock` (own records only); HR routes for staff, leave, payroll; `/api/mobile/technician/jobs`, `/time-entries`, `/api/mobile/uploads`, `/api/mobile/parts/scan/:barcode` |
| 07 | AI and IoT | `POST /api/ai/chat` (streaming), `/api/ai/predict-maintenance`, `/api/ai/recommend-parts`, `/api/ai/smart-assignment`, `/api/ai/diagnostics`, `/api/ai/estimate-job`, `/api/ai/schedule`, `/api/ai/damage-assessment`, `/api/vision/analyze-image`, `/api/fraud-detection/cases`, IoT telemetry |
| 08 | Marketing and notifications | Campaign, SMS, WhatsApp, and email routes; `/api/notifications`; notification centre; push token registration |
| 09 | Compliance, fleet, and misc | `/api/compliance/policies`, `/api/compliance/reports`, ZATCA clearance and gate passes, fleet routes, franchise, documents, currency, audit |

Reporting and BI routes: `/api/reports`, `/api/analytics/business-intelligence`, `/api/bi/profitable-services`, `/api/bi/peak-hours`, `/api/bi/technician-utilization`, `/api/bi/customer-acquisition-cost`, `/api/bi/customer-lifetime-value`.

Public routes without authentication: `/api/public/track/:token`, `/openapi.json`, `/.well-known/ai-plugin.json`, `/robots.txt`, `/sitemap.xml`, `/api/health`.

## WebSockets

| Channel | Events |
|---|---|
| `/ws/chat` | message, typing, online or presence, read |
| `/ws/notifications` | notification, alert, job_status |
| `/ws/service-bays` | bay-update, session-start, session-end (listed in the API brief; the architecture brief folds bay updates into notifications) |

All channels are session-cookie authenticated with polling fallback and automatic reconnection.

## Rate limits

| Scope | Limit |
|---|---|
| Authentication | 5 per minute (also expressed as 10 per 15 minutes globally on auth routes) |
| Authenticated general | 1,000 per hour (100 per minute) |
| Unauthenticated | 100 per hour |
| AI | 20 per minute |
| Uploads | 100 per hour |
| Exports | 10 per hour |

Responses carry `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset`. Redis is used so limits hold across multiple processes.

## Webhooks and callbacks

Inbound webhooks (Stripe, PayPal IPN, Twilio, WhatsApp) must be signature-verified before processing. Payment gateways confirm asynchronously; the client polls payment status until it settles. Outbound patterns use tracking-event posts on job cards and sentiment callbacks on customer feedback.

## How to read any module

1. Open `server/routes/index.ts` and find the router's mount line to get its base path.
2. Open the router file; each `router.<method>("<path>", <guards...>, handler)` line is one endpoint.
3. Read the guards between path and handler for auth and role requirements.
4. Read the Zod parse near the top of the handler for the request contract.
5. Follow the `storage.*` call to find the operation and, indirectly, the tables in the shared schema.

## Known findings for engineers

- A substantial number of modular endpoints have no auth guard. Some are intentional (login, public discovery, kiosk, signature-verified webhooks), but CRM, portal, inventory, supplier portal, marketing, SMS, WhatsApp, warranty, fleet, franchise, documents, audit, IoT, and technician mobile routes were flagged. Treat as a security finding and add `isAuthenticated` plus role and garage scoping where not intended to be public.
- Several modules define the same path (for example `/api/customers`, `/api/job-cards`, `/api/appointments`, `/api/spare-parts`, `/api/vin-decode`, `/api/service-templates`); Express uses the first registered handler, so the others are shadowed. Consolidation is recommended.
- ZATCA integration reads credentials from environment variables named `ZATCA_CSID` and `ZATCA_API_URL` (the API brief also names `ZATCA_API_KEY` and `ZATCA_API_SECRET`); without them clearance returns a development stub.

## Open items

- Which ZATCA variable names are current in the codebase `[to confirm]`.
- Whether the unguarded-endpoint finding has been remediated since the catalogue was written `[to confirm]`.
