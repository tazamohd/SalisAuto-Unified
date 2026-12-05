# Outbound SMS, WhatsApp and one-time codes — open questions

Register row: **G-26**. Written by the external-dependency audit, 2026-11-18.
Third-party commercial dependency whose sender registration is a regulated-authority
matter; inbound messaging is row **G-18** and is a different dependency.

## Status: adapter built, unconfigured, refusing with a named key list

### Where our code stops

| What | File:line | What it does |
|---|---|---|
| SMS send | `server/src/integrations/messaging.ts:325` | `POST {smsBase}/rest/SMS/messages`, form-encoded, via `callProvider('Unifonic', …)` |
| WhatsApp template send | `server/src/integrations/messaging.ts:346` | `POST {waBase}/v1/messages`, headers `PublicId` / `Secret` |
| Twilio SMS send | `server/src/integrations/messaging.ts:400` | `POST {TWILIO_API_BASE}/2010-04-01/Accounts/{AccountSid}/Messages.json`, HTTP Basic auth (`MESSAGING_TRANSPORT=twilio`, SMS only) |
| One-time code | `server/src/integrations/messaging.ts:509-521` | SMS or WhatsApp template, chosen by `OTP_SMS_CHANNEL` |
| Refusal | `server/src/integrations/messaging.ts:119`, `:340`, `:512`, `:515` | `MessagingUnavailable` → 503 `external_dependency_unavailable`, naming the missing keys |
| Delivery-report webhook | `server/src/routes/messaging.ts:51` | HMAC-SHA256 over the raw body under `MESSAGING_WEBHOOK_SECRET`, header `x-unifonic-signature` |
| Interim test gateway — not a provider | `server/src/integrations/messaging.ts:441-450` | `smsgateClient`: `POST {SMSGATE_API_BASE}/api/3rdparty/v1/messages`, HTTP Basic auth, to the operator's own self-hosted SMSGate server (`MESSAGING_TRANSPORT=smsgate`; see "Interim test gateway" below) |

The refusal names the exact keys that are missing. A live transport selected with a
credential missing **does not fall back to the mock**; it stays unconfigured and refuses
(`server/src/integrations/config.ts:411-426`). A WhatsApp send refuses on its own
credentials while SMS keeps working — that is the documented behaviour, not an accident.

### Passwordless mobile sign-in consumer

The login screen's **Mobile number** tab (`app/src/screens/auth/Login.tsx`) now requests
an SMS code and exchanges a verified code for an ordinary session through
`server/src/auth/service.ts` (`requestOtp` and `loginWithOtp`). Saudi local numbers are
normalized to E.164 before both issuing and verification; a verified code is consumed
once and must match exactly one active user phone. Email sign-in is unchanged. This
consumer reuses the existing `MessagingTransport` / `OtpTransport` boundary and adds no
provider endpoint or credential. With no configured OTP delivery transport, the request
still returns the honest 503 above and the screen opens no session. Component and API
tests cover the flow; live SMS delivery remains unverified until the owner actions below
are completed.

### Webhook and security

- Signature: HMAC-SHA256 of the **raw** request body, hex digest, constant-time
  comparison, tolerant of a `sha256=` prefix
  (`server/src/integrations/http.ts:97-110`). An empty secret verifies nothing: a
  webhook with no secret configured refuses rather than accepting everyone.
- The endpoint moves only rows this API created, and a late `sent` never overwrites a
  `delivered`.
- Per-number rate limit: `MESSAGING_PER_NUMBER_PER_HOUR` (default 5) across OTP,
  campaigns **and email** — one budget, enforced under a per-number advisory lock. Only a
  SHA-256 of each number and a masked form are stored.
- No card data, no credentials in the message body; an OTP is a code and an expiry.

### Credentials, by name only

`MESSAGING_TRANSPORT`, `MESSAGING_PROVIDER_URL`, `MESSAGING_PROVIDER_TOKEN`,
`MESSAGING_SENDER_ID`, `MESSAGING_WEBHOOK_SECRET`, `WHATSAPP_PROVIDER_URL`,
`WHATSAPP_PUBLIC_ID`, `WHATSAPP_SECRET`, `WHATSAPP_OTP_TEMPLATE`,
`WHATSAPP_CAMPAIGN_TEMPLATE`, `OTP_SMS_CHANNEL`, `MESSAGING_PER_NUMBER_PER_HOUR`,
`MESSAGING_DEFAULT_LOCALE`, `OTP_TRANSPORT`. Twilio: `TWILIO_ACCOUNT_SID`,
`TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `TWILIO_API_BASE`. The interim test gateway:
`SMSGATE_API_BASE`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD`.

## KSA authorization evidence the owner must obtain and record

None of the following is asserted anywhere in this repository, and none of it was
verified by this audit. These are the owner's to obtain:

1. **The sender name's registration.** Our own documentation states the sender name
   must be a name approved by the **Communications, Space & Technology Commission**
   (`docs/17_API_INTEGRATION/PROVIDERS.md` §4.2). Unapproved senders are refused by
   the provider (`success: false`) and our API reports that as a 503. The evidence to
   hold is the approval reference for the exact sender string, per deployment.
2. **The messaging provider's own regulatory status.** Unifonic is described as
   Saudi-based in our own catalogue, which helps residency, but the repository records
   no licence and this audit did not verify one. Do not label it KSA-authorized on the
   strength of our own prose.
