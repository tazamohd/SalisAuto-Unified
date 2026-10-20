# API Surface

SALIS AUTO exposes a REST API at v14.0.0 (OpenAPI 3.0) with 1,000+ documented endpoints and 350+ internal routes spanning customer/vehicle/job-card/inventory/invoice/payment/HR/accounting/AI/loyalty/marketing/fleet/compliance domains. The mobile API lives under a dedicated `/api/mobile/*` namespace and is JWT-only. Authentication supports three modes (session cookies for web, JWT Bearer for mobile and API clients, OAuth 2.0 for Google). Three production WebSocket channels (`/ws/chat`, `/ws/service-bays`, `/ws/notifications`) push real-time updates. The surface integrates 25+ external APIs (Stripe, PayPal, Twilio, OpenAI, Google Calendar/Gmail, TecDoc, NHTSA, ZATCA) and is fully documented at `/openapi.json` plus an AI plugin manifest at `/.well-known/ai-plugin.json`. A formal plugin/extension architecture is planned for future extensibility.

## Key facts

- API version: 14.0.0 (OpenAPI 3.0); base URL prod `https://your-domain.replit.app/api` or `https://salisauto.app/api`; dev `http://localhost:5000/api`.
- Endpoint counts: 1,000+ total documented; 350+ internal; 25+ external integrations.
- OpenAPI spec at `GET /openapi.json`; AI plugin manifest at `GET /.well-known/ai-plugin.json`.
- Authentication modes: (1) session cookies via Passport.js + connect-pg-simple stored in Postgres (`connect.sid` cookie); (2) JWT Bearer via `Authorization: Bearer <token>` generated at `/api/auth/generate-token`; (3) OAuth 2.0 via Replit connectors with auto-refresh.
- Auth endpoints: `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/user`, `GET /api/auth/user`, `GET /api/users`, `GET /api/roles`, `GET /api/user/:id/roles`.
- Mobile namespace: `/api/mobile/*`; JWT required; includes `/api/mobile/technician/jobs`, `/api/mobile/technician/time-entries`, `/api/mobile/uploads` (photos/videos with base64), etc.
- Customer endpoints: `/api/customers` (CRUD + `:id/vehicles`); customer portal endpoints `/api/customer-portal/me`, `/api/customer-portal/appointments`; feedback `/api/customer-feedback` (+ sentiment analysis).
- Vehicle endpoints: `/api/vehicles` (CRUD), `/api/vehicles/:id/history`, `/api/decode-vin/:vin`, `/api/maintenance-schedules`, `/api/service-reminders`.
- Job card endpoints: `/api/job-cards`, `/api/job-cards/:id/tasks`, `/api/job-cards/:id/parts`, `/api/job-cards/:id/tracking/generate`, `/api/job-cards/:id/tracking/events`.
- Inventory endpoints: `/api/spare-parts`, `/api/inventory`, `/api/inventory/adjust`, `/api/inventory/reorder-rules`, `/api/inventory/forecasts`, `/api/inventory/auto-reorder`, `/api/tools`, `/api/tool-usage`.
- Invoice endpoints: `/api/invoices` (CRUD), `/api/invoices/:id/finalize`, `/api/invoices/:id/void`, `/api/invoices/:id/send`, `/api/invoices/:id/pdf`.
- Payment endpoints: `/api/payments`, `/api/payments/create-intent`, `/api/payments/confirm`, `/api/create-payment-intent` (Stripe), `/api/paypal/create-order`, `/api/paypal/capture-order`, `/api/stripe/webhook`, `/api/refunds`.
- AI endpoints: `/api/ai/chat` (streaming text/event-stream), `/api/ai/predict-maintenance`, `/api/ai/recommend-parts`, `/api/ai/smart-assignment`, `/api/ai/diagnostics`, `/api/ai/estimate-job`, `/api/ai/schedule`, `/api/ai/damage-assessment`, `/api/vision/analyze-image`, `/api/fraud-detection/cases`.
- Report endpoints: `/api/reports`, `/api/analytics/business-intelligence`, `/api/bi/profitable-services`, `/api/bi/peak-hours`, `/api/bi/technician-utilization`, `/api/bi/customer-acquisition-cost`, `/api/bi/customer-lifetime-value`.
- Schedule/calendar endpoints: `/api/appointments` (CRUD + `/check-availability`), `/api/workshop/events`, `/api/workshop/resources`, `/api/workshop/availability`, `/api/technician-availability`.
- ZATCA / Saudi compliance: `/api/vat/config`, `/api/zakat/calculations`, `/api/compliance/policies`, `/api/compliance/reports`; ZATCA env vars `ZATCA_API_KEY` and `ZATCA_API_SECRET`.
- WebSocket channels: `/ws/chat` (message/typing/online), `/ws/service-bays` (bay-update/session-start/session-end), `/ws/notifications` (notification/alert).
- Public endpoints (no auth): `/api/public/track/:token`, `/openapi.json`, `/.well-known/ai-plugin.json`, `/robots.txt`, `/sitemap.xml`, `/api/health`.
- Rate limits: Auth 5/min; general authenticated 1000/hour (100/min); unauthenticated 100/hour; AI 20/min; uploads 100/hour; exports 10/hour.
- Pagination: `?page=1&limit=20` (max 100); response wraps `data` + `pagination {page,limit,total,pages}`.
- Rate-limit headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
- Planned plugin architecture (legacy spec): React frontend + Node backend plugins, sandboxed, permission-based API access; planned plugins: Customer Feedback, Loyalty Program, Scheduling/Calendar.
- Webhook patterns: `/api/stripe/webhook` (Stripe events); broader webhook strategy uses tracking-event POSTs (`/api/job-cards/:id/tracking/events`) and AI sentiment callbacks (`/api/customer-feedback/:id/sentiment`).

