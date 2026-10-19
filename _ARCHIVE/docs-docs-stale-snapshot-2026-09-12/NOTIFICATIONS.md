# Notifications and Message Delivery

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-NOT-001 |
| Type | Normative |
| Owner | 06 Auth & Security (facts) / 24 Documentation (structure) |
| Source of truth | `server/src/auth/otp.ts`, `server/src/auth/config.ts` |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Error Handling](ERROR_HANDLING.md) · [Operations](OPERATIONS.md) · [Security](system/security/security-architecture.md)

---

## 1. Current state, stated plainly

**No messaging provider is configured in any environment this code has run
in.** There is no email sender, no SMS gateway and no push service wired to the
API. The only message the server has any need to deliver today is a one-time
code.

The UI contains a notification centre surface. It is a UI surface; it is not
backed by a delivery subsystem.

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
| `OTP_TTL_MINUTES` | Code lifetime |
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
| Template catalogue | Bilingual Arabic/English — see [I18N and RTL](I18N_RTL.md) |
| Delivery record | A notification with no persisted delivery attempt cannot be audited or retried |
| Retry and dead-letter policy | Currently undefined |
| Rate limiting per recipient | Distinct from the per-IP limits already in place |
| Preference and opt-out model | Per user, per channel, per event |
| Event taxonomy | Which business events notify whom — not defined anywhere |
| PII handling | Recipients are personal data; retention must be bounded |

Until these exist, any UI that implies a customer will be notified of something
is describing behaviour the system does not have.
