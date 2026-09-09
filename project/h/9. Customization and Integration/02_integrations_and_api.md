# Integrations and API

| | |
|---|---|
| **Audience** | Integration engineers, system administrators, enterprise IT, resellers, sales engineers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_white_label_and_tenant_customization.md`, `../7. Security and Data Privacy/01_security_architecture_and_rbac.md`, `../4. Emerging Technologies/02_iot_obd_telematics_and_computer_vision.md`, `../2. Core Functionalities/04_invoicing_payments_and_accounting.md` |

## Summary

SALIS AUTO connects to more than a dozen external services out of the box and exposes a documented REST API, WebSocket channels, and an OpenAPI description for anything else. This document lists the active integrations by category, explains how the API is authenticated and shaped, describes the mobile namespace and real-time channels, and summarises the planned integration ecosystem. Environment variables are named so administrators know what to configure; their values are never shown.

## Active integrations

| Category | Service | Used for | Cadence |
|---|---|---|---|
| AI | OpenAI GPT-4o and GPT-5, GPT-4o-mini, Whisper | Chat, estimates, advisor, sentiment, transcription, vision | Real time |
| Messaging | Twilio SMS, voice, WhatsApp | Confirmations, reminders, ready notices, campaigns, 2FA | Real time |
| Messaging | WhatsApp Business API | Primary Saudi customer channel with approved templates | Real time |
| Email | Gmail via OAuth 2.0 | Invoices, confirmations, reminders, receipts, estimates | Real time |
| Calendar | Google Calendar | Bidirectional appointment and technician schedule sync | Every 5 minutes |
| Payments | Stripe | Payment links, terminal, subscriptions, refunds; Visa, Mastercard, Mada, Apple Pay, Google Pay | Real time |
| Payments | PayPal | Account payments, Pay Later, international currencies | Real time |
| Compliance | ZATCA Phase 2 | UBL 2.1 e-invoice submission, clearance polling, cryptographic stamp | Real time |
| Vehicle data | NHTSA VIN decoder | Free public VIN decode, no key required | On demand |
| Parts | TecDoc OEM catalogue | Part identification | On demand |
| Vehicle | OBD-II and telematics | Fault codes, odometer, location | On connect |
| Workshop | IoT over MQTT | Sensor telemetry | Continuous |
| Push | Firebase Cloud Messaging | Native app push; Web Push for the PWA | Real time |
| Display | Digital signage | Waiting-area and workshop screens | On change |
| Internal | WebSocket | Chat, notifications, bay status | Real time |
| Internal | B2B Parts Network | Inter-garage quoting and sharing | Real time |
| Reviews | Google My Business | Profiles, posts, review sync | On demand |

## Configuration by environment variable

| Integration | Variables (names only) |
|---|---|
| OpenAI | `AI_INTEGRATIONS_OPENAI_API_KEY`, mapped to `OPENAI_API_KEY` |
| Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`; Saudi numbers in E.164 form |
| Stripe | `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY` |
| PayPal | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` |
| ZATCA | `ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP` in the integrations brief; `ZATCA_API_KEY`, `ZATCA_API_SECRET` in the API brief; `ZATCA_CSID`, `ZATCA_API_URL` in the manual |
| Database and sessions | `DATABASE_URL`, `SESSION_SECRET` |

The ZATCA variable names differ across three sources; the manual, which describes the shipped behaviour, is the most specific. Administrators should check the deployment guide for the current set. Stripe handles card data so the platform never touches raw card numbers, which keeps PCI scope with the gateway. Webhooks from Stripe, PayPal, and Twilio are signature-verified.

## The Integrations screen

System and Settings holds an Integrations page listing available services and their connection state. Connecting a service means selecting it, signing in to the other service, granting access, and confirming the connection shows as active. Some integrations depend on plan tier. Accounting exports are available in CSV, Excel, XML, QuickBooks, and Xero formats.

## The API surface

| Item | Detail |
|---|---|
| Version | 14.0.0, described in OpenAPI 3.0 at `/openapi.json` |
| AI plugin manifest | `/.well-known/ai-plugin.json` |
| Endpoint count | 1,000+ documented; legacy monolith about 1,100; modular catalog about 483 across about 110 route files |
| Base path | `/api` on the production host |
| Authentication | Session cookie for web; JWT Bearer for mobile and API clients, generated at a token endpoint; OAuth 2.0 for Google |
| Pagination | `?page=1&limit=20`, maximum 100; responses wrap data with page, limit, total, and pages |
| Rate limits | Auth 5 per minute; authenticated 1,000 per hour; unauthenticated 100 per hour; AI 20 per minute; uploads 100 per hour; exports 10 per hour |
| Rate-limit headers | Limit, remaining, and reset headers on every response |
| Validation | Zod schemas on every endpoint |

Domains covered include customers and vehicles, job cards with tasks, parts, and tracking, inventory with adjustments, reorder rules, forecasts, and tools, invoices with finalize, void, send, and PDF, payments and refunds through Stripe and PayPal, AI endpoints for chat, prediction, recommendation, assignment, diagnostics, estimation, scheduling, and damage assessment, reports and BI feeds, appointments and workshop availability, VAT, Zakat, and compliance, HR, accounting, loyalty, marketing, fleet, and franchise. The endpoint catalog in the DOCWRITR library groups them into nine domain files with the auth guard per route.

## Mobile namespace

Mobile clients use a dedicated `/api/mobile/*` namespace with JWT only, split into technician, customer, and manager subpaths. Technician routes cover assigned jobs, status updates, time entries, photo and video uploads, and barcode part lookup. Customer routes cover vehicles, appointments, invoices, payments, tracking, and reviews. Manager routes cover the dashboard, approvals, team, reports, and alerts.

## Real-time channels

| Channel | Events |
|---|---|
| `/ws/chat` | Message, typing, online presence, read receipts |
| `/ws/service-bays` | Bay update, session start, session end |
| `/ws/notifications` | Notification, alert |

The integrations brief lists two paths and the API brief lists three; the three-channel description is more specific and is used here. Channels are authenticated by the session cookie, and mobile clients fall back to polling with automatic reconnection.

## Public endpoints

No authentication is required for the public tracking endpoint behind `/track/:token`, the OpenAPI document, the AI plugin manifest, robots and sitemap, and the health check. Chapter 5 notes that several marketing and notification routes also appear unguarded in the modular catalog and should be reviewed before production.

## Webhooks and events

Inbound webhooks exist for Stripe events and the WhatsApp webhook receiver. Outbound integration today is event-shaped rather than a general webhook subscription: tracking events are posted per job card and sentiment callbacks per feedback. A versioned public API with webhooks is a roadmap item, and a formal plugin architecture with sandboxed front-end and back-end plugins and permission-based API access is planned.

## Planned ecosystem

The whitepaper-era roadmap names GraphQL, Tableau and Power BI connectors, Kong and Apigee gateways, MuleSoft, Apache Kafka, regional payment gateways, Google Analytics, AI diagnostic providers, IoT vehicle sensors, and serverless triggers. The product roadmap adds SSO through SAML, Microsoft 365, and Google Workspace, and accounting export in standardised JSON plus ZATCA-compatible XML. The integrations brief also records a benchmark review of more than 60 industry APIs, from parts networks such as PartsTech and TecDoc to telematics providers such as Geotab and Samsara and shop systems such as Tekmetric and AutoLeap, used to shape the roadmap.

## Integration checklist

1. Confirm plan tier covers the integration.
2. Obtain credentials from the provider and place them in the environment or secret store, never in code or tickets.
3. Connect through the Integrations screen and verify the active state.
4. Test with a sandbox transaction, for example a Stripe test payment or a ZATCA sandbox clearance.
5. Confirm webhook signatures are validated and rate limits are in place.
6. Record the integration in the tenant's PDPL vendor list with in-Kingdom processing confirmation.

## Open items

- The authoritative ZATCA environment variable set for the current release `[to confirm]`.
- Whether a general outbound webhook subscription is available in the current API `[to confirm]`.
- Public API versioning policy and deprecation window `[to confirm]`.
