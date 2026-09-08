# Backend and API Architecture

| | |
|---|---|
| **Audience** | Backend engineers, integration partners, security reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_system_architecture_overview.md](01_system_architecture_overview.md) · [04_deployment_and_infrastructure.md](04_deployment_and_infrastructure.md) · `../04_Data/` · `/c/DOCWRITR/ENDPOINTS.md` · `/c/DOCWRITR/endpoints/` |

## Summary

This document explains how the SALIS AUTO backend is organised: the Express process, the hybrid router, the service and storage layers, authentication modes, authorisation, real-time channels, API conventions and the external integration surface. It is the orientation page before reading the per-domain endpoint catalogue in DOCWRITR.

## Process and layering

```
Request
  -> Helmet, CORS, rate limiter, request-id, JSON parsing
  -> Passport session (or JWT bearer for /api/mobile/* and API clients)
  -> RBAC middleware (rbac-middleware.ts against rbac-config.ts)
  -> Router: server/routes/*.ts (priority)  |  server/routes.ts legacy (fallback)
  -> Zod validation of body/query
  -> *-service.ts business logic
  -> IStorage / DatabaseStorage repository, scoped by garageId, over Drizzle
  -> PostgreSQL
  -> audit log entry (same transaction) and WebSocket broadcast where relevant
```

| Layer | Contents |
|---|---|
| Routes | About 110 modular files: auth, customers, vehicles, job-cards, fleet, financial, hr, ai-insights, iot, franchise, customer-portal, technician-mobile, workflow, command-center, mobile, integrations, pricing, analytics, security, notifications, chat, call-center, nextgen, emerging-tech, health, docs, public, settings and more. Largest by endpoint count: hr (77), nextgen (61), fleet (37), ai-insights (26), call-center (25), security (21), notifications (21), mobile (18) |
| Services | `ai-service`, `analytics-service`, phase 3 integrations, phase 4 customer experience, phase 5 operations, phase 6 compliance, phase 7 hardware, workflow engine |
| Storage | `IStorage` interface with `DatabaseStorage` implementation; every method takes `garageId` |
| Shared | Drizzle schema, Zod schemas, `vatUtils`, `zatcaUtils`, `hijriUtils` |

## Authentication modes

| Mode | Used by | Mechanism |
|---|---|---|
| Session cookie | Web app | Passport local strategy; express-session persisted in PostgreSQL through `connect-pg-simple`; cookie `connect.sid`; user record enriched with `subscriptionPlan` from the owning garage at deserialisation |
| JWT bearer | Mobile PWAs, API clients | Token minted at `/api/auth/generate-token`; sent as `Authorization: Bearer`; mandatory for everything under `/api/mobile/*` |
| OAuth 2.0 | Google Calendar and Gmail | Managed through platform connectors with automatic refresh |

Core auth endpoints: `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/user`. Passwords are hashed (bcrypt/scrypt in the current code; Argon2id specified in the SRS). Two-factor authentication uses TOTP with QR enrolment. Lockout after repeated failures and per-route rate limits protect the login path.

## Authorisation

- RBAC across 24 roles and 2,500+ permissions is evaluated in middleware on every protected route; the client hides UI but never acts as the boundary.
- Tenant scope: handlers read `garageId` from the session and pass it to storage. Cross-tenant lookups return 404 so record existence is not disclosed.
- Branch scope and ownership scope (technicians see only their assignments) are applied in queries.
- Approval ceilings in SAR and separation-of-duties pairs are enforced in the services that approve estimates, purchase orders, journals and QC.
- Field-level redaction nulls protected values (costs, salaries, bank details, branch P&L) server-side before serialisation.

## API conventions

