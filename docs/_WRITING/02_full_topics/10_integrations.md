# Integrations

## Executive Summary

SalisAuto's integration surface spans 15+ active third-party services and a documented forward-roadmap of seven planned additions. The active set covers AI (OpenAI GPT-4o, GPT-4o-mini, Whisper), messaging (Twilio SMS, WhatsApp Business via Twilio), email (Google Gmail API via OAuth2), calendaring (Google Calendar with bidirectional sync), payments (Stripe with Saudi-specific MADA support, plus PayPal), regulatory (ZATCA Phase 2 e-invoicing API), vehicle data (NHTSA VIN Decoder, TecDoc OEM parts catalogue), diagnostics (OBD-II / CAN bus / manufacturer-specific telematics), real-time (WebSocket on `/ws/chat` and `/ws/notifications`), IoT (MQTT for bay sensors), display (Digital Signage), push (Firebase Cloud Messaging), and accounting export (CSV / Excel / XML / QuickBooks / Xero). The custom integration surface exposes the platform as a REST API at `/api/*`, an OpenAPI specification at `/openapi.json`, and an AI plugin manifest at `/.well-known/ai-plugin.json`. Authentication is layered: API keys (rotated regularly), OAuth 2.0 (Google), JWT (sessions), and webhook signatures (Stripe, PayPal IPN, Twilio). Every external connection is TLS-encrypted; sensitive data is masked in logs; PII is minimised. The whitepaper-era forward roadmap includes GraphQL, Tableau, Power BI, MuleSoft Anypoint, Apache Kafka, Kong, and Google Apigee — plus AI-diagnostic providers, IoT-enabled vehicle tracking sensors, and AWS Lambda serverless triggers. During planning the engineering team catalogued 50+ benchmark APIs across nine categories (Maintenance & Appointment, Spare Parts, Diagnostics, Mapping/Telematics, EV Charging, OEM Connected Services, Insurance/Risk, Communication/Scheduling, Shop Management) — preserved as a reference for competitive analysis and future expansion.

## Table of Contents

1. Integration Topology & Authentication
2. AI — OpenAI (GPT-4o / Whisper / GPT-4o-mini)
3. Messaging — Twilio SMS, Voice, WhatsApp Business
4. Email — Google Gmail API
5. Calendaring — Google Calendar
6. Payments — Stripe (with MADA)
7. Payments — PayPal
8. Regulatory — ZATCA Phase 2 E-Invoicing
9. Vehicle Data — NHTSA VIN, TecDoc
10. Diagnostics — OBD-II, CAN, Telematics
11. Real-Time — WebSocket
12. IoT — MQTT Sensors
13. Digital Signage
14. Push — Firebase Cloud Messaging
15. B2B Parts Network
16. Accounting System Export
17. Custom Integration Surface
18. Planned Integrations (Whitepaper Roadmap)
19. Benchmark API Catalogue (Research Phase)
20. Environment Variables (Consolidated)
21. Sources

---

## 1. Integration Topology & Authentication

### 1.1 The Active Integration Inventory

| Integration | Type | Sync Cadence | Auth |
|---|---|---|---|
| OpenAI (GPT-4o / GPT-4o-mini / Whisper) | AI / ML | Real-time | API key |
| Twilio SMS / Voice | Messaging | Real-time | Account SID + Auth Token |
| Twilio WhatsApp Business | Messaging | Real-time | Account SID + Auth Token |
| Google Gmail API | Email | Real-time | OAuth 2.0 |
| Google Calendar | Calendar | 5 min | OAuth 2.0 |
| Stripe | Payments | Real-time | Secret key + webhook signature |
| PayPal | Payments | Real-time | Client ID + Secret + IPN |
| ZATCA Phase 2 | Regulatory | Real-time | Certificate + Unit ID |
| NHTSA VIN Decoder | Vehicle data | On-demand | None (public API) |
| TecDoc OEM Parts | Parts catalogue | On-demand | Subscription key |
| OBD-II / CAN bus / Telematics | Diagnostics | On-connect | Device pairing |
| WebSocket (internal) | Real-time | Persistent | Session cookie |
| MQTT (IoT) | Sensors | Continuous | Device certificates |
| Digital Signage | Display | On-change | API key |
| Firebase Cloud Messaging | Push | Real-time | Device token |
| B2B Parts Network | Internal | Real-time | JWT (intra-platform) |

