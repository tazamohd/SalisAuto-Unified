# Transactional email relay — open questions

Register row: **G-27**. Written by the external-dependency audit, 2026-11-18.
Third-party commercial dependency. Not a government API, and no licence is required
to send transactional email — the obligations are domain authentication, content rules
and the PDPL.

## Status: adapter built, unconfigured, refusing with a named key list

### Where our code stops

| What | File:line | What it does |
|---|---|---|
| Live send | `server/src/integrations/email.ts:85-120` | `nodemailer.createTransport` (`:88`), TLS required by default, `sendMail` at `:106` |
| Refusal | `server/src/integrations/email.ts:46-56`, `:58` | `EmailUnavailable` → 503 `external_dependency_unavailable`, naming `SMTP_HOST`, `EMAIL_FROM`, `APP_PUBLIC_URL` |
| Relay refusal | `server/src/integrations/email.ts:128` | 503 `external_dependency_unavailable`; the ledger row is marked `failed`, not `sent` |
| Selection | `server/src/integrations/email.ts:131-141` | `unconfigured` | `mock` | `smtp`; `smtp` with a credential missing stays unconfigured and never falls back to the mock |

### What it sends

One-time codes, password-reset links (`/reset-password?token=…`), staff invite links
(`/invite-acceptance?token=…`), payment receipts (`POST /receipts/:id/email`) and
new-device security alerts. Each message is Arabic or English with a text part and an
HTML part; the HTML carries `dir="rtl" lang="ar"` for Arabic.

The System Settings screen (`app/src/screens/settings/SystemSettings.tsx`) surfaces the
same honesty to the garage owner: while the `email` entry of
`GET /diagnostics/integrations` reports `configured: false`, a warning banner there says
that password-reset emails and staff invitations cannot be sent, and lists the env keys
the deployment has to set. The banner adds no endpoint and no credential.

**A reset link and an invite link are credentials.** That is why TLS is required by
default (`SMTP_REQUIRE_TLS=true`, or `SMTP_SECURE=true` for port 465): a relay that
will not upgrade the connection is refused rather than being handed a token in clear
(`server/src/integrations/email.ts:88-96`).

### Rate limiting and the shared ledger

Email draws on the **same** `message_deliveries` ledger and the same
per-recipient hourly budget as SMS, so a public forgot-password form cannot be used to
mail-bomb an address. Email counts against `MESSAGING_PER_NUMBER_PER_HOUR`'s sibling
rule even though the key name says "number".

### The link base is guarded, not trusted

`APP_PUBLIC_URL` is validated at boot (`server/src/security/public-base-url.ts`): a
query string or a fragment is refused, and in production the origin must be `https:`
on a public host. Both reset and invite links append `?token=…`, and a base that
carried its own query would swallow the token. `server/tests/email-delivery-boundary.test.ts`
pins the boot guards and the end-to-end link.

### Credentials, by name only

`EMAIL_TRANSPORT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS`,
`SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `APP_PUBLIC_URL`.

## KSA authorization and compliance evidence the owner must obtain

1. **Sending-domain authentication.** SPF, DKIM and DMARC records for the domain in
   `EMAIL_FROM`. `deploy/email/SENDING_DOMAIN.md` is the operator checklist; the
   pre-flight is `tools/email/sending-domain-check.mjs`, which checks the environment
   and public DNS **without sending mail** and without printing the mailbox, the
   password or a token.
2. **The relay's terms**, and its retention for message bodies. A transactional relay
   sees staff and customer email addresses and, for a short time, a reset token.
3. **What is commercial.** Any marketing or bulk message is **not** transactional and
   falls under the consent rules of G-07 and
   `docs/gov-access/marketing-consent-pdpl.md`. The current adapter sends only the
   five transactional purposes above; that boundary should stay explicit.
4. **No licence claim.** Nothing in this repository asserts that a relay is
   KSA-authorized, and this audit did not verify one.

## Data residency and PDPL

Email addresses and names are personal data. A reset token is a credential with a
short life, and the relay is a processor of it. If the relay stores or processes
message bodies outside the KSA, the transfer basis must be recorded under G-07. The
owner should pick a relay that states its region, or state ours.

## Owner actions, in order

1. Choose the relay and the sending domain; register `EMAIL_FROM` on that domain.
2. Run the pre-flight and record the SPF/DKIM/DMARC evidence.
3. Set the `EMAIL_*` and `SMTP_*` names and `APP_PUBLIC_URL`; restart; read
   `GET /diagnostics/integrations` and confirm `email` is configured.
4. Send one message in Arabic and one in English to a real mailbox, and record a
   refusal as well as a delivery — the checklist says delivery evidence cannot be
   proven by the pre-flight.

## Does the MVP need it?

**Yes.** Password reset, staff invitation and receipt email are on MVP paths, and
without them a staff account cannot be invited and a customer cannot recover a
password. The code is complete and tested; only the relay and the domain are
missing. This is a procurement task, not an engineering task.
