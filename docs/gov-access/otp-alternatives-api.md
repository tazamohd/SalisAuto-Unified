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

`GET /estimates` and `GET /estimates/:code` rows gain four nullable fields, set only on a
`staff_on_behalf` signature: `customerSignedByUserId`, `customerSignedByName` (the staff
member's display name as it was when they signed — stored, so a later rename does not change
it), `customerSignatureNote`, `customerSignatureMethod` (`in_person` · `phone` · `written` ·
`other`). `customerSignatureChannel` is one of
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
  it), 403 `forbidden` (no permission, or **you approved this estimate**), 422 `rule_violated`
  (**the estimate is a `draft`**), plus the shared refusals.
- The `approve` audit row's `after` carries `version` and `totalHalalas` — what was signed.
- Does not approve. Two different people, in either order: `/approve` now also answers 403
  when the approver is the one who signed for the customer (`customerSignedByUserId`), on top
  of the different-approver rule it already had.

## Customer: passkey

Needs `WEBAUTHN_RP_ID` and `WEBAUTHN_ORIGIN` on the server. Unset, every passkey route answers
**503 `external_dependency_unavailable`** naming them.

### Enrol and sign in (existing routes, now used by customers too)

| Method · path | Auth | Body | Success |
|---|---|---|---|
| `POST /auth/biometric/enrol` | session | `{}` | 200 `{ challengeId, options }` (WebAuthn creation options) |
| `POST /auth/biometric/enrol/verify` | session | `{ challengeId, response, name?, otpChallengeId?, otpCode? }` | 201 `{ id, deviceType, backedUp }` |
| `POST /auth/biometric/challenge` | public | `{}` | 200 `{ challengeId, options }` (no `allowCredentials`) |
| `POST /auth/biometric/verify` | public | `{ challengeId, response }` | 200 `{ accessToken, refreshToken, expiresIn, tokenType, user }` |
| `GET /auth/biometric/credentials` | session | — | 200 `{ credentials: [...] }` |
| `DELETE /auth/biometric/credentials/:id` | session | — | 204, or 404 |

**A customer's enrolment needs a fresh code.** Call `POST /auth/customer/pin/request-otp`, then
send its `challengeId` and the texted code as `otpChallengeId` and `otpCode` with
`/enrol/verify`. Missing or wrong: **401 `unauthenticated`** and nothing is stored. The code is
spent before the passkey is checked, so a failed registration needs a new code. This is what stops
a stolen session from enrolling its own authenticator and signing estimates with it. Staff
enrolment is unchanged and ignores both fields.

Errors: 400 `bad_request` (registration expired or not verifiable), 401 `unauthenticated` (customer
code missing or wrong; sign-in assertion refused, same message for every cause), 403 while
impersonating.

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
  refused; the challenge is consumed by any attempt by its own customer — another account
  presenting it does not find it, and does not spend it), 409 `conflict` (estimate changed since the
  options were issued: start again; or already signed), 403, 503, shared refusals.

## Customer: PIN

A PIN is 4–6 digits. When set, one digit repeated (`1111`) and plain ascending or descending
runs (`1234`, `4321`, `987654`) are refused with 400. Five wrong tries (signing and sign-in
share the count, across every device) lock it for 15 minutes. Tries made while locked are
refused without checking the PIN, counted and audited. **The third lock since the PIN was last
set ends it:** every trusted device is revoked and every use answers `reset_required` until the
PIN is set again with a fresh code (`PUT /auth/customer/pin`). Setting or changing it always
needs a fresh code.

### `GET /auth/customer/pin`

- **Who:** the customer. **200:** `{ hasPin: boolean, lockedUntil: ISO | null, resetRequired: boolean, trustedDevices: number }`.
- **Errors:** 403 `forbidden` (not a customer account).

### `POST /auth/customer/pin/request-otp`

- **Who:** the customer. **Body:** none.
- **202:** `{ challengeId, expiresAt, destination }` (`destination` masked, last three digits).
  The code goes to the phone on the customer record, by SMS. The same code also authorizes a
  customer's passkey enrolment (above).
- **Errors:** 400 (no phone on record), 403, 429 `rate_limited` with `retry-after` (resend
  cooldown), 503 `external_dependency_unavailable` (no SMS provider).

### `PUT /auth/customer/pin`

- **Who:** the customer. **Body:** `{ "pin": "4826", "challengeId": ULID, "code": string }`.
- **200:** `{ deviceToken, deviceExpiresAt }`. Sets or replaces the PIN, clears any lock and
  the lock count (ending `resetRequired`), revokes every trusted device, and trusts this one. Keep `deviceToken` in secure device
  storage: it is shown once.
