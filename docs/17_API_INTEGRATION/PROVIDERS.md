**Status:** NORMATIVE · **Owner:** Integration architect

# External providers

Every external dependency the API can call: what each one does, the environment keys that configure it, how its webhooks are verified, and the steps to take it live. The code is authoritative. This document names `server/src/integrations/config.ts`, `server/src/auth/config.ts` and the adapters beside them, and it names secrets **by key only**. No value belongs here.

`GET /api/v1/diagnostics/integrations` and `GET /api/v1/auth/providers` report the live state of each provider in a running deployment. Read them after every configuration change; they are the answer to "is this actually on?".

---

## 1. The rule every provider follows

| State | How it is selected | What a caller gets |
| --- | --- | --- |
| `unconfigured` (default) | nothing set | **503** `external_dependency_unavailable`, naming the missing keys. Nothing is sent, charged or stored. |
| `mock` | `…=mock` | Deterministic behaviour, every response flagged `mock: true`, no provider called. Development and tests only. |
| live | `…=moyasar` / `unifonic` / `smtp` / `s3` / `obd` (`OBD_TRANSPORT=live`), or the auth keys set | The real provider, reached **only with every credential present in the environment**. |

A live value with a credential missing does **not** fall back to the mock or to local disk. It stays unconfigured, and the 503 and the status endpoints name exactly the keys that are still missing. Credentials come from the environment only. There is no settings screen that stores a provider secret in the database, except for settings that belong to one organisation, sealed with `AUTH_ENCRYPTION_KEY`: OIDC client secrets (§6.3) and the Integration Center's per-workshop keys, and each workshop's Moyasar accounts (§3).

A provider that fails at runtime (timeout, refusal, bad credentials) also answers 503 with our request id. The provider's own error body goes to the server log, never to the client.

## 2. Summary

| Pack | Provider | Selector | Required keys (live) | Webhook |
| --- | --- | --- | --- | --- |
| V | Moyasar card payments | `PAYMENT_GATEWAY=moyasar` | Deployment: `PAYMENT_CALLBACK_URL`, `AUTH_ENCRYPTION_KEY`. Each workshop, in the Integration Center: `MOYASAR_SECRET_KEY`, `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET` | `POST /api/v1/webhooks/payments/moyasar/{organisation id}/{account id}` |
| W | Unifonic SMS | `MESSAGING_TRANSPORT=unifonic` | `MESSAGING_PROVIDER_URL`, `MESSAGING_PROVIDER_TOKEN`, `MESSAGING_SENDER_ID`, `MESSAGING_WEBHOOK_SECRET` | `POST /api/v1/webhooks/messaging/unifonic` |
| W | Unifonic WhatsApp (optional, on top of SMS) | as above | `WHATSAPP_PROVIDER_URL`, `WHATSAPP_PUBLIC_ID`, `WHATSAPP_SECRET` | same |
| W | Twilio SMS | `MESSAGING_TRANSPORT=twilio` | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | — |
| W | Twilio Verify (codes only) | `TWILIO_VERIFY_SERVICE_SID` set, on top of Twilio SMS | `TWILIO_VERIFY_SERVICE_SID` (`VA…`, custom codes enabled) | — |
| W | WhatsApp codes through Twilio (§4.6) | `WHATSAPP_CODES_TRANSPORT=twilio`, beside any SMS provider | `TWILIO_ACCOUNT_SID` with `TWILIO_AUTH_TOKEN` or the `TWILIO_API_KEY` pair, `TWILIO_WHATSAPP_FROM`, `TWILIO_WHATSAPP_OTP_CONTENT_SID_AR`, `TWILIO_WHATSAPP_OTP_CONTENT_SID_EN` | — |
| W | Msegat SMS (§4.5) | `MESSAGING_TRANSPORT=msegat` | `MSEGAT_USERNAME`, `MSEGAT_API_KEY`, `MSEGAT_SENDER` | — |
| W | SMSGate test gateway (self-hosted, open source; §4.4, testing only) | `MESSAGING_TRANSPORT=smsgate` | `SMSGATE_API_BASE`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD` | — |
| W | One-time codes | `OTP_TRANSPORT=live` | the messaging keys (phone) and/or the SMTP keys (email) | — |
| X | SMTP email | `EMAIL_TRANSPORT=smtp` | `SMTP_HOST`, `EMAIL_FROM`, `APP_PUBLIC_URL` (+ `SMTP_USER`/`SMTP_PASSWORD` if the relay authenticates) | — |
| X | S3-compatible storage | `STORAGE_DRIVER=s3` | `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (+ `S3_ENDPOINT` for non-AWS) | — |
| Y | TOTP 2FA | `AUTH_ENCRYPTION_KEY` set | `AUTH_ENCRYPTION_KEY` | — |
| Y | WebAuthn / passkeys | `WEBAUTHN_*` set | `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN` | — |
| Y | OIDC SSO | IdP configured | `SSO_REDIRECT_URIS`, plus either `SSO_ISSUER_URL`/`SSO_CLIENT_ID`/`SSO_CLIENT_SECRET`/`SSO_ORG_SLUG`, or `AUTH_ENCRYPTION_KEY` for per-organization IdPs | — |
| — | On-prem OBD bridge (§40, F-029; live adapter MVP-16 §5.1) | `OBD_TRANSPORT=live` | `OBD_BRIDGE_URL`, `OBD_BRIDGE_TOKEN` | — |
| — | VIN service, NHTSA vPIC (§9) | `VIN_SERVICE_TRANSPORT=nhtsa` | no credential — a public API; `NHTSA_VPIC_API_BASE` must be set | — |

**Deferred, not built:** BNPL (buy-now-pay-later) providers. Social sign-in (`/auth/social/:provider`) is also still unconfigured-only. The live OBD bridge adapter shipped (see §5.4).
**Deferred, not built:** a live OBD bridge (`OBD_TRANSPORT` has no live value; device commands keep refusing), a live TecDoc parts-catalogue adapter (`TECDOC_TRANSPORT` has no live value; lookups keep refusing — §8) and BNPL (buy-now-pay-later) providers. Social sign-in (`/auth/social/:provider`) is also still unconfigured-only.

---

## 3. V — Card payments (Moyasar)

