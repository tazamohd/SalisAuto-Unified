# SALIS AUTO — external dependency audit

Audit date: **2026-11-18** · Scope: every external API used or proposed by the MVP and
by its full flows · Method: read the code, the tests and the documentation; no
external endpoint was called, no secret was requested, no simulated check is reported
as verified.

**What this document is.** The evidence behind the decisions in
`docs/gov-access/REGISTER.md`, and the prioritised plan for turning external
dependencies from refused into working. Every row in §2 and §3 is a fact read out of
this tree.

**What this document is not.** It is not a certification. **No provider in this
repository is verified as KSA-authorized.** Where a provider's regulatory status
matters, the row says *what evidence the owner must obtain*, not *what the provider
is*. Nothing here was confirmed with an authority, a bank or a provider.

**Credential naming.** Credentials are named by **variable name only**, never by value.

**Where the detail lives.** Per-dependency open questions are in the matching
`docs/gov-access/*.md` file, linked from every row. The register holds one row per
dependency; this document holds the evidence.

---

## 1. Method, and the four states that matter

Every provider in this codebase follows one idiom
(`docs/17_API_INTEGRATION/PROVIDERS.md` §1), and this audit uses its words:

| State | How it is selected | What a caller gets |
|---|---|---|
| `unconfigured` (default) | nothing set | **503** `external_dependency_unavailable`, naming the missing keys. Nothing sent, charged or stored. |
| `mock` | `…=mock` | Deterministic, every response flagged `mock: true`, no provider called. |
| live | the live selector + every credential present | The real provider. |
| live-but-incomplete | live selector, a credential missing | Stays **unconfigured** and refuses. **It never falls back to the mock and never to local disk.** |

Two further states that are **not** in the provider idiom but matter here:

- **port built, no provider** — our own interface exists, no adapter is registered, and
  asking for one raises `GovAccessNotConfigured`. Used by every government and
  regulated-authority dependency (G-01, G-03, G-05, G-16, G-21).
- **listed and not connected** — an entry in the Integration Center catalog with
  `hasAdapter: false`. Used by the proposed dependencies that have no code at all.

### The shared HTTP client

Every live adapter reaches its provider through one function,
`server/src/integrations/http.ts:50` `callProvider()`, which guarantees a timeout
(`AbortSignal.timeout`, 15 s default), and converts any transport error, timeout or
non-2xx into a 503 `external_dependency_unavailable` whose **provider body goes to the
server log, never to the client** (`http.ts:19-28`, `:73-93`). Webhook signatures are
verified by one helper, `verifyHmacSignature()` (`http.ts:105-111`): HMAC-SHA256 over
the **raw** body, hex digest, constant-time comparison, tolerant of a `sha256=`
prefix, and an empty secret verifies nothing — a webhook with no secret configured
refuses rather than accepting everyone.

### The two ports under `server/src/gov/ports/`

Four ports exist: `identity-verifier`, `document-verifier`, `commercial-registry`,
`online-payment`, plus `bank-feed`. Only the two document/identity registries have
adapters, and both register **only the `manual` id**; `gov_api` is reserved and
absent on purpose (`server/src/gov/adapters/registry.ts`, `unavailableDocumentVerifiers()`).
There is **no `gov_integrations` table** in the schema — the Integration Center tables
(`integrations`, `integration_events`, drizzle/0108) replaced it
(`docs/gov-access/platform-integration-health.md`).

---

## 2. Dependencies with a built adapter

These are the ones the MVP actually touches. Each is unconfigured in every environment
this tree has run in; no credential for any of them exists in the repository.

### A1 — Card acquiring and refunds (Moyasar)

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /invoices/:id/checkout` (`server/src/routes/payments.ts:326`), `POST /gateway-payments/:id/confirm` (`:426`), `POST /credit-notes/:id/card-refund` (`:490`), `POST /webhooks/payments/moyasar` (`:759`). Counter alternative: `POST /invoices/:id/payments`. **No app screen calls the gateway** — the customer app's saved-card path is the separate tokeniser (A14). |
| **Exact source call site** | `server/src/integrations/payments.ts:218` — `callProvider('Moyasar', { method, url: `${base}${path}`, headers: { authorization } })`; base `MOYASAR_API_BASE`. Endpoints used: `POST /invoices`, `POST /payments`, `GET /payments/:id`, `GET /invoices/:id`, `POST /payments/:id/refund`. |
| **Port / adapter** | `PaymentGateway` — our own interface (`server/src/integrations/payments.ts`), not under `gov/`. Adapters: `mockGateway` (`:129`) and `moyasarGateway` (`:214`). A live adapter **exists**. |
| **Current state** | **Unconfigured.** `paymentGatewayFor()` returns the refusing gateway unless `PAYMENT_GATEWAY=moyasar` and all four keys are present. A live selection with a key missing stays unconfigured — no fallback to mock. |
| **Credentials (names only)** | `PAYMENT_GATEWAY`, `MOYASAR_SECRET_KEY`, `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET`, `MOYASAR_WEBHOOK_VERIFY`, `MOYASAR_API_BASE`, `PAYMENT_CALLBACK_URL`, `PAYMENT_CURRENCY`. |
| **Webhook & security** | `POST /webhooks/payments/moyasar`. Signature verified at `routes/payments.ts:767` via `gateway.verifyWebhook()`: HMAC-SHA256 of the raw body in `x-moyasar-signature`, **or** Moyasar's `secret_token` scheme (echoed in the body — weaker, it does not bind the body; `payments.ts:305-318`). Redelivery is recognised by event id (`webhook_events`). **Every capture re-reads the payment from Moyasar with the secret key and checks amount and currency before money is recorded** — a forged webhook can at worst make us look. A card number never reaches this API: hosted checkout or a browser token. |
| **KSA authorization evidence needed** | Moyasar is described in our own register as "a payment service provider licensed by SAMA" — **our own prose, not verified evidence**. The owner must hold the merchant agreement, the licence/registration reference of the acquirer actually processing the cards, and the live-mode activation evidence. Confirm the signing scheme with Moyasar before launch rather than assuming HMAC. |
| **Data residency / PDPL** | Cardholder data never enters our systems (tokenisation at the browser). What does: the customer's name, the invoice amount and description, and the org id sent as metadata. The provider's region and its role as a sub-processor must be recorded under G-07. |
| **Owner action** | Complete merchant onboarding and live activation; set the four keys; add the webhook URL in the Moyasar dashboard for `payment_paid`/`payment_failed` with the same secret; set `PAYMENT_CALLBACK_URL` to the app's payment-return screen (which must call `POST /gateway-payments/:id/confirm`); restart; run one live payment and one live refund; record the evidence in `docs/gov-access/payment-acceptance.md` §4–§6. |
| **MVP truly needs it?** | **Yes for online card acceptance (CAP-BILLING).** But **not exclusively**: the counter path `POST /invoices/:id/payments` completes a sale with no gateway at all, and the whole workshop flow can be run on it. Moyasar is the *better* experience, not the *only* one. **Do not let it become a blocker that stops the counter flow shipping.** |

### A2 — SMS and one-time codes (Unifonic)

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /auth/request-otp` (sign-in), customer self-registration codes, `POST /estimates/:id/request-approval-otp`, campaign dispatch `POST /crm/campaigns/:id/send`, appointment and service reminders. OTP delivery is `server/src/integrations/otp-delivery.ts` (`OTP_TRANSPORT`). |
| **Exact source call site** | `server/src/integrations/messaging.ts:310-312` — `callProvider('Unifonic', { method: 'POST', url: `${smsBase}/rest/SMS/messages`, body: form })`. |
| **Port / adapter** | `MessagingTransport` / `SmsSender` — our own interface (`server/src/integrations/messaging.ts`). Adapters: `mock` (`:146`) and `unifonic` (`:297`). A live adapter **exists**. |
| **Current state** | **Unconfigured.** `MessagingUnavailable` → 503 naming the missing keys (`messaging.ts:114`). |
| **Credentials (names only)** | `MESSAGING_TRANSPORT`, `MESSAGING_PROVIDER_URL`, `MESSAGING_PROVIDER_TOKEN`, `MESSAGING_SENDER_ID`, `MESSAGING_WEBHOOK_SECRET`, `OTP_TRANSPORT`, `OTP_SMS_CHANNEL`, `MESSAGING_PER_NUMBER_PER_HOUR`, `MESSAGING_DEFAULT_LOCALE`. |
| **Webhook & security** | Delivery reports arrive at `POST /api/v1/webhooks/messaging/unifonic`; the HMAC-SHA256 of the raw body under `MESSAGING_WEBHOOK_SECRET` in `x-unifonic-signature` is verified at `routes/messaging.ts:51`. Only rows this API created are moved, and a late `sent` never overwrites a `delivered`. A per-number hourly ceiling (default 5) spans OTP, campaigns and email, enforced under a per-number lock; only a SHA-256 of each number is stored. |
| **KSA authorization evidence needed** | The **sender name's registration with the Communications, Space & Technology Commission** — our own docs state an unapproved sender is refused by the provider and surfaces as a 503 (`PROVIDERS.md` §4.3). Evidence to hold: the approval reference for the exact sender string. The provider's own regulatory status is **not** recorded anywhere in this repository and was not verified by this audit. |
| **Data residency / PDPL** | Phone numbers, names and message bodies leave our database for the provider. Record the provider as a sub-processor with its region (the `AI_SUB_PROCESSOR`/`AI_SUB_PROCESSOR_REGION` pattern). Campaign sends need a marketing-consent basis upstream (G-07). |
| **Owner action** | Open the account; obtain the sender-name approval; set the four keys plus `OTP_TRANSPORT=live`; restart; send one test OTP in Arabic and one in English; confirm the delivery report moves the row to `delivered`. |
| **MVP truly needs it?** | **Yes.** OTP is on the sign-in path, self-registration and estimate approval. Without it those flows cannot complete in production — the honest state is a 503 naming the missing keys. **SMS alone is enough; WhatsApp is optional on top.** |

### A3 — WhatsApp templates (Unifonic)

