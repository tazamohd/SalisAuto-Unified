# Provider readiness lines — one line per external provider

Date: **2026-11-21** · Release commit under test:
**`4018cb962f17885ddb421b1422417586f147a059`** (branch `docs/message-deliveries-rls-notes`).

**Ledger read:** `project-control/mvp/INTEGRATION_READINESS.json` (`generatedAt` 2026-10-06).
Its `externalProviders` array is the canonical nine, and the nine rows below are
that array in its own order.

**Journey rule applied:** a provider is NEEDED-FOR-MVP only when one of the 33
steps in `project-control/mvp/MVP_JOURNEY_MANIFEST.json` cannot complete without
it. Step numbers below are that manifest's steps counted in order across
GP-MVP-01 (steps 1–8), GP-MVP-02 (9–22) and GP-MVP-03 (23–33).

**Env keys** are read from `server/src/integrations/config.ts` and
`server/src/auth/config.ts`. `server/.env` was not read. No key is named by value
anywhere in this document.

---

## The count, stated honestly

**One of the nine is verified, and it is verified only to a sandbox.**

- **ZATCA Fatoora — sandbox reached, today.** `ZATCA_SANDBOX_CONFIRM=yes npm run
  zatca:sandbox` in `server/`, exit 0, output at
  `project-control/completion/evidence/ZATCA_SANDBOX_4018cb962f.log`. It reached
  `https://gw-fatoora.zatca.gov.sa/e-invoicing/developer-portal` and got: a
  secp256k1 key and CSR generated; a compliance CSID issued (request
  `1234567890123`, issuer `CN=eInvoicing`); 3 standard documents **CLEARED**
  (HTTP 200); 3 simplified documents **REPORTED** (HTTP 200); a production CSID
  issued (request `30368`).
- **What that does not prove.** The developer portal answers every CSR with a
  fixed TEST certificate that does not certify our key. The run proves the
  pipeline and the wire format. It is **not** a production CSID for this
  organization. Production still needs the owner's real VAT registration and a
  Fatoora-portal OTP. `ZATCA_MODE` is still `off` in the code default, so nothing
  is submitted in normal operation.
- **The other eight are not verified.** Two of the eight were never called
  because no credential for them exists in this deployment; six have no adapter
  to call.

**Nothing else in this document reports a successful provider call.** No payment
call was attempted. No message was sent.

---

## 1. The nine ledger rows

| # | Provider | EXT id | Decision | Journey step that forces it | Code default | Verification status |
|---|---|---|---|---|---|---|
| 1 | Payment gateway — **Moyasar** (the implemented adapter) | `EXT-004` | **NEEDED-FOR-MVP** | **Step 7 `REG-07` — Invoice and pay**: `POST /api/v1/invoices/:id/checkout` and `POST /api/v1/gateway-payments/:id/confirm` are in that step's endpoint list and have no non-gateway equivalent | `PAYMENT_GATEWAY=unconfigured` | **NOT ATTEMPTED — no credential.** No Moyasar sandbox key is configured in this deployment, so no call was made and none is recorded |
| 2 | **ZATCA** Fatoora (e-invoicing) | `EXT-003` | **NEEDED-FOR-MVP** | **Step 20 `CYC-12` — Invoice** issues a tax invoice (`POST /api/v1/invoices/:id/issue`, `GET /api/v1/zatca/submissions`); step 7 `REG-07` issues one too. See §1.2 on what exactly forces it | `ZATCA_MODE=off` | **VERIFIED 2026-11-21** — sandbox only. `project-control/completion/evidence/ZATCA_SANDBOX_4018cb962f.log`. Caveat as stated above: pipeline and wire format, not a production CSID |
| 3 | Insurance providers (the insurer relationship itself) | — | **DEFER** | **none** | No env key is declared for it | **NOT APPLICABLE** — no adapter. `AccidentReportSource` / `DamageEstimateSource` are not written (`docs/17_API_INTEGRATION/EXTERNAL_DEPENDENCY_AUDIT.md` §B21) |
| 4 | **Najm** | G-09 | **DEFER** | **none** | No env key is declared for it | **NOT APPLICABLE** — no adapter; no call site exists in this tree |
| 5 | **Taqdeer** | G-10 | **DEFER** | **none** | No env key is declared for it | **NOT APPLICABLE** — no adapter |
| 6 | **Moroor / Absher** | G-11, and G-01 for the identity half | **DEFER** | **none** | No env key is declared for it | **NOT APPLICABLE** — `identityVerifierFor('gov_api')` raises `GovAccessNotConfigured`; only the `manual` id is registered (`server/src/gov/adapters/registry.ts`) |
| 7 | **Elm Ertah** | — (no gov-access row of its own) | **DEFER** | **none** | No env key is declared for it | **NOT APPLICABLE** — present only as a provider enum value (`packages/contract/src/entities/insurance.ts:112`, `server/src/db/schema.ts:5565`, `server/scripts/seed.ts:1047`). No adapter, and an open identity question in `docs/gov-access/tam-unidentified-service.md` |
| 8 | **Mojaz** | G-03, G-12 | **DEFER** | **none** | No env key is declared for it | **NOT APPLICABLE** — `documentVerifierFor('gov_api')` raises; only `manual` is registered |
| 9 | **Sentry / metrics / alerts / RUM / synthetic monitoring** | — | **DEFER** | **none** | No env key is declared for it and no SDK is installed. A search for `sentry`/`SENTRY` across `server/src` and `app/src` at this commit returns no file, and `server/src/env.ts` declares no `SENTRY_*`, `OTEL_*` or `METRICS_*` key | **NOT APPLICABLE** — there is no provider wired to call |