### 1.2 Authentication Methods

Four authentication patterns are used across the integration surface:

- **API keys** — used for OpenAI, Twilio (as the Account SID + Auth Token pair), Stripe, PayPal, ZATCA, TecDoc. Keys are rotated regularly and stored exclusively in environment variables / Replit Secrets, never in source control.
- **OAuth 2.0** — used for Google Gmail and Google Calendar. The OAuth flow uses a state parameter to prevent CSRF; redirect URIs are validated against a whitelist.
- **JWT (session tokens)** — used internally for the platform's own session management and for the WebSocket authentication path.
- **Webhook signatures** — Stripe webhooks are verified against the `STRIPE_WEBHOOK_SECRET`; PayPal IPN is verified through a server-side callback to PayPal; Twilio webhooks are validated against the Twilio signing secret.

### 1.3 Security Posture

All third-party connections are TLS-encrypted. Sensitive data is masked in logs (no raw API keys, no full card numbers, no full TRNs in error traces). PII is minimised — only the fields strictly needed for the integration are sent. Integration health is exposed at `/integrations` (admin-only) with per-integration connection status, last successful API call, 24-hour error count, and webhook status.

---

## 2. AI — OpenAI (GPT-4o / Whisper / GPT-4o-mini)

### 2.1 The Service

The principal AI integration is OpenAI, used through Replit AI Integrations. The integration powers nine production AI features detailed in topic 07 (chat, job-cost estimation, predictive maintenance, parts recommendation, sentiment, service advisor, voice processing, smart diagnostics, smart job assignment, plus the generic predictive endpoint).

### 2.2 The Envvar

The key is auto-mapped at server initialisation:

```env
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...
# Auto-mapped to:
OPENAI_API_KEY=sk-...
```

No manual key entry is required. Token usage is tracked via the OpenAI dashboard.

### 2.3 The Endpoint Suite

| Endpoint | Feature | Model |
|---|---|---|
| `POST /api/ai/chat` | Customer + Staff chatbot | GPT-4o |
| `POST /api/ai/estimate-job` | Job cost estimation | GPT-4o |
| `POST /api/ai/predict-maintenance` | Predictive maintenance | GPT-4o |
| `POST /api/ai/recommend-parts` | Smart parts recommendation | GPT-4o |
| `POST /api/customer-feedback/:id/sentiment` | Sentiment analysis | GPT-4o-mini |
| `POST /api/ai/service-advisor` | AI Service Advisor | GPT-4o |
| `POST /api/ai/transcribe` | Voice transcription | Whisper |
| `POST /api/ai/diagnostics` | Smart diagnostics | GPT-4o |
| `POST /api/ai/smart-assignment` | Smart job assignment | GPT-4o |
| `POST /api/ai/predictive` | Generic predictive | GPT-4o |

### 2.4 Code Pattern

The chatbot call pattern:

```ts
import OpenAI from 'openai';
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const response = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: [
    { role: 'system', content: 'You are a helpful automotive service assistant.' },
    { role: 'user', content: customerQuery },
  ],
});
```

The Smart Job Assignment call uses tool calling so the model's response is constrained to a structured recommendation rather than freeform text — the assignment is then validated against the candidate technician list before being applied.

---

## 3. Messaging — Twilio SMS, Voice, WhatsApp Business

### 3.1 The Service

Twilio Programmable SMS, Voice, and WhatsApp Business. WhatsApp Business is the **primary KSA customer channel** because WhatsApp adoption in the Saudi market is near-universal. SMS is the secondary channel and is also used for 2FA and emergency notifications.