| Field | Evidence |
|---|---|
| **User flow / screens** | OTP over WhatsApp when `OTP_SMS_CHANNEL=whatsapp`; campaign sends; Control Room template review (`app/src/screens/control-room/CRWhatsApp.tsx` and the rest of that group) which is **not served** — the live client answers `RepositoryError('unsupported', …, { status: 501 })`. |
| **Exact source call site** | `server/src/integrations/messaging.ts:329-334` — `callProvider('Unifonic', { method: 'POST', url: `${waBase}/v1/messages`, headers: { PublicId, Secret } })`, templates `WHATSAPP_OTP_TEMPLATE` / `WHATSAPP_CAMPAIGN_TEMPLATE`. |
| **Port / adapter** | `MessagingTransport`; `sendWhatsAppTemplate()` on the Unifonic client (`messaging.ts:284`). **Send only** — no inbound path (that is G-18) and no template-management API. |
| **Current state** | **Unconfigured.** A WhatsApp send refuses on its own credentials while SMS keeps working (`messaging.ts:327`, `:426`, `:462`). |
| **Credentials (names only)** | `WHATSAPP_PROVIDER_URL`, `WHATSAPP_PUBLIC_ID`, `WHATSAPP_SECRET`, `WHATSAPP_OTP_TEMPLATE`, `WHATSAPP_CAMPAIGN_TEMPLATE`, plus the SMS keys above. |
| **Webhook & security** | Same signed delivery-report webhook as A2. WhatsApp refuses free text to a number that has not messaged first, so an OTP there is always a template — that is why the template names exist. |
| **KSA authorization evidence needed** | A WhatsApp Business account on our own WABA (or Unifonic's console — **undecided**, see `docs/gov-access/whatsapp-template-review.md` Q1); Meta's business verification against our CR; **template approvals in Arabic and English** for the OTP template (one body variable) and the campaign template (one body variable). |
| **Data residency / PDPL** | As A2, plus the template-approval and quality-rating state, which the repository does not model beyond `approved｜pending｜rejected`. |
| **Owner action** | Decide direct-to-Meta or via Unifonic; onboard the number; obtain both template approvals in both languages; record the approved names so the two env values match. |
| **MVP truly needs it?** | **No — optional.** WhatsApp is a channel upgrade on top of SMS, not a dependency of any MVP journey. **Procurement priority: below SMS.** |

### A4 — Transactional email (SMTP relay)

| Field | Evidence |
|---|---|
| **User flow / screens** | Email one-time codes; password-reset links (`/reset-password?token=…`); staff invite links (`/invite-acceptance?token=…`); payment receipts (`POST /receipts/:id/email`); new-device security alerts. |
| **Exact source call site** | `server/src/integrations/email.ts:88` (`nodemailer.createTransport`) and `:106` (`transport.sendMail`). |
| **Port / adapter** | `EmailSender` — our own interface (`email.ts:30`). Adapters: `mock` (`:72`) and `smtp` (`:85`). A live adapter **exists**. |
| **Current state** | **Unconfigured.** `EmailUnavailable` → 503 naming `SMTP_HOST`, `EMAIL_FROM`, `APP_PUBLIC_URL` (`email.ts:46-56`). |
| **Credentials (names only)** | `EMAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `APP_PUBLIC_URL`. |
| **Webhook & security** | No inbound webhook. **TLS is required by default** (`SMTP_REQUIRE_TLS=true`): a relay that will not upgrade the connection is refused, because a reset or invite link is a credential. The link base `APP_PUBLIC_URL` is boot-guarded (no query, no fragment; https + public host in production). Email draws on the same per-recipient hourly budget as SMS. |
| **KSA authorization evidence needed** | **No licence is required** to send transactional email. What is required is domain authentication — SPF, DKIM, DMARC for the domain in `EMAIL_FROM` — and a stated sending domain. Evidence: `deploy/email/SENDING_DOMAIN.md` plus the pre-flight `tools/email/sending-domain-check.mjs`. |
| **Data residency / PDPL** | Email addresses and names are personal data; a reset token is a short-lived credential handled by the relay. If the relay processes outside the KSA, the transfer basis belongs in G-07. |
| **Owner action** | Pick the relay and sending domain; run the pre-flight; set the keys; send one Arabic and one English message to a real mailbox and record a refusal as well as a delivery. |
| **MVP truly needs it?** | **Yes** — staff invitation and password reset are on MVP paths. The code is complete and tested; only procurement is missing. |

### A5 — Object storage (S3-compatible) and the local document volume

| Field | Evidence |
|---|---|
| **User flow / screens** | Inspection photos and videos, delivery signatures (`POST /inspection-media`, `GET /inspection-media/:id/url`, `GET /inspection-media/:id/file`); uploaded documents and brand images (`GET /documents/:id/file`, `DELETE /documents/:id`). |
| **Exact source call site** | `server/src/storage/media.ts:219` (`PutObjectCommand`), `:239` (`GetObjectCommand`), `:251` (`DeleteObjectCommand`), `:259-266` (`getSignedUrl`). |
| **Port / adapter** | `MediaStore` — our own interface (`server/src/storage/media.ts`). Adapters: `local` and `s3` (`:185`). A live adapter **exists**. |
| **Current state** | **Unconfigured for any provider**; `STORAGE_DRIVER` defaults to `local`. `STORAGE_DRIVER=s3` with a credential missing refuses with 503 and **never writes to local disk** (`media.ts:288`). |
| **Credentials (names only)** | `STORAGE_DRIVER`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE`, `S3_KEY_PREFIX`, `S3_SERVER_SIDE_ENCRYPTION`, `S3_SIGNED_URL_TTL_SECONDS`, `MEDIA_STORAGE_DIR`, `DOCUMENT_STORAGE_DIR`. |
| **Webhook & security** | No webhook. Object keys are `<prefix><orgId>/<ulid>.<ext>`; every read, delete and signed URL checks the tenant prefix **before** the store is contacted. Presigned GET TTL defaults to 300 s. Allow-list enforced by route *and* store: JPEG/PNG/WebP ≤15 MB, MP4/QuickTime/WebM ≤150 MB. |
| **KSA authorization evidence needed** | **No licence required.** The controls that matter are the bucket's own: private, public access blocked, versioning on, default encryption on, credentials scoped to Put/Get/Delete on the bucket prefix. For KSA hosting, the cloud-computing regulatory framework and the CST cloud framework make an in-Kingdom region the defensible choice. |
| **Data residency / PDPL** | Inspection photos and delivery signatures are personal data; the bucket region decides residency. **Two open gaps:** documents have no object-store driver and no encryption-at-rest in code (volume encryption is the operator's), and **erasure/retention do not reach stored files** — a soft-deleted document's bytes stay on disk, so a document carrying personal data is not covered by a `DATA_CLASSES` policy. |
| **Owner action** | Create the bucket and scoped credentials in the chosen region; copy the existing local files across with the same names; set `STORAGE_DRIVER=s3`; confirm `s3` in `GET /diagnostics/integrations`. Separately, decide the documents question under [D] OA-22 and record the erasure gap under G-07. |
| **MVP truly needs it?** | **No.** The local driver is a working MVP answer; object storage is production hardening. The documents erasure gap is the part worth an owner decision, because it is a PDPL answer, not a convenience. |

### A6 — The on-prem OBD scan-tool bridge

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /diagnostics/devices/:id/rescan`, `POST /diagnostics/devices/:id/clear-codes`, `GET /diagnostics/devices/:id/readings`, `GET /diagnostics/integrations` (`server/src/routes/obd.ts:97`, `:125`, `:174`, `:193`). |
| **Exact source call site** | `server/src/integrations/obd.ts:165-175` — `POST {OBD_BRIDGE_URL}/v1/devices/{deviceCode}/{rescan｜clear}` with `Authorization: Bearer {OBD_BRIDGE_TOKEN}`. |
| **Port / adapter** | `ObdBridge` — our own interface (`server/src/integrations/obd.ts`). Adapters: `mock` (`:87`) and `live` (`:163`). A live adapter **exists**; the **bridge itself** does not exist in any deployment. |
| **Current state** | **Unconfigured.** `OBD_TRANSPORT=live` with either key missing stays unconfigured and refuses, naming the keys. |
| **Credentials (names only)** | `OBD_TRANSPORT`, `OBD_BRIDGE_URL`, `OBD_BRIDGE_TOKEN`. |
| **Webhook & security** | No webhook. **It never fabricates a scan**: an unreachable bridge, an error status, a non-JSON body, a reply with **no `dtcs` array**, a DTC with **no code**, or a missing `readAt` all answer 503. A `dtcs` array read as empty would mean "the car is clear" — a claim about a car never read. What the bridge clearly read is persisted exactly as read, with `mock: false`. |
| **KSA authorization evidence needed** | **None — this is ours.** The bridge is an on-premise service we run. What is needed instead is operational: who deploys it, which scan tools it drives, and the DTC-code vocabulary and severity scale it speaks. |
| **Data residency / PDPL** | A device code may be a VIN; readings are vehicle data that can identify an owner. The bridge is on-premise (favourable), but the readings land in our database and become part of the vehicle record. |
| **Owner action** | Deploy the bridge on the bay network; set the two keys and `OBD_TRANSPORT=live`; re-scan one device with known codes; record the vocabulary and severity scale as the bridge's contract. |
| **MVP truly needs it?** | **No.** The adapter, routes and refusal rules are complete and tested, and they are honest. This is a bay-level deployment decision that follows the pilot. |

### A7 — The AI model provider (Anthropic)

| Field | Evidence |
|---|---|
| **User flow / screens** | The AI service advisor, parts recommendations, chatbot and the "Explain this" button — `app/src/screens/ai/`, and the server routes `server/src/routes/ai.ts`, `ai-reports.ts`, `chat.ts`. |
| **Exact source call site** | `server/src/ai/model-client.ts:70-85` — `client.beta.messages.create({ model, max_tokens, system, messages, tools, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })`. |
| **Port / adapter** | `ModelClient` — our own interface (`model-client.ts:38`). Adapters: `unconfigured` (`:52`) and `anthropic` (`:62`). A live adapter **exists**; the SDK is the transport. |
| **Current state** | **Unconfigured** — no `ANTHROPIC_API_KEY`; `configured: false` and every call refuses with a 503 **before a byte leaves the process** (`model-client.ts:52-58`). |
| **Credentials (names only)** | `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_SUB_PROCESSOR`, `AI_SUB_PROCESSOR_REGION`. |
| **Webhook & security** | No webhook. Provider errors are mapped to 503s by class and the provider's own error text — which can echo request content — never reaches the client (`model-client.ts:86-100`). A 4xx is surfaced as a 500 with a request id, because that is our bug, not an outage. |
| **KSA authorization evidence needed** | **None asserted.** A model provider needs no licence. What is needed is a **cross-border transfer basis** and a recorded sub-processor: `AI_SUB_PROCESSOR` defaults to "Anthropic, PBC" and `AI_SUB_PROCESSOR_REGION` to "United States" (`server/src/ai/config.ts:28-29`) — **a United States default is a transfer, and the basis for it is not recorded anywhere.** |
| **Data residency / PDPL** | The model receives the system prompt, the conversation and the tool input. Which of those carries customer names, vehicle data or free text is a **screen-by-screen question**, and the PDPL record (G-07) has to list the screens that may send personal data to the provider. `docs/gov-access/mvp-canvas-dependencies.md` §7 asks this and it is still open. |
| **Owner action** | Obtain the key; decide whether the AI feature is opt-in per organization (OC-14) or shown-and-refused; **finish the cross-border transfer basis** and set `AI_SUB_PROCESSOR`/`AI_SUB_PROCESSOR_REGION` to what is actually true; list the screens permitted to send personal data. |
| **MVP truly needs it?** | **No.** Every AI surface refuses cleanly with 503 and the product works without it. The catalogue's own ranking puts it below the free wins. Note that `fallbacks: 'default'` means a policy decline is retried on the provider's own fallback model — the same sub-processor, so the PDPL record does not change, but the owner should know the model may differ from `AI_MODEL`. |

### A8 — Mobile push (FCM HTTP v1 and APNs)

| Field | Evidence |
|---|---|
| **User flow / screens** | Approval requests and notifications to the customer app; device registration and per-device preferences (`server/src/routes/push.ts`). |
| **Exact source call site** | `server/src/notify/push.ts:144` (Google OAuth token exchange against `https://oauth2.googleapis.com/token`) and `:171` (`POST https://fcm.googleapis.com/v1/projects/{projectId}/messages:send`); APNs at `:255` (`https://api.push.apple.com` or the sandbox host) and `:286`. |
| **Port / adapter** | `PushTransport` — our own interface (`server/src/notify/push.ts`). Adapters: `unconfigured` (writes the inbox row and reports every push as skipped), `mock`, `live` (FCM **and** APNs both ship). |
| **Current state** | **Unconfigured.** A live selection with a platform's credentials missing leaves **that platform** unconfigured and never falls back to the mock. |
| **Credentials (names only)** | `PUSH_TRANSPORT`, `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`, `APNS_BUNDLE_ID`, `APNS_ENVIRONMENT`. |
| **Webhook & security** | No inbound webhook. Outbound authentication: a service-account JWT assertion for FCM (self-signed, cached), a provider-issued JWT for APNs (cached 50 min). **This is the one dependency in the audit whose credential is a private key file**, and the PEM's `\n` escapes matter. |
| **KSA authorization evidence needed** | **None asserted.** No licence is required. What *is* required: a Firebase project tied to our account, an Apple Developer account (the **D-U-N-S number is tied to our CR and takes time** — the catalogue's Tier F #28 flags this as "start early"), and the APNs key registered for the bundle id. |
| **Data residency / PDPL** | Device tokens and push payloads. The payload carries an approval request and, in a customer-facing case, the customer's name and the amount. Apple and Google are foreign processors; the transfer basis belongs in G-07. |
| **Owner action** | Register the Apple Developer account and the Firebase project; create and store the keys; set `PUSH_TRANSPORT=live`; confirm the platform states in `GET /diagnostics/integrations`. |
| **MVP truly needs it?** | **Optional but valuable.** The catalogue's argument — approval latency is the main driver of bay idle time — is real. **But approval can complete by SMS, WhatsApp or email (A2/A3/A4), all of which are already on the critical path.** Push is an accelerator, not a dependency. **Do not let it become an MVP blocker.** |

### A9 — Enterprise SSO (OIDC)

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /auth/sso/start`, `POST /auth/sso/callback` (`server/src/auth/factor-routes.ts`); per-organization IdP configuration under `PUT /admin/sso`. **No app screen calls SSO today** — the sign-in screen offers no enterprise button. |
| **Exact source call site** | `server/src/auth/sso.ts:213` (OIDC discovery), `:278` (token endpoint), `:306` (JWKS via `createRemoteJWKSet`), `:311` (`jwtVerify`). |
| **Port / adapter** | `SsoAdapter` (`server/src/auth/providers.ts:48`) and the live implementation in `server/src/auth/sso.ts`. A live adapter **exists** — what is missing is a configured IdP, not an integration. |
| **Current state** | **Unconfigured** for any deployment. `providerStatus()` distinguishes "no credentials" from "credentials but no adapter". |
| **Credentials (names only)** | `SSO_ISSUER_URL`, `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET`, `SSO_ORG_SLUG`, `SSO_REDIRECT_URIS`, `SSO_STATE_TTL_MINUTES`, `SSO_ALLOW_PRIVATE_ISSUERS`, `AUTH_ENCRYPTION_KEY` (for per-organization IdPs). |
| **Webhook & security** | No webhook. **PKCE S256**, `state` and `nonce`; redirect URIs allow-listed against `SSO_REDIRECT_URIS` and re-checked at use; the discovery document's issuer must match; the token endpoint is re-checked for safety at use time (the document is cached for minutes); the ID token's signature, `iss`, `aud`, expiry and `nonce` are all checked. **No cross-tenant auto-provisioning**: the organization is fixed server-side at `start`, a verified identity signs into an **existing** account, and no account is ever created. `server/tests/sso-ssrf.test.ts` pins the SSRF guard on the issuer. |
| **KSA authorization evidence needed** | **None — an IdP is not a regulated authority.** The obligation is contractual: a confidential web client registered with the customer's IdP, and our CR used to complete that registration. |
| **Data residency / PDPL** | The IdP receives our redirect and the user's identity; we receive the verified email and subject. If the customer's IdP is foreign, that is a transfer the customer controls. |
| **Owner action** | Ask the pilot tenants **which IdPs they bring** — Entra ID, Google Workspace, Okta, Keycloak and others are all named in `PROVIDERS.md` §6.3 — then register a confidential web client for each, list the callback in `SSO_REDIRECT_URIS`, and invite the users first (SSO signs in only people who already have an account). |
| **MVP truly needs it?** | **No.** Every MVP sign-in path works without it. It is a **pilot-procurement question**, not an MVP dependency. |

### A10 — Social sign-in (Google, Apple)

| Field | Evidence |
|---|---|
| **User flow / screens** | `/auth/social/:provider` is declared in the API surface but **no app screen offers it**. |
| **Exact source call site** | **None.** `server/src/auth/providers.ts:98` — `unconfiguredSocial` implements `SocialAdapter` by refusing with `ProviderNotConfigured`. |
| **Port / adapter** | `SocialAdapter` (`providers.ts:68`) — **no adapter is registered at all**, by design: "There is exactly one implementation of each adapter and it is the refusing one." |
| **Current state** | **Unconfigured by construction.** The route refuses with a 503 naming the keys; `providerStatus()` reports `configured: false` with the state "no adapter; the route refuses with 503" — a second, distinct refusal from "no credentials". |
| **Credentials (names only)** | `SSO_CLIENT_ID`, `SSO_CLIENT_SECRET` are the declared names (`SOCIAL_KEYS`), but **no real social provider's client id/secret is declared**, and no provider is named in the code. |
| **Webhook & security** | No webhook. |
| **KSA authorization evidence needed** | **None asserted.** |
| **Data residency / PDPL** | A social provider is a foreign processor for the customer's email and name. If it is ever enabled, it belongs in G-07 and in the public privacy policy. |
| **Owner action** | **Decide whether it is in MVP scope at all** (`docs/gov-access/mvp-canvas-dependencies.md` §11 asks: "Which social providers are in MVP scope, if any?"). If yes, then also decide — and record — **whether a social sign-in creates a customer account, a staff account, or both**. SSO never creates an account; social sign-in is exactly where that question bites. |
| **MVP truly needs it?** | **No.** Nothing in the MVP journey manifest needs it. It is the clearest example in this audit of a dependency that must **not** be promoted into a blocker. |

### A11 — ZATCA e-invoicing (Fatoora)

| Field | Evidence |
|---|---|
| **User flow / screens** | Every issued tax invoice; the delivery desk (`app/src/screens/workshop/DeliveryBilling.tsx`) issues through `POST /estimates/:id/invoice` then `POST /invoices/:id/issue`; the ZATCA settings screen (`app/src/screens/compliance/ZATCASettings.tsx`) reads status and submissions. |
| **Exact source call site** | `server/src/zatca/service.ts` — the Fatoora client signs, submits and reports. |
| **Port / adapter** | The existing `server/src/zatca/` service. The Integration Center adapter `zatcaAdapter` **reads** the org's EGS-unit row and writes nothing. |
| **Current state** | **`ZATCA_MODE=off` (default).** `off` refuses every onboarding and signing action and no document is submitted; `mock` talks to the local Fatoora mock; `sandbox`/`simulation`/`production` are Fatoora's three environments. **No organisation is approved for any mode**, and no Fatoora onboarding exists. The boundary is pinned by `server/tests/zatca-tax-mode-boundary.test.ts`. |
| **Credentials (names only)** | `ZATCA_MODE`, `ZATCA_API_BASE`, `ZATCA_KEY_ENCRYPTION_KEY`, `ZATCA_HTTP_TIMEOUT_MS`. Per organisation: an onboarded EGS unit (CSID and keys sealed at rest). |
| **Webhook & security** | No webhook. Submission is a signed request. The per-org CSID lifecycle and key rotation are the sensitive part, and the **hash chain and QR** must not change — several other features read them and must not alter them. |
| **KSA authorization evidence needed** | This is the authority itself. The evidence is: the organisation's Fatoora onboarding in the target environment, its EGS unit, and the **production compliance run** (EXT-003 records this as not yet done). |
| **Data residency / PDPL** | Invoice data goes to ZATCA — the authority — which is not a transfer abroad. The XML carries buyer details the regulation requires; it is a statutory record and is **exempt from erasure in code** (`retention_policies_not_exempt_check`). |
| **Owner action** | Onboard each pilot organisation in the target environment; decide the tax mode per organisation (the decision pack is `docs/gov-access/zatca-tax-mode.md`); run and record a live compliance and clearance run. |
| **MVP truly needs it?** | **Yes, and it is the one that carries the most legal weight** — but **only if the MVP bills B2B**. Phase-1 QR-only invoices are the fallback, and the MVP's own scope decision (MVP-17) already keeps the tax mode off. **This is permission to operate for a VAT-registered workshop; it is not a reason to hold up the counter flow.** |

---

## 3. Dependencies with a port but no provider, and proposed dependencies

### B1 — Live bank feed (SAMA Open Banking) — G-21

| Field | Evidence |
|---|---|
| **User flow / screens** | Bank reconciliation: `POST /bank-statements/sync` (`server/src/routes/bank.ts:1055`), `POST /bank-statements/import`, `GET /bank-statements/match-queue`; screen `app/src/screens/finance/BankReconciliation.tsx`. |
| **Exact source call site** | **None.** `server/src/gov/ports/bank-feed.ts:100` — `bankFeedProvider()` raises `GovAccessNotConfigured`. |
| **Port / adapter** | `BankFeedProvider` (`listAccounts`, `fetchLines`) — our own interface, **no adapter registered**. The port's two methods **throw rather than return empty**: "no accounts" and "we could not reach the bank" are different answers and only one is safe to show an accountant. |
| **Current state** | **Port built, no provider.** `POST /bank-statements/sync` answers 503 with `BANK_FEED_NOT_CONFIGURED_MESSAGE` in both languages (`routes/bank.ts:1064`). No host, path, field name, auth scheme or signing scheme exists anywhere for a bank. |
| **Credentials (names only)** | **None exist.** The port deliberately carries no provider-specific field. |
| **Webhook & security** | None. A future provider would need a consent mandate and a session model — unanswered. |
| **KSA authorization evidence needed** | **The decisive one.** Is the counterparty the bank or a SAMA-licensed Account Information Service Provider? Does reading a company's own account through a third party need a licence **we** do not hold? "With the tenant's authority" is a legal instrument, not a checkbox. |
| **Data residency / PDPL** | An IBAN, if the provider keys on one, is financial personal data with its own retention question (G-07, `DATA_CLASSES`). The port deliberately has **no IBAN column** today — adding one now would invent the integration's shape. |
| **Owner action** | Ask which banks our tenants actually use; take a legal position on the mandate; then contract. |
| **MVP truly needs it?** | **No.** The CSV import path (`POST /bank-statements/import`) asks no third party anything and the ranked match queue works. A feed that covers one bank and silently covers none of the others is worse than no feed. |

### B2 — Online payment provider for the customer app — G-16

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /customer-app/invoices/:id/pay-online` (`server/src/routes/customer-work.ts:279`); screens Customer App Orders and Client Portal Invoices. |
| **Exact source call site** | **None.** `server/src/gov/ports/online-payment.ts:53` — `onlinePaymentProvider()` raises `GovAccessNotConfigured`; the route turns it into a 503 in both languages (`customer-work.ts:288`). |
| **Port / adapter** | `OnlinePaymentProvider` (`createCharge`) — our own interface, **no adapter registered**. |
| **Current state** | **Port built, no provider.** No endpoint, no field name, no code path returns a `paid` result without a source behind it. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None yet. The future shape is already understood from A1: a provider callback settles the invoice, and the gate pass reads the invoice status — so a provider callback that settles an invoice releases the gate pass with no further change. |
| **KSA authorization evidence needed** | If the provider is an acquirer, the same SAMA question as A1. |
| **Data residency / PDPL** | As A1. |
| **Owner action** | Decide whether "pay online" is Moyasar (A1) reused through the existing `PaymentGateway` or a second provider behind `OnlinePaymentProvider`. **The first is cheaper and already built** — and note that `PaymentGateway` and `OnlinePaymentProvider` are two interfaces for one job, which is worth settling before a second adapter is written. |
| **MVP truly needs it?** | **No.** The customer can pay at the counter, and the MVP's own screens already render "pay at the counter" as a real option. |

### B3 — Card tokenisation for the customer wallet — G-33

| Field | Evidence |
|---|---|
| **User flow / screens** | The customer app's saved-card wallet (`payment_tokens`). |
| **Exact source call site** | **None.** `server/src/integrations/payments.ts:441` — the tokeniser adapter is `configured: false` with **no `live` transport value at all** (`PAYMENT_TOKENISER_TRANSPORT` is `unconfigured｜mock`). |
| **Port / adapter** | `PaymentTokeniser` — our own interface; no live adapter ships. |
| **Current state** | **Unconfigured, and no transport value can make it live** (`config.ts` `paymentTokeniserConfigured: false`). No card data passes through this server either way — only an opaque token reference is stored. |
| **Credentials (names only)** | `PAYMENT_TOKENISER_TRANSPORT`, `PAYMENT_TOKENISER_URL`, `PAYMENT_TOKENISER_KEY` — declared but read by no live transport. |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | As A1, if it is the same acquirer. |
| **Data residency / PDPL** | Cardholder data stays at the provider; we store a token. |
| **Owner action** | If a saved-card wallet is in MVP scope, decide whether Moyasar's own tokenisation (which A1 already supports via the publishable key) is sufficient — **in which case this row closes rather than being built.** |
| **MVP truly needs it?** | **No.** |

### B4 — TecDoc / TecAlliance parts catalogue — G-32

| Field | Evidence |
|---|---|
| **User flow / screens** | `GET /parts-catalog/search`, `GET /parts-catalog/vehicles/:id/articles`, `GET /parts-catalog/status`, `GET /parts-catalog/lookups` (`server/src/routes/parts-catalog.ts`); a part's catalogue references are recorded by a parts clerk. |
| **Exact source call site** | **None.** `server/src/integrations/tecdoc.ts:133` — the unconfigured transport refuses every lookup with 503 and the reason in both languages. |
| **Port / adapter** | `PartsCatalog` — our own interface (`server/src/integrations/tecdoc.ts`). Transports: `unconfigured` and `mock` only; **no `live` value exists**, and no provider URL or key is declared in the environment. The Integration Center adapter `tecdocAdapter` opens no socket. |
| **Current state** | **Port and tenant-scoped credential store built; no adapter.** With `TECDOC_TRANSPORT=mock` every lookup answers with **no article**, `source: 'mock'`, `mock: true`. |
| **Credentials (names only)** | `TECDOC_TRANSPORT` (environment); `TECDOC_API_KEY` and `TECDOC_PROVIDER_ID` are **the workshop's own subscription credentials**, sealed per organisation under `AUTH_ENCRYPTION_KEY` by the Integration Center — field names stored in clear, values never returned by any route. |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | **None — a commercial licence, not an authority.** The evidence is the subscription agreement and the account model. |
| **Data residency / PDPL** | Vehicle-to-part fitment is not personal data on its own; a VIN is. Caching terms with the provider are an open question. |
| **Owner action** | Settle the licence and account model; confirm the credential fields and environments; write the adapter against the provider's documentation; decide the vehicle mapping; confirm the caching terms; build the organisation-scoped credential unsealer the adapter needs. |
| **MVP truly needs it?** | **No.** Parts are recorded by hand with catalogue references. TecDoc is a **margin** item — wrong-part returns and advisor time — and the catalogue's own cost warning is real. |

### B5 — Computer-vision QC model — G-22

| Field | Evidence |
|---|---|
| **User flow / screens** | `F-046` Computer Vision QC; the workshop's own `quality_control` register. |
| **Exact source call site** | **None.** `server/src/integrations/vision.ts:63-74` — the unconfigured transport refuses with 503; the mock scores **nothing** and flags `mock: true`. **No `live` transport value exists.** |
| **Port / adapter** | `VisionQc` — our own interface; no live adapter ships. |
| **Current state** | **Unconfigured**, and no transport value can make it live (`config.ts` `visionConfigured: false`). |
| **Credentials (names only)** | `VISION_QC_TRANSPORT`, `VISION_QC_MODEL_URL`, `VISION_QC_MODEL_TOKEN` — declared but read by no live transport. |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | **None.** A model endpoint needs no licence. |
| **Data residency / PDPL** | Inspection photos are personal data; a model endpoint outside the KSA is a transfer (G-07). |
| **Owner action** | Decide whether automated damage detection is worth a model service, and on what residency. |
| **MVP truly needs it?** | **No.** But the *pre-existing damage documentation* value — a timestamped photo set at check-in — is delivered by the photo capture that already exists, not by the model. **Do not conflate the two.** |

### B6 — Map tiles: OpenStreetMap (current) — MVP-X7

| Field | Evidence |
|---|---|
| **User flow / screens** | The public garage directory, `app/src/screens/public/FindGarage.tsx:179` → `app/src/components/ui/GarageMap.tsx`. **The only screen.** |
| **Exact source call site** | `app/src/components/ui/GarageMap.tsx:48` — `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, fetched **by the visitor's browser**. |
| **Port / adapter** | **None, and none is needed.** No account, no key, no credential, no server call. The one CSP exception is `img-src 'self' data: https://*.tile.openstreetmap.org` (`app/security-headers.mjs:144`). |
| **Current state** | **In use.** No server state. Degradation is handled: Leaflet's `tileerror` raises a translated notice and pins keep working because they are our own data. |
| **Credentials (names only)** | **None.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | **Not a KSA question.** The OSMF Tile Usage Policy is the governing document, and it is **not satisfied by the current configuration**: it requires "a valid HTTP Referer header" from web pages and forbids "a restrictive Referrer-Policy that prevents the HTTP Referer header being sent", while the app sets `Referrer-Policy: no-referrer` in all three deployment targets (`app/security-headers.mjs:168`, `app/vercel.json:75`, `app/public/.htaccess:23`). The policy also names the non-subdomain URL as the correct form, states availability is best-effort with no SLA, and warns commercial services that access may be withdrawn. Attribution **is** met. |
| **Data residency / PDPL** | Each tile request sends the visitor's IP and the area viewed to a third party. Recorded at `docs/22_PORTALS_CHANNELS/MOBILE_RELEASE.md:261`. |
| **Owner action** | Decide: commercial tile provider or self-hosted tiles before launch; and settle the Referrer-Policy conflict (privacy vs policy compliance) with counsel. |
| **MVP truly needs it?** | **Yes — it is the one map the MVP ships.** Which makes the policy compliance finding a launch blocker, not a nicety. |

### B7 — Maps / geocoding / routing provider (Google Maps Platform proposed) — G-31

| Field | Evidence |
|---|---|
| **User flow / screens** | **No screen today.** Proposed for pickup-and-delivery routing, mobile-service dispatch and branch proximity (catalogue §19); listed as an open decision in `project-control/mvp/COMPLETE_EXECUTION_PLAN_2026-10-06.md:526` and `:728`. |
| **Exact source call site** | **None.** No port, no adapter, no key. The Integration Center entry `maps_geocoding` is `hasAdapter: false`, `scope: 'tenant'` (`packages/contract/src/entities/integration-center.ts:540`). |
| **Port / adapter** | **None.** The only routing code is `packages/contract/src/entities/routing.ts` — a deterministic haversine stop-ordering whose own header says "No maps service, no network, no randomness", and whose distances are **straight-line, not road distance**. |
| **Current state** | **Listed and not connected.** |
| **Credentials (names only)** | **None exist, and none should be added to `.env.example` until an adapter exists.** The `GOOGLE_MAPS_API_KEY=AIza...` in `docs/_WRITING/02_full_topics/10_integrations.md:761` is in an unbuilt writing document, not in code. |
| **Webhook & security** | None. A metered, billing-enabled key is the exposure; it must be server-side or publishable-and-scoped, and it must have a spending cap. |
| **KSA authorization evidence needed** | **None asserted** — a commercial API, not a regulated authority. What is needed is a contract, a quota and a cost model, plus the PDPL transfer basis for KSA addresses. |
| **Data residency / PDPL** | A customer's home address and a driver's live position would go to the provider. If it is outside the KSA, the transfer basis must be recorded under G-07 **before** the first call. |
| **Owner action** | Record the decision: the MVP does not need it. If it is wanted later, decide the provider, the residency, the key placement and the cost cap first. |
| **MVP truly needs it?** | **No.** Keep it **separate from B6**: one is a rendering dependency with a licence policy and no key, the other is a metered data-processing API. Merging them would let a decision about tiles look like a decision about geocoding. |

### B8 — Accounting / ERP export (Qoyod, Wafeq, Odoo, Zoho, QuickBooks, Xero) — G-30

| Field | Evidence |
|---|---|
| **User flow / screens** | The only exchange today is **inbound**: `POST /data-import/odoo-accounts` and `/odoo-partners` (`server/src/routes/data-import.ts:168`) and the screen `app/src/screens/accounting/OdooImport.tsx`. |
| **Exact source call site** | **None outbound.** The "Odoo" names under `server/src/accounting/` are **our own ledger's shape** (`account.payment`, `account.journal`, `res.partner` as vocabulary), not an Odoo integration. |
| **Port / adapter** | **None.** The Integration Center entries `accounting_ledger` and `erp_suite` are `hasAdapter: false`. |
| **Current state** | **File import only.** No outbound API call to any accounting system exists. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. A future push should copy the card-refund pattern: a row written `processing` **before** the call, `failed` on refusal, retried under the same idempotency key. |
| **KSA authorization evidence needed** | **None asserted.** |
| **Data residency / PDPL** | A push sends B2B invoices carrying customer names, addresses and VAT numbers to a third-party processor. Residency and sub-processor status must be recorded. |
| **Owner action** | Ask which ledger our tenants actually use; answer the **double-filing** question — if the target is ZATCA-aware and also files, the same sale may be reported twice — then contract. |
| **MVP truly needs it?** | **No.** The catalogue's build order puts it at #4, and it is genuinely valuable, but it is an *adoption* argument, not a technical blocker. |

### B9 — External VIN data provider — MVP-X3

| Field | Evidence |
|---|---|
| **User flow / screens** | `server/src/routes/vin.ts` — `POST /vin/decode` (`:62`, gated `vehicles:c`), save-to-vehicle (`:149`, `vehicles:e`). |
| **Exact source call site** | **None.** `decodeVin` from `@salis/contract` decodes **offline** (`routes/vin.ts:68`): maker from the WMI, model year, check digit. The VDS is not decoded. |
| **Port / adapter** | **None.** |
| **Current state** | **Local arithmetic.** No key, no call, no latency. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | The catalogue's own recommendation is **NHTSA vPIC — free, public, no key** — but it is a **US-market** service and a US federal authority's endpoint, so it is a cross-border transfer of a VIN. A commercial decoder is an alternative. |
| **Data residency / PDPL** | A VIN plus a decoded specification can identify a vehicle and its owner. Sending KSA VINs to a US public API is a transfer under G-07, and Gulf-market vehicles decode imperfectly — **manual override must remain**. |
| **Owner action** | Decide whether model/engine/spec decoding is wanted, and from where. |
| **MVP truly needs it?** | **Not strictly.** The local decode covers maker, year and check digit. The Workshop Flow boards show decoded specs the product cannot produce — that is a **content** gap, not a hard dependency, and manual entry covers it. |

### B10 — ZATCA zakat return filing — G-23

| Field | Evidence |
|---|---|
| **User flow / screens** | `app/src/screens/compliance/ZakatSettings.tsx` — it refuses to show a zakat base or an amount owed, because nothing in the system computes one. |
| **Exact source call site** | **None.** There is no server endpoint. |
| **Port / adapter** | **None.** |
| **Current state** | **Nothing exists**, and the screen says so. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | ZATCA, the authority. The evidence would be the filing interface — **or the portal, if there is no API** (`docs/gov-access/mvp-canvas-dependencies.md` §1). |
| **Data residency / PDPL** | Filing to the authority is not a transfer. |
| **Owner action** | Decide: is zakat filing in MVP scope, or does the accountant file outside SALIS AUTO? Is a zakat TIN needed (no column exists)? Which zakat-base method applies to a workshop, and who signs it off? |
| **MVP truly needs it?** | **No.** |

### B11 — ZATCA VAT return filing — G-24

| Field | Evidence |
|---|---|
| **User flow / screens** | `GET /accounting/tax/return` (`server/src/routes/finance-reports.ts`) — it **computes** the return from our own posted ledger and **submits nothing**. |
| **Exact source call site** | **None.** |
| **Port / adapter** | **None.** |
| **Current state** | **Computes only.** No submission interface exists. |
| **Credentials (names only)** | **None exist.** Would it share G-06's credentials or need its own? Unanswered. |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | ZATCA. Does ZATCA offer a submission interface for third-party software, or is it portal-only? |
| **Data residency / PDPL** | Filing to the authority is not a transfer. |
| **Owner action** | Answer the submission question; decide whether the month close (F2-11) should wait for a filing reference. |
| **MVP truly needs it?** | **No**, but note the delivery desk raises the invoice and the workshop's accountant files. |

### B12 — Hazardous-waste e-manifest — G-25

| Field | Evidence |
|---|---|
| **User flow / screens** | `app/src/screens/compliance/WasteDisposalFormModal.tsx` and `server/src/routes/compliance-reports.ts`. Staff type the manifest numbers; `awaiting_manifest` counts only our own rows. |
| **Exact source call site** | **None.** |
| **Port / adapter** | **None.** |
| **Current state** | **Hand-entered.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | **The authority is not identified.** Which authority, if any, runs an electronic manifest for used oil, batteries, coolant and tyres from a workshop — national or regional? |
| **Data residency / PDPL** | Unanswered, because the authority is unknown. |
| **Owner action** | Identify the authority and whether reporting is mandatory for a workshop or only for the licensed waste carrier. |
| **MVP truly needs it?** | **No** — but the manual path must stay usable, and the *authority question* should be asked early because it can arrive with an obligation attached. |

### B13 — mada card terminal at the counter — MVP-X1

| Field | Evidence |
|---|---|
| **User flow / screens** | `server/src/accounting/payment-methods.ts` — mada is a **payment method**, and staff type the amount and the slip reference. |
| **Exact source call site** | **None.** No terminal integration exists. |
| **Port / adapter** | **None.** |
| **Current state** | **Manual.** No screen claims a card was approved. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | A terminal integration would be an acquirer's semi-integrated POS; it would fall under SAMA rules needing their own agreement. |
| **KSA authorization evidence needed** | Which acquirer, and does its integration fall under SAMA rules that need their own agreement? |
| **Data residency / PDPL** | A terminal is the acquirer's; the slip reference is the tenant's own record. |
| **Owner action** | Decide: is a terminal integration wanted for MVP, or is typing the slip reference enough? |
| **MVP truly needs it?** | **No.** Typing the slip is enough for MVP and is honest. |

### B14 — Fuel-card provider feed — MVP-X2

| Field | Evidence |
|---|---|
| **User flow / screens** | `server/src/routes/fuel-logs.ts`, `POST /fuel-logs/import` — takes a pasted or uploaded file. |
| **Exact source call site** | **None.** |
| **Port / adapter** | **None.** |
| **Current state** | **File import.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | Which fuel-card issuers do fleet customers use, and do any offer a transaction feed? |
| **Data residency / PDPL** | A transaction feed links a card to a vehicle; both are personal data in the fleet context. |
| **Owner action** | Ask the issuers; and settle how a card transaction maps to a vehicle — by plate, by card number, or by a mapping table — and **which permission gates an import** (the screen treats it as an admin act, while the matrix module is vehicles). |
| **MVP truly needs it?** | **No.** |

### B15 — 3D part-model provider — MVP-X5

| Field | Evidence |
|---|---|
| **User flow / screens** | `app/src/screens/parts/Interactive3DParts.tsx` — lists the shop's own parts; no model source exists. |
| **Exact source call site** | **None.** |
| **Port / adapter** | **None.** |
| **Current state** | **Nothing.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | None asserted. |
| **Data residency / PDPL** | None today. |
| **Owner action** | Which provider supplies 3D models, and is it part of the TecDoc subscription or separate? Should `F-064` be hidden until a model source exists? |
| **MVP truly needs it?** | **No.** |

### B16 — OEM repair-information service — MVP-X6

| Field | Evidence |
|---|---|
| **User flow / screens** | `app/src/screens/workshop/TechnicianKB.tsx` — reads the tenant's own `kbProcedures` collection. |
| **Exact source call site** | **None.** |
| **Port / adapter** | **None.** |
| **Current state** | **The tenant's own knowledge base.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | None asserted. OEM programmes are commercial subscriptions, often per-seat and per-hour. |
| **Data residency / PDPL** | Vehicle procedures are not personal data; a VIN-linked lookup would be. |
| **Owner action** | Decide whether OEM repair information is wanted and from which programmes — and, until then, **who authors procedures** (the `technicians` module grants c and e to owner, manager and HR). |
| **MVP truly needs it?** | **No.** |

### B17 — Identity verification (Nafath / Yakeen / Absher-style) — G-01

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /erasure-requests/:id/verify-identity-official` (`server/src/routes/erasure-requests.ts:508`, gated `requirePermission(principal, MODULE, 'e')` at `:511`); `GET /erasure-requests/:id` reports the official verifier as unavailable so the button stays disabled with a reason. |
| **Exact source call site** | **None.** `server/src/gov/ports/identity-verifier.ts` — `identityVerifierFor('gov_api')` raises `GovAccessNotConfigured` (`routes/erasure-requests.ts:540`). The asynchronous half stops at `asyncIdentityVerifierFor` in `server/src/gov/identity-callbacks.ts` — **no adapter implements it, and it will not fall back to `manual`**. |
| **Port / adapter** | `IdentityVerifier` + `AsyncIdentityVerifier` — our own interfaces. The registry registers **only the `manual` id**; `gov_api` is reserved and absent (`server/src/gov/adapters/registry.ts`). |
| **Current state** | **Port and manual adapter built; official access not granted.** The official route answers 503. |
| **Credentials (names only)** | **None exist** — no provider has been named in code, so no key is declared. |
| **Webhook & security** | The async half exists for a provider that calls back; its callback authenticity mechanism is undefined until a provider is chosen. |
| **KSA authorization evidence needed** | **This is the authority.** Nafath is a licensed relying-party service; Yakeen is Elm reselling MOI/Absher data commercially. The evidence is a licence and a commercial agreement, with a **consent model** — the highest-value and longest-lead item in the catalogue, and the one the catalogue says to start in parallel with the easy wins. |
| **Data residency / PDPL** | National identity data. Consent is mandatory, and the erasure-verification use case means the data is the highest-sensitivity personal data in the product. |
| **Owner action** | Start the commercial conversation with Elm. **Do not build an adapter until there is a contract** — the port is ready and the refusal is honest. |
| **MVP truly needs it?** | **No** — and the design already guarantees it: manual verification is the documented path and the official button is disabled with a reason. |

### B18 — Vehicle and driver document sources (Mojaz and the rest) — G-03, G-12

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /vehicle-driver-documents/:id/verify-official` (`server/src/routes/document-verification.ts:482`); the vehicle profile's verification panel (`app/src/screens/registry/DocumentVerificationPanel.tsx`). |
| **Exact source call site** | **None.** `documentVerifierFor('gov_api')` raises `GovAccessNotConfigured` (`routes/document-verification.ts:426`, refusal at `:133`). |
| **Port / adapter** | `DocumentVerifier` — our own interface; the registry registers **only `manual`**; `gov_api` is reserved and absent. |
| **Current state** | **Port and manual adapter built; official access not applied for.** The expiry engine counts down hand-recorded dates and asks no authority about authenticity. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | Mojaz (periodic inspection), plus whichever authority issues registration and insurance documents. Same shape as B17: access must be applied for. |
| **Data residency / PDPL** | Vehicle documents carry registration and insurance data; `reference_number` is sealed at rest and opened at the port boundary, so **an adapter receives plaintext and must not log it**. |
| **Owner action** | Apply for access; keep the manual path usable meanwhile. |
| **MVP truly needs it?** | **No.** |

### B19 — Commercial registry / licence check, and the sector licence — G-05, G-08

| Field | Evidence |
|---|---|
| **User flow / screens** | `POST /platform/registrations/:id/registry-check` (`server/src/routes/registration.ts:783`); the manual approval screen (`app/src/screens/admin/Organizations.tsx`). |
| **Exact source call site** | **None.** `commercialRegistryVerifierFor('gov_api')` (`routes/registration.ts:800`) raises. |
| **Port / adapter** | `CommercialRegistryVerifier` — our own interface; the registry and the explicit refusal exist; **no adapter**. |
| **Current state** | **Port built, no access.** The Control Room review line `vat` reads "Format valid · Format check only" and the `address` line reads "As declared". |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | The commercial registry (G-05) and, separately, **the sector/municipal activity licence (G-08) — whose authority is not yet identified**, national vs per-municipality unknown. |
| **Data residency / PDPL** | Company data, not personal data, unless a signatory's identity is returned. |
| **Owner action** | Identify the authority for the activity licence; apply for both. **Wathq** (the catalogue's commercial-registry verification service) is a commercial intermediary whose own licence status is not recorded anywhere in this repository and was not verified by this audit — EXT-006 still records it as not started. |
| **MVP truly needs it?** | **No.** The manual approval screen exists and is honest about what it checks. |

### B20 — Labour systems (Qiwa, GOSI, Mudad, Muqeem-type) — G-04

| Field | Evidence |
|---|---|
| **User flow / screens** | Payroll preparation (`app/src/screens/hr/PayrollManagement.tsx`), commissions to payroll, recruiting hires, leave. |
| **Exact source call site** | **None.** No port file exists; the row is marked PLANNED. |
| **Port / adapter** | `LabourSystemExport` — **PLANNED, not written.** |
| **Current state** | **Not started.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | GOSI for social insurance, and the labour authorities for payroll and WPS. **The catalogue's warning applies hardest here: most Saudi government platforms have no public API.** Where there is none, the right design is a manual field with an expiry and a local business rule, **not a sync**. |
| **Data residency / PDPL** | Employee identity, salary and attendance — some of the most sensitive personal data in the product, and the subject of the attendance-location questions in `docs/gov-access/pdpl-attendance-location.md`. |
| **Owner action** | Establish whether an API exists at all before planning a port. Do not let a catalogue entry become an architectural commitment. |
| **MVP truly needs it?** | **No.** The payroll screens work from the tenant's own records. |

### B21 — Najm, Taqdeer and Moroor (insurance claims) — G-09, G-10, G-11

| Field | Evidence |
|---|---|
| **User flow / screens** | The insurance claim workspace (`app/src/screens/insurance/CaseBrowse.tsx`), repair authorization (`app/src/screens/insurance/RepairAuthorization.tsx`), new claim (`app/src/screens/insurance/ClaimSubmit.tsx`); `server/src/routes/insurance-incidents.ts:398,405` is where the claim states what it is waiting for. |
| **Exact source call site** | **None.** |
| **Port / adapter** | `AccidentReportSource` and `DamageEstimateSource` — **NOT WRITTEN, blocked on G-01**. Moroor's port question is open (it may be absorbed into G-01 if brokered). |
| **Current state** | **Blocked.** The claim's `report_reference` is **typed from the printed report and shape-checked only**. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | Najm, Taqdeer and Moroor. **Prerequisite: be an approved network workshop first — the integration is a consequence of the relationship, not a substitute for it.** |
| **Data residency / PDPL** | Claim data carries the customer, the vehicle and the incident. |
| **Owner action** | Pursue the insurer relationship, not the API. |
| **MVP truly needs it?** | **No.** But it is the dependency that changes the revenue mix, so it is worth starting the relationship early even though it is not on the critical path. |

### B22 — PDPL / SDAIA obligations — G-07

| Field | Evidence |
|---|---|
| **User flow / screens** | The retention engine (`server/src/retention/ports/eraser.ts`), data-subject erasure and access/correction requests (`server/src/routes/pdpl.ts`), the consent register, the public Privacy Policy (`app/src/screens/public/PrivacyPolicy.tsx`). |
| **Exact source call site** | **None — and that is the point.** These are legal deadlines, not APIs. No authority is asked whether a record may be erased; the question is answered by counsel and recorded as a confirmation on the policy row (`retention_policies.counsel_confirmed_at`), which the engine requires before it acts. |
| **Port / adapter** | `DataClassEraser` + the `DATA_CLASSES` taxonomy (`packages/contract/src/entities/retention.ts`). |
| **Current state** | **Built; counsel to confirm.** |
| **Credentials (names only)** | **None.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | **Not an API question.** Counsel's opinion, and the SDAIA framework. |
| **Data residency / PDPL** | This row **is** the PDPL row. Two things stay Open and must not be published as claims: the **data-residency region** and **encryption at rest** (`VERIFIED_CLAIMS.md` §7). The public privacy page therefore asserts neither. Every third-party processor in §2 and §3 — the messaging provider, the mail relay, the storage bucket, the model provider, the push platforms, a future maps provider — is a sub-processor that must be listed here. |
| **Owner action** | Counsel to confirm the retention policies; the owner to close the residency and encryption-at-rest claims **once the bucket region and the relay are chosen**. |
| **MVP truly needs it?** | **Yes as an obligation, not as an API.** It is the row that makes the other rows' procurement decisions binding. |

### B23 — Vehicle telematics, plate recognition, drone inspection, service history, vision — G-22

| Field | Evidence |
|---|---|
| **User flow / screens** | `F-025` Vehicle Tracking, `F-029` Fleet Tracking, `F-034` Telematics Integration, `F-036` License Plate Recognition, `F-211` Blockchain Service History, `F-046` Computer Vision QC, `F-207` Drone Inspection. Each keeps its registry blocker (`EXTERNAL_DEPENDENCY: …`) and renders the shared honest state. |
| **Exact source call site** | **None.** |
| **Port / adapter** | **None.** Each would need its own port; none of the existing ports fits any of them. |
| **Current state** | **Port not started; access not applied for.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | A plate overlaps G-03/G-11 (traffic-authority data); a drone overlaps a flight authority. Both are government questions, and neither is answered. |
| **Data residency / PDPL** | A vehicle's position and a captured plate image are personal data; the floor's retention questions are in `docs/gov-access/workshop-floor-pdpl.md`. |
| **Owner action** | Decide which of the seven, if any, is worth contracting. |
| **MVP truly needs it?** | **No.** Their honest blocked state is already correct. |

### B24 — Inbound messaging and telephony — G-18, G-17

| Field | Evidence |
|---|---|
| **User flow / screens** | The workshop-flow `Inbox`; the call centre (`app/src/screens/call-center/CallCenter.tsx`). |
| **Exact source call site** | **None.** `server/src/integrations/messaging.ts` is **outbound only** — it has no inbound or webhook path at all; a result there is an acceptance, never a received message. `call_logs` are **hand-entered** after the fact. |
| **Port / adapter** | `MessagingTransport` exists for sending; **receiving has no port**. No telephony port exists. |
| **Current state** | **Not started.** The screens cannot be honestly built beyond the hand-entered case, and they were not. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | A future inbound path needs a verified webhook — and the same signed-callback question as A2. |
| **KSA authorization evidence needed** | A two-way messaging provider and a CTI provider; neither is named in code. |
| **Data residency / PDPL** | Inbound messages carry customer content of any kind. |
| **Owner action** | Decide whether two-way WhatsApp is wanted, and how the tenant's phone numbers are handled. |
| **MVP truly needs it?** | **No.** |

### B25 — National address verification and VAT registration lookup — G-20, G-19

| Field | Evidence |
|---|---|
| **User flow / screens** | The Control Room sign-up review (`app/src/screens/control-room/CRReview.tsx` — the `address` line reads "As declared", the `vat` line reads "Format valid · Format check only"). |
| **Exact source call site** | **None.** Our code stops at the format check and the declared value. |
| **Port / adapter** | **None.** Both are PLANNED; G-19 would be a lookup method beside `CommercialRegistryVerifier` rather than a new port family. |
| **Current state** | **Not started; need unconfirmed.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | The national address register and ZATCA's register of VAT-registered taxpayers. Neither is confirmed to have a third-party-accessible interface. |
| **Data residency / PDPL** | A declared address is personal data; the registry and the VAT register are authorities. |
| **Owner action** | Ask whether either is accessible at all. |
| **MVP truly needs it?** | **No.** |

### B26 — Calibration and Ministry of Commerce recalls — G-14, G-15

| Field | Evidence |
|---|---|
| **User flow / screens** | Tools (`app/src/screens/admin/Tools.tsx`, `GET /workshop-tools/summary`) count calibration overdue; part-warranty claims (`server/src/routes/part-warranties.ts`). |
| **Exact source call site** | **None.** The tools register stores the date a human read off a certificate; a part claim records what the garage types, with no legal rule applied. |
| **Port / adapter** | `CalibrationVerifier` — **PLANNED**. A recall feed would be a **new port**, unnamed. |
| **Current state** | **Not started.** |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | SASO or an accredited calibration laboratory; the Ministry of Commerce for the recall portal and the consumer-protection minimum warranty on replaced parts and labour. |
| **Data residency / PDPL** | A certificate is about a tool, not a person. |
| **Owner action** | For the warranty: what is the **legal minimum** on parts and labour? That is a legal fact, and the product currently applies whatever the garage types — a genuine compliance exposure, independent of any API. |
| **MVP truly needs it?** | **No** for the APIs. **The warranty-length rule is a different kind of problem** and deserves an owner's answer even with no integration. |

### B27 — Buy-now-pay-later (Tabby / Tamara) — catalogue §11

| Field | Evidence |
|---|---|
| **User flow / screens** | **None.** The catalogue's recommendation is to build it into the estimate-approval screen, next to the estimate total, in Arabic, with the monthly figure shown. |
| **Exact source call site** | **None.** No port, no adapter, no key. |
| **Port / adapter** | **None.** |
| **Current state** | **Not built.** The catalogue is explicit that BNPL is deferred. |
| **Credentials (names only)** | **None exist.** |
| **Webhook & security** | None. |
| **KSA authorization evidence needed** | A licensed BNPL provider in the KSA. Not verified by this audit. |
| **Data residency / PDPL** | A credit decision involves the customer's financials — the highest-sensitivity consumer data in the catalogue. |
| **Owner action** | Decide the provider and the regulatory basis. |
| **MVP truly needs it?** | **No — but it is the catalogue's best value-per-engineering-hour.** The honest tension is real: it is high value and *not* an MVP dependency. Keep it in the plan, out of the critical path. |

---

## 4. Cross-cutting findings

1. **The register and its companion doc had drifted apart.** `docs/gov-access/mvp-canvas-dependencies.md` opened by stating that "Register rows G-23 to G-25 and MVP-X1 to MVP-X9" lived in the register "section 'MVP design canvas (296 screens)'". **No such section and no such rows existed.** Twelve dependencies had an open-questions document but no register row, so the register — "the single list of what to apply for" — did not list them. Fixed by this audit: the rows are now in the register. **Restoration note, 2026-11-20:** these rows were then lost again — the canvas section committed on 2026-11-16 had been dropped from later versions of the register, and the G-27..G-33 rows this audit wrote had never landed in any commit. A 2026-11-20 pass re-verified this document's call sites against the tree and restored all of them: G-23..G-25 and G-27..G-33 are in the main table, and the "MVP design canvas (296 screens)" section carries MVP-X1..X9 with the numbering this document and the canvas doc use.

2. **The register contains three duplicate rows.** G-16, G-17 and G-18 each appear **twice**, the second copies carrying later design-port notes, and G-16 appears a **third** time as the Moyasar row. A reader looking for "the online payment dependency" finds three rows. The duplicates were left in place (merging them is a content decision, not a mechanical one) but are now flagged in the register itself (the flag was re-added on 2026-11-20 with the restored rows).

3. **The OSM tile configuration does not meet the OSMF tile policy** — the single verified policy failure in this audit. Full evidence in §2/B6 and `docs/gov-access/maps-geocoding-routing.md` §1. The fix is a privacy-versus-compliance decision for the owner and counsel, not a code change I should make unilaterally.

4. **The live card gateway has no caller.** `server/src/routes/payments.ts` implements checkout, confirm, card-refund and the webhook, and `server/tests/payments-gateway.test.ts` exercises them against a local mock — but **no app screen calls the gateway**. The customer-facing online-payment path is a *different*, unbuilt interface (`OnlinePaymentProvider`, B2). So the MVP has two interfaces for one job, and neither has a screen.

5. **Several declared credential names are read by no live transport**: `PAYMENT_TOKENISER_URL`/`_KEY`, `VISION_QC_MODEL_URL`/`_TOKEN`, `TECDOC_API_KEY`/`TECDOC_PROVIDER_ID`. They are declared on purpose — "the adapter that does not exist yet adds what it needs" — but a reader could mistake declaration for readiness. The Integration Center's `hasAdapter` flag is the honest signal.

6. **One boundary is the strongest in the codebase**: the OBD bridge. A reply that does not clearly say what the device read is refused rather than recorded, because an empty `dtcs` array would mean "the car is clear" — a claim about a car that was never read. That is the pattern every other adapter should copy.

---

## 5. Prioritized integration plan

Priority is **MVP value against procurement lead time**, not effort. The catalogue's own
warning is the rule behind this table: most Saudi government platforms have no public
API, and where there is none the right design is a manual field with an expiry and a
local business rule, not a sync.

| # | Dependency | Priority | Why | Owner action | Code action |
|---|---|---|---|---|---|
| 1 | **SMS/OTP (A2)** | **P0 — MVP blocker** | OTP is on sign-in, self-registration and estimate approval. Without it those flows cannot complete in production. | Open the account; obtain the **CST sender-name approval**; set four keys; one Arabic + one English test send. | None — the adapter, refusal, rate limit and webhook are built and tested. |
| 2 | **Transactional email (A4)** | **P0 — MVP blocker** | Staff invitation and password reset are on MVP paths. | Pick the relay and sending domain; run the SPF/DKIM/DMARC pre-flight; record delivery **and** refusal evidence. | None. |
| 3 | **ZATCA (A11)** | **P0 — legal** | Permission to operate for a VAT-registered workshop. | Onboard each pilot org; decide the tax mode per org; run and record a live compliance run. | None. Keep the mode off until decided. |
| 4 | **Card acquiring (A1)** | **P1 — strongly wanted, not blocking** | Better payment experience; **the counter path completes a sale with no gateway**. | Merchant onboarding; live activation; webhook URL + secret; confirm the signing scheme; run a live payment and refund. | Add the app screen that calls checkout — **the gap is the missing caller, not the backend.** |
| 5 | **Map tiles (B6)** | **P1 — launch blocker for the one map we ship** | The OSMF policy is not met by the current `Referrer-Policy: no-referrer`. | Decide commercial tiles vs self-hosted; settle the Referrer-Policy question with counsel. | Once decided: one constant + one header change. |
| 6 | **Storage (A5)** | **P1 — production hardening** | The local driver works; object storage is durability, encryption and scale. | Create the bucket with public access blocked; scoped credentials; migrate the existing files; set `STORAGE_DRIVER=s3`. | None. Separately: decide the **documents erasure gap** (a PDPL answer, not a convenience). |
| 7 | **SSO (A9) / social (A10)** | **P1 — pilot procurement** | SSO is a tenant requirement; social sign-in is not in scope. | Ask pilot tenants which IdPs they bring; register a confidential client each; invite users first. | Add the enterprise sign-in button **once an IdP is named.** |
| 8 | **Push (A8)** | **P2 — accelerator** | Approval latency drives bay idle time — but approval already completes over SMS/WhatsApp/email. | Apple Developer account (the **D-U-N-S number takes time — start now**); Firebase project; store the keys. | None. |
| 9 | **OBD bridge (A6)** | **P2 — bay-level** | Adapter, routes and refusals are complete and honest. | Deploy the bridge on the bay network; set the two keys; re-scan one device with known codes. | None. |
| 10 | **Bank feed (B1)** | **P2** | Reconciliation works by CSV import today. | Ask which banks tenants use; take a legal position on the mandate. | None until a provider is contracted. |
| 11 | **Accounting/ERP (B8)** | **P2** | Removes the top adoption objection. | Ask which ledger tenants use; **answer the double-filing question**; contract. | None until a target is named. |
| 12 | **Maps/geocoding (B7)** | **P3 — explicitly not MVP** | No MVP flow needs it; the local optimizer orders stops without a network. | Record the decision not to build it. | **Do not add a maps key to `.env.example`.** |
| 13 | **TecDoc (B4), vision QC (B5), VIN provider (B9), BNPL (B27), telematics and the seven external screens (B23)** | **P3** | High potential value, long or uncertain lead times. | Elm/Yakeen (B17) and the insurer relationship (B21) start **in parallel** with 1–8; they take months and neither starts itself. | Keep the honest blocked states. |
| 14 | **Government authorities (B17–B21, B25, B26)** | **P3 — except the legal ones** | Ports and honest refusals exist. The one thing worth an early answer is the **minimum warranty on parts and labour (B26)** — a legal fact, independent of any API. | Apply for access; keep manual paths usable. | None. |

**The rule this table encodes:** an optional integration must not become an MVP blocker.
A1, A7, A8, A9, A10, A6, B1, B2, B4, B7 and B8 are all **optional**, and the code is
already built to refuse honestly without them. The MVP's three journeys must be able to
complete with **only** P0 (A2, A4) plus, where the workshop is VAT-registered, A11.

---

## 6. External actions code cannot complete

These are the actions that no amount of code removes. Each names **who** must do it and
**what evidence** closes it. None of them was performed, simulated or claimed by this
audit.

### 6.1 Commercial accounts and credentials (owner or procurement)

| # | Action | Closes |
|---|---|---|
| 1 | Open the messaging account; create the SMS application; **register the sender name with the CST** and record the approval reference | A2 |
| 2 | Onboard the WhatsApp Business number; obtain **both template approvals in Arabic and English**; record the approved names | A3 |
| 3 | Choose the SMTP relay and the sending domain; publish SPF/DKIM/DMARC; run `tools/email/sending-domain-check.mjs`; record delivery **and** refusal evidence | A4 |
| 4 | Complete Moyasar merchant onboarding and live activation; obtain the keys; **confirm the webhook signing scheme with Moyasar** rather than assuming HMAC | A1 |
| 5 | Create the object-storage bucket (private, public access blocked, versioning, default encryption) and scoped credentials; migrate the existing local files | A5 |
| 6 | Register the Apple Developer account — **the D-U-N-S number is tied to the CR and takes time** — and the Firebase project; create and store the keys | A8 |
| 7 | Obtain the `ANTHROPIC_API_KEY`; **finish the cross-border transfer basis**; set `AI_SUB_PROCESSOR`/`AI_SUB_PROCESSOR_REGION` to what is actually true | A7 |
| 8 | Register a confidential OIDC client with each pilot tenant's IdP; add the callback to `SSO_REDIRECT_URIS` | A9 |

### 6.2 Authority access and licences (owner / legal)

| # | Action | Closes |
|---|---|---|
| 9 | **Start the Elm Yakeen commercial conversation** — the highest product value and the longest lead time in the catalogue; it takes months and does not start itself | B17 |
| 10 | Apply for the Fatoora onboarding and run a live compliance and clearance run per pilot organisation | A11 |
| 11 | Apply for the commercial registry (G-05) and **identify the authority for the sector/municipal activity licence (G-08)** | B19 |
| 12 | Apply for the traffic / inspection document authorities (Mojaz and the rest) | B18 |
| 13 | Establish whether GOSI, Qiwa and the labour authorities have **any** API before any port is planned | B20 |
| 14 | Obtain the **SAMA** position for the online payment provider and the acquirer; take a legal position on the bank-feed mandate | B2, B1 |
| 15 | Apply for the telematics, plate-recognition and insurer-network access | B23, B21 |

### 6.3 Decisions only the owner or counsel can make

| # | Decision | Consequence if left open |
|---|---|---|
| 16 | **Referrer-Policy vs OSMF tile policy** (B6) | The one map the MVP ships is non-compliant as configured; a launch-blocker for that surface |
| 17 | **Commercial tile provider or self-hosted tiles** (B6) | Donation-funded public tiles carry no SLA and may be withdrawn from a paying service |
| 18 | **Data-residency region for storage** (A5, B22) | The privacy policy cannot state a residency region; `VERIFIED_CLAIMS.md` §7 stays Open |
| 19 | **Encryption at rest for documents, and byte-level erasure** (A5) | A document carrying personal data is not covered by any `DATA_CLASSES` retention policy |
| 20 | **Cross-border transfer basis for the model provider and the push platforms** (A7, A8, G-07) | Personal data leaves the KSA with no recorded basis |
| 21 | **Minimum warranty on replaced parts and labour** (B26) | The product applies whatever the garage types — a compliance exposure with no API involved |
| 22 | **Which accounting system tenants use, and the double-filing answer** (B8) | A push could report the same sale twice |
| 23 | **Whether social sign-in is in MVP scope, and what it creates** (A10) | An account-creation policy for customer accounts, decided by omission |
| 24 | **Whether a maps/geocoding provider is wanted at all** (B7) | A cost and residency exposure nobody has agreed to |
| 25 | **Sign-off on the retention policies** (B22, G-07) | The erasure engine requires counsel's confirmation before it acts |

### 6.4 Evidence that only a live run can produce

No code can produce these, and this audit produced none of them. Each is a run, a
receipt and a screenshot in the deployment's evidence store.

- A live card payment **and** a live refund, reconciled across `gateway_payments`,
  `gateway_refunds`, the journal entries and the Moyasar dashboard.
- A live ZATCA clearance, and a live ZATCA **rejection** handled honestly.
- An Arabic and an English OTP delivered to a real phone, with the delivery report
  moving the row to `delivered`.
- A real inbox receiving one Arabic and one English email, plus a recorded relay
  refusal.
- A live OBD re-scan against a device with known codes, and the audit trail showing
  what the tool read.

---

## 7. What was tested, and what was not

### Tested locally (no credentials, no network, no government endpoint)

The audit ran the repository's own suites against the local Postgres instance
(`localhost:55432`, the `salis-postgres` container), covering exactly the areas the
task named: safe local adapters, refusal paths, webhook verification, and permission
and tenant boundaries.

**What passed.**

| Run | Result |
|---|---|
| The 17 integration and government-boundary suites named below, run together | **Passed**, exit 0 |
| `packages/contract` — `npm run typecheck` then `npm test` | Typecheck exit 0; **30 files, 269 tests passed** |
| `app/` — `npm run typecheck` | Exit 0 |

**What is red, and why it is not this audit.**

| Run | Result | Cause |
|---|---|---|
| `app/` — `npm run gates` | **Failed**: `check-ux-ratchet` reports `sourceFilesOver1000Loc rose to 1 (baseline 0)` — `app/src/providers/SessionProvider.tsx` at 1026 lines | A **concurrent** change in the mobile-sign-in lane (that file, `app/src/screens/auth/Login.tsx`, `app/src/providers/phone-auth.ts` and `VerificationScreens.tsx` are modified in the working tree, +28/-1 on `SessionProvider.tsx`). This audit changed **no file under `app/`**. |
| `app/` — `npm test` | **6 files failed / 444 passed (450); 16 tests failed / 7305 passed (7321)** | Every failure is in the same concurrent lane: `tests/session-refresh.test.tsx`, `tests/session-account-switch.test.tsx`, `tests/login-live.test.tsx`, `tests/login-phone.test.tsx`, `tests/account-deletion.test.tsx`, and `tests/unit/i18n-coverage.test.ts` (the i18n coverage generator was edited in the same lane). None is in a file this audit touched. |
| `server/` — the **full** suite (`npm test`, ~4900 tests) | **Started and then stopped after ~30 minutes** — no clean result | The worktree is being edited by another agent while the suite runs, and several runs share one Postgres instance; `CONNECTION_CLOSED localhost:55432` appears in the log. A full-suite number in that environment is not a signal, so the run was stopped rather than reported as a number. Four files had failed mid-run: `deploy-migrate` and `backup-restore-drill` (the known **EXT-002** condition — `pg_dump` is present at `C:\Program Files\PostgreSQL\16\bin` but is not on `PATH` and `PG_BIN` was unset, so the drill cannot spawn it), and `document-verification` and `retention-coverage` (timeouts, the first at 256 s). The four were re-run in isolation with `PG_BIN` set — the attribution that matters — and the result is in the table below. |

**The server suite, attributed.** The four files that had failed mid-run were re-run
together, in isolation, with `PG_BIN` set to the directory holding `pg_dump.exe`:

| File | Isolated result | What it means |
|---|---|---|
| `tests/deploy-migrate.test.ts` | **Passed** | The mid-run failure was the known **EXT-002** condition: `pg_dump` exists at `C:\Program Files\PostgreSQL\16\bin` but is not on `PATH`, so the drill could not spawn it. Setting `PG_BIN` fixed it — the code was never at fault. |
| `tests/backup-restore-drill.test.ts` | **Passed** | Same cause, same fix. |
| `tests/document-verification.test.ts` | **Passed** | Its mid-run failures were **timeouts under contention** (256 s for a 10-test file), not a real defect. This is the suite that pins the `GovAccessNotConfigured` boundary, and it passes when the database is not shared with another suite. |
| `tests/retention-coverage.test.ts` | **1 failed / 6 passed** — and it **reproduces in isolation** | A genuine, pre-existing **30-second timeout** on `removes the name, phone and licence from every column of every table` (the sweep over every column of every table). Run alone: `1 failed | 6 passed (7)`, 64.86 s total. It is **not** contention. It is **not** caused by this audit, which changed no source file — but because it is a timeout rather than a failed assertion, **whether the erasure sweep actually completes correctly is unverified**. It is reported here, not fixed: fixing it means changing the retention engine's or the test's behaviour, which is outside an audit's scope and outside this task's scope. |

**The remaining red is real, and it is not this audit's.** One server test fails, and it
fails on its own.

**The honest summary.** This audit changed **no source file**: no `app/`, no
`server/src/`, no `packages/`. It added and edited documents, plus
`project-control/mvp/EXTERNAL_DEPENDENCIES.json`. The app failures and the gate failure are
the state of a shared worktree that another agent is changing at the same time; the
one server failure that reproduces in isolation is a pre-existing timeout. Both are
reported as observed rather than attributed to this work, and neither was fixed here.

The suites the task named are the ones below, and they were run together and passed.

| Suite | What it pins |
|---|---|
| `server/tests/payments-gateway.test.ts` | Moyasar hosted and token checkout; **webhook HMAC (missing, wrong, tampered)**; dedup; capture-once under racing confirms; forged-status re-read; GL postings; credit-note refunds; failed-refund retry; idempotent replay; unconfigured 503 |
| `server/tests/payment-acceptance-boundary.test.ts` | The operator acceptance scenarios behind `docs/gov-access/payment-acceptance.md` §4–§6 |
| `server/tests/messaging-email.test.ts` | Unifonic SMS/WhatsApp OTP and campaigns; the per-number limit and 429; **delivery-report HMAC**; SMTP reset/invite/receipt in both languages; unconfigured 503 |
| `server/tests/email-delivery-boundary.test.ts` | Reset, invite and approval links end to end; a 5xx bounce and a 4xx deferral recorded as `failed` rather than `sent`; the retry; the boot guards on `APP_PUBLIC_URL` |
| `server/tests/storage-s3.test.ts` | SigV4-signed puts; tenant prefix; **cross-tenant key refusal**; allow-list; presigned URLs; unconfigured 503 |
| `server/tests/document-storage-boundary.test.ts` | The document store's type-signature proof and its per-tenant key rules |
| `server/tests/mfa-sso.test.ts` | RFC 6238 vectors; TOTP enrol/confirm/verify/replay/recovery; software-authenticator passkeys; **OIDC with PKCE**, linking, cross-tenant and unverified-email refusal, nonce, redirect allow-list |
| `server/tests/sso-ssrf.test.ts` | The SSRF guard on a configured issuer |
| `server/tests/obd-live-bridge.test.ts` | The live bridge adapter against a local HTTP mock — **no test-only path in the adapter** — and each refusal rule |
| `server/tests/document-verification.test.ts`, `identity-verifier-port.test.ts`, `erasure-requests.test.ts`, `identity-callbacks.test.ts` | The `GovAccessNotConfigured` boundaries, the `gov_api` ids being **unavailable**, and the manual paths |
| `server/tests/integration-center.test.ts`, `integration-status-honesty.test.ts` | That each provider's reported state is the state the adapter decides, and that a test key is reported as a **sandbox**, not a live gateway |
| `server/tests/bank-reconciliation.test.ts`, `customer-work.test.ts`, `parts-catalog.test.ts`, `vin-decode.test.ts` | The CSV import, the refusal boundaries and the offline VIN decode |

### Not verified — and not claimed

- **No provider was contacted.** No government endpoint, no payment endpoint, no
  messaging endpoint, no SMTP relay, no storage bucket, no model provider, no push
  platform and no tile server was called. Every "live" statement above is a statement
  about **code**, not about a provider.
- **No credential exists in this repository for any provider**, so no provider's
  behaviour, quota, pricing, signing scheme or residency was observed.
- **No KSA authorization is claimed for any provider.** The rows name the *evidence
  the owner must obtain*; they do not assert that a provider holds a licence.
- **The OSMF tile policy reading is the one external document verified**, read directly
  from `https://operations.osmfoundation.org/policies/tiles/` on 2026-11-18. It was
  read as a policy statement, not as a legal opinion, and it is applied to the
  application's own configuration only.
- **The live-run evidence in §6.4 does not exist yet.** Nothing in this audit
  substitutes for it.

---

## 8. Post-audit changes (2026-11-20 – 2026-12-09)

The audit rows above describe the tree as it stood on 2026-11-18. The register
(`docs/gov-access/REGISTER.md`) is the living record; these are the changes that
landed after the audit and how they map onto the rows here. Each was verified in
code on 2026-12-09 by the session that restored the register rows.

| Change | Landed | How it maps onto this audit |
|---|---|---|
| **A second SMS adapter: Twilio** — `twilioClient` (`server/src/integrations/messaging.ts`, `MESSAGING_TRANSPORT=twilio`, keys `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `TWILIO_API_BASE`) on the same `MessagingTransport` boundary | 2026-11-29 | Supersedes A2's "Adapters: `mock` and `unifonic`" — there are now two live adapters (Unifonic, Twilio), both behind the same refusal, rate limit and webhook idiom. A2's go-live, KSA-evidence and PDPL questions apply unchanged to whichever provider is selected; the CST sender-name approval question is specific to Unifonic. |
| **G-35 — a live NHTSA vPIC VIN adapter** — `liveNhtsaVinService` (`server/src/integrations/vin-service.ts`, `VIN_SERVICE_TRANSPORT=unconfigured｜mock｜nhtsa`, base `NHTSA_VPIC_API_BASE`, key-less), wired into `POST /vin/decode` so the offline decode still answers when the service is off or unreachable; a reply that is not vPIC's shape or answers for a different VIN is a `ProviderFailure`, never a best-effort reading. Tests: `server/tests/vin-service.test.ts` | 2026-11-30 | Supersedes B9's "no call site". The cross-border question B9 raised (KSA VINs to a US federal API) is now the row's recorded **owner decision: the live adapter is kept** (2026-11-30, PR #345), off by default in every deployment. `docs/gov-access/vin-service.md` holds its open questions. |
| **G-34 — the app stores** (Google Play Console, App Store Connect) | 2026-11-22 | New row; no runtime port on purpose (nothing in the server talks to a store). The audit's A8 note that the Apple D-U-N-S number takes time is the operative action; the row adds signing identities, review and tracks. |
| **An SMSGate test stand-in on G-26, then removed** — `MESSAGING_TRANSPORT=smsgate` (self-hosted SMSGate → an Android SIM) added 2026-12-01 for testing, **taken back out on the owner's instruction 2026-12-07** | 2026-12-01 → 2026-12-07 | No trace remains in code. The G-26 row is again in its 2026-11-19 state: sends stop at Unifonic or Twilio, and an unconfigured transport refuses with 503. |
| **Register rows restored** — G-23..G-25, G-27..G-33 and the MVP-X1..X9 canvas section this audit references were lost from the register (the 2026-11-16 canvas section had been dropped and G-27..G-33 never landed); re-verified against the tree and restored 2026-11-20, with the G-16/17/18 duplicates flagged in the register | 2026-11-20 | Makes §4 findings 1 and 2 true in the tree, not just on paper. |

Nothing else in §2 or §3 changed state: no provider was configured, no
credential was added, and no government or payment endpoint was called by any
of the above. The register's own dated notes (2026-11-29 – 2026-12-08) carry
the lane-by-lane checks since.
