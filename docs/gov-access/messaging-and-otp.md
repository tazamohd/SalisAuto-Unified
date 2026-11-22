# Outbound SMS, WhatsApp and one-time codes — open questions

Register row: **G-26**. Written by the external-dependency audit, 2026-11-18.
Third-party commercial dependency whose sender registration is a regulated-authority
matter; inbound messaging is row **G-18** and is a different dependency.

## Status: adapter built, unconfigured, refusing with a named key list

### Where our code stops

| What | File:line | What it does |
|---|---|---|
| SMS send | `server/src/integrations/messaging.ts:310-312` | `POST {smsBase}/rest/SMS/messages`, form-encoded, via `callProvider('Unifonic', …)` |
| WhatsApp template send | `server/src/integrations/messaging.ts:325-334` | `POST {waBase}/v1/messages`, headers `PublicId` / `Secret` |
| One-time code | `server/src/integrations/messaging.ts:379-395` | SMS or WhatsApp template, chosen by `OTP_SMS_CHANNEL` |
| Refusal | `server/src/integrations/messaging.ts:114-115`, `:327`, `:426`, `:462` | `MessagingUnavailable` → 503 `external_dependency_unavailable`, naming the missing keys |
| Delivery-report webhook | `server/src/routes/messaging.ts:51` | HMAC-SHA256 over the raw body under `MESSAGING_WEBHOOK_SECRET`, header `x-unifonic-signature` |

The refusal names the exact keys that are missing. A live transport selected with a
credential missing **does not fall back to the mock**; it stays unconfigured and refuses
(`server/src/integrations/config.ts:339-355`). A WhatsApp send refuses on its own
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

### Settings banner consumer

The System Settings screen (`app/src/screens/settings/SystemSettings.tsx`) reads
`GET /diagnostics/integrations` and, while the `messaging` or `otp_sms` entry reports
`configured: false`, shows an Arabic-first warning banner naming what cannot go out
(estimate approval codes) and the env keys the deployment has to set. This consumer adds
no provider endpoint and no credential; the honest 503 behaviour is unchanged. A refused
status read omits the banner rather than inventing a state.

### Twilio trial adapter (`MESSAGING_TRANSPORT=twilio`) — temporary, SMS only

`server/src/integrations/messaging.ts` also carries a Twilio client
(`twilioClient`, `POST /2010-04-01/Accounts/{sid}/Messages.json`, Basic auth,
form-encoded `To`/`From`/`Body`) behind the same `SmsClient` boundary, selected by
`MESSAGING_TRANSPORT=twilio`. It exists so a deployment can deliver one-time codes
before the permanent provider (Unifonic or Taqnyat) is procured — it is a stand-in,
not a decision: the Unifonic adapter, its sender registration and its webhook remain
the target state (row G-26's KSA evidence below still applies to the permanent
provider).

Deliberate limits of the trial adapter, each honest in the surfaces:

- **SMS only.** The client reports no WhatsApp capability; `OTP_SMS_CHANNEL=whatsapp`
  falls back to plain SMS for codes, and a WhatsApp campaign refuses.
- **No delivery-report webhook.** Twilio's status callbacks are form-encoded and
  unsigned in the way Unifonic's are not, and the trial adapter does not consume
  them — its `message_deliveries` rows stop at `sent` and never reach `delivered`.
  The webhook boundary (`POST /webhooks/messaging/unifonic`) stays Unifonic-only.
- **Trial-account rules are the provider's, not ours.** A trial account sends only
  to numbers verified in Twilio's console, prefixes the trial disclaimer, and has no
  alphanumeric sender (`TWILIO_FROM` is the trial number). A trial refusal surfaces
  as the same 503 any provider refusal does.
- **Keys, by name only:** `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`
  (+ `TWILIO_API_BASE`, which defaults to Twilio's public API and exists so the
  contract tests can point the adapter at a local mock). The diagnostics surface
  and the System Settings banner name these when the transport is selected but the
  credentials are missing.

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
`MESSAGING_DEFAULT_LOCALE`, `OTP_TRANSPORT`.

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