Code: `server/src/integrations/payments.ts` (the adapter), `server/src/routes/payments.ts` (the HTTP routes for checkout, confirm, card refunds and the webhook), `server/src/modules/payments/payments.service.ts` (capture and refund rules) and `payments.repository.ts` (its queries). Payments and refunds are recorded by `settleInvoice` and `recordCreditNoteRefund` in `server/src/routes/invoices.ts`, the same functions the counter routes use; the route hands them to the service as the `PaymentsLedger` interface.

### 3.1 How it works

- **Gateway-neutral.** Routes talk to `PaymentGateway`. Moyasar is one implementation, and adding a gateway means one more adapter.
- **No card number reaches the API.** `POST /invoices/:id/checkout` supports two modes:
  - `mode: "hosted"` opens a Moyasar invoice and returns its payment page URL.
  - `mode: "token"` charges a token that the browser created with Moyasar.js and the **publishable** key. It returns the 3-D Secure URL.
- **Row first, then gateway.** A `gateway_payments` row (`initiated`) is written before Moyasar is called, so every webhook and callback has something to reconcile against.
- **A token charge is sent with a `given_id`.** One UUID per `gateway_payments` row, derived from the row's id, so sending the request again cannot make a second payment. A timeout, a dropped reply or a 5xx is sent once more with the same id; if that is not answered either, the row stays open for the webhook, and from ten minutes on the reconciliation job asks Moyasar for the payment under that id: found with our ids it is adopted, a 404 closes the attempt and frees the invoice. Details: `docs/gov-access/online-payment.md`. Tested against the local mock only.
- **Capture happens once and is re-verified.** The webhook and `POST /gateway-payments/:id/confirm` (called by the app when the browser returns to `PAYMENT_CALLBACK_URL`) both:
  1. re-read the payment from Moyasar with the secret key;
  2. check amount and currency;
  3. move the **locked** row `initiated → paid` once.

  Redelivered webhooks are recognised by event id (`webhook_events`).
- **Ledger.** A capture records the payment through the same function as a counter payment. It creates a `payments` row and a receipt, and posts `Dr cash 1000 / Cr receivables 1100`. Money the gateway took that the invoice cannot accept is marked `unapplied` and posted nowhere, so a person can refund it. This happens when the invoice was settled meanwhile or the amount does not match.
- **Refunds to the card.** Credit notes come from `routes/invoices.ts` (`POST /invoices/:id/credit-notes`, then `/credit-notes/:id/issue`; migration 0032). An issued note's refundable amount can be paid at the counter (`POST /credit-notes/:id/refund`) or back to the card with `POST /credit-notes/:id/card-refund` (`gatewayPaymentId`, optional `amountHalalas`; `Idempotency-Key` required):
  - the counter refund's own rules (remaining refundable, collected, the approval ceiling) are checked first, as a rolled-back dry run, together with what is left of the card payment;
  - a `gateway_refunds` row is written `processing` before Moyasar is called;
  - on success it becomes `refunded`, and the credit-note refund is recorded and posts `Dr Customer Refunds Payable 2300 · Cr cash 1000`, exactly as a counter refund;
  - if Moyasar refuses, the row becomes `failed`, nothing is posted, and the same key retries it. A replayed key never reaches Moyasar twice. A row stuck in `processing` is not retried automatically, because Moyasar may already have paid it.

### 3.2 Keys

A workshop has one or more Moyasar accounts of its own, and each branch is linked to one of them; money goes to the bank of the account its branch is linked to. No Moyasar key is read from the environment. A deployment that still has the old `MOYASAR_*` key variables set boots and ignores them.

| Deployment variable | What it is |
| --- | --- |
| `PAYMENT_GATEWAY` | `unconfigured` \| `mock` \| `moyasar` |
| `PAYMENT_CALLBACK_URL` | Where the payer lands after paying: the app's `/customer-app/orders?card-return=1` |
| `PAYMENT_CURRENCY` | Default `SAR` |
| `MOYASAR_API_BASE` | Default `https://api.moyasar.com/v1` |
| `AUTH_ENCRYPTION_KEY` | Seals each account's keys |

An account's three keys (`MOYASAR_SECRET_KEY`, `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET`) are entered by its owner only and are never returned. Production and delivery accept live keys only.

### 3.3 Go-live

Once per deployment:

1. Set `AUTH_ENCRYPTION_KEY`, `PAYMENT_CALLBACK_URL` and `PAYMENT_GATEWAY=moyasar`, then restart.
2. Note the server's public outbound IP address: every workshop needs it.

Per workshop, by its owner:

1. The organisation record holds the VAT registration number, and Moyasar has approved each account for live payments. All accounts belong to the one company the workshop is.
2. In each Moyasar account: add the server's IP address to **Allowed IPs** (the live secret key works from those addresses only), and enable mada, Visa and Mastercard (and Apple Pay if Moyasar offers it).
3. In SALIS, Integration Center, Card payment gateway: choose **Add a Moyasar account**, name it, enter the live secret key, live publishable key and a webhook secret of at least 16 characters (`openssl rand -hex 32`; a different one for each account), then run **Check connection**.
4. In Moyasar, Settings, Webhooks: add the address SALIS shows for that account, with the same secret, for `payment_paid`, `payment_failed` and `payment_captured`. If it is marked unverified, choose **Verify Webhook** and enter the code SALIS then shows (valid 30 minutes).
5. In SALIS, turn the account on, then choose the account of each branch. A branch with no account takes no card payment.
6. For each account, run a small live payment on an invoice of a branch linked to it and refund it against a credit note. Compare `gateway_payments`, the journal entries (`source = 'payment'`, `'credit_note'`, `'credit_note_refund'`), `gateway_refunds` and the Moyasar dashboard.
7. **Before calling card acceptance complete**, run the operator scenarios and record the evidence in `docs/gov-access/payment-acceptance.md` §4–§6. The fixture half is `server/tests/payment-acceptance-boundary.test.ts`.

Nothing has yet been run against a Moyasar sandbox or live account.

---


## 4. W — SMS and WhatsApp (Unifonic)

Code: `server/src/integrations/messaging.ts` (Unifonic client, message ledger, campaign transport, OTP sender), `server/src/integrations/templates.ts` (Arabic/English copy), `server/src/integrations/otp-delivery.ts` (`OTP_TRANSPORT=live`), `server/src/routes/messaging.ts` (delivery webhook, campaign delivery counts).

