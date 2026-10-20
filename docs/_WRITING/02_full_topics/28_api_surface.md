# API Surface

## Executive Summary

SALIS AUTO exposes a REST API at version 14.0.0 (OpenAPI 3.0) consisting of 1,000+ documented endpoints, 350+ internal routes, and 25+ external integration touchpoints spanning customer management, vehicles, job cards, inventory, invoices, payments, accounting, HR, marketing, AI/ML, loyalty, fleet, compliance, IoT, and emerging-technology domains. The web client authenticates via Passport.js session cookies persisted to PostgreSQL through `connect-pg-simple`; mobile and third-party API clients authenticate via JWT Bearer tokens generated at `/api/auth/generate-token`; OAuth 2.0 handles Google Calendar and Gmail with automatic token refresh. The mobile API is namespaced under `/api/mobile/*` and is JWT-only. Three production WebSocket channels (`/ws/chat`, `/ws/service-bays`, `/ws/notifications`) push real-time events. The complete OpenAPI 3.0 specification is published at `GET /openapi.json` and an AI plugin manifest at `GET /.well-known/ai-plugin.json` enables GPT and similar agents to invoke the platform programmatically. Rate limits scale from 5/min for auth to 1,000/hour for general authenticated calls and 20/min for AI endpoints. Pagination uses the `?page=1&limit=20` convention (max 100/page) with response envelopes containing `data` plus a `pagination` block. A planned plugin/extension architecture targets sandboxed JavaScript plugins with permission-based API access — the v14 implementation does not yet expose plugin slots but the API was designed with the extension model in mind. This document expands every domain into endpoint-level reference, with example payloads, the WebSocket protocol, the authentication flows, rate limits, and an industry-API benchmark comparison.

## Table of Contents