### 3.2 The Envvars

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+966xxxxxxxxxx
```

Saudi numbers are required in E.164 format `+966XXXXXXXXX`. The platform enforces this format at the validation layer before any SMS or WhatsApp send.

### 3.3 The Feature Matrix

| Feature | SMS | WhatsApp |
|---|---|---|
| Appointment confirmation | ✅ | ✅ |
| Appointment reminders (24h + 1h) | ✅ | ✅ |
| Vehicle ready notification | ✅ | ✅ |
| Invoice sent (with PDF) | — | ✅ |
| Status update notifications | ✅ | ✅ |
| Marketing campaigns (opt-in) | ✅ | ✅ |
| 2FA codes | ✅ | — |
| Emergency notifications | ✅ | ✅ |
| Bilingual (Arabic + English) | ✅ | ✅ |

### 3.4 Bilingual Templates

Every customer-facing template is bilingual; the customer's preferred language is checked at send-time. Representative templates are documented in topic 09 — Saudi Localization.

### 3.5 The Send Flow

```
System event → SalisAuto backend → Twilio API
                                       ↓
                                   Carrier
                                       ↓
                                   Customer
                                       ↓
                  Delivery status webhook back to backend
                                       ↓
                                Status logged
```

### 3.6 Error Handling

- **Invalid number** — marked and surfaced to the staff member responsible.
- **Delivery failed** — retried with exponential backoff, then escalated.
- **Unsubscribed** — opt-out preference honoured; subsequent sends suppressed.
- **Saudi rates apply** — standard Twilio pricing for the Saudi corridor.

---

## 4. Email — Google Gmail API

### 4.1 The Service

Google Gmail API via Replit Google Mail Integration (OAuth 2.0). No password-based authentication; OAuth ensures the platform never touches the Gmail credentials.

### 4.2 The Use Cases

| Use case | Description |
|---|---|
| Invoice delivery | Invoice email with PDF attachment, dual-language, ZATCA-compliant |
| Appointment confirmations | Booking confirmation with calendar invite |
| Welcome email | New customer onboarding |
| Password reset | Account-security flow |
| Marketing campaigns | Newsletters and promotions (opt-in) |
| Service reminders | Maintenance-due notifications |
| ZATCA communications | E-invoice delivery |
| Receipts | Post-payment receipts |
| Estimate delivery | Estimate notifications |

### 4.3 Template Design

Email templates are responsive HTML with bilingual support, SalisAuto branding (logo, colour palette), and a compliance unsubscribe link. The Arabic variants render RTL with the IBM Plex Arabic font stack delivered via web fonts.

### 4.4 The Transactional Flow

1. Event triggers the email.
2. Load the matching template.
3. Hydrate with context variables (customer name, invoice number, total, etc.).
4. Attach the PDF if applicable.
5. Send via Gmail API.
6. Track the delivery status (sent / delivered / bounced).
7. Log the send in the communication history of the customer record.

### 4.5 The Marketing Flow

1. Marketing creates a campaign.
2. Selects the recipient list (with filters: customer segment, last-service date, vehicle type).
3. Designs the email content.
4. Schedules the delivery window.
5. The system sends in batches to respect rate limits.
6. Open and click tracking populates the engagement metrics.

---

## 5. Calendaring — Google Calendar

### 5.1 The Service

Google Calendar API via Replit Google Calendar Integration (OAuth 2.0). The sync is **bidirectional** — SalisAuto pushes appointments to Google Calendar, and pulls external events back.

### 5.2 Sync Cadence

The push direction is real-time (within seconds of the SalisAuto event); the pull direction polls every 5 minutes for changes to events the system is interested in.

### 5.3 The Sync Flow

1. Appointment created in SalisAuto.
2. Check if the staff member has linked their calendar.
3. Create the calendar event via the API.
4. Include appointment details (title, time, location, description, attendees).
5. Set reminder notifications according to the staff member's preferences.
6. The event appears in the staff calendar.
7. Subsequent changes — reschedule, cancel, attendee change — sync bidirectionally.

### 5.4 Use Cases

- Technician schedules — service appointments visible on the technician's calendar.
- Workshop bookings — bay reservations on the workshop calendar.
- Manager calendars — appointments requiring management approval.
- Holiday blocking — public holidays auto-blocked on the workshop calendar.

---

## 6. Payments — Stripe (with MADA)

### 6.1 The Service

Stripe Payments Platform. Used for online invoice payment (Payment Links), in-person card payment (Stripe Terminal), recurring billing (Subscriptions), and refunds (Refunds API).

### 6.2 The Envvars

```env
STRIPE_SECRET_KEY=sk_live_<your-secret-key>
VITE_STRIPE_PUBLIC_KEY=pk_live_<your-publishable-key>
```

The `VITE_STRIPE_PUBLIC_KEY` is exposed to the browser bundle (it is, by Stripe's design, a public key); the secret key is server-only.

### 6.3 Saudi Payment Methods

The Saudi payment method coverage:

| Method | Notes |
|---|---|
| Visa | Standard credit / debit |
| Mastercard | Standard credit / debit |
| MADA | Saudi domestic debit — the primary point-of-sale rail in KSA |
| Apple Pay | Tokenised; works on Safari / iOS |
| Google Pay | Tokenised; works on Chrome / Android |

MADA support is critical because Saudi customers expect to pay with their MADA-branded debit card; Stripe's MADA integration is what makes the platform competitive in the local market.

### 6.4 PCI DSS Compliance

The platform is **PCI DSS compliant by virtue of architectural design**: Stripe handles all card data. SalisAuto never touches raw card numbers, card holder names, expiry dates, or CVV codes. The card form is rendered by Stripe Elements (a JavaScript library hosted by Stripe), which tokenises the card data before it ever crosses the SalisAuto boundary. The backend operates on tokens (PaymentMethod IDs) and never sees a raw PAN.

### 6.5 The Payment Flow

```
Customer Checkout → SalisAuto Backend → Stripe API → Customer Bank
                                                          ↓
                                                  Authorization
                                                          ↓
                                                  Capture
                                                          ↓
                                                  Webhook → Backend
                                                          ↓
                                                  Invoice marked paid
                                                          ↓
                                                  Receipt generated