### 1.1 Two providers the journey manifest names that this ledger array does not

The ledger's nine omit both of these. They are recorded here because the journey
rule reaches a decision on them, and because the omission is itself a finding the
owner should see: **the ledger's nine do not include the SMS/OTP provider, which
this document finds is NEEDED-FOR-MVP.**

| # | Provider | EXT id | Decision | Journey step that forces it | Code default | Verification status |
|---|---|---|---|---|---|---|
| 10 | **SMS / OTP — Unifonic** (the implemented adapter) | `EXT-005` | **NEEDED-FOR-MVP** | **Step 1 `REG-01`** (`POST /api/v1/public/customers/verify-otp`, `…/resend-otp`), **step 5 `REG-05`** and **step 14 `CYC-06`** (`POST /api/v1/estimates/:id/request-approval-otp`, `…/verify-approval-otp`). A phone code with no messaging provider raises `TransportUnavailable` → 503 (`server/src/integrations/otp-delivery.ts`); the step stops there | `MESSAGING_TRANSPORT=unconfigured`, and `OTP_TRANSPORT=unconfigured` (`server/src/auth/config.ts:35`) | **NOT ATTEMPTED — no credential.** Nothing is configured, so nothing was sent and nothing is recorded as verified |
| 11 | On-premises **OBD bridge** (deployment-owned, **not an authority**) | `MVP-16-OPEN-WORK.md §5.1` | **DEFER** | **none** — step 12 `CYC-04` reads `GET /api/v1/diagnostics/devices/:id/readings`, and the manifest's own alternative for that step is manual diagnostic entry in the job card | `OBD_BRIDGE_URL` and `OBD_BRIDGE_TOKEN` unset; `OBD_TRANSPORT=unconfigured` | **NOT APPLICABLE** — not an external authority. No live bridge route is in this tree |

### 1.2 Why ZATCA is NEEDED although no step refuses on it

Stated exactly, because the distinction decides what the owner is agreeing to:
with `ZATCA_MODE=off`, **no journey step is blocked at the API level.**
`GET /api/v1/zatca/submissions` (`server/src/routes/zatca.ts:441`) reads the
submission queue and returns an empty list; it does not refuse. Invoices issue
with a Phase-1 QR and claim no clearance status.

ZATCA is NEEDED-FOR-MVP for the reason the manifest already gives: step 20
`CYC-12` and step 7 `REG-07` both **issue a tax invoice**, and e-invoicing is
statutory. `MVP_JOURNEY_MANIFEST.json` records the provider's alternative as
"none — the authority is statutory". A pilot that issues tax invoices and submits
none is not a code gap; it is an unmet obligation. That is a dated decision for
the owner, not a 503 the code reports.

### 1.3 Why the payment gateway is NEEDED, and the limit of that

Step 7 `REG-07` is the only one of the 33 steps whose endpoint list contains the
gateway calls. The counter path, `POST /api/v1/invoices/:id/payments`, is what
step 21 `CYC-13` and step 33 `SUP-11` use, and it completes a sale with no
gateway at all. So: the gateway blocks one journey step out of 33, and the
workshop cycle and the supplier cycle both close without it.

**HyperPay / mada is not implemented anywhere in this tree.** Where an earlier
document named HyperPay, the adapter that exists is Moyasar
(`server/src/integrations/payments.ts:214`, `moyasarGateway`). A mada card
terminal at the counter is a separate, unbuilt item
(`EXTERNAL_DEPENDENCY_AUDIT.md` §B13).

