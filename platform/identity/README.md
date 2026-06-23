# platform/identity — service module scaffolding

> Status: **scaffolding only.** The contract surface (README, `index.ts`,
> `types.ts`, `errors.ts`) is concrete. Implementations of `login`, `signup`,
> `verifyTwoFactor`, `oauthCallback`, `refresh`, `resolvePrincipal`, etc. land
> via Plan **BP-IDENTITY-S2** (owner: `backend-platform-lead`), gated by
> `security-lead` (ADR-0003 hard gate).

## What this module is

The Identity rail. One account per human (`identity_users`) serving SALIS
admin, provider portals, and the consumer mobile app. Implements signup,
login (web cookie + mobile refresh), 2FA (TOTP + recovery), OAuth
(Apple/Google/Nafath), session lifecycle, KYC tiers, and PDPL erasure over
the `identity_*` tables in `platform/schema/identity.ts`.

## What this module is NOT

- **Not** SALIS's per-tenant RBAC. Garage-staff permissions stay in SALIS
  (`users.role`). This module only governs cross-mini-app capabilities via
  `identity_roles`.
- **Not** the session transport. The BFF decides cookie vs bearer; this module
  issues/validates the underlying session records.

## Security obligations (from the SEC-S2 review, items 9-17)

| # | Obligation | Where |
|---|---|---|
| 9 | Tokens hashed before storage (sessions SHA-256 hex; credentials/recovery argon2id). Unit test asserts `length===64` ascii-hex. | `login`, `refresh`, `enrollTwoFactor` |
| 10 | OAuth nonce claimed atomically; reject on 0 rows. | `oauthCallback` |
| 11 | PDPL erasure: shred KYC ciphers, hash-copy identifiers to audit, revoke sessions. | `deleteUser` |
| 12 | 2FA freshness window enforced on sensitive endpoints. | `resolvePrincipal(requireTwoFaWithin)` |
| 13 | Every sensitive event writes `identity_audit_log` with ip + user_agent. | all |
| 14 | Envelope encryption with KMS key version on every cipher row. | KYC, OAuth tokens (ADR-0009) |
| 15 | PII scrubber on free-form text before storage. | profile, audit detail |
| 16 | `identity_salis_link` writes restricted to migration role. | (migration tool, not this module) |
| 17 | Cross-tenant role check before exposing cross-tenant data. | `resolvePrincipal` |

## Anti-enumeration policy

Login collapses *all* failure reasons — unknown email, wrong password, locked,
inactive — into a single `InvalidCredentialsError`. The real reason is written
to `identity_audit_log` (never returned). Signup MAY surface
`IdentifierTakenError` because the user is asserting their own identifier.

## Password lifecycle (SALIS migration)

Verifies bcrypt(10) OR argon2id by PHC prefix. On a successful bcrypt login it
opportunistically rehashes to argon2id (insert new credential + revoke old),
setting `LoginResult.rehashed=true`. No user is ever forced to reset.
Full lifecycle: `platform/docs/salis-identity-migration.md` §4.

## Files

```
platform/identity/
├── README.md     ← you are here
├── index.ts      ← public API; signatures + NotImplementedError stubs
├── types.ts      ← I/O types (branded Email/PhoneE164/Uuid/ClientId)
└── errors.ts     ← typed error taxonomy (anti-enumeration aware)
```

Plan BP-IDENTITY-S2 fills `index.ts` and adds: `login.ts`, `signup.ts`,
`oauth.ts`, `twofa.ts`, `sessions.ts`, plus the SALIS auth adapter that makes
`gms/server/auth.ts` a thin caller of this module (migration Phase E).

## Concretely landed in scaffolding

- `types.ts` — full I/O types with branded primitives.
- `errors.ts` — taxonomy with HTTP status hints + anti-enumeration design.
- `index.ts` — every public op with full signature, doc, throws-list, and the
  step-by-step algorithm for `login` / `oauthCallback` in JSDoc.

## Deferred to BP-IDENTITY-S2

- Function bodies (all `NotImplementedError`).
- `login.ts` / `signup.ts` / `oauth.ts` / `twofa.ts` / `sessions.ts`.
- The SALIS `auth.ts` adapter (migration Phase E).
- argon2id / SHA-256 / TOTP library wiring.
- Test suite (qa-lead, Plan QA-STRATEGY-S2).
