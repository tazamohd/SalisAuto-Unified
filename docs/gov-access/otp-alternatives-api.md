# API: alternatives to a texted code (passkey, PIN, staff on behalf)

Owner request 2026-12-05. The OTP routes (`/estimates/:id/request-approval-otp`,
`/verify-approval-otp`, `/auth/request-otp`, `/auth/verify-otp`, `/public/customers/*`) are
unchanged and always available; everything here is an addition. Decision record:
`DECISIONS.md` ("Customer passkey/PIN signing and staff on-behalf signing"). Zod schemas:
`packages/contract/src/entities/customer-signature.ts`.

All paths are under `/api/v1`. Errors use the shared envelope
`{ error: { code, message, field?, requestId } }` unless a row says otherwise. "Customer" means
a signed-in customer session (data scope `self` with a customer link). Money is integer
halalas.

## Signature result

Every estimate-signing route below answers `200` with:

```json
{ "signed": true, "channel": "passkey" | "pin" | "staff_on_behalf",
  "customerSignedAt": "<ISO>", "challengeId": "<ULID>" | null, "estimateStatus": "<unchanged status>" }
```

The signature never changes `status`; the shop still approves with `POST /estimates/:id/approve`.
The repair gate passes once the estimate is both `approved` and signed, on any channel.

Refusals shared by every estimate-signing route:

| Status | When |
|---|---|
| 404 `not_found` | estimate unknown, in another tenant, or (customer) not theirs |
| 422 `rule_violated` | estimate `rejected` or `expired`, or past `validUntil` |
| 409 `conflict` | already signed by the customer (an alternative never overwrites a signature) |

## Estimate rows

`GET /estimates` rows gain three nullable fields, set only on a `staff_on_behalf` signature:
`customerSignedByUserId`, `customerSignatureNote`, `customerSignatureMethod`
(`in_person` · `phone` · `written` · `other`). `customerSignatureChannel` is one of
`sms` · `passkey` · `pin` · `staff_on_behalf` (`whatsapp` and `email` are reserved).

## Staff: sign on the customer's behalf

### `POST /estimates/:id/sign-on-behalf`

- **Permission:** `signonbehalf:c` (owner, manager, advisor). Everyone else, the customer
  included, gets 403.
- **Body:** `{ "note": string, "method"?: "in_person" | "phone" | "written" | "other" }`. The note
  is trimmed and must be 10–500 characters; it is stored on the estimate and is the audit
  row's reason.
- **200:** the signature result, `channel: "staff_on_behalf"`, `challengeId: null`.
- **Errors:** 400 `bad_request` (note missing, too short or long, unknown method; `field` names
  it), 403 `forbidden`, plus the shared refusals.
- Does not approve. The different-approver rule on `/approve` is unchanged.

## Customer: passkey

Needs `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` on the server. Unset, every passkey route answers
**503 `external_dependency_unavailable`** naming them.

### Enrol and sign in (existing routes, now used by customers too)

| Method · path | Auth | Body | Success |
|---|---|---|---|
| `POST /auth/biometric/enrol` | session | `{}` | 200 `{ challengeId, options }` (WebAuthn creation options) |
| `POST /auth/biometric/enrol/verify` | session | `{ challengeId, response, name? }` | 201 `{ id, deviceType, backedUp }` |
| `POST /auth/biometric/challenge` | public | `{}` | 200 `{ challengeId, options }` (no `allowCredentials`) |
| `POST /auth/biometric/verify` | public | `{ challengeId, response }` | 200 `{ accessToken, refreshToken, expiresIn, tokenType, user }` |
| `GET /auth/biometric/credentials` | session | — | 200 `{ credentials: [...] }` |
| `DELETE /auth/biometric/credentials/:id` | session | — | 204, or 404 |

Enrol right after sign-up by opening the session in the verify answer (`signIn: true`, below).
Errors: 400 `bad_request` (registration expired or not verifiable), 401 `unauthenticated` (sign-in
assertion refused, same message for every cause), 403 while impersonating.

### `POST /estimates/:id/passkey-sign/options`

- **Who:** the customer, on their own estimate. Staff get 403.
- **Body:** `{}`.
- **200:** `{ challengeId, options }` — WebAuthn request options limited to this account's
  passkeys, `userVerification: "required"`. The challenge is bound to this estimate, its
  version and its total; it is single-use and lasts 5 minutes.
