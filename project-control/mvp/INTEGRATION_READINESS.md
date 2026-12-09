# Integration readiness

Date: 2026-12-09 (Sprint 8)
**Last reviewed:** 2026-12-09

Machine-readable register: `INTEGRATION_READINESS.json` (every field per provider: modes, code stop, credentials, webhook, retry, idempotency, tests).

## Summary

- 48 provider surfaces recorded. Classification: POST_MVP 22, MVP_REQUIRED 17, EXTERNAL_DEPENDENCY 9.
- Evidence: unit-tests-only 37, none 10, local-drill-evidence 1. **Sandbox or live evidence: 0.** No provider is marked live.
- Every switch defaults to unconfigured, which refuses with 503 `external_dependency_unavailable` (or a localized `GovAccessNotConfigured` for government ports) instead of answering for a provider that never acted.
- 10 surfaces can report success that no provider produced when a mock or log transport is selected. Since Sprint 8 the server refuses to boot with any of them under `NODE_ENV=production` (`production-mock-refusal.test.ts`). Where a row's detail text in the JSON still says no production guard exists, it was read before the guard landed; `fabricationRefusedInProductionBy` is authoritative.
- Outbound provider calls go through `callProvider` (15 s timeout, no automatic retry; an unknown outcome is reported, never assumed). Only ZATCA has a durable retry queue (30 s doubling to 1 h).

## Register

### MVP_REQUIRED

