# Outbound SMS, WhatsApp and one-time codes — open questions

Register row: **G-26**. Written by the external-dependency audit, 2026-11-18.
Third-party commercial dependency whose sender registration is a regulated-authority
matter; inbound messaging is row **G-18** and is a different dependency.

## Status: adapter built, unconfigured, refusing with a named key list

### Where our code stops

| What | File:line | What it does |
|---|---|---|
| SMS send | `server/src/integrations/messaging.ts:319` | `POST {smsBase}/rest/SMS/messages`, form-encoded, via `callProvider('Unifonic', …)` |
| WhatsApp template send | `server/src/integrations/messaging.ts:340` | `POST {waBase}/v1/messages`, headers `PublicId` / `Secret` |
| Twilio SMS send | `server/src/integrations/messaging.ts:394` | `POST {TWILIO_API_BASE}/2010-04-01/Accounts/{AccountSid}/Messages.json`, HTTP Basic auth (`MESSAGING_TRANSPORT=twilio`, SMS only) |
| Msegat SMS send | `msegatClient` in `server/src/integrations/messaging.ts` | `POST {MSEGAT_API_BASE}/sendsms.php`, JSON body (`MESSAGING_TRANSPORT=msegat`, SMS only) |
| WhatsApp code send, Twilio | `twilioWhatsAppCodes` in `server/src/integrations/messaging.ts` | Same `Messages.json` call with `whatsapp:` addresses and an approved template (`WHATSAPP_CODES_TRANSPORT=twilio`, one-time codes only) |
| One-time code | `server/src/integrations/messaging.ts:455-467` | SMS or WhatsApp template, chosen by `OTP_SMS_CHANNEL` |
| Refusal | `server/src/integrations/messaging.ts:114`, `:334`, `:458`, `:461` | `MessagingUnavailable` → 503 `external_dependency_unavailable`, naming the missing keys |
| Delivery-report webhook | `server/src/routes/messaging.ts:51` | HMAC-SHA256 over the raw body under `MESSAGING_WEBHOOK_SECRET`, header `x-unifonic-signature` |

The refusal names the exact keys that are missing. A live transport selected with a
credential missing **does not fall back to the mock**; it stays unconfigured and refuses
(`server/src/integrations/config.ts:391-405`). A WhatsApp send refuses on its own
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

### Alternatives to a texted code (owner request 2026-12-05)

The OTP flows above are unchanged and always available. Three additions let a customer
receive fewer codes, and none of them sends one more than it saves:

- **Passkey.** A customer enrols one through the existing `/auth/biometric/enrol` (staff
  and customers share it) — a customer only with a fresh `customer_pin` code, so a stolen
  session cannot add its own authenticator — and signs in with `/auth/biometric/challenge` + `/verify`. A
  passkey also signs an estimate in the signed-in portal
  (`/estimates/:id/passkey-sign/options` → `/passkey-sign`), against a challenge bound to
  that estimate, its version and its total. Needs `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN`;
  unset, every passkey route answers 503 naming them.
- **PIN.** 4–6 digits, argon2id-hashed. Set at sign-up beside the code
  (`/public/customers/verify-otp` with `pin`), or later with a fresh code
  (`/auth/customer/pin/request-otp` → `PUT /auth/customer/pin`). Signs an estimate while
  signed in (`/estimates/:id/sign-with-pin`). Signs in **only on a device that has already
  answered a code** (`/auth/customer/pin/sign-in` needs the device token as well as the
  PIN). Five wrong tries lock it for fifteen minutes; the third lock revokes every device
  and the PIN needs setting again with a code. Trivial PINs (`1111`, `1234`) are refused.
- **Staff on the customer's behalf.** Owner, manager or advisor records the customer's
  consent with a written reason (`/estimates/:id/sign-on-behalf`), never on a draft, and
  never the same person who approves it. No message is sent.

The PIN-change code is one more consumer of the same transport, bound to its own purpose
(`customer_pin`), so it cannot sign an estimate or log anyone in. It also authorizes a
customer's passkey enrolment. The public approval link
stays OTP-only. The endpoint contract is `docs/gov-access/otp-alternatives-api.md`.

A staff member's own sign-in number is another consumer, under its own purpose
(`sign_in_number`) with the existing `verification` text. On the profile page the person
proves their password, the code goes to the new number, and `users.phone` is written only
when that code comes back (`/auth/sign-in-number/*`). With no SMS service the request is
refused before anything is written. An administrator cannot set a number for someone else.

Twilio (`MESSAGING_TRANSPORT=twilio`, `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` /
`TWILIO_FROM`, with `OTP_TRANSPORT=live`) needs no code change to carry these codes: it is
a deployment configuration step, and the owner actions below still apply to it.

### Msegat (owner's choice, 2026-12-26)