```

Concretely: the customer selects "Pay with Card"; the frontend loads Stripe Elements; the customer enters card details directly into the Stripe form; the backend creates a PaymentIntent; Stripe tokenises the card; the backend confirms the PaymentIntent; Stripe processes the transaction; the webhook fires; the backend marks the invoice paid; the receipt is generated.

### 6.6 Webhook Signature Verification

Every incoming Stripe webhook is verified against the webhook secret. Webhooks that fail signature verification are rejected; this prevents an attacker from forging payment-success events to manipulate the invoice status.

### 6.7 Error Handling

- **Card declined** — show error, suggest retry, log declined attempt.
- **Insufficient funds** — notify customer with a different decline message.
- **Network error** — queue for automatic retry.

---

## 7. Payments — PayPal

### 7.1 The Service

PayPal Commerce Platform via `@paypal/paypal-server-sdk`. Used for PayPal account payments, Pay Later, Venmo (where available), and international currency support.

### 7.2 The Envvars

```env
PAYPAL_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
PAYPAL_CLIENT_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 7.3 The Payment Flow

1. Customer clicks "Pay with PayPal".
2. Backend creates a PayPal order.
3. Customer is redirected to PayPal.
4. Customer logs in and approves.
5. Redirected back to SalisAuto.
6. Backend captures the payment.
7. PayPal confirms success.
8. Invoice updated; receipt issued.

### 7.4 IPN Verification

PayPal's Instant Payment Notification (IPN) is the equivalent of a webhook. Every incoming IPN is verified through a server-side callback to PayPal that confirms the message authenticity. Unverified IPNs are ignored.

### 7.5 Refunds

The Refund Flow (Stripe + PayPal):