| Convention | Rule |
|---|---|
| Base path | Routers mount at `/api`; a router path `/job-cards` is served at `/api/job-cards` |
| Versioning | API v14.0.0 documented as OpenAPI 3.0 at `GET /openapi.json`; AI plugin manifest at `/.well-known/ai-plugin.json` |
| Errors | `{ "message": "..." }` with 400 (Zod validation), 401, 403 (insufficient role), 404, 409 (conflict or idempotency mismatch), 422, 429, 500 |
| Pagination | `?page=1&limit=20` (max 100 in the public spec; 200 rows ceiling in the SRS); response wraps `data` plus `pagination { page, limit, total, pages }` via the shared `sendPaginated` helper |
| Rate limits | Auth 5 per minute; authenticated 1,000 per hour; unauthenticated 100 per hour; AI 20 per minute; uploads 100 per hour; exports 10 per hour; headers `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` |
| Tracing | Every response carries `x-request-id`; request logs include method, path, status, request id and duration |
| Idempotency | Idempotency-key table for write endpoints; same key and body replays the stored response |
| Health | `GET /api/health`, `/api/health/ready` (checks DB), `/api/health/live` |

## Domain endpoint map

| Domain | Representative endpoints |
|---|---|
| Customers | `/api/customers` CRUD, `/api/customers/:id/vehicles`, `/api/customer-portal/me`, `/api/customer-feedback` with sentiment |
| Vehicles | `/api/vehicles` CRUD, `/api/vehicles/:id/history`, `/api/decode-vin/:vin`, maintenance schedules, service reminders |
| Job cards | `/api/job-cards` list and detail, `/:id/details`, `/:id/parts`, `/:id/tasks`, `/:id/tracking/generate` and `/tracking/events` |
| Appointments | `/api/appointments` CRUD, `/check-availability`, workshop events, resources, technician availability |
| Inventory | `/api/spare-parts`, `/api/inventory`, `/adjust`, `/reorder-rules`, `/forecasts`, `/auto-reorder`, tools and tool usage |
| Invoices | `/api/invoices` CRUD, `/:id/finalize`, `/:id/void`, `/:id/send`, `/:id/pdf` |
| Payments | payment intents and confirmation, Stripe intent and webhook, PayPal create and capture, refunds |
| Accounting | 14 endpoints under `/api/accounting/*`: ledger, chart of accounts, journals, trial balance, statements, AR and AP aging, cost centres, budgets |
| HR | employees, attendance, leave, reviews, payroll, shift templates, time clock |
| AI | `/api/ai/chat` (streaming), predict-maintenance, recommend-parts, smart-assignment, diagnostics, estimate-job, schedule, damage-assessment, `/api/vision/analyze-image`, fraud cases |
| Reports | `/api/reports`, `/api/analytics/business-intelligence`, `/api/bi/*` for profitable services, peak hours, technician utilisation, CAC and LTV |
| Compliance | `/api/vat/config`, `/api/zakat/calculations`, `/api/compliance/policies` and `/reports` |
| Public | `/api/public/track/:token`, `/openapi.json`, `/robots.txt`, `/sitemap.xml`, `/api/health` |

## Real-time channels

| Channel | Events |
|---|---|
| `/ws/chat` | `message`, `typing`, `online`, `read`, `presence` |
| `/ws/service-bays` | `bay-update`, `session-start`, `session-end` |
| `/ws/notifications` | `notification`, `alert`, `job_status`, `call_center` |

Connections authenticate with the session cookie; broadcast is in-memory for latency with polling fallback for clients that cannot hold a socket.

## External integrations

Payments (Stripe, PayPal, Mada, Apple Pay, Google Pay), messaging (Twilio SMS and voice, WhatsApp Business), email (Gmail, GetResponse), calendar (Google Calendar), AI (OpenAI), parts data (TecDoc, NHTSA VIN), tax (ZATCA Fatoora), accounting sync (QuickBooks, Xero, Sage, FreshBooks), IoT (MQTT), weather and mapping. Credentials are supplied only through environment variables such as `ZATCA_API_KEY`, `ZATCA_API_SECRET`, `OPENAI_API_KEY`, `STRIPE_SECRET_KEY` and are never stored in the repository.

## Open items

- Rate-limit figures differ between the OpenAPI brief and the architecture brief; the middleware configuration is the source of truth `[to confirm]`.
- The GraphQL secondary query layer, Kong or Apigee management and the sandboxed plugin architecture remain planned.