- **Errors:** 400 (body, including a trivial PIN — the code is not spent), 401 `unauthenticated`
  (code wrong, expired or not this account's), 403 (not a customer, or impersonating).

### `POST /auth/customer/pin/devices`

- **Who:** the customer. **Body:** `{ "challengeId": ULID, "code": string }` from `request-otp`.
- **201:** `{ deviceToken, deviceExpiresAt }` — trusts this device for PIN sign-in (90 days).
- **Errors:** 400, 401 (code), 403, 409 `conflict` (no PIN set, or the PIN awaits a reset).

### `GET /auth/customer/pin/devices`

- **Who:** the customer. **Body:** none.
- **200:** `{ devices: [{ id, label, createdAt, lastUsedAt: ISO | null, expiresAt }] }` — the
  caller's own active (not revoked, not expired) trusted devices, newest first. `label` is
  browser and platform with versions dropped (`"Safari on iOS"`, `"Unknown device"` when the
  user-agent says nothing), taken when the device was trusted. Never the device token or its
  digest. Another account's devices are never listed — RLS confines the rows to the account
  itself, staff and the owner included.
- **Errors:** 403 `forbidden` (not a customer account).

### `DELETE /auth/customer/pin/devices/:id`

- **Who:** the customer. **204:** that device is revoked; its token no longer signs in. No code
  needed (it only takes a capability away). Audited as `pin_device_revoked`.
- **Errors:** 404 `not_found` (unknown id, already revoked, or another account's device — one
  answer for all, so the id's existence is not confirmed), 403 (not a customer, or
  impersonating).

### `DELETE /auth/customer/pin`

- **Who:** the customer. **204**, or 404 when none is set. Revokes every trusted device. No code needed.

### `POST /auth/customer/pin/sign-in` (public)

- **Body:** `{ "deviceToken": string, "pin": "4826" }`.
- **200:** `{ accessToken, refreshToken, expiresIn, tokenType, user }` (`refreshToken` is a cookie
  instead in `AUTH_REFRESH_TRANSPORT=cookie` mode, as for every sign-in).
- **Errors:** 400 (body), 401 `unauthenticated` (unknown, expired or revoked device, wrong PIN,
  no PIN, PIN awaiting reset — one message for all), 429 `rate_limited` with `retry-after`
  (locked).
- A device with no token signs in with a code, then calls `/auth/customer/pin/devices`.

### `POST /estimates/:id/sign-with-pin`

- **Who:** the customer, on their own estimate. Staff get 403.
- **Body:** `{ "pin": "4826", "totalHalalas": <the total the customer was shown>, "version":
  <the estimate version the customer was shown> }`. Both are required. Take them from the
  customer's own estimate read (`GET /estimates` or `GET /estimates/:code`): `totalHalalas`,
  and `_version` — row metadata is underscore-prefixed, there is no bare `version` field. `:id`
  accepts the estimate's id or its code.
- **200:** the signature result, `channel: "pin"`, `challengeId: null`.
- **PIN refusals** (plain bodies, not the envelope):
  - **422** `{ signed: false, reason: "wrong_pin", attemptsLeft }` — not 401: the session is
    valid, and a 401 would make a client re-authenticate or sign the customer out
  - 429 `{ signed: false, reason: "locked", retryAfterSeconds }`, with `retry-after`
  - 409 `{ signed: false, reason: "no_pin" }`
  - 409 `{ signed: false, reason: "reset_required" }` — the third lock; set the PIN again
- **Other errors:** 400 (body), 409 `conflict` (total or version differs from the estimate:
  reload — checked before the PIN, so it costs no attempt; or already signed), 403, shared
  refusals.

## Sign-up: PIN and session in the verify answer

### `POST /public/customers/verify-otp` (public, existing)

- **Body:** `{ phone, code, signIn?: boolean, pin?: "4–6 digits" }`.
- Without `signIn` or `pin`: **200 `{ verified: true }`**, unchanged.
- With either: **200** `{ verified: true, accessToken, refreshToken, expiresIn, tokenType, user,
  pinDevice? }`. `pinDevice` = `{ deviceToken, deviceExpiresAt }` when `pin` was sent. The PIN is
  stored only when the code verifies.
- **Errors:** 400 (body, including a malformed or trivial PIN), 401 (code not valid), as before.
- A passkey enrolled from this session still needs a fresh code (see passkey enrolment).