1. Finance approves the refund.
2. The system identifies the original payment record.
3. Backend calls the Stripe Refunds API or the PayPal Refunds API.
4. The gateway processes the refund.
5. The webhook (or IPN) confirms.
6. A credit note is generated — **ZATCA-compliant**, with its own QR code and (for Phase 2) cryptographic stamp.
7. The customer is notified.

---

## 8. Regulatory — ZATCA Phase 2 E-Invoicing

### 8.1 The Service

ZATCA (Zakat, Tax and Customs Authority) Phase 2 e-invoicing API. Real-time invoice submission with cryptographic stamping.

### 8.2 The Envvars

```env
ZATCA_CERT=<Phase 2 certificate>
ZATCA_UNIT_ID=<Compliance unit identifier>
ZATCA_OTP=<One-time password from ZATCA portal>
```

### 8.3 Integration Points

- **Phase 2 invoice submission** — real-time API call on each invoice finalisation.
- **Clearance status** — poll for ZATCA acceptance / rejection.
- **Cryptographic stamp** — store and display the ZATCA stamp on the invoice.

### 8.4 Requirements

- **TRN validation** — 15-digit format `^3\d{14}$`.
- **QR code** — TLV-encoded, Base64-wrapped (see topic 09).
- **Digital signature** — issued by the platform with the garage's ZATCA certificate.
- **Invoice format** — UBL 2.1 XML.

### 8.5 The Submission Sketch

```ts
interface ZATCAInvoice {
  invoiceNumber: string;
  issueDate: Date;
  sellerTRN: string;
  buyerTRN?: string;
  totalAmount: number;
  vatAmount: number;
  qrCode: string;
  signature: string;
}

const validateTRN = (trn: string): boolean => /^3\d{14}$/.test(trn);
```

The full ZATCA treatment lives in topic 09.

---

## 9. Vehicle Data — NHTSA VIN, TecDoc

### 9.1 NHTSA VIN Decoder

The NHTSA (National Highway Traffic Safety Administration) VIN decoder is a free, public, no-key-required API at:

```
GET https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/{vin}
```

It decodes any valid 17-character VIN to make, model, year, body type, engine type, transmission, country of origin, and a list of recall-relevant fields. The integration is on-demand — the API is called when a user enters a VIN in the vehicle creation form, and the result auto-populates the form.

### 9.2 The VIN Decode Flow

1. User enters a 17-character VIN.
2. The system validates the VIN format (length, character set, checksum).
3. Calls the VIN decode API.
4. Receives the vehicle specifications.
5. Auto-populates the vehicle form.
6. User confirms (or corrects) the details.
7. Stores the decoded data.

### 9.3 Error Handling

- **Invalid VIN** — prompt for correction.
- **VIN not found** — allow manual entry.
- **API unavailable** — queue for retry; vehicle creation continues with manual data.

### 9.4 TecDoc OEM Parts Catalogue

TecDoc is a subscription-based OEM parts catalogue API that provides cross-reference and specifications. Responses are cached to minimise API calls and to provide fallback availability if the upstream is temporarily unavailable. The integration is optional — garages that do not subscribe to TecDoc continue to use the platform's internal parts catalogue.

---

## 10. Diagnostics — OBD-II, CAN, Telematics

### 10.1 Supported Protocols

The diagnostic integration supports:

- **OBD-II** — all vehicles from 1996 onwards.
- **CAN bus** — direct CAN-line data on supported scanners.
- **Manufacturer-specific protocols** — vehicle-make-specific extensions.

### 10.2 The Scanner Connection Flow

1. Scanner is connected to the vehicle's OBD port.
2. Bluetooth or USB connection to the diagnostic workstation.
3. The system queries the scanner.
4. Reads all active and pending DTCs.
5. Reads live sensor data (PIDs).
6. Stores the diagnostic snapshot in the diagnostic hub.
7. Links to the job card.

### 10.3 Data Captured

- DTCs (Diagnostic Trouble Codes) — both active and pending.
- Freeze-frame data — sensor values at the moment the DTC was triggered.
- Live PID readings — RPM, temperature, fuel trim, etc.
- VIN from the ECU.
- Readiness monitors — which emissions-related systems have completed self-tests.