- **Errors:** 400 `bad_request` (no passkey on this account), 403, 503, shared refusals.

### `POST /estimates/:id/passkey-sign`

- **Who:** the customer.
- **Body:** `{ "challengeId": ULID, "response": <AuthenticationResponseJSON> }`.
- **200:** the signature result, `channel: "passkey"`, `challengeId` = the answered challenge.
- **Errors:** 400 `bad_request` (challenge spent, issued for another estimate, or assertion
  refused; the challenge is consumed by any attempt), 409 `conflict` (estimate changed since the
  options were issued: start again; or already signed), 403, 503, shared refusals.

## Customer: PIN

A PIN is 4–6 digits. Five wrong tries (signing and sign-in share the count) lock it for 15
minutes. Setting or changing it always needs a fresh code.

### `GET /auth/customer/pin`

- **Who:** the customer. **200:** `{ hasPin: boolean, lockedUntil: ISO | null, trustedDevices: number }`.
- **Errors:** 403 `forbidden` (not a customer account).

### `POST /auth/customer/pin/request-otp`

- **Who:** the customer. **Body:** none.
- **202:** `{ challengeId, expiresAt, destination }` (`destination` masked, last three digits).
  The code goes to the phone on the customer record, by SMS.
- **Errors:** 400 (no phone on record), 403, 429 `rate_limited` with `retry-after` (resend
  cooldown), 503 `external_dependency_unavailable` (no SMS provider).

### `PUT /auth/customer/pin`

- **Who:** the customer. **Body:** `{ "pin": "4826", "challengeId": ULID, "code": string }`.
- **200:** `{ deviceToken, deviceExpiresAt }`. Sets or replaces the PIN, clears any lock,
  revokes every trusted device, and trusts this one. Keep `deviceToken` in secure device
  storage: it is shown once.
- **Errors:** 400 (body), 401 `unauthenticated` (code wrong, expired or not this account's),
  403 (not a customer, or impersonating).

### `POST /auth/customer/pin/devices`

- **Who:** the customer. **Body:** `{ "challengeId": ULID, "code": string }` from `request-otp`.
- **201:** `{ deviceToken, deviceExpiresAt }` — trusts this device for PIN sign-in (90 days).
- **Errors:** 400, 401 (code), 403, 409 `conflict` (no PIN set).

### `DELETE /auth/customer/pin`

- **Who:** the customer. **204**, or 404 when none is set. Revokes every trusted device. No code needed.

### `POST /auth/customer/pin/sign-in` (public)

- **Body:** `{ "deviceToken": string, "pin": "4826" }`.
- **200:** `{ accessToken, refreshToken, expiresIn, tokenType, user }` (`refreshToken` is a cookie
  instead in `AUTH_REFRESH_TRANSPORT=cookie` mode, as for every sign-in).
- **Errors:** 400 (body), 401 `unauthenticated` (unknown, expired or revoked device, wrong PIN,
  no PIN — one message for all), 429 `rate_limited` with `retry-after` (locked).
- A device with no token signs in with a code, then calls `/auth/customer/pin/devices`.

### `POST /estimates/:id/sign-with-pin`

- **Who:** the customer, on their own estimate. Staff get 403.
- **Body:** `{ "pin": "4826", "totalHalalas": <the total the customer was shown> }`.
- **200:** the signature result, `channel: "pin"`, `challengeId: null`.
- **PIN refusals** (plain bodies, not the envelope):
  - 401 `{ signed: false, reason: "wrong_pin", attemptsLeft }`
  - 429 `{ signed: false, reason: "locked", retryAfterSeconds }`, with `retry-after`
  - 409 `{ signed: false, reason: "no_pin" }`
- **Other errors:** 400 (body), 409 `conflict` (total differs from the estimate: reload; or
  already signed), 403, shared refusals.

## Sign-up: PIN and session in the verify answer

### `POST /public/customers/verify-otp` (public, existing)

- **Body:** `{ phone, code, signIn?: boolean, pin?: "4–6 digits" }`.
- Without `signIn` or `pin`: **200 `{ verified: true }`**, unchanged.
- With either: **200** `{ verified: true, accessToken, refreshToken, expiresIn, tokenType, user,
  pinDevice? }`. `pinDevice` = `{ deviceToken, deviceExpiresAt }` when `pin` was sent. The PIN is
  stored only when the code verifies.
- **Errors:** 400 (body, including a malformed PIN), 401 (code not valid), as before.