### 4.1 How it works

- **One-time codes.** With `OTP_TRANSPORT=live`, these go out through Unifonic, by SMS or by WhatsApp template (`OTP_SMS_CHANNEL`):
  - `POST /auth/request-otp`;
  - customer self-registration codes;
  - estimate-approval codes (`POST /estimates/:id/request-approval-otp`).

  The SMS wording depends on the purpose (sign-in, activation, number check, estimate approval, insurance consent, repair sign-off, change of sign-in method). Each is one text, Arabic then English, exactly as registered with the provider (`REGISTERED_SMS` in `server/src/integrations/templates.ts`); a change of wording needs a new registration first. `locale` and `MESSAGING_DEFAULT_LOCALE` still choose the language of emails and WhatsApp templates, not of these texts.
- **Registered texts.** A value longer than 30 characters is never sent: a workshop's name is cut at a whole letter, and anything else is refused with the reason. `OTP_TTL_MINUTES` must be 10, which the texts state; the server refuses to start on another value while it sends texts. The estimate link and its reminder carry `APPROVAL_LINK_URL_BASE`. Where that is not the registered `https://app.salisauto.app/estimate-approval` (staging), the link still goes out and the log warns that the provider may refuse it.
- **Campaigns.** `POST /crm/campaigns/:id/send` takes `{ recipients: [...], message, locale }` (at most 100 recipients per call).
  - The response reports `dispatch.accepted` and `dispatch.refused`. `reach` is never inflated; accepted is not delivered.
  - A WhatsApp campaign uses the `WHATSAPP_CAMPAIGN_TEMPLATE` template with the message as its single variable.
- **Per-number rate limit.** Every send (OTP, campaign and email) goes through `message_deliveries`. No number may receive more than `MESSAGING_PER_NUMBER_PER_HOUR` messages in a rolling hour. The limit is enforced under a per-number advisory lock. OTP routes answer 429 with `retry-after`, and campaigns count the number as refused. Only a SHA-256 of each number and a masked form are stored.
- **One quick retry on a momentary refusal.** Every SMS send (Unifonic, Twilio, Twilio Verify, Msegat, SMSGate) is tried once more, about 300 ms later, when the provider answers 429 or 503 or the connection never opened. A `Retry-After` up to 2 seconds is honoured; a longer one is not waited out. A timeout, a 502 or 504, or any other status is never retried, because the provider may already have sent the text and a retry would put a second code on the customer's phone (`server/src/integrations/http.ts`, `SMS_SEND_RETRY`).
- **Test environments reach test phones only.** Everywhere but `APP_ENV=production`, every SMS and WhatsApp message the API in `server/` sends (codes, links, reminders, campaigns) goes through `server/src/integrations/test-recipients.ts`, which refuses a number that is not in `MESSAGING_TEST_RECIPIENTS` before the provider is called. OTP routes answer 503 with the reason in Arabic and English, an approval link reports `test_blocked`, and campaigns count the number as refused. A refused code is not created, so asking again gives the same reason and not the resend wait. The `messaging` line in diagnostics, and the API's startup log, say `recipients: restricted to N listed numbers` or `recipients: unrestricted (production)`.
  - **Not covered:** email, including `POST /branded-documents/:id/send`; and `python/app/verify_service.py`, a separate Twilio Verify sender with its own credentials, which neither `deploy/` nor the workflows run.
  - **Depends on `APP_ENV`.** Blank with `NODE_ENV=production` means production, so the guard is off. `deploy/stack` always sets it from `SALIS_ENV`; set it yourself on a test server started any other way.
- **Delivery reports.** They arrive at `POST /api/v1/webhooks/messaging/unifonic`, which:
  - requires an HMAC-SHA256 of the raw body under `MESSAGING_WEBHOOK_SECRET` in `x-unifonic-signature`;
  - moves only rows this API created, and a late `sent` never overwrites `delivered`.

  `GET /crm/campaigns/:id/deliveries` returns the counts.

### 4.2 Keys

| Key | Meaning |
| --- | --- |
| `MESSAGING_TRANSPORT` | `unconfigured` \| `mock` \| `unifonic` \| `twilio` \| `msegat` \| `smsgate` |
| `MESSAGING_PROVIDER_URL` | Unifonic REST root, e.g. `https://el.cloud.unifonic.com` |
| `MESSAGING_PROVIDER_TOKEN` | Unifonic `AppSid` |
| `MESSAGING_SENDER_ID` | The sender name approved by the CST |
| `MESSAGING_WEBHOOK_SECRET` | Delivery-report HMAC secret |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | Twilio (`MESSAGING_TRANSPORT=twilio`), SMS only: the account SID, its auth token and the sending number in E.164 |
| `MSEGAT_USERNAME`, `MSEGAT_API_KEY`, `MSEGAT_SENDER` | Msegat (`MESSAGING_TRANSPORT=msegat`, §4.5), SMS only: the account's user name, its API key and a sender name active on the account (11 characters at most). `MSEGAT_API_BASE` is optional and must be https |
| `SMSGATE_API_BASE`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD` | The SMSGate test gateway (`MESSAGING_TRANSPORT=smsgate`, §4.4): the self-hosted server's origin, and the login its Android app generates when the phone registers |
| `WHATSAPP_PROVIDER_URL`, `WHATSAPP_PUBLIC_ID`, `WHATSAPP_SECRET` | Unifonic WhatsApp Business API root and credentials |
| `WHATSAPP_OTP_TEMPLATE`, `WHATSAPP_CAMPAIGN_TEMPLATE` | Approved template names (defaults `salis_otp`, `salis_campaign`) |
| `WHATSAPP_CODES_TRANSPORT` | `unifonic` (default) \| `twilio` (§4.6): who carries a one-time code over WhatsApp |
| `TWILIO_WHATSAPP_FROM` | The WhatsApp sender registered on the Twilio account, in E.164 |
| `TWILIO_WHATSAPP_OTP_CONTENT_SID_AR`, `TWILIO_WHATSAPP_OTP_CONTENT_SID_EN` | The approved code template in each language (`HX…`) |
| `OTP_SMS_CHANNEL` | `sms` (default) \| `whatsapp` |
| `MESSAGING_PER_NUMBER_PER_HOUR` | Default 5 |
| `MESSAGING_TEST_RECIPIENTS` | Outside `APP_ENV=production`: the only numbers a live provider may text, comma-separated. Blank means none. In production it must be blank, or the API refuses to boot |
| `MESSAGING_DEFAULT_LOCALE` | `ar` (default) \| `en` |
| `OTP_TRANSPORT` | Set `live` to deliver codes through the providers |

### 4.3 Go-live

1. Open a Unifonic account, create an SMS application and copy its `AppSid`.
2. Register the sender name with Unifonic and wait for CST approval. Unapproved senders are refused (`success: false`), and the API reports that as a 503.
3. For WhatsApp: onboard the WhatsApp Business number through Unifonic. Get approval for two templates in **both Arabic and English**:
   - an OTP template with one body variable (the code);
   - a campaign template with one body variable.

   Set their names and the WhatsApp credentials.
4. Configure the delivery-report callback to `https://<api-host>/api/v1/webhooks/messaging/unifonic`, signed with `MESSAGING_WEBHOOK_SECRET`. If the Unifonic account cannot sign callbacks, route them through a relay that signs. Do not open the endpoint unsigned.
5. Set `MESSAGING_TRANSPORT=unifonic` and `OTP_TRANSPORT=live`, then restart. Check `messaging` and `otp_sms` in diagnostics.
6. Send a test OTP to a staff phone in Arabic and in English. Confirm the delivery report moves the row to `delivered`.
7. Campaigns are subject to the recipient's marketing consent under the PDPL and CST rules. The API sends only to numbers the caller supplies, and it does not manage consent.