### 10.4 Telematics

Telematics units transmit data continuously from connected vehicles:

| Data | Source |
|---|---|
| Location | GPS |
| Speed | Wheel sensors |
| Fuel level | Fuel sensor |
| Engine status | ECU |
| Error codes | OBD |

### 10.5 Use Cases

- **Fleet tracking** — for corporate customers with multiple vehicles.
- **Predictive maintenance** — feeds the predictive-maintenance ML model (see topic 07).
- **Fuel monitoring** — anomaly detection for fuel-theft or efficiency issues.
- **Driver behaviour** — harsh braking, harsh acceleration, speeding events.

---

## 11. Real-Time — WebSocket

### 11.1 The Implementation

The WebSocket server uses the Node.js `ws` library attached to the Express server. Two paths are exposed:

- `/ws/chat` — internal real-time chat.
- `/ws/notifications` — server-pushed notifications.

### 11.2 Authentication

WebSocket connections are authenticated via the same session cookie as HTTP requests. There is no separate WebSocket auth flow; the cookie is read on connection upgrade and the session is validated.

### 11.3 Events

| Event | Direction | Purpose |
|---|---|---|
| `chat_message` | Bidirectional | Internal messaging |
| `bay_update` | Server → Client | Bay status change |
| `notification` | Server → Client | Push notifications |
| `job_status` | Server → Client | Job-card status change |
| `call_center` | Bidirectional | Live call updates |
| `typing` | Bidirectional | Typing indicators |
| `read` | Client → Server | Message-read receipts |
| `presence` | Server → Client | User online / offline |

### 11.4 Use Cases

- Live chat between staff
- Job-status changes broadcast to assigned technicians and to the customer (where they have a portal session)
- Service-bay status updates on the manager dashboard
- Real-time KPI updates without page refresh
- Real-time notification bell in the header

---

## 12. IoT — MQTT Sensors

### 12.1 The Protocol

MQTT (Message Queuing Telemetry Transport) is the lightweight publish/subscribe protocol used for IoT sensor telemetry. The platform's MQTT integration powers the `/iot-dashboard` screen.

### 12.2 Sensor Categories

| Sensor | Data | Use Case |
|---|---|---|
| Bay occupancy | Active / vacant | Live bay map |
| Lift status | Up / down / fault | Safety + utilisation |
| Environmental | Temperature, humidity | Workshop conditions |
| Tool tracking | Location, last user | Tool loss prevention |

### 12.3 The Data Flow

```
Sensor → MQTT publish
              ↓
       IoT gateway (subscriber)
              ↓
       Backend (forwarded)
              ↓
       Real-time dashboard update
              ↓
       Threshold alerts if exceeded
```

---

## 13. Digital Signage

### 13.1 The Service

The Digital Signage integration pushes content to display devices in the workshop and customer waiting area. Content is scheduled and the platform tracks view metrics.

### 13.2 Content Types

| Content | Purpose |
|---|---|
| Queue status | Customer waiting-room "now serving" board |
| Promotions | Marketing content |
| Service updates | Operational announcements |
| Weather / news | Ambient content for the waiting area |

### 13.3 The Update Flow

1. Create signage content in the platform.
2. Assign to one or more display devices.
3. Schedule the display timing.
4. Push to the display devices via the signage API.
5. Content is rendered on the display.
6. View metrics tracked.

---

## 14. Push — Firebase Cloud Messaging

### 14.1 The Service

Firebase Cloud Messaging (FCM) is the cross-platform push notification service used by the Phase 8 React Native apps (Technician, Customer, Manager) and the Phase 11 PWAs.

### 14.2 Token Storage

Push tokens are stored in the shared `pushNotificationTokens` table:

| Column | Purpose |
|---|---|
| `userId` | The user the token belongs to |
| `deviceToken` | The opaque FCM token |
| `platform` | One of `ios`, `android`, `web` |
| `createdAt` | When the token was registered |

The same table backs both native and PWA push (with `platform = 'web'` for PWA).