### 1.4 Consistency with the M0 framing

`M0_SCOPE_AND_DECISIONS_2026-11-14.md` Part 3 Decision 3 recommends **Moyasar and
Unifonic** as the MVP providers, with ZATCA needing no decision because it is the
authority. The three NEEDED rows above are that recommendation, read against the
journey steps rather than asserted. Part 2 §2.4 lists `EXT-004`, `EXT-005`, ZATCA
and then `EXT-001…003, 006` (Najm, Taqdeer, Mooroor, SASO, telephony, telematics)
as "ports that do not exist yet; the manual path is the fallback" — which is the
DEFER list here.

---

## 2. Credentials the owner must supply

Three providers are NEEDED-FOR-MVP. Nothing below is a value; every line is a
variable name from `server/src/integrations/config.ts` or
`server/src/auth/config.ts`, plus what the owner has to go and obtain.

### 2.1 Payment gateway — Moyasar (`EXT-004`)

> Superseded on 26 and 28 Dec 2026. Keys are no longer set in the environment: each workshop's owner adds its own Moyasar accounts in the app and links each branch to one. Current steps: `docs/17_API_INTEGRATION/PROVIDERS.md` §3.3.

Env keys to set, exactly:

| Key | Set it to |
|---|---|
| `PAYMENT_GATEWAY` | the literal `moyasar` |
| `MOYASAR_SECRET_KEY` | the live secret key from the Moyasar dashboard |
| `MOYASAR_PUBLISHABLE_KEY` | the live publishable key, handed to the browser for card tokenisation — a card number never reaches this API |
| `MOYASAR_WEBHOOK_SECRET` | the secret entered on the Moyasar webhook, the same string on both sides |
| `PAYMENT_CALLBACK_URL` | the app's payment-return screen as an absolute https URL — the screen that calls `POST /api/v1/gateway-payments/:id/confirm` |

`PAYMENT_KEYS` in `config.ts` is the four names the server checks (secret,
publishable, webhook secret, callback URL); `PAYMENT_GATEWAY=moyasar` is the
selector that turns them on. A live selection with any one of the four missing
stays unconfigured and refuses — it does not fall back to the mock. Three further
keys have working defaults and need changing only if the default is wrong for the
account: `MOYASAR_API_BASE` (`https://api.moyasar.com/v1`), `PAYMENT_CURRENCY`
(`SAR`), `MOYASAR_WEBHOOK_VERIFY` (`hmac`).

What the owner has to obtain, in order:

1. A **Moyasar merchant account** in the name of the organization that will
   receive the money, with **live mode activated**. A test-mode account issues
   keys that will not settle.
2. The **merchant agreement**, and the licence or registration reference of the
   acquirer actually processing the cards. The register's description of Moyasar
   as SAMA-licensed is this project's own prose, not evidence the owner holds.
3. A **webhook registered in the Moyasar dashboard** for `payment_paid` and
   `payment_failed`, pointed at `POST /api/v1/webhooks/payments/moyasar` on the
   deployment, carrying the same secret as `MOYASAR_WEBHOOK_SECRET`.
4. **Confirmation from Moyasar of which signing scheme the account uses** — HMAC
   in `x-moyasar-signature`, or the dashboard's `secret_token` echoed in the
   body. `MOYASAR_WEBHOOK_VERIFY` must match what the account actually sends; the
   default assumes `hmac`. Ask the provider rather than assume.

No portal OTP and no government filing are involved. This is commercial
onboarding only.

### 2.2 ZATCA Fatoora (`EXT-003`)

Env keys to set, exactly:

| Key | Set it to |
|---|---|
| `ZATCA_MODE` | `sandbox`, `simulation` or `production` — the Fatoora environment this deployment talks to. Still `off` today |
| `ZATCA_KEY_ENCRYPTION_KEY` | 32 random bytes, base64. The server validates the shape `^[A-Za-z0-9+/]{43}=$`. It seals each organization's EGS private key and CSID secrets at rest, and it is the **only** ZATCA secret the process reads. The owner generates it; ZATCA does not issue it |
| `ZATCA_API_BASE` | leave empty for `sandbox`, `simulation` and `production` — the published base URL for the mode is built in (`FATOORA_BASE` in `config.ts`). Required only for `mock` |

`ZATCA_HTTP_TIMEOUT_MS` defaults to 15000 and needs no change.

What the owner has to obtain, in order:

1. The organization's **real VAT registration number** from ZATCA, matching the
   legal entity named on the invoices.
