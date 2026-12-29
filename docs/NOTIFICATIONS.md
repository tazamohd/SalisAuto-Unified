# Notifications and Message Delivery

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-NOT-001 |
| Type | Normative |
| Owner | 06 Auth & Security (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/auth/otp.ts`, `server/src/auth/config.ts`, `server/src/notifications/` |
| Generated | No |
| Last verified | 2026-10-03 |

Related: [Error Handling](ERROR_HANDLING.md) · [Operations](OPERATIONS.md) · [Security](system/security/security-architecture.md)

---

## 1. Current state, stated plainly

**No email sender or SMS gateway is configured in any environment this code
has run in.** The one SMS the server needs to send is a one-time code (§4).

**Push exists, unconfigured by default.** `server/src/notifications/` registers
device tokens (`device_tokens`, own-scope RLS), keeps a per-user, per-category
push preference, and delivers through Firebase Cloud Messaging (Android) and
the Apple Push Notification service (iOS). Without their keys the transport is
`unconfigured`: every push is reported as skipped, never as delivered.

The Notification Center reads the tenant `notifications` feed
(`drizzle/0023`), which four product events now write to (§6). A push carries
only a per-category template in the device's language and the row's id — never
a name, a plate, an amount or a code (`notifications/templates.ts`).

This document describes the delivery contract that exists, and lists what a
real notification capability would require. It does not describe features that
are not there.

---

## 2. The refusal principle

The default OTP transport **fails, visibly**, with a 503 naming what is
missing:

> One-time codes cannot be delivered: this deployment has no messaging
> provider.

Nothing returns a cheerful 200 for a message that was never sent. A user told
"we have sent you a code" who then waits for a code that does not exist is a
worse failure than an honest error, and it is far harder to diagnose.

The same principle governs the OBD bridge (`server/src/integrations/config.ts`)
and is the reason `external_dependency_unavailable` maps to 503 rather than
500 — see [Error Handling](ERROR_HANDLING.md).

---

## 3. The transport contract

```ts
interface OtpTransport {
  readonly name: string
  readonly configured: boolean
  send(message: { channel: OtpChannel; destination: string; code: string }): Promise<void>
}
```

`send` delivers, or throws `TransportUnavailable`. It never returns quietly
having done nothing.

| Transport | Behaviour |
|-----------|-----------|
| `unconfigured` (default) | Throws `TransportUnavailable` with the keys that are missing |
| development | Writes the code to the server log and states on every send that it is a development transport |

Channels: `email`, `sms`, and `reset` — the last being a password-recovery
challenge whose destination is a user id rather than an address.

Selected by `OTP_TRANSPORT`. A populated provider URL is not enough to make a
transport live; an adapter has to exist.

---

## 4. One-time code handling

Three things the OTP module refuses to do:

1. **Store a code.** `otp_challenges.code_hash` holds a SHA-256 of the code,
   never the code. A plaintext OTP column is a credential at rest with a
   short exploitation window and an unbounded retention period.
2. **Pretend a code was sent.** See §2.
3. **Allow unlimited guesses.** A six-digit code is 10^6 — minutes of guessing
   without a limit. Attempts are counted on the row and the challenge dies at
   the cap.

| Setting | Purpose |
|---------|---------|
| `OTP_TTL_MINUTES` | Code lifetime. Must be 10 while `OTP_TRANSPORT=live` sends texts: the registered SMS wording states 10 minutes, and the server refuses to start otherwise |
| `OTP_MAX_ATTEMPTS` | Guess cap before the challenge dies |
| `OTP_RESEND_SECONDS` | Resend throttle (60 seconds per the handoff spec) |
| `PASSWORD_RESET_TTL_MINUTES` | Reset-challenge lifetime |

Codes and their hashes are redacted from logs at the serialiser
(`*.codeHash`, `req.body.otp`) — see [Observability](OBSERVABILITY.md).

---

## 5. What a real notification capability would require

Not present today. Listed so the gap is specified rather than implied:

| Requirement | Note |
|-------------|------|
| Provider adapters | Email and SMS, each reporting `configured` honestly |
| Saudi SMS sender registration | Regulatory, not technical |
| Template catalogue | Push: bilingual per category (`notifications/templates.ts`). SMS: the nine texts registered with the provider (`REGISTERED_SMS` in `integrations/templates.ts`), word for word |
| Delivery record | A notification with no persisted delivery attempt cannot be audited or retried |
| Retry and dead-letter policy | Currently undefined |
| Rate limiting per recipient | Distinct from the per-IP limits already in place |
| Preference and opt-out model | Push: per user, per category (`notification_preferences`). Other channels: none |
| Event taxonomy | Four staff events defined (§6); none notifies a customer yet |
| PII handling | Recipients are personal data; retention must be bounded |

Until these exist, any UI that implies a customer will be notified of something
is describing behaviour the system does not have.

---

## 6. Product events

`server/src/notifications/events.ts`. Each event writes one row to the
`notifications` feed and pushes it to the recipients who want it. Recipients
are active staff of the record's branch holding one of the listed roles,
minus the person who acted.

| Event | Fired by | Category | Recipients |
|-------|----------|----------|------------|
| Job ready for delivery | `POST /jobs/:id/transition`, `qc` → `delivery` (QC passed) | `job` | advisor, frontdesk, manager |
| Customer approved an estimate | `POST /estimates/:id/verify-approval-otp`, once the signature is written | `job` | advisor, manager |
| Invoice paid in full | `POST /invoices/:id/payments`, on the payment that settles the balance | `invoice` | owner, manager, accountant |
| Part at or below its reorder point | `POST /inventory/:id/movement`, on the movement that crosses the point | `stock` | parts, procurement, manager |

Rules every producer keeps:

- **After the commit.** The event is filed once the route's own transaction
  has committed, and a fault in filing it is logged and swallowed. A booked
  payment never becomes a 500 because a push provider is down.
- **Filed by the system.** Rows are written under a system principal
  (`NOTIFIER_USER_ID`) scoped to the record's branch, so a customer's action
  (signing an estimate) can reach staff: a `customer` principal is denied the
  feed by `r_self`.
- **Once.** An idempotent replay returns the stored response and files
  nothing; a stock alert fires on the crossing movement, not on every movement
  while the part stays low.
- **Both languages.** The row's title is a fixed English phrase the app
  translates with `t()` (`app/src/data/notification-events.ts`, Arabic in
  `ar-supplement.ts`); the message is the record's reference, which reads the
  same in either language.

Customers are not notified by any event yet. The `notifications` feed is
staff-only, and a per-customer inbox does not exist; a push to a customer
would point at a row they cannot open.