### 14.3 Categories

| Category | Audience |
|---|---|
| Job status | Customers |
| New assignments | Technicians |
| Approval requests | Managers |
| Critical alerts | All |

---

## 15. B2B Parts Network

### 15.1 The Architecture

The B2B Parts Network is a SalisAuto-native feature; no external API is required. Members are registered in the `network_members` table; parts requests are broadcast via an internal message queue; quotations are stored in `network_quotations`; real-time notifications go via WebSocket + SMS.

### 15.2 Use Case

A garage that runs out of a part for an in-progress job can broadcast a parts request to the network. Other member garages with stock can respond with a quotation. The originating garage accepts the best quote, and the part is dispatched. The flow is real-time and the originating garage retains visibility on the customer-promised completion time.

---

## 16. Accounting System Export

### 16.1 Supported Formats

| Format | Use case |
|---|---|
| CSV | Universal import target |
| Excel | Spreadsheet analysis |
| XML | Structured integrations |
| QuickBooks format | Direct QuickBooks import |
| Xero format | Direct Xero import |

### 16.2 Data Exported

- Chart of accounts
- Journal entries
- Invoices
- Payments
- Expenses

### 16.3 The Export Flow

1. User selects the date range.
2. Chooses the export format.
3. Selects the data types to include.
4. The system generates the export file.
5. The user downloads (or the system auto-uploads to a configured destination).
6. The export action is logged for audit.

### 16.4 Planned: SAP

SAP integration appears in the whitepaper roadmap as a planned addition — large enterprise customers operating SAP as their primary accounting system are the target.

---

## 17. Custom Integration Surface

### 17.1 Three Surfaces

SalisAuto exposes the platform to partners and third-party apps via three complementary surfaces:

| Surface | Purpose |
|---|---|
| **REST API at `/api/*`** | Full platform data access |
| **OpenAPI specification at `/openapi.json`** | Machine-readable API spec for SDK generation |
| **AI plugin manifest at `/.well-known/ai-plugin.json`** | ChatGPT-plugin-compatible discovery |

### 17.2 Authentication

Custom integrations authenticate with API credentials issued by the SalisAuto engineering team. Webhooks are configured per integration with a signing secret; the integration is expected to verify signatures on every incoming webhook.

### 17.3 Open API Posture

The whitepaper explicitly commits to **Open API architecture** to support external integrations. Partners and third-party automotive apps can communicate with SalisAuto via documented REST endpoints with OAuth or API-key authentication. A developer portal with sandbox environments, comprehensive documentation, and developer forums is part of the roadmap.

---

## 18. Planned Integrations (Whitepaper Roadmap)

The whitepaper roadmap documents the following planned additions:

| Category | Planned Integration |
|---|---|
| API style | GraphQL (flexible client-driven cross-source querying) |
| BI / Reporting | Tableau, Power BI |
| Data streaming | Apache Kafka |
| Enterprise service bus | MuleSoft Anypoint, Apache Camel |
| API management | Kong, Google Apigee |
| Serverless | AWS Lambda triggers |
| Payments | Regional payment options per market (local banks per region, PayPal globally) |
| Analytics | Google Analytics |
| AI | AI-diagnostic providers, ML-based predictive maintenance pipelines |
| IoT | IoT-enabled vehicle tracking sensors |

These are explicitly forward-looking — they are not in the shipping product but are the documented direction of the integration roadmap.

---

## 19. Benchmark API Catalogue (Research Phase)

During planning the engineering team catalogued external automotive and platform APIs across nine categories. Most of these were not selected for v14 but are preserved as a reference for future feature extensions and for competitive analysis.

