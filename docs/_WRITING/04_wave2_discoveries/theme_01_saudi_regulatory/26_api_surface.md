# Api Surface

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/api_surface_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SALIS AUTO exposes a REST API at v14.0.0 (OpenAPI 3.0) with 1,000+ documented endpoints and 350+ internal routes spanning customer/vehicle/job-card/inventory/invoice/payment/HR/accounting/AI/loyalty/marketing/fleet/compliance domains. The mobile API lives under a dedicated `/api/mobile/*` namespace and is JWT-only. Authentication supports three modes (session cookies for web, JWT Bearer for mobile and API clients, OAuth 2.0 for Google). Three production WebSocket channels (`/ws/chat`, `/ws/service-bays`, `/ws/notifications`) push real-time updates. The surface integrates 25+ external APIs (Stripe, PayPal, Twilio, OpenAI, Google Calendar/Gmail, TecDoc, NHTSA, ZATCA) and is fully documented at `/openapi.json` plus an AI plugin manifest at `/.well-known/ai-plugin.json`. A formal plugin/extension architecture is planned for future extensibility.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/api_surface_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- API version: 14.0.0 (OpenAPI 3.0); base URL prod `https://your-domain.replit.app/api` or `https://salisauto.app/api`; dev `http://localhost:5000/api`. - Endpoint counts: 1,000+ total documented; 350+ internal; 25+ external integrations. - OpenAPI spec at `GET /openapi.json`; AI plugin manifest at `GET /.well-known/ai-plugin.json`. - Authentication modes: (1) session cookies via Passport.js + connect-pg-simple stored in Postgres (`connect.sid` cookie); (2) JWT Bearer via `Authorization: Bearer <token>` generated at `/api/auth/generate-token`; (3) OAuth 2.0 via Replit connectors with auto-refresh.

## Connection to the parent theme

- Auth endpoints: `POST /api/register`, `POST /api/login`, `POST /api/logout`, `GET /api/user`, `GET /api/auth/user`, `GET /api/users`, `GET /api/roles`, `GET /api/user/:id/roles`. - Mobile namespace: `/api/mobile/*`; JWT required; includes `/api/mobile/technician/jobs`, `/api/mobile/technician/time-entries`, `/api/mobile/uploads` (photos/videos with base64), etc. - Customer endpoints: `/api/customers` (CRUD + `:id/vehicles`); customer portal endpoints `/api/customer-portal/me`, `/api/customer-portal/appointments`; feedback `/api/customer-feedback` (+ sentiment analysis). - Vehicle endpoints: `/api/vehicles` (CRUD), `/api/vehicles/:id/history`, `/api/decode-vin/:vin`, `/api/maintenance-schedules`, `/api/service-reminders`.

## Differences from existing wave-1 expansions

- Job card endpoints: `/api/job-cards`, `/api/job-cards/:id/tasks`, `/api/job-cards/:id/parts`, `/api/job-cards/:id/tracking/generate`, `/api/job-cards/:id/tracking/events`. - Inventory endpoints: `/api/spare-parts`, `/api/inventory`, `/api/inventory/adjust`, `/api/inventory/reorder-rules`, `/api/inventory/forecasts`, `/api/inventory/auto-reorder`, `/api/tools`, `/api/tool-usage`. - Invoice endpoints: `/api/invoices` (CRUD), `/api/invoices/:id/finalize`, `/api/invoices/:id/void`, `/api/invoices/:id/send`, `/api/invoices/:id/pdf`. - Payment endpoints: `/api/payments`, `/api/payments/create-intent`, `/api/payments/confirm`, `/api/create-payment-intent` (Stripe), `/api/paypal/create-order`, `/api/paypal/capture-order`, `/api/stripe/webhook`, `/api/refunds`.

## Open questions raised

- AI endpoints: `/api/ai/chat` (streaming text/event-stream), `/api/ai/predict-maintenance`, `/api/ai/recommend-parts`, `/api/ai/smart-assignment`, `/api/ai/diagnostics`, `/api/ai/estimate-job`, `/api/ai/schedule`, `/api/ai/damage-assessment`, `/api/vision/analyze-image`, `/api/fraud-detection/cases`. - Report endpoints: `/api/reports`, `/api/analytics/business-intelligence`, `/api/bi/profitable-services`, `/api/bi/peak-hours`, `/api/bi/technician-utilization`, `/api/bi/customer-acquisition-cost`, `/api/bi/customer-lifetime-value`. - Schedule/calendar endpoints: `/api/appointments` (CRUD + `/check-availability`), `/api/workshop/events`, `/api/workshop/resources`, `/api/workshop/availability`, `/api/technician-availability`. - ZATCA / Saudi compliance: `/api/vat/config`, `/api/zakat/calculations`, `/api/compliance/policies`, `/api/compliance/reports`; ZATCA env vars `ZATCA_API_KEY` and `ZATCA_API_SECRET`.

## Recommended next steps

- WebSocket channels: `/ws/chat` (message/typing/online), `/ws/service-bays` (bay-update/session-start/session-end), `/ws/notifications` (notification/alert). - Public endpoints (no auth): `/api/public/track/:token`, `/openapi.json`, `/.well-known/ai-plugin.json`, `/robots.txt`, `/sitemap.xml`, `/api/health`. - Rate limits: Auth 5/min; general authenticated 1000/hour (100/min); unauthenticated 100/hour; AI 20/min; uploads 100/hour; exports 10/hour. - Pagination: `?page=1&limit=20` (max 100); response wraps `data` + `pagination {page,limit,total,pages}`.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/api_surface_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