### 4.4 Testing before a provider is approved

To prove the estimate approval journey on staging, follow [`ESTIMATE_APPROVAL_STAGING_TEST.md`](../29_OPERATIONS_DEVOPS/ESTIMATE_APPROVAL_STAGING_TEST.md). With any live transport below, list the test phones in `MESSAGING_TEST_RECIPIENTS` first; nothing is sent to any other number.

A provider account and its sender-name approval take time (§4.3, and the CST questions in `docs/gov-access/messaging-and-otp.md`). Until they exist, three stand-ins let the code flows be exercised. None is a provider, and none replaces one in production.

**Codes on a real handset: the SMSGate test gateway (`MESSAGING_TRANSPORT=smsgate`).** [SMSGate](https://github.com/android-sms-gateway/server) is an open-source gateway (server: Apache-2.0). A self-hosted server hands each text to the SMSGate app on an Android phone, and the phone sends it from its own SIM. The API still generates, hashes and checks every code itself; the gateway only carries the text, so the OTP rules are the same as on Unifonic. SMS only — a WhatsApp pick refuses with 503 — and a send stops at `sent` in the ledger, because there are no delivery reports.

1. Run the gateway's server where Docker is available; it needs MySQL 8 or MariaDB 10 beside it. `docker run -d -p 3000:3000 -v ./config.yml:/app/config.yml ghcr.io/android-sms-gateway/server:latest`, with `gateway.mode: private` and a `gateway.private_token` in `config.yml`. The full steps are the project's own: [private server setup](https://docs.sms-gate.app/getting-started/private-server/).
2. Install the SMSGate app on an Android phone that has a SIM. Under Settings → Cloud Server, enter the server's API URL (`https://<host>/api/mobile/v1`) and the private token, then start the service. The app requires HTTPS to reach a server beyond its own network; the project documents an insecure build variant and tunnels for testing. The app then shows the username and password it generated.
3. Set `MESSAGING_TRANSPORT=smsgate`, `SMSGATE_API_BASE` (the server's origin), `SMSGATE_USERNAME` and `SMSGATE_PASSWORD` to that login, and `OTP_TRANSPORT=live`, then restart the API. `GET /api/v1/auth/providers` reports `otpChannels.sms: true`; `GET /api/v1/diagnostics/integrations` says `test gateway` on `messaging`.
4. Send one code to a staff phone.

What it is: every text is a person-to-person message from that SIM, at that SIM's rates, one at a time. In private mode the wake-up push to the phone passes through the project's public server, and the message itself is fetched from your server. The gateway stores each message, with its recipient numbers, in its own database; how long the text stays readable there was not determined (its README lists a background task that hashes processed messages every 7 days, and its config also has a "real-time" hashing setting). So: staff phones only, the gateway on the team's own network, and `MESSAGING_TRANSPORT=unifonic` the day the account and sender name are approved.

**Codes with no phone at all: `OTP_TRANSPORT=log`.** Each code is written to the API's own log on a line that starts `[development OTP transport]` and says it was sent nowhere else; the channel picker offers every channel. Read the code from the log and type it in. It is the zero-setup option for one developer. It is never for production (`docs/29_OPERATIONS_DEVOPS/GO_LIVE_RUNBOOK.md`).

**Email codes, reset and invite links: Mailpit.** [Mailpit](https://github.com/axllent/mailpit) (MIT) is a local SMTP catcher with a web inbox. With `EMAIL_TRANSPORT=smtp`, `SMTP_HOST` and `SMTP_PORT=1025` pointed at it, `SMTP_SECURE=false` and `SMTP_REQUIRE_TLS=false`, and `EMAIL_FROM` and `APP_PUBLIC_URL` set, everything the API emails lands in the inbox at `http://localhost:8025`. Nothing leaves the machine. An unencrypted relay is right for a local catcher and for nothing else.

### 4.5 Msegat

The owner chose Msegat as the SMS provider on 26 December 2026. The adapter is `msegatClient` in `server/src/integrations/messaging.ts`, written from [Msegat's own API guide](https://www.msegat.com/en/api/docs/). It has been tested against a fake of that API only; no message has been sent through a real account.

How it behaves:

- One `POST https://www.msegat.com/gw/sendsms.php` per number. The API generates and checks every code itself; Msegat only carries the text, so its own OTP service is not used.
- Msegat answers HTTP 200 for a refusal too. Only `code` `1` (or `1-<bulk id>`) is a send. Anything else is reported as a 503 that names the code, and the ledger row is marked failed.
- `M0042` (too many requests, not processed) is sent once more after one second. No other answer is repeated.
- SMS only: a WhatsApp pick refuses. There are no delivery reports: Msegat offers a status query (`getMessages.php`), not a callback, and nothing polls it yet, so a send stops at `sent`.

Go-live:

1. Activate the sender name on the Msegat account. Until it is active every send refuses with `1110`.
2. **Add the API server's public IP address in the Msegat account settings.** New accounts have this protection on with no address registered, and refuse every send with `M0037` until it is done.
3. Put `MSEGAT_USERNAME`, `MSEGAT_API_KEY` and `MSEGAT_SENDER` in the server's secret store. Set `MESSAGING_TRANSPORT=msegat` and `OTP_TRANSPORT=live`, then restart.
4. `GET /api/v1/diagnostics/integrations` says `live: Msegat SMS` on `messaging`. That proves the settings are present, not that Msegat accepts them.
5. Send one code to a staff phone and compare the text with its registered template.

The free trial sender (`auth-mseg`) carries only Msegat's own two fixed texts, so our codes are refused on it with `1064`. A real test needs an active sender name.

### 4.6 WhatsApp codes through Twilio

`WHATSAPP_CODES_TRANSPORT=twilio` sends one-time codes over WhatsApp through Twilio while another provider, such as Msegat, carries SMS. The client is `twilioWhatsAppCodes` in `server/src/integrations/messaging.ts`, written from Twilio's guide to [`whatsapp/authentication` templates](https://www.twilio.com/docs/content/whatsappauthentication). It has been tested against a fake of that API only; no message has been sent through a real account.

How it behaves:

- One `POST /2010-04-01/Accounts/{AccountSid}/Messages.json` per code, with `whatsapp:` addresses, `ContentSid` and the code as the only variable. The API generates and checks every code itself; Twilio Verify is not used.
- Meta writes the template's words, and they cannot say what a code is for. So an estimate approval code stays on SMS even with `OTP_SMS_CHANNEL=whatsapp`. Campaigns, reminders and automation do not use this route either.
- Outside production it reaches only the numbers in `MESSAGING_TEST_RECIPIENTS`, the same list that holds SMS.
- It needs a working SMS provider beside it. With a key missing, a WhatsApp pick refuses with 503 and names the key; it never falls back to SMS or to Unifonic's WhatsApp.
- There are no delivery reports. A number with no WhatsApp account fails after Twilio has accepted the message, so the ledger row stays at `sent` and the person has to pick SMS instead.

Go-live:

1. Register the WhatsApp sender on the Twilio account. A number that is already on WhatsApp has to be removed from it first.
2. In Twilio's Content Template Builder, create a `whatsapp/authentication` template in Arabic (`ar`) and one in English, each with the security line on, a Copy code button, and an expiry equal to `OTP_TTL_MINUTES` (default 10). Submit both to WhatsApp and wait for approval.
3. Put the credential, `TWILIO_WHATSAPP_FROM` and the two content SIDs in the server's secret store. Prefer an API key pair over the auth token. Set `WHATSAPP_CODES_TRANSPORT=twilio` and `OTP_TRANSPORT=live`, then restart.
4. `GET /api/v1/auth/providers` reports `otpChannels.whatsapp: true`, and `GET /api/v1/diagnostics/integrations` says `WhatsApp for codes only, through Twilio` on `messaging`. That proves the settings are present, not that Twilio accepts them.
5. Send one code to a staff phone in Arabic and one in English.

---

## 5. X — Email and file storage

### 5.1 SMTP transactional email

Code: `server/src/integrations/email.ts`, `server/src/integrations/templates.ts`.

- **What it sends:** email one-time codes, password-reset links (`/reset-password?token=…`), staff invite links (`/invite-acceptance?token=…`), and payment receipts (`POST /receipts/:id/email`, `{ to?, locale? }`, defaulting to the invoice customer's email).
- **Language and format:** each message is Arabic or English, with a text part and an HTML part. The HTML carries `dir="rtl" lang="ar"` for Arabic.
- **TLS:** required by default (`SMTP_REQUIRE_TLS=true`, or `SMTP_SECURE=true` for port 465). A relay that will not upgrade the connection is refused, because a reset or invite link is a credential.
- **Rate limit:** email counts against the same per-recipient hourly budget as SMS.

| Key | Meaning |
| --- | --- |
| `EMAIL_TRANSPORT` | `unconfigured` \| `mock` \| `smtp` |
| `SMTP_HOST`, `SMTP_PORT` | Relay host and port (587 STARTTLS or 465 implicit TLS) |
| `SMTP_SECURE`, `SMTP_REQUIRE_TLS` | TLS mode, see above |
| `SMTP_USER`, `SMTP_PASSWORD` | Relay credentials, if it authenticates |
| `EMAIL_FROM` | e.g. `"SALIS AUTO" <no-reply@example.sa>` |
| `APP_PUBLIC_URL` | The web app's public origin plus an optional base path. Reset and invite links are built from it, so a query string or a fragment is refused; production requires `https:` on a public host (MVP-20, `server/src/security/public-base-url.ts`). |

Go-live: the operator checklist is **`deploy/email/SENDING_DOMAIN.md`** (MVP-20) — the sending domain, the SPF/DKIM/DMARC records, the environment values, the delivery evidence and the redaction rules, in order. The pre-flight is `tools/email/sending-domain-check.mjs`:

```bash
node --env-file=server/.env tools/email/sending-domain-check.mjs --dkim-selector=<relay selector> --relay-spf-include=<relay include>
```

It checks the environment and public DNS without sending mail, and without printing the mailbox, the password or a token. What it cannot do is prove delivery: a message to a real mailbox in each language, and a recorded refusal, are the operator evidence.

### 5.2 S3-compatible storage

Code: `server/src/storage/media.ts`.

- **What it stores:** inspection photos and videos, and delivery signatures. The `local` driver (default) writes to `MEDIA_STORAGE_DIR`. The `s3` driver writes to any S3-compatible store: AWS S3, MinIO, Cloudflare R2, Wasabi.
- **Keys and tenancy:** objects are stored at `<S3_KEY_PREFIX><orgId>/<ulid>.<ext>`. Every read, delete and signed URL checks that the key belongs to the caller's organization before contacting the store.
- **Allow-list:** JPEG, PNG and WebP photos up to 15 MB, and MP4, QuickTime and WebM videos up to 150 MB (`INSPECTION_MEDIA_*` in the contract). Both the route and the store enforce it.
- **Access:** `GET /inspection-media/:id/url` returns a presigned GET for that one object, valid for `S3_SIGNED_URL_TTL_SECONDS`. On local disk it returns the gated `/file` path. `/file` itself keeps streaming the bytes through the API under the same permission check.
- **No silent fallback:** `STORAGE_DRIVER=s3` with a credential missing refuses uploads with 503. It never writes to local disk.

| Key | Meaning |
| --- | --- |
| `STORAGE_DRIVER` | `local` \| `s3` |
| `S3_ENDPOINT` | Empty for AWS; the store's URL otherwise |
| `S3_REGION`, `S3_BUCKET` | Region and bucket |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Credentials scoped to that bucket only |
| `S3_FORCE_PATH_STYLE` | `true` for MinIO and most compatible stores |
| `S3_KEY_PREFIX` | Default `media/` |
| `S3_SERVER_SIDE_ENCRYPTION` | `''` \| `AES256` \| `aws:kms` |
| `S3_SIGNED_URL_TTL_SECONDS` | Default 300 |

Go-live:

1. Create a **private** bucket with public access blocked, versioning on and default encryption on.
2. Create credentials limited to `s3:PutObject`, `s3:GetObject` and `s3:DeleteObject` on `arn:…:<bucket>/<prefix>*`.
3. If browsers fetch signed URLs directly, add a CORS rule on the bucket for the app origin (GET only).
4. Copy any existing files from `MEDIA_STORAGE_DIR` to `<prefix><orgId>/…` with the same file names; the stored keys do not change. Then set `STORAGE_DRIVER=s3` and restart.

### 5.3 Local document storage

Code: `server/src/storage/documents.ts`.

- **What it stores:** uploaded documents, and the brand images a printed invoice, estimate or job card inlines. PDF, PNG, JPEG and WebP up to 10 MB (`DOCUMENT_MAX_BYTES`). The type is proved from the file's own signature and must agree with the declared type, so a renamed executable — or a PNG labelled as a PDF — is refused before a byte reaches the disk. The same per-tenant rules apply as for media: keys are `<orgId>/<ulid>.<ext>`, files are written mode 0600 (on POSIX; Windows ignores the mode), and the store refuses a key whose prefix is not the caller's organization.
- **Where:** local disk only, under `DOCUMENT_STORAGE_DIR` (default `var/documents`, resolved against the `server/` package). There is **no object-storage driver for documents**: `GO_LIVE_RUNBOOK.md` lists this setting as a persistent volume (decision **[D] OA-22**), and the store writes whatever directory it is given. Encrypting that volume, snapshotting it and copying it off-host are the operator's arrangement — this module neither does nor checks any of it.
- **Access:** `GET /documents/:id/file` is the only path to the bytes. It requires `admin:v` and resolves the row under row-level security, so a document of another tenant is a 404. `storageKey` is never presented.
- **Encryption at rest:** none in code for this driver. Media's S3 driver can ask the bucket to encrypt (`S3_SERVER_SIDE_ENCRYPTION`); document files rely on the volume's own encryption. The backup archive that carries them is encrypted (`BACKUP_ENCRYPTION_KEY`).
- **Deletion and retention:** `DELETE /documents/:id` is a soft delete — the row stops being served and its file is left where it is. The retention engine and data-subject erasure act on database columns; they do not reach stored files, so a document that carries personal data is not covered by a `DATA_CLASSES` policy. That is an open question for the privacy work, not a behaviour this module implements.

### 5.4 The on-prem OBD bridge

Code: `server/src/integrations/obd.ts` (the live adapter, mock and refusing default), `server/src/routes/obd.ts` (device commands, reading history, the diagnostics status surface).

- **What it commands:** `POST /diagnostics/devices/:id/rescan` and `POST /diagnostics/devices/:id/clear-codes` (both gated on `jobcards:e`). The live adapter POSTs the bridge at `{OBD_BRIDGE_URL}/v1/devices/{deviceCode}/rescan` or `/clear` with `Authorization: Bearer {OBD_BRIDGE_TOKEN}` and the body `{ deviceId, knownDtcs }`, and expects `{ status, dtcs: [{ code, description, severity }], readAt }`.
- **It never fabricates a scan.** An unreachable bridge, an error status, a non-JSON body, a reply with no `dtcs` array (read as empty it would mean "car is clear"), a DTC with no code, or a missing `readAt` all answer **503** `external_dependency_unavailable`. What the bridge clearly read is persisted to `obd_dtc_readings` exactly as read, with `mock: false`.
- **No silent fallback.** `OBD_TRANSPORT=live` with either key missing stays unconfigured and refuses, naming the missing keys. `mock: true` stays reserved for the mock transport.
- **Deployment-scoped.** The bridge is one service for the whole deployment; the Integration Center reports it under the `obd_bridge` key and its health check issues no device command.

| Key | Meaning |
| --- | --- |
| `OBD_TRANSPORT` | `unconfigured` \| `mock` \| `live` |
| `OBD_BRIDGE_URL` | The bridge's base URL, e.g. `https://obd-bay.internal` |
| `OBD_BRIDGE_TOKEN` | The bridge's bearer token |

Go-live: deploy the bridge where it can reach the scan tools, set the two keys and `OBD_TRANSPORT=live`, restart, then check `obd` in `GET /diagnostics/integrations`. Run one re-scan against a device with known codes and confirm the readings and the audit trail record what the tool read.

---

## 6. Y — Second factors and single sign-on

### 6.1 TOTP two-factor authentication

Code: `server/src/auth/totp.ts`, `server/src/auth/mfa.ts`.

- **Standard:** RFC 6238 (SHA-1, 6 digits, 30 s, ±1 step), compatible with every common authenticator app.
- **Storage:** secrets are sealed with AES-256-GCM under `AUTH_ENCRYPTION_KEY`. Ten single-use recovery codes are stored hashed and shown once.
- **Enrolment** (routes under `/auth/2fa`):
  1. `POST /enrol` (signed in) returns an `otpauth://` URI.
  2. `POST /confirm { code }` switches 2FA on and returns the recovery codes.

  Also available: `GET /` (status), `POST /disable { code }` and `POST /recovery-codes { code }`.
- **Sign-in:** for an enrolled user, `POST /auth/login` returns `{ mfaRequired: true, mfaToken }` with no tokens. `POST /auth/2fa/verify { mfaToken, code }` completes it with a TOTP code or a recovery code.
- **Replay and brute force:** a code's step is recorded, so no code works twice. Attempts are throttled per user.

Go-live: generate the key with `openssl rand -hex 32` and set `AUTH_ENCRYPTION_KEY` from the secret store. **Back it up.** Losing it disables every enrolled authenticator, so every enrolled user would have to use a recovery code and enrol again. The web app must add the code-entry step to its sign-in screen and an enrolment screen before users can turn 2FA on.

### 6.2 WebAuthn / passkeys

Code: `server/src/auth/webauthn.ts`, using `@simplewebauthn/server`.

- **Register** (signed in): `POST /auth/biometric/enrol` returns creation options, then `POST /auth/biometric/enrol/verify` saves the credential.
- **Sign in** (username-less): `POST /auth/biometric/challenge` returns request options, then `POST /auth/biometric/verify` returns tokens.
- **Checks:** user verification is required at sign-in. The origin, relying-party id, challenge (single-use, 5 min), signature and a non-regressing counter are all checked.
- **Manage:** `GET /auth/biometric/credentials` and `DELETE /auth/biometric/credentials/:id`.

Go-live: set `WEBAUTHN_RP_ID` to the app's registrable domain (e.g. `app.example.sa`) and `WEBAUTHN_ORIGIN` to its exact HTTPS origin, then restart. Passkeys are bound to the relying-party id, so changing the domain later orphans every registered passkey.

### 6.3 Generic OIDC SSO

Code: `server/src/auth/sso.ts`.

- **Flow:** authorization code with PKCE S256, `state` and `nonce`.
  1. `POST /auth/sso/start { orgSlug, redirectUri }` returns the IdP URL.
  2. The app's callback screen posts `{ code, state }` to `POST /auth/sso/callback` and receives tokens.
- **ID token checks:** signature against the IdP's JWKS, plus `iss`, `aud`, expiry and `nonce`.
- **Per-organization IdP:** `PUT /admin/sso` (admin edit) stores `{ issuer, clientId, clientSecret, allowedDomains, enabled }`. The client secret is sealed and never returned, and the issuer's discovery document is checked before saving. Alternatively, one deployment IdP can come from the `SSO_*` keys, bound to `SSO_ORG_SLUG`.
- **No cross-tenant auto-provisioning:**
  - the organization is fixed server-side at `start`;
  - a verified identity signs into an **existing** account in that organization only;
  - it matches a linked `(issuer, sub)`, or on first use a verified email, which is then linked;
  - anything else is refused, and no account is ever created.
- **Redirect URIs:** must be listed exactly in `SSO_REDIRECT_URIS`.

Go-live:

1. At the IdP (Entra ID, Google Workspace, Okta, Keycloak and others), register a confidential web client. Use the app's callback URL as the redirect URI and grant the scopes `openid email profile`.
2. Set `SSO_REDIRECT_URIS` to that same URL.
3. Either set `AUTH_ENCRYPTION_KEY` and have each organization's owner save its IdP under `PUT /admin/sso`, or set the four `SSO_*` keys for a single deployment IdP.
4. Invite users first. SSO signs in only people who already have an account.
5. Test with one user, then check `GET /auth/providers` shows `sso` configured.

---

## 7. Testing

Contract tests run each live adapter against a local HTTP (or SMTP) mock of the real provider API, with no test-only code path in the adapters:

| Suite | Covers |
| --- | --- |
| `server/tests/payments-gateway.test.ts` | Moyasar: hosted and token checkout, webhook secret (missing, wrong), dedup, capture-once under racing confirms, forged-status re-read, one `given_id` and one payment per token charge when a reply is lost, GL postings, credit-note refunds, failed-refund retry, idempotent replay, unconfigured 503 |
| `server/tests/messaging-email.test.ts` | Unifonic SMS/WhatsApp OTP and campaigns, per-number limit and 429, delivery-report HMAC, SMTP reset/invite/receipt in both languages, unconfigured 503 |
| `server/tests/registered-sms-texts.test.ts`, `server/tests/registered-sms-routes.test.ts` | The registered SMS texts letter for letter, their longest values, what is refused, and which text each route sends |
| `server/tests/approval-by-text-flow.test.ts` | The customer approving by text through the live wiring, with every text compared whole, and the refusals: wrong code, expired link, second use, five messages an hour |
| `server/tests/messaging-twilio.test.ts` | Twilio: the Messages API request, a refusal as a 503, ledger attribution, WhatsApp refused, a half-configured deployment naming the TWILIO_* keys |
| `server/tests/whatsapp-codes-twilio.test.ts` | WhatsApp codes through Twilio beside Msegat: the request, the language's template, approvals kept on SMS, a missing key refused without a fallback |
| `server/tests/messaging-msegat.test.ts` | Msegat: the `sendsms.php` request, HTTP 200 refusals as a 503, one repeat for `M0042` and none for anything else, the API key kept out of errors and the ledger, WhatsApp refused, a half-configured deployment naming the MSEGAT_* keys |
| `server/tests/messaging-smsgate.test.ts` | SMSGate test gateway: the third-party API request, a refusal as a 503, ledger attribution, WhatsApp refused, a half-configured deployment naming the SMSGATE_* keys, every status surface calling it a test gateway |
| `server/tests/provider-http-retry.test.ts` | The provider HTTP retry: 429 and 503 retried once with `Retry-After` honoured up to the cap, a connection that never opened retried, and a timeout, 4xx, 500, 502 or 504 never retried; Unifonic and Twilio sends recovering from one 503 |
| `server/tests/email-delivery-boundary.test.ts` | MVP-20: reset, invite and approval links built on the configured public origin and followed end to end, an SMTP 5xx bounce and a 4xx deferral recorded as `failed` rather than `sent`, the retry that follows, what a failed invite leaves behind, and the boot guards on `APP_PUBLIC_URL` and `APPROVAL_LINK_URL_BASE` |
| `server/tests/storage-s3.test.ts` | SigV4-signed puts, tenant prefix, cross-tenant key refusal, allow-list, presigned URLs, route upload/stream/url, unconfigured 503 |
| `server/tests/mfa-sso.test.ts` | RFC 6238 vectors, TOTP enrol/confirm/verify/replay/recovery/disable, software-authenticator passkeys (origin, clone, forged key), OIDC with PKCE, linking, cross-tenant and unverified-email refusal, nonce, redirect allow-list |

The pre-existing suites still assert the unconfigured 503 for every provider.

The sending-domain pre-flight has its own `node --test` suite (`tools/email/sending-domain-check.test.mjs`), run by CI in the tooling job.
---

## 8. Z — TecDoc parts catalogue (TecAlliance) — no live adapter

Code: `server/src/integrations/tecdoc.ts` (the port), `server/src/routes/parts-catalog.ts` (the routes), `server/src/integrations/center/adapters.ts` `tecdocAdapter` (the Integration Center check). Open questions: `docs/gov-access/tecdoc.md`.

### 8.1 How it works

The catalogue follows the OBD and vision idiom rather than the Moyasar one, because no adapter ships:

- `TECDOC_TRANSPORT=unconfigured` (default) — every lookup (`GET /parts-catalog/search`, `GET /parts-catalog/vehicles/:id/articles`) answers 503 `external_dependency_unavailable` with the reason in Arabic and English, naming whether the workshop's credentials or the deployment's adapter is outstanding. Nothing is logged and nothing is sent.
- `TECDOC_TRANSPORT=mock` — the development/test transport. Every lookup answers with **no article**, `source: 'mock'`, `mock: true`, and is logged as a mock in `parts_catalog_lookups`. The Integration Center reports it as `sandbox`.
- There is no `live` value, and no provider URL or key is declared in the environment: the adapter that does not exist yet adds what it needs.

What works without a provider: `GET /parts-catalog/status` (whose move it is), the lookup log (`GET /parts-catalog/lookups`), and a part's catalogue references (`/parts/:partId/catalog-references` — brand, article number, OE numbers, recorded by a parts clerk and audited).

### 8.2 Keys

Unlike every other pack here, the subscription is the **workshop's**, so its credentials are not environment keys. The Integration Center entry `tecdoc` (tenant-scoped) seals `TECDOC_API_KEY` and `TECDOC_PROVIDER_ID` per organization under `AUTH_ENCRYPTION_KEY`. Field names are stored in clear; values are never returned by any route and are read by no transport in this build.

| Key | Where | Meaning |
| --- | --- | --- |
| `TECDOC_TRANSPORT` | environment | `unconfigured` (default) or `mock` |
| `TECDOC_API_KEY` | Integration Center, per workshop | the subscription's API key (name declared; value sealed) |
| `TECDOC_PROVIDER_ID` | Integration Center, per workshop | the subscription's provider number (name declared; value sealed) |

### 8.3 Go-live

Not possible from configuration alone. The steps, in order, are in `docs/gov-access/tecdoc.md`: settle the licence and account model, confirm the credential fields and environments, write the adapter against the provider's documentation (endpoint, methods, paging, Arabic), decide the vehicle mapping, confirm the caching terms, and add the organization-scoped credential unsealer the adapter needs. Until then the status surfaces keep saying `needs_credentials` or `sandbox`, and never `live`.

---

## 9. VIN service (NHTSA vPIC)

Code: `server/src/integrations/vin-service.ts` (the port, the mock and the live adapter), `server/src/routes/vin.ts` (`POST /vin/decode`), `packages/contract/src/entities/vin-service.ts` (the answer shape).

### 9.1 How it works

`POST /vin/decode` always decodes offline (`decodeVin`: structure, manufacturer, country, check digit, model-year code) and logs the decode. The VIN service adds what the offline decoder cannot read — model, series, trim, body, engine, fuel, drive, transmission — and its answer is returned beside the offline one as `service`:

- `VIN_SERVICE_TRANSPORT=unconfigured` (default) — no VIN leaves the server; `service.state` is `unconfigured`.
- `VIN_SERVICE_TRANSPORT=mock` — the development/test transport. `service.state` is `answered` with `mock: true` and `details: null`: it looked nothing up.
- `VIN_SERVICE_TRANSPORT=nhtsa` — the live adapter calls `GET {NHTSA_VPIC_API_BASE}/vehicles/DecodeVinValues/{vin}?format=json` with an 8-second timeout. No credential is involved.

Rules the adapter keeps:

- **A failure never fails the decode.** An unreachable service, an error status or a reply that is not vPIC's shape gives `service.state: 'unavailable'`, a warning in the log, and the offline decode as usual.
- **Nothing is invented.** An empty vPIC value, or `Not Applicable`, is `null`. A reply for a different VIN than the one asked is refused.
- **vPIC's own caveat travels with the answer.** vPIC holds what manufacturers file for vehicles sold in the United States. For other markets — Gulf-spec vehicles included — it often decodes partially and says so through its error codes. Then `clean` is `false` and `note` carries vPIC's wording; the screen shows both.
- **A VIN that is not seventeen legal characters is not sent** (`service.state: 'not_sent'`).
- The service's answer is returned to the caller only. It is not stored in `vin_decodes` and not written onto a vehicle.

### 9.2 Keys

| Key | Meaning |
| --- | --- |
| `VIN_SERVICE_TRANSPORT` | `unconfigured` (default) \| `mock` \| `nhtsa` |
| `NHTSA_VPIC_API_BASE` | vPIC's API root, `https://vpic.nhtsa.dot.gov/api`. No default: with it empty, `nhtsa` stays unconfigured |

### 9.3 Go-live

1. Decide that sending VINs to a U.S. government service is acceptable for this deployment: with `nhtsa` selected, each decoded VIN — and nothing else — goes to vPIC.
2. Allow outbound HTTPS from the API host to `vpic.nhtsa.dot.gov`.
3. Set `VIN_SERVICE_TRANSPORT=nhtsa` and `NHTSA_VPIC_API_BASE=https://vpic.nhtsa.dot.gov/api`, then restart the API.
4. `GET /api/v1/diagnostics/integrations` lists `vin_service` as configured; decode a known VIN on the VIN Decoder screen and check the service section.