3. **WhatsApp Business account and template approvals.** Two templates, **in Arabic and
   in English**: an OTP template with one body variable and a campaign template with one
   body variable (`docs/17_API_INTEGRATION/PROVIDERS.md` §4.3). Keep the template
   approvals and the exact template names with the deployment, because
   `WHATSAPP_OTP_TEMPLATE` and `WHATSAPP_CAMPAIGN_TEMPLATE` must match them.
4. **Marketing consent.** Campaigns are subject to the recipient's consent under PDPL
   and CST rules. The API sends only to numbers the caller supplies and does not manage
   consent; the consent basis must exist upstream (row G-07, and
   `docs/gov-access/marketing-consent-pdpl.md`).
5. **Whether a signed delivery-report callback is available.** If the provider cannot
   sign callbacks, the requirement is a relay that signs. The endpoint must not be
   opened unsigned.

## Data residency and PDPL

Phone numbers and the names attached to them are personal data. A send puts them
outside our database, into the provider's. The owner must record the provider as a
sub-processor with its region — the pattern the repository already uses for the model
provider (`AI_SUB_PROCESSOR` / `AI_SUB_PROCESSOR_REGION`, `server/src/ai/config.ts:28-29`)
— and confirm the provider's retention for message bodies.

The message bodies themselves are ours to control: the product sends the code, the
campaign body the caller supplied, and the customer name. No vehicle or financial data
is sent today, and that should stay a deliberate rule rather than an accident.

## Interim test gateway while the provider application is processed (SMSGate, 2026-12-01)

**What it is.** `MESSAGING_TRANSPORT=smsgate` sends one-time codes and other
SMS through [SMSGate](https://github.com/android-sms-gateway/server), an
open-source gateway (server: Apache-2.0) that the operator hosts itself. Its
server hands each text to the SMSGate app on a team Android phone, and that
phone sends the text from its own SIM. It exists so the code flows can be
tested on real handsets before the provider account and the sender-name
approval above exist. Setup steps: `docs/17_API_INTEGRATION/PROVIDERS.md` §4.4.

**Where our code stops.** `smsgateClient`,
`server/src/integrations/messaging.ts:441-450` — `POST
{SMSGATE_API_BASE}/api/3rdparty/v1/messages`, HTTP Basic auth, JSON
`phoneNumbers` and `textMessage.text`, to the operator's own server. No
provider, authority or regulated endpoint is reached; the boundary is the
existing `MessagingTransport` / `OtpTransport` port, unchanged. The server
still generates, hashes and checks every code itself; the gateway only carries
the text.

**What it does not claim.** Nothing here is an approved sending route. Each
text is a person-to-person message from a private SIM: no sender name
registered with the CST stands behind it, there are no delivery reports, and
every status surface (`GET /diagnostics/integrations`, the Integration Center,
the refusal messages) calls it a test gateway. Live delivery through it is
unverified in this repository: the contract tests
(`server/tests/messaging-smsgate.test.ts`) fake the gateway at the fetch
boundary, and this task deployed and contacted none.

### Open questions for the owner

1. **Where it may run.** Is it acceptable on staging with staff phone numbers
   only, and who owns the phone and its SIM? It must not be used for customers:
   a customer's number, and an unsent-code experience, would sit behind one
   handset.
2. **The gateway's own retention.** SMSGate's server stores each message, with
   its recipient numbers, in its MySQL/MariaDB database. Its README lists a
   worker task that hashes processed messages (every 168 hours by default) and
   one that deletes messages older than 720 hours; its config also has
   `messages.hashing_interval_seconds` (60), described as "real-time message
   hashing". How long a text stays readable there, and who may read that
   database, was not determined by this task.
3. **The push relay.** In private mode the wake-up notification to the phone
   passes through the project's public server (`api.sms-gate.app`); the message
   itself is fetched from the operator's server. Is that acceptable for the
   test numbers in use — or should the phone reach the server on the team's
   own network through the project's local-server mode, and does that avoid
   the relay? Not verified here.
4. **The app.** The Android app's own licence and source status were not
   verified by this task; only the server's (Apache-2.0) was.
5. **Switching off.** `MESSAGING_TRANSPORT=unifonic` replaces it with no other
   change the day the account and the sender name are approved (owner actions
   below). Until then this row's live-delivery status stays *unverified*.

## Owner actions, in order

1. Open the provider account; create the SMS application; obtain the sender-name
   approval and record its reference.
2. For WhatsApp: onboard the Business number and obtain both template approvals in
   both languages; record the approved template names.
3. Configure the delivery-report callback to the deployment's
   `/api/v1/webhooks/messaging/unifonic`, signed with `MESSAGING_WEBHOOK_SECRET`.
4. Set `MESSAGING_TRANSPORT=unifonic` and `OTP_TRANSPORT=live`; restart; read
   `GET /diagnostics/integrations` and confirm `messaging` and `otp_sms`.
5. Send one test OTP to a staff phone in Arabic and in English, and confirm the
   delivery report moves the row to `delivered`.
6. Record the sender approval and the template approvals in the deployment's evidence
   store, so the next audit does not have to ask.

## Does the MVP need it?

**Yes, for OTP and customer-facing messaging; and it is the single largest credential
blocker in the MVP.** OTP is on the sign-in path, on customer self-registration, and on
the estimate-approval path — three flows the journey manifest depends on. Without it
those flows cannot complete in production, and the honest state is a 503 that names the
missing keys.

Note the asymmetry worth stating plainly: SMS alone is enough to ship OTP, and
WhatsApp is optional on top of it. If the owner procures only one thing from this row,
it should be the SMS credentials and the sender-name approval — not the WhatsApp
business account.
