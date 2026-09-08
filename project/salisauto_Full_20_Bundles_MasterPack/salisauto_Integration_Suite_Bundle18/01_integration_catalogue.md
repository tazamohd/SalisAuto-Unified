# Integration Catalogue

| | |
|---|---|
| **Audience** | Integration engineers, technical sales engineers, admins configuring a tenant, partner developers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_zatca_e_invoicing_integration_guide.md`, `03_payments_sms_and_whatsapp_integrations.md`, `04_partner_api_onboarding.md`, `../../2/architecture.md` |

## Summary

SALIS AUTO integrates with more than a dozen active third-party services and exposes three public surfaces for anyone else to integrate with it. This catalogue lists each active integration with its purpose, sync cadence, authentication method, and the names of the environment variables that configure it, then the planned integrations from the whitepaper roadmap, the internal real-time channels, and how integration health is monitored. Values of secrets are never recorded; only variable names.

## 1. Active integrations

| Integration | Purpose in the product | Cadence | Auth | Configuration (names only) |
|---|---|---|---|---|
| OpenAI (GPT-4o, GPT-5, GPT-4o-mini, Whisper) | AI chatbot, job-cost estimation, predictive maintenance, parts recommendations, sentiment analysis, AI service advisor, voice transcription, smart diagnostics, smart job assignment | Real-time | API key | `AI_INTEGRATIONS_OPENAI_API_KEY` (auto-mapped to `OPENAI_API_KEY`) |
| Twilio (SMS, Voice, WhatsApp) | Appointment confirmations and reminders, vehicle-ready and invoice notifications, marketing campaigns, two-factor codes, emergency alerts | Real-time | API key | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` |
| WhatsApp Business API (via Twilio) | Primary customer channel in Saudi Arabia: reminders, completion notices, invoice delivery | Real-time | API key | As Twilio |
| Google Gmail | Invoice and estimate delivery, confirmations, welcome and password emails, reminders, receipts, ZATCA communications; bilingual responsive templates with unsubscribe links | Real-time | OAuth 2.0 (auto-refresh) | Connector-managed |
| Google Calendar | Bidirectional sync of appointments, technician schedules, manager calendars | Every 5 minutes | OAuth 2.0 | Connector-managed |
| Stripe | Payment links, in-person terminal, subscriptions, refunds; Visa, Mastercard, Mada, Apple Pay, Google Pay | Real-time | API key plus webhook signature | `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY` |
| PayPal | PayPal account payments, Pay Later, international currencies | Real-time | API key plus webhook signature | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` |
| ZATCA Phase 2 (Fatoorah) | Real-time invoice submission at finalisation, clearance polling, cryptographic stamp storage | Real-time | Certificate and unit credentials | `ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP` (API brief also lists `ZATCA_API_KEY`, `ZATCA_API_SECRET`) |
| NHTSA VIN decoder | Decodes a 17-character VIN into make, model, year, body, engine, transmission, origin; auto-fills the vehicle form | On demand | None (public, free) | None |
| TecDoc | OEM parts cross-reference and specifications; responses cached; optional | On demand | Subscription key | `[to confirm variable name]` |
| OBD-II / telematics | DTCs (active and pending), freeze-frame, live PIDs, ECU VIN, readiness monitors; telematics units send location, speed, fuel, engine status | On connect | Device-specific | n/a |
| IoT (MQTT) | Bay occupancy, lift status, temperature and humidity, tool tracking; sensor → MQTT → gateway → backend → dashboard alerts | Continuous | Broker credentials | `[to confirm]` |
| Firebase Cloud Messaging | Web, iOS, Android push; tokens stored per user, device, and platform | Real-time | Server key | `[to confirm]` |
| Digital signage | Queue status, promotions, service updates pushed to displays; view metrics tracked | On change | Internal | n/a |
| B2B Parts Network | SALIS AUTO-native marketplace: members, broadcast parts requests, quotations; notifications by WebSocket and SMS | Real-time | Internal (session) | n/a |
| Accounting export | CSV, Excel, XML, QuickBooks format, Xero format for chart of accounts, journals, invoices, payments, expenses | On demand | Session | n/a |

Saudi-specific rules that apply across the messaging integrations: phone numbers must be in E.164 form `+966XXXXXXXXX`; templates are bilingual; the dispatcher honours per-user quiet hours (default 22:00 to 08:00, configurable with prayer-time consideration).

## 2. Internal real-time channels

| Channel | Events | Used for |
|---|---|---|
| `/ws/chat` | `chat_message`, `typing`, `read`, `presence` (API brief: `message`, `typing`, `online`) | In-app messaging, call-centre |
| `/ws/notifications` | `notification`, `alert`, `job_status`, `bay_update` | Dashboard KPIs, activity feed, job status |
| `/ws/service-bays` | `bay-update`, `session-start`, `session-end` | Live bay occupancy |

WebSockets are attached to the Express server and authenticated by the session cookie. The integrations brief lists two paths and the API brief lists three; treat the three-channel list as current.

## 3. Public integration surfaces

| Surface | Path | Notes |
|---|---|---|
| REST API | `/api/*` | About 1,000 documented endpoints; modular catalogue of about 483 across about 110 route files |
| OpenAPI 3.0 specification | `/openapi.json` | Version 14.0.0; both cookie and bearer security schemes |
| AI plugin manifest | `/.well-known/ai-plugin.json` | ChatGPT-style plugin connectivity |
| Public tracking | `/api/public/track/:token` | Customer job tracking without login |
| Health probe | `/api/health` | Used by uptime monitoring |

Custom integrations need API credentials and webhook configuration from the engineering team; see `04_partner_api_onboarding.md`.

## 4. Planned integrations (whitepaper roadmap)

| Category | Planned |
|---|---|
| Query and analytics | GraphQL as a secondary query layer; Tableau and Power BI connectors; Google Analytics |
| Integration infrastructure | Kong or Apigee for API management; MuleSoft Anypoint or Apache Camel for routing; Apache Kafka for streaming; AWS Lambda triggers |
| Payments | Regional gateways and local banks per market |
| Automotive | AI-diagnostic providers, IoT vehicle sensors, ML predictive-maintenance pipelines |
| Plugin architecture | Sandboxed JavaScript plugins (React front end, Node back end) with permission-scoped API access; reference plugins for feedback, loyalty, scheduling |

A research catalogue of more than sixty industry APIs (shop management, parts, diagnostics, telematics, EV charging, OEM connected services, insurance data, communication) was reviewed during planning and kept for future evaluation; none of those were selected for the current release.

## 5. Health and security monitoring

- Admin page `/integrations` shows per-integration connection status, last successful call, 24-hour error count, and webhook status.
- All third-party connections use TLS; sensitive data is masked in logs; personal data is minimised.
- Authentication methods in use: rotated API keys, OAuth 2.0 for Google, JWT for sessions and mobile, signed webhooks for Stripe and PayPal.
- The modular endpoint catalogue flags several route groups as unauthenticated pending hardening (marketing, SMS, WhatsApp except the webhook, notification centre, warranty, fleet, franchise, documents, IoT, predictive maintenance). Kiosk endpoints are public by design and must be rate-limited. Track these in the hardening sprint before exposing a tenant to partners.

## 6. Choosing what to enable for a tenant

| Tenant type | Enable first | Enable later |
|---|---|---|
| Single-site garage | ZATCA, Twilio SMS and WhatsApp, Stripe (Mada), Gmail | Google Calendar, OpenAI features per plan |
| Multi-branch chain | All of the above plus accounting export, Calendar | IoT, digital signage, B2B Parts Network |
| Fleet operator | OBD and telematics, accounting export | IoT, predictive maintenance (plan-gated) |
| Enterprise or OEM | Everything above plus API access and webhooks | Custom endpoints under a Drive-tier technology partnership |

Plan gating from the endpoint catalogue: AI predictions and accuracy metrics need the mid plan or above; the AI repair guide, OBD diagnostics, and smart contracts need the top plan.

## Open items

- Variable names for TecDoc, MQTT broker, and Firebase server credentials `[to confirm from deployment docs]`.
- Whether the ZATCA configuration uses the certificate-based variables, the key-and-secret pair, or both `[to confirm]`.
- Current status of each "unauthenticated" route group after the hardening sprint `[to confirm]`.