## Authentication and namespacing

The web app authenticates via session cookies — Express sessions backed by Passport.js with state persisted to PostgreSQL through `connect-pg-simple`, surfaced as the `connect.sid` cookie. Mobile and external API clients use JWT Bearer tokens generated by `POST /api/auth/generate-token`; the JWT is sent in the `Authorization: Bearer <token>` header. OAuth 2.0 handles Google services (Calendar, Gmail) and is managed transparently by Replit connectors with automatic token refresh. The mobile API splits cleanly: every endpoint under `/api/mobile/*` requires JWT, and the namespace contains technician-centric routes (`/api/mobile/technician/jobs`, `/api/mobile/technician/jobs/:id`, `/api/mobile/technician/time-entries`) and a shared `/api/mobile/uploads` for photo/video capture. Roles enumerated in the OpenAPI `User.role` schema: admin, manager, technician, customer.

## Core domain endpoints

The internal REST surface is organized by domain. **Customer Management**: `/api/customers` CRUD plus per-customer vehicle list, the customer portal endpoints `/api/customer-portal/me` and `/api/customer-portal/appointments`, plus feedback submission and sentiment analysis (`/api/customer-feedback/:id/sentiment`). **Vehicle Management**: full CRUD plus `/api/vehicles/:id/history` service history, `/api/decode-vin/:vin` NHTSA-backed VIN decoder, maintenance schedules, and service reminders. **Job Cards**: full lifecycle with sub-resources for tasks, parts, and tracking event streams (`POST /api/job-cards/:id/tracking/generate` mints the public tracking token used by `/track/:token`). **Inventory**: spare parts CRUD, real-time levels, stock adjustments, reorder rules, AI demand forecasts, auto-reorder trigger, and tool tracking. **Invoices**: CRUD plus finalize/void/send/PDF generation. **Payments**: Stripe payment intents, PayPal orders + capture, Stripe webhook handler, refunds workflow. **Accounting**: 14 endpoints under `/api/accounting/*` covering general ledger, chart of accounts, journal entries, trial balance, balance sheet, income statement, cash flow, AR/AP aging, cost centres, and budgets. **HR**: employees, attendance, leave requests, performance reviews, payroll, shift templates, time clock. **AI**: 9 endpoints covering chat (streaming), predictive maintenance, parts recommendation, smart job assignment, diagnostics, job-cost estimation, scheduling, damage assessment, and computer vision QC.

## WebSockets, schemas, and public surface

Three production WebSocket endpoints provide real-time push. `/ws/chat` carries the in-app messaging events `message`, `typing`, and `online`. `/ws/service-bays` powers the live bay-occupancy dashboard with `bay-update`, `session-start`, and `session-end` events. `/ws/notifications` carries platform-wide `notification` and `alert` pushes. The OpenAPI 3.0 spec exposes both security schemes (`sessionAuth` cookie and `bearerAuth` JWT) and rich component schemas: User, Customer, Vehicle, JobCard, Invoice, LedgerAccount, JournalEntry, CostCenter, Budget, Error. Public no-auth endpoints include `/api/public/track/:token` for customer tracking links, the OpenAPI spec, the AI plugin manifest, crawler files (`/robots.txt`, `/sitemap.xml`), and the health probe `/api/health`. Common HTTP error codes follow standard semantics: 200, 201, 204, 400 (Zod validation), 401, 403 (insufficient role), 404, 409, 422, 429 (rate limited), 500.

## Examples and plugin roadmap

The `api_examples_and_usage.md` master file expands each endpoint into a cURL request, JSON body, and full response sample — including authentication flows (login + cookie capture), customer creation, vehicle registration with VIN decode, job card creation and status updates, inventory adjustments, invoice generation with ZATCA QR, payment intent creation against Stripe and PayPal, and AI-chat streaming. Webhook patterns center on `/api/stripe/webhook` for payment events plus event-stream callbacks on tracking and sentiment endpoints. The planned plugin/extension architecture (originally specified in the API & Plugin Integration Guide) targets JavaScript plugins with React frontends and Node backends, sandboxed execution, permission-based API access control, and three reference plugins (Customer Feedback, Loyalty Program, Scheduling + Calendar). Strategic forward-looking recommendations include GraphQL as a secondary query layer, Kong or Apigee for API management, MuleSoft or Apache Camel for ESB routing, and Kafka for real-time data streaming.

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

- `api/api_reference.md`
- `api/mobile_api_reference.md`
- `api/api_examples_and_usage.md`

## Audiences

- Backend and integration engineers
- Mobile app developers consuming the JWT API
- Partner engineering teams integrating via REST or webhooks
- Technical sales engineers presenting integration capabilities
