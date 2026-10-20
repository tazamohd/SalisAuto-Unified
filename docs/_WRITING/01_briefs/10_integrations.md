# Integrations

SalisAuto integrates with 13+ active third-party services — OpenAI, Twilio (SMS + WhatsApp), Stripe, PayPal, Google Gmail + Calendar, ZATCA Phase 2, NHTSA VIN, TecDoc parts, OBD/Telematics, IoT (MQTT), WebSocket, B2B Parts Network, Firebase Cloud Messaging, digital signage — and exposes REST + OpenAPI + AI-plugin-manifest surfaces for custom integrations. The whitepaper roadmap also calls out planned additions: GraphQL, Tableau, Power BI, Kong, Apigee, MuleSoft, Apache Kafka.

## Key facts

- **Active integrations:** OpenAI (GPT-4o / GPT-5) · Twilio (SMS + Voice + WhatsApp) · Google Gmail · Google Calendar · Stripe · PayPal · ZATCA (e-invoicing) · NHTSA VIN Decoder · TecDoc OEM Parts Catalog · OBD-II / Telematics · WebSocket (internal real-time) · IoT (MQTT) · Digital Signage · Firebase Cloud Messaging (push) · WhatsApp Business API · B2B Parts Network (internal).
- **AI endpoint suite:** `POST /api/ai/chat` (GPT-4o chatbot), `/api/ai/estimate-job`, `/api/ai/predict-maintenance`, `/api/ai/recommend-parts`, `/api/customer-feedback/:id/sentiment` (GPT-4o-mini), `/api/ai/service-advisor`, `/api/ai/transcribe` (Whisper), `/api/ai/diagnostics`, `/api/ai/smart-assignment`, `/api/ai/predictive`.
- **OpenAI key envvar:** `AI_INTEGRATIONS_OPENAI_API_KEY` auto-mapped to `OPENAI_API_KEY`.
- **Twilio envvars:** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` — Saudi numbers required in E.164 `+966XXXXXXXXX`.
- **Stripe envvars:** `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY` — PCI DSS compliant (Stripe handles card data; SALIS never touches raw card numbers).
- **PayPal envvars:** `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`.
- **ZATCA envvars:** `ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP`; TRN regex `^3\d{14}$`; XML invoice format UBL 2.1.
- **NHTSA VIN API:** `GET https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/{vin}` — free, no key.
- **Stripe payment methods (Saudi):** Visa, Mastercard, MADA (Saudi domestic debit), Apple Pay, Google Pay.
- **WebSocket paths:** `/ws/chat`, `/ws/notifications`; session-cookie authenticated; events `chat_message`, `bay_update`, `notification`, `job_status`, `call_center`, `typing`, `read`, `presence`.
- **IoT protocol:** MQTT for sensor telemetry (occupancy, lift status, temp, humidity, tool tracking).
- **Accounting export formats:** CSV, Excel, XML, QuickBooks format, Xero format.
- **Sync cadences:** OpenAI / Stripe / PayPal / ZATCA / Twilio / Gmail = real-time · Google Calendar = 5 min · NHTSA + TecDoc = on-demand · OBD = on-connect · IoT = continuous · Digital Signage = on-change.
- **Auth methods:** API Keys (rotated), OAuth 2.0 (Google), JWT (sessions), webhook signatures (Stripe, PayPal).
- **Custom-integration surfaces:** REST `/api/*`, OpenAPI at `/openapi.json`, AI plugin manifest at `/.well-known/ai-plugin.json`.
- **Planned (whitepaper-era):** GraphQL · Tableau · Power BI · MuleSoft Anypoint · Apache Kafka · Kong · Apigee · regional payment gateways · Google Analytics · AI-diagnostic providers · IoT vehicle sensors · ML-based predictive maintenance pipelines · AWS Lambda triggers.
- **Industry-API benchmarks reviewed:** Openbay, RepairPal, YourMechanic, PartsTech, AutoZone, Advance Auto Parts, Epicor Parts Network, Car-Part Pro, CarMD, Mitchell 1, Identifix, AutoMD, OBD Solutions, Dash, Automatic, Geotab, Samsara, Verizon Connect, Smartcar, Vinli, Wejo, ChargePoint, Open Charge Map, Tesla API, BMW ConnectedDrive, Mercedes-Benz, myAudi, Volkswagen Car-Net, Verisk, Zendrive, Edmunds, Carfax, Plivo, Nexmo (Vonage), Calendly, Microsoft Graph Calendar, Shop-Ware, AutoVitals, Tekmetric, R.O. Writer, AutoLeap, AutoFluent, AutoRepair Cloud, RepairShopr, KUKUI, GaragePlug, Alldata, HubSpot, Salesforce, SendGrid, Firebase, AWS API Gateway, Azure API, IBM Watson, OpenWeatherMap.

## Active integrations

**OpenAI (GPT-4o / GPT-5).** Powers AI Chatbot, Job Cost Estimation, Predictive Maintenance, Parts Recommendations, Sentiment Analysis (GPT-4o-mini), AI Service Advisor, Voice Processing (Whisper), Smart Diagnostics, and Smart Job Assignment. Key is supplied via Replit AI Integrations (`AI_INTEGRATIONS_OPENAI_API_KEY` auto-mapped to `OPENAI_API_KEY`).

**Twilio.** Programmable SMS + Voice + WhatsApp. Powers appointment confirmations and reminders, vehicle-ready notifications, invoice notifications, marketing campaigns, 2FA, emergency notifications. Bilingual templates; Saudi numbers in `+966` E.164. Voice/SMS pricing applies standard Saudi rates.

**Gmail (Google Mail API).** Via Replit Google Mail Integration (OAuth2). Used for invoice delivery, appointment confirmations, welcome emails, password reset, marketing campaigns, service reminders, ZATCA communications, receipts, estimate delivery. Templates are responsive HTML with bilingual support, branded with SALIS AUTO assets, and include compliance unsubscribe links.

**Google Calendar.** Bidirectional sync — SALIS pushes appointments to Google Calendar (5-min cadence), and pulls external events back. Used for technician schedules, workshop bookings, manager calendars.

**Stripe.** Stripe Payments Platform. Features: online invoice payment (Payment Links), in-person card payment (Stripe Terminal), recurring billing (Subscriptions), refunds (Refunds API), webhook signature verification. Saudi-supported methods: Visa, Mastercard, MADA, Apple Pay, Google Pay. PCI DSS compliant (Stripe handles card data; SALIS never touches raw card numbers).

**PayPal.** PayPal Commerce Platform via `@paypal/paypal-server-sdk`. PayPal account payments, Pay Later, Venmo (where available), international currencies.

**ZATCA.** ZATCA Phase 2 e-invoicing API. Real-time invoice submission on finalization, clearance status polling, cryptographic stamp storage/display. TRN regex `^3\d{14}$`. Invoice format UBL 2.1 XML; QR code TLV → Base64.

**NHTSA VIN Decoder.** Free public API at `GET https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/{vin}`. Decodes 17-char VIN to make, model, year, body, engine, transmission, country of origin. Auto-populates the vehicle form.

**TecDoc.** OEM parts catalog API (subscription-based) — provides cross-reference and specifications. Responses are cached. Optional integration.

**OBD-II / Telematics.** Supported protocols: OBD-II (1996+), CAN bus, manufacturer-specific. Captures DTCs (active + pending), freeze-frame data, live PIDs, ECU-derived VIN, readiness monitors. Telematics units transmit location, speed, fuel level, engine status, error codes. Use cases: fleet tracking, predictive maintenance, fuel monitoring, driver behavior.

**WebSocket (internal).** Node.js `ws` library attached to Express. Paths: `/ws/chat`, `/ws/notifications`. Authenticated via session cookie. Events: `chat_message`, `bay_update`, `notification`, `job_status`, `call_center`, `typing`, `read`, `presence`. Use cases: live chat, dashboard updates, bay status, job-status changes.

**IoT (MQTT).** Service-bay occupancy, lift status, environmental (temp/humidity), tool tracking. Sensor → MQTT → IoT gateway → backend → real-time dashboard with threshold alerts.

**Digital Signage.** Content scheduled and pushed to display devices; tracks view metrics. Content types: queue status, promotions, service updates, weather/news.

**Firebase Cloud Messaging.** Web/iOS/Android push notification tokens stored in `pushNotificationTokens` table (`userId`, `deviceToken`, `platform`).

**WhatsApp Business API.** Primary KSA customer channel via Twilio. Templates for appointment reminders, completion notifications, invoice delivery.

**B2B Parts Network.** SALIS-AUTO-native — no external API. Members in `network_members` table; parts requests broadcast via internal message queue; quotations in `network_quotations`; real-time notifications via WebSocket + SMS.

**Accounting Export.** Supports CSV, Excel, XML, QuickBooks-format, Xero-format. Exports cover chart of accounts, journal entries, invoices, payments, expenses.

## Planned / whitepaper-era integrations

The whitepaper integration roadmap commits to an Open API architecture with REST endpoints (OAuth/API-key authenticated) and explicitly cites these planned additions: GraphQL (flexible client-driven cross-source querying), Tableau and Power BI (BI/reporting), Apache Kafka (real-time data streaming and analytics), MuleSoft Anypoint and Apache Camel (ESB for routing/mediation), Kong and Google Apigee (API management — analytics, security, developer portal), AWS Lambda (serverless triggers), regional payment options (PayPal globally + local banks per market), AI-diagnostic providers, IoT-enabled vehicle tracking sensors, ML-based predictive maintenance pipelines, and Google Analytics for third-party analytics.

## Benchmark API catalogue (research phase)

During planning the engineering team catalogued external automotive and platform APIs across nine categories. **Maintenance & Appointment:** Openbay, RepairPal, YourMechanic. **Spare Parts & Inventory:** PartsTech, AutoZone, Advance Auto Parts, Epicor Parts Network, Car-Part Pro. **Diagnostics / Estimation:** CarMD, Mitchell 1, Identifix, AutoMD, OBD Solutions, Dash, Automatic. **Mapping / Telematics / Fleet:** Google Maps, Mapbox, HERE Technologies, Geotab, Samsara, Verizon Connect, Smartcar, Vinli, Wejo. **EV charging:** ChargePoint, Open Charge Map. **OEM connected services:** Tesla API, BMW ConnectedDrive, Mercedes-Benz, myAudi, Volkswagen Car-Net. **Insurance / Risk / Vehicle History:** Verisk, Zendrive, Edmunds, Carfax. **Communication / Scheduling:** Twilio, Plivo, Nexmo (Vonage), Google Calendar, Microsoft Graph Calendar, Calendly. **Shop Management benchmarks:** Shop-Ware, Mitchell 1, AutoVitals, Tekmetric, R.O. Writer, AutoLeap, AutoFluent, AutoRepair Cloud, RepairShopr, KUKUI, GaragePlug, Alldata. **CRM:** HubSpot CRM, Salesforce. **General Platform APIs:** Stripe, PayPal, SendGrid, Firebase, AWS API Gateway, Microsoft Azure API, IBM Watson, OpenWeatherMap.

Most of these were *not* selected for v14 but are preserved as reference for future feature extensions and competitive analysis.

## Security and observability

All third-party connections are TLS-encrypted; sensitive data is masked in logs; PII is minimised. Auth methods used: API keys (rotated regularly), OAuth 2.0 (Google), JWT (session tokens), webhook signatures (Stripe, PayPal). Integration health is exposed at `/integrations` (admin only) with per-integration connection status, last successful API call, 24-hr error count, and webhook status.

## Custom integration surface

SalisAuto exposes three integration surfaces for partners and third-party apps: a REST API at `/api/*`, a machine-readable OpenAPI spec at `/openapi.json`, and an AI plugin manifest at `/.well-known/ai-plugin.json` for ChatGPT-style plugin connectivity. Custom integrations require API credentials and webhook configuration from the SalisAuto engineering team.

## Additional content - 2026-06-15

The watcher routed 28 source file(s) into this topic on 2026-06-15 - composition: 26 .md, 1 .txt, 1 .yaml. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved at the end of `_REPORTS/writing_queue.yaml` for audit; remaining sources echo the same facts and were excluded to keep this section focused.

### Sampled source highlights

- `_ORGANIZED/technical/ai_integration_project_project_plan.md` - **Ai Integration Project Project Plan**. **Generated:** 2025-08-30T18:06:14.061223 **Topic:** AI Integration Project **Sources:** 0 documents
- `_ORGANIZED/technical/ai_integration_project_project_plan_v2.md` - **Ai Integration Project Project Plan**. **Generated:** 2025-08-30T18:06:14.061223 **Topic:** AI Integration Project **Sources:** 0 documents
- `_ORGANIZED/overview/title_step_7_data_flow_diagrams_booking_job_invoice_parts.md` - **Step 7: Data Flow Diagrams (Booking/Job/Invoice/Parts)**. --- title: "Step 7: Data Flow Diagrams (Booking/Job/Invoice/Parts)" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_7_DataFlows.docx project: generic created: 2025-10-25 01:32:13 size: 38107 keywords: ['job', 'booking', 'invoice', 'parts', 'gateway', 'step', 'data', 'flow', 'diagram
- `_ORGANIZED/overview/title_step_7_dataflows.md` - **Step_7_DataFlows**. --- title: "Step_7_DataFlows" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_7_DataFlows.docx project: Proj Phases created: 2025-12-20 08:31:15 size: 38107 keywords: ['job', 'booking', 'invoice', 'parts', 'gateway', 'step', 'data', 'flow', 'diagrams', 'client', 'calendar', 'notify'
- `_ORGANIZED/overview/title_step_7_dataflows_v2.md` - **Step_7_DataFlows**. --- title: "Step_7_DataFlows" source: 0_Raw_Inbox/Proj Phases/Phase_3/Step_7_DataFlows.docx project: Proj Phases created: 2025-12-20 08:40:05 size: 38107 keywords: ['job', 'booking', 'invoice', 'parts', 'gateway', 'step', 'data', 'flow', 'diagrams', 'client', 'calendar', 'notify'

Additional 23 source(s) referenced by the watcher are recorded in the queue and reinforce the same themes; no additional facts distinct from the sampled set were identified during this batch.

## Additional content - 2026-06-19

The watcher routed 2 source file(s) into this topic on 2026-06-19 - composition: 2 .md. The substantive NEW material relative to the existing document, drawn from 2 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/2_0_0_v2.md` - **## 2.0.0**. - `Monolog\Logger::API` can be used to distinguish between a Monolog `1` and `2` install of Monolog when writing integration code. - Removed non-PSR-3 methods to add records, all the `add*` (e.g.
- `_ORGANIZED/overview/url_loading_feature_guide_v2.md` - **URL Loading Feature Guide**. The ChatGPT Conversation Analyzer now supports loading conversation data directly from URLs. This feature allows you to: - Load ChatGPT exports hosted on web servers - Import conversations from GitHub repositories - Access shared conversation files from cloud storage - Load data from paste services ...

## Additional content - 2026-06-23

The watcher routed 6 source file(s) into this topic on 2026-06-23 - composition: 6 .json. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/salisauto_general_code_test_api_documentation_document_processi_v001_20251010.json` - **salisauto_general_code_test_api_documentation_document_processi_v001_20251010**. { "title": "Document Processing Api API Documentation", "metadata": { "generated_at": "2025-08-30T18:06:14.064223", "topic": "Document Processing API", "type": { "structure": [ "title", "introduction", "getting_started", "authentication", "api_reference", "endpoint_details", "request_response_exampl...
- `_ORGANIZED/technical/salisauto_general_document_docs_v001_20251012.json` - **salisauto_general_document_docs_v001_20251012**. {"2901798":{"title":"Using the Repeater Field with Google Sheets Addon","url":"https:\/\/wpforms.com\/docs\/using-the-repeater-field-with-google-sheets-addon\/","categories":["advanced-form-features"]},"2894021":{"title":"Adding a New Subscriber and Creating New Tags","url":"https:\/\/wpforms.com\/d...
- `_ORGANIZED/technical/salisauto_general_document_elementor_ar_066ef1cdf21d1b40c6de8f6422e_v001_2025101.json` - **salisauto_general_document_elementor_ar_066ef1cdf21d1b40c6de8f6422e_v001_2025101**. {"translation-revision-date":"2023-12-04 13:18:54+0000","generator":"GlotPress\/4.0.0-alpha.11","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/technical/salisauto_general_document_elementor_ar_79962d687013e1cf1388440cb23_v001_2025101.json` - **salisauto_general_document_elementor_ar_79962d687013e1cf1388440cb23_v001_2025101**. {"translation-revision-date":"2023-12-04 13:18:54+0000","generator":"GlotPress\/4.0.0-alpha.11","domain":"messages","locale_data":{"messages":{"":{"domain":"messages","plural-forms":"nplurals=6; plural=(n == 0) ? 2 : ((n % 100 >= 3 && n % 100 <= 10) ?
- `_ORGANIZED/technical/salisauto_general_document_rules_sample_v001_20251010.json` - **salisauto_general_document_rules_sample_v001_20251010**. { "rules": [ { "id": "r1", "name": "Auto-reserve parts on approval", "trigger": "work_order.updated", "condition": { "all": [ { "fact": "status", "op": "eq", "value": "approved" } ] }, "actions": [ { "type": "reserve_stock", "params": { "sku": "BRK-001", "qty": 1 } }, { "type": "email", "params": { ...

Additional 1 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/technical/integrations_guide.md`
- `_ORGANIZED/api/api_reference.md` (Section A7 — Industry API Research Catalog)

## Audiences

- Integration engineering
- Partner / BD team
- Solutions architects
- Roadmap planning