2. An **OTP from the Fatoora portal** for each EGS unit being onboarded. It is
   short-lived: generate it at the moment of onboarding, not in advance. It is
   typed into the onboarding screen and is not an environment variable.
3. **Which environment the pilot runs in, and from when.** `simulation` before
   `production` is ZATCA's own path. This is the owner's dated decision, not a
   credential.

After the keys are set and the process restarted, each organization still has to
have its EGS unit onboarded by an admin in that environment before it signs
anything. Setting the environment variables does not onboard an organization.

### 2.3 SMS / OTP — Unifonic (`EXT-005`)

Env keys to set, exactly:

| Key | Set it to |
|---|---|
| `MESSAGING_TRANSPORT` | the literal `unifonic` |
| `MESSAGING_PROVIDER_URL` | Unifonic's REST root for SMS, for example `https://el.cloud.unifonic.com` |
| `MESSAGING_PROVIDER_TOKEN` | the Unifonic **`AppSid`** |
| `MESSAGING_SENDER_ID` | the approved alphanumeric sender name, character for character as registered |
| `MESSAGING_WEBHOOK_SECRET` | the shared secret the delivery-report webhook is HMAC-signed with, the same string on both sides |
| `OTP_TRANSPORT` | the literal `live` (`server/src/auth/config.ts`). Without this, codes are not delivered even when messaging is configured |

`MESSAGING_KEYS` in `config.ts` is the four provider names the server checks;
`MESSAGING_TRANSPORT=unifonic` is the selector. Keys with usable defaults:
`OTP_SMS_CHANNEL` (`sms`), `MESSAGING_PER_NUMBER_PER_HOUR` (`5`),
`MESSAGING_DEFAULT_LOCALE` (`ar`).

What the owner has to obtain, in order:

1. A **Unifonic account** for the organization, and its `AppSid`.
2. **Registration of the sender name with the Communications, Space & Technology
   Commission (CST)**, and the approval reference for the exact sender string. An
   unapproved sender is refused by the provider and surfaces as a 503. This is
   the long-lead item of the three NEEDED providers: start it first.
3. The **delivery-report webhook** configured in Unifonic, pointed at
   `POST /api/v1/webhooks/messaging/unifonic`, signing with the same secret as
   `MESSAGING_WEBHOOK_SECRET`.
4. **Nothing for WhatsApp.** `WHATSAPP_PROVIDER_URL`, `WHATSAPP_PUBLIC_ID` and
   `WHATSAPP_SECRET` are optional on top of SMS. With them empty a WhatsApp send
   refuses and SMS keeps working, and no MVP journey step needs WhatsApp.

Unifonic is the intended provider because it is the adapter this tree ships
(`server/src/integrations/messaging.ts:297`). **Twilio is named in the approved
PRD §5.2 and is not implemented anywhere in this tree.**

### 2.4 What the owner does not need to supply

For the six deferred ledger providers (rows 3–8), for observability (row 9) and
for the OBD bridge (row 11), **there is no credential to supply**, because there
is no adapter to give one to. Obtaining a Najm or Mojaz credential today would
change nothing in this tree. The scope-decision record for all of them is
`project-control/decisions/DEC-MVP-PROVIDER-DEFER.md`.

---

## 3. Where the deployment stands otherwise

The staging API is live at `https://api.salisauto.app`: `GET /health` answers 200
and `GET /ready` answers 200 `ready`. That says the deployment runs. It says
nothing about any provider above, none of which is configured there.

---

## 4. Sources

- `project-control/mvp/INTEGRATION_READINESS.json`, `…/INTEGRATION_READINESS.md`
- `project-control/mvp/MVP_JOURNEY_MANIFEST.json` — `providers`, `journeys`, `outOfScope`
- `project-control/mvp/M0_SCOPE_AND_DECISIONS_2026-11-14.md` — Part 2 §2.4, Part 3 Decision 3
- `server/src/integrations/config.ts`, `server/src/auth/config.ts`
- `server/src/integrations/payments.ts`, `…/messaging.ts`, `…/otp-delivery.ts`
- `server/src/routes/zatca.ts`, `server/src/gov/adapters/registry.ts`
- `docs/17_API_INTEGRATION/EXTERNAL_DEPENDENCY_AUDIT.md` — §A1, §A2, §A3, §A11, §B13, §B17, §B18, §B21
- `docs/gov-access/tam-unidentified-service.md`
- `project-control/completion/evidence/ZATCA_SANDBOX_4018cb962f.log`