| Provider | Register | Default | Live adapter | Fabricates outside prod | Webhook | Evidence |
|---|---|---|---|---|---|---|
| OTP / recovery-link delivery switch (OTP_TRANSPORT) | G-26 (phone codes); G-27 (ema… | unconfigured | none directly; delegates to Unifonic/Twilio (SMS/WhatsApp) and SMTP r… | yes; refused in prod by MESSAGING_TRANSPORT, EMAIL_TRANSPORT, OTP_TRANSPORT | none | unit-tests-only |
| WhatsApp - Unifonic WhatsApp Business (WHATSAPP_* sub-switch, OTP_SMS_CHANNEL) | G-26 | unconfigured | Unifonic WhatsApp at env-supplied WHATSAPP_PROVIDER_URL (no default h… | no | same /webhooks/messaging/unifonic route (parseDeliveryReport accepts … | unit-tests-only |
| Transactional email - SMTP relay (EMAIL_TRANSPORT) | G-27 | unconfigured | SMTP relay at env-supplied SMTP_HOST:SMTP_PORT (no default host) | yes; refused in prod by EMAIL_TRANSPORT | none (no bounce/complaint webhook found) | unit-tests-only |
| Message templates (SMS/OTP text, WhatsApp template names, email bodies, push copy) | G-26 / G-27 | n/a | none | no | none | unit-tests-only |
| ZATCA e-invoicing Phase 2 (Fatoora clearance/reporting + EGS onboarding) | G-06 | unconfigured | gw-fatoora.zatca.gov.sa (/e-invoicing/developer-portal, /simulation, … | yes; refused in prod by ZATCA_MODE | none (Fatoora is synchronous request/response; no inbound route) | unit-tests-only |
| New-device security alerts (SecurityAlertSink over the SMTP email sender) | G-27 | unconfigured | SMTP relay at SMTP_HOST:SMTP_PORT (server/src/integrations/email.ts s… | yes; refused in prod by EMAIL_TRANSPORT | none | unit-tests-only |
| Ops paging (on-call alert email, ops:alert-drill) | G-27 | unconfigured | SMTP relay (SMTP_HOST) | no | none | unit-tests-only |
| Prometheus metrics endpoint GET /metrics | none | unconfigured | none (an operator's Prometheus scrapes this endpoint; nothing is push… | no | none | unit-tests-only |
| Liveness/readiness probes GET /health and GET /ready | none | n/a | none (database only) | no | none | unit-tests-only |
| Observability posture GET /diagnostics/observability | none | n/a | none (reads process state only) | no | none | unit-tests-only |
| Dependency status surface GET /diagnostics/integrations | G-02 | n/a | none (configuration read only; no socket is opened) | no | none | unit-tests-only |
| Integration Center (catalog, credentials vault, health-check, sync) | G-02 | unconfigured | none (health checks read configuration and the ZATCA EGS unit row; no… | no | none | unit-tests-only |
| Upload/evidence media object storage (MediaStore: local \| s3) | G-28 | n/a | S3-compatible endpoint (S3_ENDPOINT, or AWS S3 in S3_REGION) via @aws… | no | none | unit-tests-only |
| Uploaded document storage (DocumentStore, local volume only) | G-28 | n/a | none (local filesystem) | no | none | unit-tests-only |
| Off-host encrypted backup store (ops:backup run\|check\|verify-latest) | none | unconfigured | S3-compatible bucket (BACKUP_S3_ENDPOINT/S3_ENDPOINT or AWS in BACKUP… | no | none | unit-tests-only |
| Backup freshness metrics (node_exporter textfile, salis_backup_*) | none | n/a | none (writes a local .prom file for an operator's node_exporter) | no | none | unit-tests-only |
| Restore drill (ops:restore-drill script + GET/POST /backup/drills record) | none | n/a | none (local Postgres to local Postgres; no off-host store is involved) | no | none | local-drill-evidence |

### EXTERNAL_DEPENDENCY

| Provider | Register | Default | Live adapter | Fabricates outside prod | Webhook | Evidence |
|---|---|---|---|---|---|---|
| Document verifier — vehicle/driver documents (registration, insurance, inspection, drivin… | unsure (register row for vehi… | unconfigured | none | no | none | unit-tests-only |
| Identity verifier — national identity (Nafath/Yakeen/Absher-style) for erasure requests | G-01 | unconfigured | none | no | Seam only, no route: server/src/gov/identity-callbacks.ts (verify sig… | unit-tests-only |
| Commercial registry check (Wathq/MoC-type CR lookup) for Control Room sign-up review | unsure (commercial_registry r… | unconfigured | none | no | none | unit-tests-only |
| VAT registration lookup (ZATCA taxpayer register) | G-19 | n/a | none | no | none | none |
| VAT return filing (periodic return) | G-24 | n/a | none | no | none | none |
| Zakat return filing | G-23 | n/a | none | no | none | none |
| Labour systems — GOSI / WPS / Mudad / Qiwa / Muqeem | G-04 | n/a | none | no | none | none |
| Insurance / Najm / Taqdeer / Moroor / Elm (Ertah) / Mojaz provider register and accident … | unsure (no G-row confirmed in… | n/a | none | no | none | none |
| gov_integrations table and routes | none | n/a | none | no | none | none |

### POST_MVP

| Provider | Register | Default | Live adapter | Fabricates outside prod | Webhook | Evidence |
|---|---|---|---|---|---|---|
| Card payment gateway (PaymentGateway) - unconfigured default | G-16 (second G-16 row, REGIST… | unconfigured | none (this mode makes no call) | no | POST /webhooks/payments/moyasar refuses 503 when gateway.name !== 'mo… | unit-tests-only |
| Card payment gateway - mock (PAYMENT_GATEWAY=mock) | G-16 (REGISTER.md:39) | mock | none | yes; refused in prod by PAYMENT_GATEWAY | none accepted (payments.ts:170-173) | unit-tests-only |
| Card payment gateway - Moyasar live adapter | G-16 (REGISTER.md:39) | unconfigured | api.moyasar.com/v1 (POST /invoices, POST /payments, GET /payments/:id… | no | POST /webhooks/payments/moyasar (routes/payments.ts:798-861): public;… | unit-tests-only |
| Online payment port (OnlinePaymentProvider, customer 'Pay online') | G-16 (REGISTER.md:24, duplica… | unconfigured | none | no | none | unit-tests-only |
| Card tokeniser (PaymentTokeniser) - unconfigured default | G-33 | unconfigured | none (PAYMENT_TOKENISER_URL/_KEY read by no transport) | no | none | unit-tests-only |
| Card tokeniser - mock (PAYMENT_TOKENISER_TRANSPORT=mock) | G-33 | mock | none | yes; refused in prod by PAYMENT_TOKENISER_TRANSPORT | none | unit-tests-only |
| Bank feed port (BankFeedProvider) | G-21 | unconfigured | none | no | none | unit-tests-only |
| SMS - Unifonic (MESSAGING_TRANSPORT=unifonic), incl. campaign/reminder/automation dispatc… | G-26 | unconfigured | Unifonic REST SMS at env-supplied MESSAGING_PROVIDER_URL (no default … | yes; refused in prod by MESSAGING_TRANSPORT | POST /webhooks/messaging/unifonic, HMAC-SHA256 over raw body in x-uni… | unit-tests-only |
| SMS - Twilio Programmable Messaging (MESSAGING_TRANSPORT=twilio) | G-26 | unconfigured | api.twilio.com (TWILIO_API_BASE default https://api.twilio.com, confi… | no | none (no Twilio status callback; ledger stops at 'sent', messaging.ts… | unit-tests-only |
| Push - Firebase Cloud Messaging HTTP v1 (Android) | none | unconfigured | fcm.googleapis.com, oauth2.googleapis.com | yes; refused in prod by PUSH_TRANSPORT | none | unit-tests-only |
| Push - Apple Push Notification service (iOS, token auth over HTTP/2) | none | unconfigured | api.push.apple.com / api.sandbox.push.apple.com | yes; refused in prod by PUSH_TRANSPORT | none | unit-tests-only |
| Delivery-status webhook (Unifonic SMS/WhatsApp delivery reports) | G-26 | unconfigured | none (inbound) | no | POST /webhooks/messaging/unifonic, HMAC-SHA256 hex (optional sha256= … | unit-tests-only |
| TecDoc / TecAlliance parts catalogue (PartsCatalog port) | G-32 | unconfigured | none | no | none | unit-tests-only |
| VIN external service - NHTSA vPIC (VinService) | G-35 | unconfigured | NHTSA vPIC at deployment-supplied NHTSA_VPIC_API_BASE (no hard-coded … | no | none | unit-tests-only |
| Computer-vision QC scoring (VisionScorer) | G-22 | unconfigured | none | no | none | unit-tests-only |
| AI model provider - Anthropic Messages API (ModelClient: Explain this, assistant) | none (REGISTER.md lists it as… | unconfigured | Anthropic API via @anthropic-ai/sdk (default SDK host api.anthropic.c… | no | none | unit-tests-only |
| OBD scan-tool bridge (ObdBridge) | G-29 | unconfigured | on-prem bridge at OBD_BRIDGE_URL (operator-run; no third-party host) | yes; refused in prod by OBD_TRANSPORT | none | unit-tests-only |
| Accounting / ERP export (accounting_ledger, erp_suite) | G-30 | n/a | none | no | none | none |
| Maps / geocoding / routing (maps_geocoding) | G-31 | n/a | none | no | none | none |
| Error tracking / distributed tracing (Sentry, OpenTelemetry, Datadog etc.) | none | n/a | none | no | none | none |
| Enterprise SSO - generic OpenID Connect IdP (deployment SSO_* IdP or per-organization IdP… | none (not a G-xx row; tracked… | unconfigured | Whatever SSO_ISSUER_URL or the org's stored issuer names (generic OID… | no | none (browser redirect callback POST /auth/sso/callback; the state is… | unit-tests-only |
| Social sign-in (Google / Apple) - SocialAdapter | none (MVP-X8 in docs/gov-acce… | unconfigured | none | no | none | none |

## Findings for the owner

- **ZATCA off still issues invoices.** With `ZATCA_MODE=off` an invoice is issued as a Phase-1 document (five-field QR, no signed XML, no submission). Phase 2 needs ZATCA onboarding (CSID) per organization; this is an owner and accountant decision, not a code gap.
- **Moyasar `secret_token` webhook mode does not bind the body.** Prefer HMAC (`x-moyasar-signature`) in production. Whether Unifonic signs delivery reports the way our webhook expects is unconfirmed with the vendor.
- **No error tracking or tracing (Sentry/OpenTelemetry).** Logs and `/metrics` (token-protected) only.
- **Credentials, sandbox accounts and vendor agreements** are blocked on the owner for every row; names only are in `server/.env.example`.

## Acceptance (unchanged)

No provider may be described as production-ready without a successful live or sandbox transaction or log from the appropriate environment.