`MESSAGING_TRANSPORT=msegat` with `MSEGAT_USERNAME`, `MSEGAT_API_KEY` and
`MSEGAT_SENDER`. Written from Msegat's published guide
(<https://www.msegat.com/en/api/docs/>); no request has been made to a real account.
Go-live steps: `docs/17_API_INTEGRATION/PROVIDERS.md` §4.5. Open questions for the owner:

1. Is the sender name active on the account? Registration needs the attested letter.
2. Which fixed public IP address does the production API send from? Msegat refuses
   every send (`M0037`) until that address is registered, or the option is turned off.
3. Msegat's own regulatory status, its data region and how long it keeps message bodies
   are not recorded here and were not verified (the two sections below apply to it).
4. Is delivery status wanted? Msegat has no callback in its guide, only a status query;
   polling it is not built.

### WhatsApp codes through Twilio (2026-12-28)

`WHATSAPP_CODES_TRANSPORT=twilio` carries one-time codes over WhatsApp beside whichever
provider carries SMS. Written from Twilio's published guide; no request has been made to a
real account. Go-live steps: `docs/17_API_INTEGRATION/PROVIDERS.md` §4.6. Open questions
for the owner:

1. Is the Saudi sender registered on the Twilio account, and has Meta verified the business?
2. Are the Arabic and English code templates approved, with an expiry equal to
   `OTP_TTL_MINUTES`?
3. Twilio's and Meta's data regions and message retention are not recorded here and were
   not verified (the two sections below apply to them).
4. Is delivery status wanted? Twilio offers a status callback; receiving it is not built.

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
- Outside `APP_ENV=production` a live client sends only to `MESSAGING_TEST_RECIPIENTS`
  and refuses every other number before the provider is called; blank means none, and
  production refuses to boot with it set (`server/src/integrations/test-recipients.ts`).
  This covers SMS and WhatsApp sent by the API in `server/`. It does not cover email, or
  the separate Twilio Verify sender `python/app/verify_service.py`.
- No card data, no credentials in the message body; an OTP is a code and an expiry.

### Credentials, by name only

`MESSAGING_TRANSPORT`, `MESSAGING_PROVIDER_URL`, `MESSAGING_PROVIDER_TOKEN`,
`MESSAGING_SENDER_ID`, `MESSAGING_WEBHOOK_SECRET`, `WHATSAPP_PROVIDER_URL`,
`WHATSAPP_PUBLIC_ID`, `WHATSAPP_SECRET`, `WHATSAPP_OTP_TEMPLATE`,
`WHATSAPP_CAMPAIGN_TEMPLATE`, `OTP_SMS_CHANNEL`, `MESSAGING_PER_NUMBER_PER_HOUR`,
`MESSAGING_DEFAULT_LOCALE`, `OTP_TRANSPORT`, `MESSAGING_TEST_RECIPIENTS` (test
environments only). Twilio: `TWILIO_ACCOUNT_SID`,
`TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, `TWILIO_API_BASE`, and optionally
`TWILIO_VERIFY_SERVICE_SID` / `TWILIO_VERIFY_API_BASE` — with a Verify service set,
one-time codes go out through `POST {TWILIO_VERIFY_API_BASE}/v2/Services/{VA…}/Verifications`
as custom codes (the server still generates and checks them), and an accepted code is
reported back as `Status=approved`. Msegat: `MSEGAT_USERNAME`, `MSEGAT_API_KEY`,
`MSEGAT_SENDER`, and optionally `MSEGAT_API_BASE`. WhatsApp codes through Twilio:
`WHATSAPP_CODES_TRANSPORT`, `TWILIO_WHATSAPP_FROM`, `TWILIO_WHATSAPP_OTP_CONTENT_SID_AR`,
`TWILIO_WHATSAPP_OTP_CONTENT_SID_EN` (`docs/17_API_INTEGRATION/PROVIDERS.md` §4.6).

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
campaign body the caller supplied, and the customer name. Since December 2026 the
estimate-approval code also names the estimate's total and the workshop, so the customer
sees what the code agrees to, and the estimate-link text names the estimate's number. That
is the only financial data sent, and no vehicle data is; both should stay deliberate rules
rather than accidents.

## Owner actions, in order

1. Open the provider account; create the SMS application; obtain the sender-name
   approval and record its reference.
2. For WhatsApp: onboard the Business number and obtain both template approvals in
   both languages; record the approved template names.
3. Configure the delivery-report callback to the deployment's
   `/api/v1/webhooks/messaging/unifonic`, signed with `MESSAGING_WEBHOOK_SECRET`.
4. Set `MESSAGING_TRANSPORT=unifonic` (for Msegat, `msegat`; steps 2 and 3 do not apply to it) and `OTP_TRANSPORT=live`; restart; read
   `GET /diagnostics/integrations` and confirm `messaging` and `otp_sms`.
5. Send one test OTP to a staff phone, compare it with its registered template, and confirm the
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
