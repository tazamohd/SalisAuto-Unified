# Integrations

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/integrations_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto integrates with 13+ active third-party services — OpenAI, Twilio (SMS + WhatsApp), Stripe, PayPal, Google Gmail + Calendar, ZATCA Phase 2, NHTSA VIN, TecDoc parts, OBD/Telematics, IoT (MQTT), WebSocket, B2B Parts Network, Firebase Cloud Messaging, digital signage — and exposes REST + OpenAPI + AI-plugin-manifest surfaces for custom integrations. The whitepaper roadmap also calls out planned additions: GraphQL, Tableau, Power BI, Kong, Apigee, MuleSoft, Apache Kafka. - **Active integrations:** OpenAI (GPT-4o / GPT-5) · Twilio (SMS + Voice + WhatsApp) · Google Gmail · Google Calendar · Stripe · PayPal · ZATCA (e-invoicing) · NHTSA VIN Decoder · TecDoc OEM Parts Catalog · OBD-II / Telematics · WebSocket (internal real-time) · IoT (MQTT) · Digital Signage · Firebase Cloud Messaging (push) · WhatsApp Business API · B2B Parts Network (internal). - **AI endpoint suite:** `POST /api/ai/chat` (GPT-4o chatbot), `/api/ai/estimate-job`, `/api/ai/predict-maintenance`, `/api/ai/recommend-p

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/integrations_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **Stripe envvars:** `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLIC_KEY` — PCI DSS compliant (Stripe handles card data; SALIS never touches raw card numbers). - **PayPal envvars:** `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`. - **ZATCA envvars:** `ZATCA_CERT`, `ZATCA_UNIT_ID`, `ZATCA_OTP`; TRN regex `^3\d{14}$`; XML invoice format UBL 2.1. - **NHTSA VIN API:** `GET https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/{vin}` — free, no key.

## Connection to the parent theme

- **Stripe payment methods (Saudi):** Visa, Mastercard, MADA (Saudi domestic debit), Apple Pay, Google Pay. - **WebSocket paths:** `/ws/chat`, `/ws/notifications`; session-cookie authenticated; events `chat_message`, `bay_update`, `notification`, `job_status`, `call_center`, `typing`, `read`, `presence`. - **IoT protocol:** MQTT for sensor telemetry (occupancy, lift status, temp, humidity, tool tracking). - **Accounting export formats:** CSV, Excel, XML, QuickBooks format, Xero format.

## Differences from existing wave-1 expansions

- **Sync cadences:** OpenAI / Stripe / PayPal / ZATCA / Twilio / Gmail = real-time · Google Calendar = 5 min · NHTSA + TecDoc = on-demand · OBD = on-connect · IoT = continuous · Digital Signage = on-change. - **Auth methods:** API Keys (rotated), OAuth 2.0 (Google), JWT (sessions), webhook signatures (Stripe, PayPal). - **Custom-integration surfaces:** REST `/api/*`, OpenAPI at `/openapi.json`, AI plugin manifest at `/.well-known/ai-plugin.json`. - **Planned (whitepaper-era):** GraphQL · Tableau · Power BI · MuleSoft Anypoint · Apache Kafka · Kong · Apigee · regional payment gateways · Google Analytics · AI-diagnostic providers · IoT vehicle sensors · ML-based predictive maintenance pipelines · AWS Lambda triggers.

## Open questions raised

- **Industry-API benchmarks reviewed:** Openbay, RepairPal, YourMechanic, PartsTech, AutoZone, Advance Auto Parts, Epicor Parts Network, Car-Part Pro, CarMD, Mitchell 1, Identifix, AutoMD, OBD Solutions, Dash, Automatic, Geotab, Samsara, Verizon Connect, Smartcar, Vinli, Wejo, ChargePoint, Open Charge Map, Tesla API, BMW ConnectedDrive, Mercedes-Benz, myAudi, Volkswagen Car-Net, Verisk, Zendrive, Edmunds, Carfax, Plivo, Nexmo (Vonage), Calendly, Microsoft Graph Calendar, Shop-Ware, AutoVitals, Tekmetric, R.O. Writer, AutoLeap, AutoFluent, AutoRepair Cloud, RepairShopr, KUKUI, GaragePlug, Alldata, HubSpot, Salesforce, SendGrid, Firebase, AWS API Gateway, Azure API, IBM Watson, OpenWeatherMap. **OpenAI (GPT-4o / GPT-5).** Powers AI Chatbot, Job Cost Estimation, Predictive Maintenance, Parts Recommendations, Sentiment Analysis (GPT-4o-mini), AI Service Advisor, Voice Processing (Whisper), Smart Diagnostics, and Smart Job Assignment. Key is supplied via Replit AI Integrations (`AI_INTEGRATIONS_OPENAI_API_KEY` auto-mapped to `OPENAI_API_KEY`).

## Recommended next steps

**Twilio.** Programmable SMS + Voice + WhatsApp. Powers appointment confirmations and reminders, vehicle-ready notifications, invoice notifications, marketing campaigns, 2FA, emergency notifications. Bilingual templates; Saudi numbers in `+966` E.164. Voice/SMS pricing applies standard Saudi rates.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/integrations_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