| Category | APIs |
|---|---|
| Maintenance & Appointment | Openbay, RepairPal, YourMechanic |
| Spare Parts & Inventory | PartsTech, AutoZone, Advance Auto Parts, Epicor Parts Network, Car-Part Pro |
| Diagnostics / Estimation | CarMD, Mitchell 1, Identifix, AutoMD, OBD Solutions, Dash, Automatic |
| Mapping / Telematics / Fleet | Google Maps, Mapbox, HERE Technologies, Geotab, Samsara, Verizon Connect, Smartcar, Vinli, Wejo |
| EV Charging | ChargePoint, Open Charge Map |
| OEM Connected Services | Tesla API, BMW ConnectedDrive, Mercedes-Benz, myAudi, Volkswagen Car-Net |
| Insurance / Risk / Vehicle History | Verisk, Zendrive, Edmunds, Carfax |
| Communication / Scheduling | Twilio, Plivo, Nexmo (Vonage), Google Calendar, Microsoft Graph Calendar, Calendly |
| Shop Management benchmarks | Shop-Ware, Mitchell 1, AutoVitals, Tekmetric, R.O. Writer, AutoLeap, AutoFluent, AutoRepair Cloud, RepairShopr, KUKUI, GaragePlug, Alldata |
| CRM | HubSpot CRM, Salesforce |
| General platform APIs | Stripe, PayPal, SendGrid, Firebase, AWS API Gateway, Microsoft Azure API, IBM Watson, OpenWeatherMap |

The catalogue serves two purposes: it documents the engineering team's market research (showing that the architecture choices were informed rather than convenient), and it offers a starting point for any future integration project. A customer asking "can SalisAuto talk to Tekmetric?" can be answered with "Tekmetric is on the benchmark list — here is the path to a custom integration via our REST API."

---

## 20. Environment Variables (Consolidated)

The full envvar inventory across the integration surface:

```env
# ═══ REQUIRED ═══
DATABASE_URL=postgresql://...
SESSION_SECRET=<random-64-char-string>

# ═══ AI ═══
OPENAI_API_KEY=sk-...
# or auto-mapped from Replit:
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...

# ═══ MESSAGING (SMS + WhatsApp) ═══
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+966...

# ═══ PAYMENTS ═══
STRIPE_SECRET_KEY=sk_live_...
VITE_STRIPE_PUBLIC_KEY=pk_live_...
PAYPAL_CLIENT_ID=...
PAYPAL_CLIENT_SECRET=...

# ═══ SAUDI COMPLIANCE (ZATCA) ═══
ZATCA_CERT=<Phase 2 certificate>
ZATCA_UNIT_ID=...
ZATCA_OTP=...

# ═══ GOOGLE (via Replit OAuth) ═══
# Google Calendar + Gmail configured via Replit integrations

# ═══ OPTIONAL ═══
GOOGLE_MAPS_API_KEY=AIza...
SENDGRID_API_KEY=SG...
NODE_ENV=production
PORT=5000
```

---

## 21. Cross-References

- **Topic 04 — Platform Architecture.** Covers the `/api/*` surface and the OpenAPI specification at `/openapi.json`.
- **Topic 07 — AI & Automation.** Goes deeper on the OpenAI integration and the 13 AI features it powers.
- **Topic 09 — Saudi Localization.** Goes deeper on the ZATCA Phase 1 + Phase 2 implementation, the Twilio SMS + WhatsApp Business templates, and the Saudi payment method coverage.
- **Topic 11 — Mobile Apps.** Covers Firebase Cloud Messaging in the context of the React Native apps and the PWAs.
- **Topic 12 — Security & Hardening.** Covers TLS encryption, webhook signature verification, API key rotation, and OAuth state validation.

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

- `_ORGANIZED/technical/integrations_guide.md` — Master integrations reference (v14.0.0).
- `_ORGANIZED/api/api_reference.md` (Section A7 — Industry API Research Catalog) — Benchmark API catalogue.

## Audiences

- **Integration engineering** — for the auth patterns, envvar inventory, webhook signature verification, and per-integration flows.
- **Partner / BD team** — for the active integration list, the planned roadmap, and the benchmark catalogue used in competitive conversations.
- **Solutions architects** — for the custom integration surface (REST + OpenAPI + AI plugin manifest) and the data-export options.
- **Roadmap planning** — for the whitepaper-era forward integrations and the benchmark catalogue.
