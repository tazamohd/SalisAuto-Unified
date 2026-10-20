# Integrations

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/integrations_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto's integration surface spans 15+ active third-party services and a documented forward-roadmap of seven planned additions. The active set covers AI (OpenAI GPT-4o, GPT-4o-mini, Whisper), messaging (Twilio SMS, WhatsApp Business via Twilio), email (Google Gmail API via OAuth2), calendaring (Google Calendar with bidirectional sync), payments (Stripe with Saudi-specific MADA support, plus PayPal), regulatory (ZATCA Phase 2 e-invoicing API), vehicle data (NHTSA VIN Decoder, TecDoc OEM parts catalogue), diagnostics (OBD-II / CAN bus / manufacturer-specific telematics), real-time (WebSocket on `/ws/chat` and `/ws/notifications`), IoT (MQTT for bay sensors), display (Digital Signage), push (Firebase Cloud Messaging), and accounting export (CSV / Excel / XML / QuickBooks / Xero). The custom integration surface exposes the platform as a REST API at `/api/*`, an OpenAPI specification at `/openapi.json`, and an AI plugin manifest at `/.well-known/ai-plugin.json`. Authentication is layered: API keys (rotated regularly), OAuth 2.0 (Google), JWT (sessions), and webhook signatures (Stripe, PayPal IPN, Twilio). Every external connection is TLS-encrypted; sensitive data is masked in logs; P

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

AI — OpenAI (GPT-4o / Whisper / GPT-4o-mini) 3. Messaging — Twilio SMS, Voice, WhatsApp Business 4. Email — Google Gmail API 5. Calendaring — Google Calendar 6.

## 2. Source-document key facts

Payments — Stripe (with MADA) 7. Payments — PayPal 8. Regulatory — ZATCA Phase 2 E-Invoicing 9. Vehicle Data — NHTSA VIN, TecDoc 10.

## 3. Technical surface area

Diagnostics — OBD-II, CAN, Telematics 11. Real-Time — WebSocket 12. IoT — MQTT Sensors 13. Push — Firebase Cloud Messaging 15.

## 4. Operational workflows

B2B Parts Network 16. Accounting System Export 17. Custom Integration Surface 18. Planned Integrations (Whitepaper Roadmap) 19.

## 5. Compliance and audit posture

Benchmark API Catalogue (Research Phase) 20. Environment Variables (Consolidated) 21. Sources --- | Integration | Type | Sync Cadence | Auth | |---|---|---|---| | OpenAI (GPT-4o / GPT-4o-mini / Whisper) | AI / ML | Real-time | API key | | Twilio SMS / Voice | Messaging | Real-time | Account SID + Auth Token | | Twilio WhatsApp Business | Messaging | Real-time | Account SID + Auth Token | | Google Gmail API | Email | Real-time | OAuth 2.0 | | Google Calendar | Calendar | 5 min | OAuth 2.0 | | Stripe | Payments | Real-time | Secret key + webhook signature | | PayPal | Payments | Real-time | Client ID + Secret + IPN | | ZATCA Phase 2 | Regulatory | Real-time | Certificate + Unit ID | | NHTSA VIN Decoder | Vehicle data | On-demand | None (public API) | | TecDoc OEM Parts | Parts catalogue | On-demand | Subscription key | | OBD-II / CAN bus / Telematics | Diagnostics | On-connect | Device pairing | | WebSocket (internal) | Real-time | Persistent | Session cookie | | MQTT (IoT) | Sensors | Continuous | Device certificates | | Digital Signage | Display | On-change | API key | | Firebase Cloud Messaging | Push | Real-time | Device token | | B2B Parts Network | Internal | Real-time | JWT (intra-platform) | Four authentication patterns are used across the integration surface: - **API keys** — used for OpenAI, Twilio (as the Account SID + Auth Token pair), Stripe, PayPal, ZATCA, TecDoc. Keys are rotated regularly and stored exclusively in environment variables / Replit Secrets, never in source control.

## 6. Risk and exposure analysis

- **OAuth 2.0** — used for Google Gmail and Google Calendar. The OAuth flow uses a state parameter to prevent CSRF; redirect URIs are validated against a whitelist. - **JWT (session tokens)** — used internally for the platform's own session management and for the WebSocket authentication path. - **Webhook signatures** — Stripe webhooks are verified against the `STRIPE_WEBHOOK_SECRET`; PayPal IPN is verified through a server-side callback to PayPal; Twilio webhooks are validated against the Twilio signing secret.

## 7. Stakeholder map

All third-party connections are TLS-encrypted. Sensitive data is masked in logs (no raw API keys, no full card numbers, no full TRNs in error traces). PII is minimised — only the fields strictly needed for the integration are sent. Integration health is exposed at `/integrations` (admin-only) with per-integration connection status, last successful API call, 24-hour error count, and webhook status.

## 8. Implementation checklist

--- The principal AI integration is OpenAI, used through Replit AI Integrations. The integration powers nine production AI features detailed in topic 07 (chat, job-cost estimation, predictive maintenance, parts recommendation, sentiment, service advisor, voice processing, smart diagnostics, smart job assignment, plus the generic predictive endpoint). The key is auto-mapped at server initialisation: ```env AI_INTEGRATIONS_OPENAI_API_KEY=sk-... OPENAI_API_KEY=sk-...

## 9. KPIs and observability

``` No manual key entry is required. Token usage is tracked via the OpenAI dashboard. | Endpoint | Feature | Model | |---|---|---| | `POST /api/ai/chat` | Customer + Staff chatbot | GPT-4o | | `POST /api/ai/estimate-job` | Job cost estimation | GPT-4o | | `POST /api/ai/predict-maintenance` | Predictive maintenance | GPT-4o | | `POST /api/ai/recommend-parts` | Smart parts recommendation | GPT-4o | | `POST /api/customer-feedback/:id/sentiment` | Sentiment analysis | GPT-4o-mini | | `POST /api/ai/service-advisor` | AI Service Advisor | GPT-4o | | `POST /api/ai/transcribe` | Voice transcription | Whisper | | `POST /api/ai/diagnostics` | Smart diagnostics | GPT-4o | | `POST /api/ai/smart-assignment` | Smart job assignment | GPT-4o | | `POST /api/ai/predictive` | Generic predictive | GPT-4o | The chatbot call pattern: ```ts import OpenAI from 'openai'; const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY }); const response = await openai.chat.completions.create({ model: 'gpt-4o', messages: [ { role: 'system', content: 'You are a helpful automotive service assistant.' }, { role: 'user', content: customerQuery }, ], }); ``` The Smart Job Assignment call uses tool calling so the model's response is constrained to a structured recommendation rather than freeform text — the assignment is then validated against the candidate technician list before being applied. --- Twilio Programmable SMS, Voice, and WhatsApp Business.

## 10. Roadmap and open questions

WhatsApp Business is the **primary KSA customer channel** because WhatsApp adoption in the Saudi market is near-universal. SMS is the secondary channel and is also used for 2FA and emergency notifications. ```env TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx TWILIO_PHONE_NUMBER=+966xxxxxxxxxx ``` Saudi numbers are required in E.164 format `+966XXXXXXXXX`. The platform enforces this format at the validation layer before any SMS or WhatsApp send.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Integrations surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Integrations module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Integrations architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Integrations` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/integrations_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