1. [Authentication and Session Management](#1-authentication-and-session-management)
2. [Core REST Endpoints by Domain](#2-core-rest-endpoints-by-domain)
3. [Mobile API Namespace](#3-mobile-api-namespace)
4. [WebSocket Channels and Real-Time Events](#4-websocket-channels-and-real-time-events)
5. [OpenAPI Schemas and the AI Plugin Manifest](#5-openapi-schemas-and-the-ai-plugin-manifest)
6. [Rate Limiting, Pagination, and Error Conventions](#6-rate-limiting-pagination-and-error-conventions)
7. [Plugin and Extension Architecture (Planned)](#7-plugin-and-extension-architecture-planned)
8. [Industry API Benchmarks](#8-industry-api-benchmarks)

---

## 1. Authentication and Session Management

SalisAuto supports three authentication modes simultaneously, chosen based on client type. The decision is driven by the channel: browser-based UI uses session cookies, mobile and external API clients use JWT Bearer, and Google service integrations use OAuth 2.0 through Replit connectors.

### 1.1 Session Cookies (Web Clients)

The web client uses Express sessions backed by Passport.js, with state persisted to PostgreSQL via the `connect-pg-simple` package. The cookie name is `connect.sid`, set with `HttpOnly`, `SameSite=Lax`, and (in production) `Secure`. Session TTL is 7 days, with automatic renewal on activity.

```
POST /api/login
Content-Type: application/json
{
  "email": "admin@salisauto.com",
  "password": "admin123"
}

Response 200:
Set-Cookie: connect.sid=s%3A...; Path=/; HttpOnly; SameSite=Lax
{
  "user": {
    "id": 1,
    "email": "admin@salisauto.com",
    "name": "System Administrator",
    "role": "SYSTEM_ADMIN"
  }
}
```

The session table in PostgreSQL has three columns: `sid varchar PRIMARY KEY`, `sess jsonb`, `expire timestamp`. The session row is updated on every authenticated request to extend the TTL.

### 1.2 JWT Bearer Tokens (Mobile and API Clients)

Mobile apps and third-party integrations exchange credentials for a JWT at `POST /api/auth/generate-token`. The JWT is signed with HS256 and carries the user ID, role, tenant, and an expiration claim (typically 24 hours, with refresh-token rotation planned). The token is sent on every subsequent request in the `Authorization: Bearer <token>` header.

```
POST /api/login
{
  "email": "tech@salisauto.com",
  "password": "tech123"
}

Response 200:
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "tech-456",
    "email": "tech@salisauto.com",
    "role": "technician"
  }
}
```

All `/api/mobile/*` endpoints reject session cookies and require JWT.

### 1.3 OAuth 2.0 (Google Services)

Google Calendar and Gmail integration is mediated by Replit connectors that handle the OAuth 2.0 dance (consent screen, code exchange, refresh-token rotation). The customer never sees the OAuth tokens directly — they are stored encrypted in the Replit connector layer and refreshed automatically.

### 1.4 Two-Factor Authentication

The user record carries a `twoFactorEnabled` flag. When enabled, the login flow inserts an OTP step between credential validation and session/JWT issuance:

```
POST /api/login           -> 200 with { "requires2FA": true, "challenge": "..." }
POST /api/2fa/verify      -> 200 with session cookie or JWT
```

2FA is mandatory for System Administrator accounts (per the governance commitments in Topic 25) and optional for other roles.

### 1.5 Auth Endpoints Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/register` | Register new user (auto-login) |
| `POST` | `/api/login` | Login with email/password |
| `POST` | `/api/logout` | End current session |
| `POST` | `/api/auth/generate-token` | Generate JWT for mobile/API |
| `POST` | `/api/2fa/verify` | Verify 2FA OTP |
| `GET` | `/api/user` | Get current authenticated user |
| `GET` | `/api/auth/user` | Alias for `/api/user` |
| `GET` | `/api/users` | List all users (admin) |
| `GET` | `/api/roles` | List all roles |
| `GET` | `/api/user/:id/roles` | Get roles for a user |

---

## 2. Core REST Endpoints by Domain

The internal REST surface is organised by domain. Every domain follows REST conventions: `GET /api/<resource>` lists; `POST /api/<resource>` creates; `GET /api/<resource>/:id` reads one; `PATCH` or `PUT /api/<resource>/:id` updates; `DELETE /api/<resource>/:id` removes.

### 2.1 Customer Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/customers` | List all customers (paginated) |
| POST | `/api/customers` | Create customer |
| GET | `/api/customers/:id` | Get customer by ID |
| PATCH/PUT | `/api/customers/:id` | Update customer |
| DELETE | `/api/customers/:id` | Delete customer |
| GET | `/api/customers/:id/vehicles` | Customer's vehicles |
| GET | `/api/customer-portal/me` | Current customer portal data |
| GET | `/api/customer-portal/appointments` | Customer's appointments |
| GET | `/api/customer-feedback` | List feedback |
| POST | `/api/customer-feedback` | Submit feedback |
| POST | `/api/customer-feedback/:id/sentiment` | Run sentiment analysis |

```
POST /api/customers
{
  "name": "Ahmed Al-Rashid",
  "email": "ahmed@example.sa",
  "phone": "+966-50-1234567",
  "preferredLanguage": "ar"
}

Response 201:
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Ahmed Al-Rashid",
  "email": "ahmed@example.sa",
  "phone": "+966-50-1234567",
  "preferredLanguage": "ar",
  "createdAt": "2026-05-30T12:00:00Z"
}
```

### 2.2 Vehicles

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/vehicles` | List all vehicles |
| POST | `/api/vehicles` | Register vehicle |
| GET | `/api/vehicles/:id` | Get vehicle |
| PATCH/PUT | `/api/vehicles/:id` | Update vehicle |
| DELETE | `/api/vehicles/:id` | Delete vehicle |
| GET | `/api/vehicles/:id/history` | Vehicle service history |
| GET | `/api/decode-vin/:vin` | Decode VIN via NHTSA |
| GET | `/api/maintenance-schedules` | List maintenance schedules |
| POST | `/api/service-reminders` | Create service reminder |

The VIN decoder enriches the response with NHTSA make/model/year/spec data before storing the vehicle.

### 2.3 Appointments and Scheduling

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/appointments` | List appointments |
| GET | `/api/appointments/:id` | Get appointment by ID |
| POST | `/api/appointments` | Create appointment |
| PATCH/PUT | `/api/appointments/:id` | Update appointment |
| DELETE | `/api/appointments/:id` | Cancel appointment |
| POST | `/api/appointments/check-availability` | Check availability |
| GET | `/api/workshop/events` | Workshop calendar events |
| POST | `/api/workshop/events` | Create calendar event |
| GET | `/api/workshop/resources` | Workshop resources |
| GET | `/api/workshop/availability` | Get availability |
| GET | `/api/technician-availability` | Technician availability |
| POST | `/api/ai/schedule` | AI scheduling suggestion |

### 2.4 Job Cards

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/job-cards` | List all job cards |
| POST | `/api/job-cards` | Create job card |
| GET | `/api/job-cards/:id` | Get job card |
| PUT/PATCH | `/api/job-cards/:id` | Update job card / status |
| GET | `/api/job-cards/:id/details` | Full details |
| GET | `/api/job-cards/:id/tasks` | Tasks for job card |
| POST | `/api/job-cards/:id/tasks` | Add task |
| GET | `/api/job-cards/:id/parts` | Parts used |
| POST | `/api/job-cards/:id/parts` | Add part to job |
| POST | `/api/job-cards/:id/tracking/generate` | Mint public tracking token |
| GET | `/api/job-cards/:id/tracking/events` | Get tracking events |

The status field follows the lifecycle `pending → in_progress → quality_check → completed → invoiced`. The tracking-generate endpoint mints the token used by the public `/track/:token` URL.

### 2.5 Service Items and Tasks

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/service-templates` | List service templates |
| GET | `/api/service-templates/:id` | Get template |
| POST | `/api/service-templates` | Create template |
| PUT | `/api/service-templates/:id` | Update template |
| DELETE | `/api/service-templates/:id` | Delete template |
| GET | `/api/service-bays` | Service bay status |
| GET | `/api/service-bays/:id` | Get bay status |
| POST | `/api/service-bays/:id/start-session` | Start bay session |
| POST | `/api/service-bays/:id/end-session` | End bay session |

### 2.6 Inventory and Parts

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/spare-parts` | List spare parts |
| GET | `/api/spare-parts/:id` | Get part |
| POST | `/api/spare-parts` | Add part |
| PUT/PATCH | `/api/spare-parts/:id` | Update part |
| DELETE | `/api/spare-parts/:id` | Delete part |
| GET | `/api/inventory` | Inventory levels |
| POST | `/api/inventory/adjust` | Adjust stock |
| GET | `/api/inventory/reorder-rules` | Reorder rules |
| POST | `/api/inventory/reorder-rules` | Create reorder rule |
| GET | `/api/inventory/forecasts` | Demand forecasts |
| POST | `/api/inventory/auto-reorder` | Trigger auto-reorder |
| GET | `/api/tools` | List tools |
| POST | `/api/tools` | Create tool |
| GET | `/api/tool-availability` | Tool availability |
| POST | `/api/tool-usage` | Log tool usage |

### 2.7 Suppliers and Purchasing

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/suppliers` | List suppliers |
| POST | `/api/suppliers` | Add supplier |
| GET | `/api/purchase-orders` | List purchase orders |
| POST | `/api/purchase-orders` | Create purchase order |
| PUT/PATCH | `/api/purchase-orders/:id` | Update PO |
| POST | `/api/purchase-orders/:id/receive` | Receive goods |

### 2.8 Estimates and Invoices

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/estimates` | List estimates |
| POST | `/api/estimates` | Create estimate |
| PATCH | `/api/estimates/:id` | Update estimate |
| POST | `/api/estimates/:id/approve` | Approve estimate |
| POST | `/api/video-estimates` | Create video estimate |
| GET | `/api/invoices` | List invoices |
| POST | `/api/invoices` | Create invoice |
| GET | `/api/invoices/:id` | Get invoice |
| PUT | `/api/invoices/:id` | Update invoice |
| POST | `/api/invoices/:id/finalize` | Finalize invoice |
| POST | `/api/invoices/:id/void` | Void invoice |
| POST | `/api/invoices/:id/send` | Send invoice by email |
| GET | `/api/invoices/:id/pdf` | Generate PDF (with ZATCA QR) |

### 2.9 Payments and Refunds

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/payments` | List payments |
| POST | `/api/payments` | Record payment |
| POST | `/api/payments/create-intent` | Create payment intent |
| POST | `/api/payments/confirm` | Confirm payment |
| GET | `/api/payments/:invoiceId` | Get payments for invoice |
| POST | `/api/create-payment-intent` | Stripe payment intent |
| POST | `/api/paypal/create-order` | PayPal order |
| POST | `/api/paypal/capture-order` | PayPal capture |
| POST | `/api/stripe/webhook` | Stripe webhook handler |
| POST | `/api/refunds` | Create refund |
| GET | `/api/refunds` | List refunds |
| POST | `/api/refunds/:id/process` | Process refund |

### 2.10 Accounting

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/accounting/general-ledger` | List all ledger accounts |
| GET | `/api/accounting/chart-of-accounts` | Chart of accounts |
| GET | `/api/accounting/transactions` | Transaction ledger |
| GET | `/api/accounting/journal-entries` | List journal entries |
| POST | `/api/accounting/journal-entries` | Create journal entry |
| GET | `/api/accounting/trial-balance` | Trial balance |
| GET | `/api/accounting/balance-sheet` | Balance sheet |
| GET | `/api/accounting/income-statement` | Income statement (P&L) |
| GET | `/api/accounting/cash-flow` | Cash flow statement |
| GET | `/api/accounting/accounts-receivable` | A/R aging |
| GET | `/api/accounting/accounts-payable` | A/P aging |
| GET | `/api/accounting/cost-centers` | List cost centres |
| GET | `/api/accounting/budgets` | List budgets |
| POST | `/api/accounting/budgets` | Create budget |

### 2.11 HR and Staff Management

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/hr/employees` | List employees |
| POST | `/api/hr/employees` | Add employee |
| GET | `/api/hr/attendance` | Attendance records |
| POST | `/api/hr/clock-in` | Clock in |
| POST | `/api/hr/clock-out/:id` | Clock out |
| GET | `/api/hr/leave-requests` | List leave requests |
| POST | `/api/hr/leave-requests` | Submit leave request |
| PATCH | `/api/hr/leave-requests/:id` | Approve/reject leave |
| GET | `/api/hr/performance-reviews` | Performance reviews |
| POST | `/api/hr/performance-reviews` | Create review |
| GET | `/api/hr/payroll` | Get payroll data |
| GET | `/api/hr/payroll-runs` | Payroll runs |
| GET | `/api/hr/shift-templates` | List shift templates |
| POST | `/api/timeclock/clock-in` | Clock in (alt) |
| POST | `/api/timeclock/clock-out` | Clock out (alt) |
| GET | `/api/timesheets` | Timesheets |

### 2.12 Analytics and Business Intelligence

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/reports` | List reports |
| GET | `/api/reports/:id` | Get report |
| GET | `/api/analytics/business-intelligence` | BI metrics |
| GET | `/api/bi/profitable-services` | Most profitable services |
| GET | `/api/bi/peak-hours` | Peak operational hours |
| GET | `/api/bi/technician-utilization` | Technician utilisation |
| GET | `/api/bi/customer-acquisition-cost` | CAC |
| GET | `/api/bi/customer-lifetime-value` | CLV |

### 2.13 AI and Machine Learning

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/ai/chat` | AI chatbot streaming (text/event-stream) |
| POST | `/api/ai/predict-maintenance` | Predictive maintenance |
| POST | `/api/ai/recommend-parts` | AI parts recommendation |
| POST | `/api/ai/smart-assignment` | Smart job assignment |
| POST | `/api/ai/diagnostics` | AI diagnostics |
| POST | `/api/ai/estimate-job` | AI job cost estimation |
| POST | `/api/ai/schedule` | AI scheduling |
| POST | `/api/ai/damage-assessment` | Smart damage assessment |
| POST | `/api/vision/analyze-image` | Computer vision QC |
| GET | `/api/fraud-detection/cases` | Fraud cases |

The `/api/ai/chat` endpoint returns `text/event-stream` with server-sent events; the client reads tokens as they arrive. All other AI endpoints return JSON.

### 2.14 Compliance (Saudi Arabia)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tax-configurations` | Get tax configs |
| POST | `/api/tax-configurations` | Create tax config |
| POST | `/api/calculate-tax` | Calculate tax |
| GET | `/api/zatca/config` | ZATCA configuration |
| POST | `/api/zatca/submit-invoice` | Submit to ZATCA |
| POST | `/api/zatca/validate` | Validate ZATCA invoice |
| GET | `/api/vat/config` | VAT configuration |
| PATCH | `/api/vat/config` | Update VAT |
| GET | `/api/zakat/calculations` | Zakat calculations |
| GET | `/api/compliance/policies` | Compliance policies |
| GET | `/api/compliance/reports` | Compliance reports |
| POST | `/api/safety-incidents` | Report safety incident |
| GET | `/api/environmental-compliance/records` | Environmental records |

### 2.15 Loyalty, Marketing, Fleet, Emerging Tech

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/loyalty/programs` | Loyalty programs |
| GET | `/api/loyalty/members` | Loyalty members |
| GET | `/api/loyalty/transactions` | Loyalty transactions |
| GET | `/api/loyalty/rewards` | Available rewards |
| POST | `/api/loyalty/redemptions` | Redeem reward |
| GET | `/api/marketing/campaigns` | Marketing campaigns |
| POST | `/api/marketing/campaigns` | Create campaign |
| GET | `/api/referrals` | Referral program |
| GET | `/api/reviews` | Customer reviews |
| GET | `/api/fleet/groups` | Fleet groups |
| GET | `/api/fleet/vehicles` | Fleet vehicles |
| GET | `/api/fleet/contracts` | Fleet contracts |
| GET | `/api/fleet/pricing-tiers` | Fleet pricing tiers |
| GET | `/api/emerging-tech/iot-sensors` | IoT sensor data |
| GET | `/api/emerging-tech/blockchain` | Blockchain records |
| GET | `/api/ar/overlays` | AR overlays |
| GET | `/api/ar/sessions` | AR sessions |
| GET | `/api/digital-twin/:vehicleId` | Digital twin data |

### 2.16 Export, Import, and Bulk Operations

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/export` | Export data |
| GET | `/api/export-jobs` | List export jobs |
| GET | `/api/export-jobs/:id` | Get export job status |
| POST | `/api/import` | Import data |
| POST | `/api/bulk-delete` | Bulk delete |
| POST | `/api/bulk-update` | Bulk update |

### 2.17 Public Endpoints (No Auth)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/public/track/:token` | Public vehicle tracking |
| GET | `/openapi.json` | OpenAPI 3.0 specification |
| GET | `/.well-known/ai-plugin.json` | AI plugin manifest |
| GET | `/robots.txt` | Crawler instructions |
| GET | `/sitemap.xml` | Site map |
| GET | `/api/health` | Health check |

---

## 3. Mobile API Namespace

The mobile API lives entirely under `/api/mobile/*` and requires JWT Bearer authentication on every endpoint. It is organised by role: technician, customer, and manager.

### 3.1 Technician Mobile Endpoints

```
GET    /api/mobile/technician/jobs           List assigned job cards
PATCH  /api/mobile/technician/jobs/:id       Update job card status + notes
POST   /api/mobile/technician/time-entries   Clock in / clock out
GET    /api/mobile/parts/scan/:barcode       Barcode part lookup
POST   /api/mobile/uploads                   Upload photo/video (base64)
```

Sample request to update a job card status from the technician's mobile app:

```
PATCH /api/mobile/technician/jobs/job-123
Authorization: Bearer eyJhbGc...
Content-Type: application/json

{
  "status": "completed",
  "notes": "Completed oil change and brake inspection"
}

Response 200:
{
  "id": "job-123",
  "status": "completed",
  "notes": "Completed oil change and brake inspection",
  "updatedAt": "2026-05-30T15:30:00Z"
}
```

### 3.2 Customer Mobile Endpoints

```
GET    /api/mobile/customer/vehicles         List customer vehicles
GET    /api/mobile/customer/appointments     List customer appointments
POST   /api/mobile/customer/appointments     Book new appointment
GET    /api/mobile/customer/invoices         List customer invoices
POST   /api/mobile/payments                  Process mobile payment
GET    /api/mobile/customer/tracking/:jobId  Live job tracking
POST   /api/mobile/customer/reviews          Submit review
```

### 3.3 Manager Mobile Endpoints

```
GET    /api/mobile/manager/dashboard         Real-time KPIs
GET    /api/mobile/manager/approvals         Pending approvals
PATCH  /api/mobile/manager/approvals/:id     Approve or reject
GET    /api/mobile/manager/team              Team overview
GET    /api/mobile/manager/reports           Financial reports
GET    /api/mobile/manager/alerts            Critical alerts
```

Approval types include `estimate`, `time_off`, and `refund`. Alert types include `safety`, `inventory`, `customer`, and `system`. Alert severities are `high`, `medium`, and `low`.

---

## 4. WebSocket Channels and Real-Time Events

Three production WebSocket endpoints push real-time updates.

### 4.1 Chat Channel (`/ws/chat`)

Powers the in-app messaging surface for staff-to-staff and staff-to-customer chat.

| Event | Payload Shape | Direction |
|---|---|---|
| `message` | `{ from, to, body, timestamp }` | bidirectional |
| `typing` | `{ from, conversationId, isTyping }` | bidirectional |
| `online` | `{ userId, isOnline }` | server → client |

### 4.2 Service Bays Channel (`/ws/service-bays`)

Powers the live bay-occupancy dashboard.

| Event | Payload Shape | Direction |
|---|---|---|
| `bay-update` | `{ bayId, status, currentJobId, technicianId }` | server → client |
| `session-start` | `{ bayId, jobId, technicianId, startedAt }` | server → client |
| `session-end` | `{ bayId, jobId, technicianId, endedAt, duration }` | server → client |

### 4.3 Notifications Channel (`/ws/notifications`)

Carries platform-wide notification and alert pushes.

| Event | Payload Shape | Direction |
|---|---|---|
| `notification` | `{ id, type, title, message, link, userId }` | server → client |
| `alert` | `{ id, type, severity, message, timestamp }` | server → client |

### 4.4 Authentication and Connection

WebSocket connections inherit authentication from the existing session cookie or JWT. Connection without valid credentials is rejected with a 401-equivalent close code. Connection without a valid session terminates immediately. The WebSocket layer was hardened during Phase 1 security work (Topic 25): session validation, cookie signatures, and per-connection authorisation are all enforced.

### 4.5 Webhook Patterns

In addition to WebSockets, the platform exposes webhook endpoints for inbound events from external services:

| Endpoint | Source | Purpose |
|---|---|---|
| `POST /api/stripe/webhook` | Stripe | Payment events (succeeded, failed, refunded) |
| `POST /api/job-cards/:id/tracking/events` | Internal | Tracking-event POSTs for the public tracker |
| `POST /api/customer-feedback/:id/sentiment` | Internal | Sentiment analysis callbacks |

Outbound webhooks (SalisAuto → external) are on the planned plugin/extension roadmap.

---

## 5. OpenAPI Schemas and the AI Plugin Manifest

### 5.1 OpenAPI 3.0 Specification

The complete OpenAPI 3.0 specification is published at `GET /openapi.json`. It documents every endpoint, including request and response schemas, security requirements, and example payloads. The specification carries two security schemes:

```yaml
components:
  securitySchemes:
    sessionAuth:
      type: apiKey
      in: cookie
      name: connect.sid
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT
```

Component schemas include `User`, `Customer`, `Vehicle`, `JobCard`, `Invoice`, `LedgerAccount`, `JournalEntry`, `CostCenter`, `Budget`, and `Error`. The `User.role` enum is `[admin, manager, technician, customer]`. The `JobCard.status` enum is `[pending, in_progress, completed, cancelled]`. The `Invoice.status` enum is `[pending, paid, overdue, cancelled]`. The `LedgerAccount.accountType` enum is `[asset, liability, equity, revenue, expense]`.

### 5.2 AI Plugin Manifest

The AI plugin manifest at `GET /.well-known/ai-plugin.json` enables GPT-style agents (ChatGPT plugins, Claude tool-use, GPT Actions) to invoke the platform programmatically. The manifest declares the platform name, description, contact information, authentication mechanism (Bearer), and a reference to the OpenAPI spec. This pattern is the foundation for the planned plugin architecture described in Section 7.

### 5.3 Endpoint Tags

The OpenAPI spec groups endpoints into named tags for navigation: Authentication, Customers, Vehicles, Job Cards, Invoices, Accounting, AI Services, Analytics, Inventory, Suppliers, HR, Loyalty, Marketing, Fleet, Compliance, Public.

---

## 6. Rate Limiting, Pagination, and Error Conventions

### 6.1 Rate Limits

Rate limits are enforced per endpoint category. The limits below are defaults; Enterprise contracts can negotiate higher limits.

| Endpoint Category | Limit | Window |
|---|---|---|
| Authentication | 5 requests | per minute |
| General authenticated | 1,000 requests / 100 requests | per hour / per minute |
| Unauthenticated | 100 requests | per hour |
| AI endpoints | 20 requests | per minute |
| Upload endpoints | 100 requests | per hour |
| Export endpoints | 10 requests | per hour |

Rate-limit responses carry three headers:

```
X-RateLimit-Limit:     1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset:     1635264000
```

Exceeding the rate limit returns HTTP 429 with a body explaining the limit and retry-after time.

### 6.2 Pagination

All list endpoints support pagination via query parameters:

```
GET /api/customers?page=2&limit=50
```

The `limit` parameter defaults to 20 and caps at 100. Responses are wrapped in an envelope:

```json
{
  "data": [...],
  "pagination": {
    "page": 2,
    "limit": 50,
    "total": 1234,
    "pages": 25
  }
}
```

### 6.3 Error Response Format

Errors follow a consistent JSON shape. Generic errors:

```json
{
  "error": "Human readable message",
  "code": "ERROR_CODE",
  "details": {}
}
```

Validation errors (Zod-derived) include per-field details:

```json
{
  "message": "Invalid request parameters",
  "errors": [
    { "field": "vehicleId", "message": "Vehicle ID is required" },
    { "field": "estimatedHours", "message": "Must be greater than 0" }
  ]
}
```

### 6.4 Common Status Codes

| Code | Meaning | Typical Cause |
|---|---|---|
| 200 | Success | GET, PATCH, PUT |
| 201 | Created | POST returning new resource |
| 204 | No Content | DELETE |
| 400 | Bad Request | Zod validation failed |
| 401 | Unauthorized | No session / invalid JWT |
| 403 | Forbidden | Insufficient role / RBAC denial |
| 404 | Not Found | Resource doesn't exist or not in tenant |
| 409 | Conflict | Duplicate key (e.g., unique email) |
| 422 | Unprocessable Entity | Validation failed semantically |
| 429 | Too Many Requests | Rate limited |
| 500 | Internal Server Error | Server-side bug |

### 6.5 API Versioning

The current API version is implicit at v1. Future major versions will use a path prefix (`/api/v2/...`). The `Version` header in OpenAPI is 14.0.0 — the 14.x stream is the production v1 implementation.

---

## 7. Plugin and Extension Architecture (Planned)

The plugin and extension architecture was specified in the original API & Plugin Integration Guide but has not yet been implemented in v14. The intent is to allow third-party plugins to extend SalisAuto's surface without modifying the core codebase.

### 7.1 Plugin Model

Plugins are conceived as JavaScript modules with React frontends and Node.js backends. The plugin system is sandboxed — each plugin runs in an isolated execution context with explicit permission grants to API resources. The permission model mirrors the RBAC layer: plugins declare the resources and actions they need at install time, and the platform admin must approve the permissions before the plugin is activated.

### 7.2 Reference Plugins

Three reference plugins are documented in the legacy spec:

| Plugin | Purpose |
|---|---|
| Customer Feedback Plugin | Collects reviews, tracks service quality, surfaces sentiment analysis |
| Loyalty Program Plugin | Points earn/redeem flow, tier progression, reward catalogue |
| Scheduling and Calendar Plugin | Appointment scheduling with Google Calendar two-way sync |

All three reference plugins are now built into the core platform — they served as design exercises that informed the core feature set rather than separate add-ons.

### 7.3 Plugin Security

Sandboxed plugin execution requires (1) explicit permission grants for each `resource:action` pair declared by the plugin manifest, (2) rate limiting independent of the host application, (3) audit logging of every API call originating from a plugin, and (4) a kill switch that immediately disables a plugin without restart. Plugins cannot access the database directly — all data access flows through the REST API and is subject to the same RBAC checks as a user session.

### 7.4 Plugin Manifest (Planned Schema)

```json
{
  "name": "Customer Feedback Plugin",
  "version": "1.0.0",
  "permissions": [
    "customer-feedback:read",
    "customer-feedback:write",
    "customer:read"
  ],
  "frontend": "dist/index.js",
  "backend": "server/index.js",
  "settings_schema": "settings.schema.json"
}
```

---

## 8. Industry API Benchmarks

The original API research phase evaluated a wide catalogue of industry APIs and shop-management platforms. Many were not selected for v14 but are kept as reference for future extension and competitive analysis.

### 8.1 Shop Management API Comparison

| Platform | API Surface | Notable Features | SalisAuto Equivalence |
|---|---|---|---|
| Openbay | Find / compare / book repair and maintenance | Aggregator API for booking | `/api/appointments` + `/api/public/track/:token` |
| RepairPal | Repair price estimates + certified shop locator | Estimate engine | `/api/ai/estimate-job` + custom report builder |
| Tekmetric | REST API for shop ops | Multi-shop, job cards, customers | Direct equivalence — entire SalisAuto job-card domain |
| AutoLeap | REST API + webhooks | Service ops, customer comms | Direct equivalence — full SalisAuto surface |
| GaragePlug | Job cards + inventory | Mid-market focus | Direct equivalence at lower tier |
| Shop-Ware | REST API | Estimates, parts, AR/AP | Equivalence + Saudi compliance + AI |
| Mitchell 1 | Repair info + diagnostics | OEM data integration | Reference for future TecDoc + ALLDATA partnership |

### 8.2 Parts and Inventory API Comparison

| Platform | API Strength | SalisAuto Equivalence |
|---|---|---|
| PartsTech | Parts ordering with extensive catalogue | `/api/spare-parts` + TecDoc integration |
| AutoZone | Parts catalogue, availability, pricing | Future B2B catalogue partnership |
| Advance Auto Parts | Inventory management + part lookup | `/api/inventory` + automated reorder |
| Epicor Parts Network | Supplier network, inventory, ordering | `/api/parts-network/*` |
| Car-Part Pro | Interchange database, delivery tracking | Future enhancement queue |

### 8.3 Diagnostics and Estimation API Comparison

| Platform | API Strength | SalisAuto Equivalence |
|---|---|---|
| CarMD | Vehicle diagnostics + repair cost estimates | `/api/ai/diagnostics` + `/api/ai/estimate-job` |
| Mitchell 1 | Repair info, diagnostics, estimating | Roadmap integration |
| Identifix | Diagnostics and repair estimates | Roadmap integration |
| AutoMD | Repair cost + DIY guides | `/api/ai/estimate-job` |
| OBD Solutions | Real-time OBD-II diagnostics, fault codes | Phase 7 hardware integration roadmap |
| Dash | OBD-II performance monitoring | Phase 7 |
| Automatic | OBD-II driving data + diagnostics | Phase 7 |

### 8.4 Mapping, Telematics, and Fleet

| Platform | API Strength | SalisAuto Equivalence |
|---|---|---|
| Google Maps | Geocoding, routing, traffic | Currently used for routing optimiser |
| Mapbox | Alternative geocoding and routing | Alternative implementation |
| HERE Technologies | Route calculation, traffic data | Alternative implementation |
| Geotab | Fleet telematics, GPS, driver behaviour | Future Premium tier integration |
| Samsara | Fleet telematics | Future Premium tier integration |
| Verizon Connect | Fleet GPS + diagnostics | Future Premium tier integration |
| Smartcar | Unified multi-brand vehicle data + control | Roadmap for connected vehicles |
| Vinli, Wejo | Connected car analytics | Roadmap |

### 8.5 Communication APIs

| Platform | API Strength | SalisAuto Equivalence |
|---|---|---|
| Twilio | SMS APIs, global messaging | Currently integrated (`/api/sms`) |
| Plivo, Nexmo | Alternative SMS providers | Alternative implementation |
| Google Calendar | Scheduling | Currently integrated via Replit connector |
| Microsoft Graph Calendar | Scheduling | Future integration |
| Calendly | Scheduling | Reference; not integrated |

### 8.6 Strategic Forward-Looking Recommendations

Beyond the v14 implementation, the API research catalogue identifies four strategic forward-looking technologies:

1. **GraphQL as a secondary query layer.** Adding GraphQL alongside REST would enable client-driven querying across multiple domains in a single request — particularly useful for the customer portal and the mobile app.
2. **API management with Kong or Google Apigee.** As external developer usage grows, an API management platform delivers analytics, security, developer portal, and rate-limit tiering.
3. **Enterprise Service Bus (MuleSoft or Apache Camel).** For Enterprise customers requiring deep integration with legacy systems (SAP, Oracle, etc.), an ESB provides routing and message-transformation patterns.
4. **Apache Kafka for real-time data streaming.** The current WebSocket implementation handles client-facing real-time, but Kafka would underpin a more scalable streaming architecture for analytics and BI.

### Cross-References

- For the data model behind every REST resource see Topic 29 (Data Model).
- For the authentication and RBAC depth see Topic 12 (Security and Hardening) and Topic 13 (The 24 Roles).
- For the mobile app pages consuming the `/api/mobile/*` surface see Topic 11 (Mobile Apps).
- For the integration list backing the external API column see Topic 10 (Integrations).
- For the SLA performance commitments on API latency see Topic 27 (Pricing and SLA Tiers).

## Additional content - 2026-06-15

The watcher routed 50 source file(s) into this topic on 2026-06-15 - composition: 47 .md, 2 .txt, 1 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/overview/title_auto_apis_for_innovation.md` - **Auto APIs for Innovation.**. --- title: "Auto APIs for Innovation." date: 2024-05-24 tags: [Requirements] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/title_google_drive_integration_help.md` - **Google Drive Integration Help**. --- title: "Google Drive Integration Help" date: 2025-03-13 tags: [Data] priority: Normal source_file: "SalisAuto_General_Document_conversations_V001_20251012_1766962241.json" ---
- `_ORGANIZED/overview/customers_service_blueprint.md` - **Customers – Service Blueprint**. 
- `_ORGANIZED/overview/vehicles_service_blueprint.md` - **Vehicles – Service Blueprint**. 
- `_ORGANIZED/overview/vehicles_service_blueprint_v2.md` - **Vehicles – Service Blueprint**. 

Additional 45 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-23

The watcher routed 6 source file(s) into this topic on 2026-06-23 - composition: 3 .json, 3 .txt. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/issue.json` - **issue**. [ { "description": "Petstore", "schema": { "title": "A JSON Schema for Swagger 2.0 API.", "id": "http://swagger.io/v2/schema.json#", "$schema": "http://json-schema.org/draft-04/schema#", "type": "object", "required": [ "swagger", "info", "paths" ], "additionalProperties": false, "patternProperties":...
- `_ORGANIZED/technical/salisauto_general_document_telemetry_asm_windowsdefault_1_v001_20251012.json` - **salisauto_general_document_telemetry_asm_windowsdefault_1_v001_20251012**. RNTFS                                    *             ' P    3м |   3 S h  hjˊ$ sf@fр?Afff  ôAU$ rUu t f` f f  f;  :  fj fPSfh  >    >  a B$  fX[fXfX -f3f fff6 ֊$  ̸   f  o faà   < t   A disk read error occurred  NTLDR is mi...
- `_ORGANIZED/technical/salisauto_general_document_utc_app_1_v001_20251012.json` - **salisauto_general_document_utc_app_1_v001_20251012**. RNTFS                                    *             ' P    3м |   3 S h  hjˊ$ sf@fр?Afff  ôAU$ rUu t f` f f  f;  :  fj fPSfh  >    >  a B$  fX[fXfX -f3f fff6 ֊$  ̸   f  o faà   < t   A disk read error occurred  NTLDR is mi...
- `_ORGANIZED/overview/title_step_6_api_contracts_swagger_spec_outline.txt` - **Step 6: API Contracts & Swagger Spec Outline**. --- title: "Step 6: API Contracts & Swagger Spec Outline" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_6_API_Contracts.docx project: generic created: 2025-10-25 01:14:21 size: 38098 keywords: ['step', 'api', 'contracts', 'swagger', 'spec', 'outline', 'openapi', 'sections', 'components', 'schemas', '...
- `_ORGANIZED/overview/title_step_6_api_contracts_swagger_spec_outline_v2.txt` - **Step 6: API Contracts & Swagger Spec Outline**. --- title: "Step 6: API Contracts & Swagger Spec Outline" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_6_API_Contracts.docx project: generic created: 2025-10-25 01:16:33 size: 38098 keywords: ['step', 'api', 'contracts', 'swagger', 'spec', 'outline', 'openapi', 'sections', 'components', 'schemas', '...

Additional 1 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/api/api_reference.md` — version 14.0.0 OpenAPI 3.0 specification with authentication modes, all 1,000+ documented endpoints organised by domain, external third-party APIs catalogue, WebSocket endpoints, OpenAPI schemas, environment variables, error codes, rate limiting, pagination, the legacy planning material (original architecture, planned core endpoints, plugin integration system, strategic recommendations, industry API research catalogue).
- `_ORGANIZED/api/mobile_api_reference.md` — full `/api/mobile/*` namespace with technician, customer, and manager endpoint sets and example payloads.
- `_ORGANIZED/api/api_examples_and_usage.md` — cURL request and response examples for the authentication flow, core CRUD endpoints, and the AI streaming endpoint.

## Audiences

- Backend and integration engineers building against the SalisAuto API
- Mobile app developers consuming the JWT-secured `/api/mobile/*` surface
- Partner engineering teams integrating via REST, webhooks, or the planned plugin model
- Technical sales engineers responding to integration coverage questions in proposals
- Security and compliance reviewers auditing the API surface against governance requirements
