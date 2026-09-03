# SALIS Super App — Architecture (S1 round)

This document defines the **C4 views** (context → containers → components) for the SALIS
automotive super app as scoped in `platform/README.md` and the five ADRs in
`platform/docs/ADRs.md`. It also specifies the **integration contracts** between the new
shared rails and SALIS AUTO (`gms/`), the external KSA/payment systems, and the in-flight
booking flow that proves Wave-1.

> Scope of this doc: **Identity** and **Wallet/Ledger** rails (the two extracted in S0).
> Notifications, Orders, Catalog, and Dispatch appear as placeholders so the boundaries
> are visible, but their internal design is out of scope until their wedge ships
> (ADR-0004 sequence).
>
> Conventions: Mermaid diagrams (rendered by GitHub + docs portals); ≤ 15 nodes per
> diagram (sub-views split when needed); every cross-component line is annotated with the
> transport (sync REST / async event / WebSocket / DB read).

---

## 1. Context diagram (C4 L1)

People and external systems that exchange data with the super app.

```mermaid
graph TB
  %% Human actors
  Consumer["Car owner<br/>(Expo mobile app)"]
  GarageStaff["Garage staff<br/>(SALIS web)"]
  FleetAdmin["Fleet admin<br/>(B2B web — future)"]
  Supplier["Parts supplier<br/>(supplier portal — future)"]
  PlatformStaff["Platform staff<br/>(ops, support, security)"]

  %% The system under design
  SuperApp(("SALIS Super App<br/>shared rails + SALIS AUTO + mini-apps"))

  %% External systems
  Stripe["Stripe / PayPal<br/>(legacy B2B charges in SALIS)"]
  KsaPsp["mada / STC Pay / Apple Pay<br/>via SAMA-licensed PSP partner"]
  Nafath["Nafath / Absher / Yakeen<br/>(KSA national ID + KYC)"]
  Zatca["ZATCA Fatoora Ph2<br/>(e-invoicing)"]
  Twilio["Twilio SMS / Email / FCM / APNs"]
  TgaWasl["TGA / Wasl<br/>(roadside, fleet — Wave 2)"]

  Consumer -- "HTTPS / WS<br/>(mobile)" --> SuperApp
  GarageStaff -- "HTTPS<br/>(SALIS web)" --> SuperApp
  FleetAdmin -- "HTTPS<br/>(fleet web)" --> SuperApp
  Supplier -- "HTTPS" --> SuperApp
  PlatformStaff -- "HTTPS<br/>(admin)" --> SuperApp

  SuperApp -- "REST + webhook" --> Stripe
  SuperApp -- "REST + webhook" --> KsaPsp
  SuperApp -- "OIDC / OAuth2" --> Nafath
  SuperApp -- "REST (invoice clearance)" --> Zatca
  SuperApp -- "SMS / push / email" --> Twilio
  SuperApp -- "REST<br/>(Wave 2)" --> TgaWasl
```

Notes:
- **PSP-licensed partner** is the legal seat for stored-value (SAMA rule). Our wallet
  ledger is internal accounting; the PSP holds the regulated balance. See ADR-0002 +
  open question **OQ-3**.
- **Stripe/PayPal** remain in SALIS for direct B2B charges during the migration; they
  do not flow through the wallet in Phase 1 (ADR-0003 sequencing).
- **PDPL data residency:** the platform Postgres lives inside KSA (open question **OQ-2**
  on which provider).

---

## 2. Container diagram (C4 L2)

The deployable units and the transports between them. **The platform monolith is where
the rails live**, sitting next to (not replacing) the SALIS monolith during Phase 1.

```mermaid
graph TB
  %% Clients
  Mobile["Consumer mobile<br/>React Native / Expo"]
  SalisWeb["SALIS web<br/>React 18 + Vite<br/>(existing — gms/client)"]
  FleetWeb["Fleet web<br/>(Wave 2)"]

  %% BFF / gateway
  BFF["BFF / API gateway<br/>Express + TS<br/>(platform/bff — future)"]

  %% The two monoliths
  Platform["Platform monolith<br/>Express + TS<br/>(platform/identity, wallet,<br/>notifications, orders)"]
  Salis["SALIS monolith<br/>Express + TS<br/>(gms/server — existing)"]

  %% Stores
  PgPlatform[("Postgres<br/>(platform schemas:<br/>identity_*, wallet_*)")]
  PgSalis[("Postgres<br/>(SALIS schemas:<br/>users, garages, jobs…)")]
  Redis[("Redis / Upstash<br/>(sessions cache, geo,<br/>BullMQ — future)")]

  %% Externals
  PSP["mada PSP partner<br/>+ Stripe / PayPal"]
  Nafath["Nafath / Absher"]
  Push["Twilio / FCM / APNs"]

  %% Client → gateway
  Mobile -- "HTTPS (JSON)<br/>WSS (live tracking)" --> BFF
  FleetWeb -- "HTTPS" --> BFF
  SalisWeb -- "HTTPS<br/>(cookie session)" --> Salis

  %% Gateway → monoliths
  BFF -- "sync REST" --> Platform
  BFF -- "sync REST<br/>(booking proxy)" --> Salis

  %% Phase-1 bridge: SALIS web auth → platform identity via thin adapter
  Salis -- "sync REST (auth)<br/>identity adapter" --> Platform

  %% Data
  Platform --- PgPlatform
  Salis --- PgSalis
  Platform -. "cache: sessions,<br/>idempotency keys" .- Redis

  %% Externals
  Platform -- "REST + webhook<br/>(idempotent)" --> PSP
  Platform -- "OIDC redirect" --> Nafath
  Platform -- "async (queue)" --> Push
```

Decisions encoded in this diagram:

| Choice | Rationale |
|---|---|
| **Two Postgres instances** (`platform/*` schemas separate from SALIS `users`/`jobs`) | Bounded blast radius for the wallet; cleaner PDPL classification; deferred merge if a monorepo lands. Forced trade-off: cross-DB joins are out — Identity ↔ SALIS goes via REST + the `identity_salis_link` table. See **OQ-1**. |
| **One platform Postgres** (not "Identity DB" + "Wallet DB") | ADR-0001 modular monolith: one deploy, one DB until load forces extraction. Wallet integrity is enforced inside the same transactional boundary as identity (e.g. session 2FA check before posting a wallet tx). |
| **Redis present but not on the critical path of MVP** | ADR-0001: don't over-provision. Sessions can live in Postgres (already do in SALIS). Promoted to critical-path when dispatch is extracted (Wave 2). |
| **BFF added even though Phase 1 only has SALIS web + mobile** | One API surface for 3+ clients (Stack doc). SALIS web keeps its cookie-session path to its own server; only mobile and future fleet web go via BFF in Phase 1. |
| **Async fan-out only to push / SMS / email** | Webhooks from payment rails are sync REST (replied 2xx fast, processed in the request). Outbound notifications use a queue because Twilio/FCM latency is variable. |

---

## 3. Component diagram (C4 L3) — platform monolith

What lives inside `platform/`. Two of the four rails (Identity, Wallet) are implemented
in S1; Notifications and Orders are scaffolded with their interfaces declared so
mini-apps can program against the contract.

```mermaid
graph TB
  subgraph Platform["platform/ monolith"]
    direction TB

    BFF["bff/<br/>API gateway<br/>(route + auth middleware)"]

    subgraph Identity["identity/ rail"]
      IdAuth["AuthService<br/>(password, OAuth, OTP)"]
      IdSession["SessionService<br/>(web cookie + mobile JWT)"]
      IdKyc["KycService<br/>(Nafath / Absher)"]
      IdRbac["RoleService<br/>(platform-tier RBAC)"]
    end

    subgraph Wallet["wallet/ rail"]
      WalLedger["LedgerService<br/>postTransaction()<br/>(double-entry, idempotent)"]
      WalHolds["HoldService<br/>(authorize / capture / release)"]
      WalRails["RailAdapters<br/>(Stripe, mada, STC Pay…)"]
      WalRecon["ReconciliationJob<br/>(nightly drift check)"]
    end

    subgraph Notif["notifications/ (placeholder)"]
      NotHub["NotificationHub<br/>(push/SMS/email/in-app)"]
    end

    subgraph Orders["orders/ (placeholder — Wedge 1)"]
      OrdBooking["BookingOrchestrator<br/>(holds → SALIS job → capture)"]
    end
  end

  BFF -- "sync" --> IdAuth
  BFF -- "sync" --> IdSession
  BFF -- "sync" --> OrdBooking

  IdAuth -- "issues" --> IdSession
  IdAuth -- "verifies via" --> IdKyc
  IdKyc -- "OIDC" --> Nafath["Nafath / Absher"]

  OrdBooking -- "sync<br/>postTransaction()" --> WalLedger
  OrdBooking -- "sync<br/>authorize / capture" --> WalHolds
  OrdBooking -- "sync REST<br/>(job-card create)" --> Salis["SALIS monolith"]
  OrdBooking -- "async event" --> NotHub

  WalHolds -- "writes via" --> WalLedger
  WalRails -- "webhook → posts via" --> WalLedger
  WalRecon -- "reads journal_lines" --> WalLedger

  %% Cross-consumer: SALIS still authenticates against Identity
  Salis -- "sync REST<br/>(identity adapter)" --> IdAuth
```

Key component rules:

- **`postTransaction()` is the only writer** to `wallet_journal_lines`. Holds, rails,
  reconciliation — all of them call it. This enforces ADR-0002's invariants at one
  choke point.
- **SALIS calls Identity, not the other way around.** During Phase 1, SALIS's existing
  `gms/server/auth.ts` becomes a thin adapter that delegates the LocalStrategy and
  session lookup to `platform/identity/` (see §4 contract). This is reversible if the
  migration takes longer than expected (ADR-0003 consequence).
- **`identity_salis_link`** (already in the schema) is the bridging table that maps
  `identity_users.id` → SALIS's legacy `users.id` (`varchar` in `gms/shared/schema.ts`).
  It is **only** populated for users that pre-existed in SALIS; net-new consumer mobile
  signups don't get a row.
- **BookingOrchestrator** is the first mini-app and lives under `orders/` because it
  consumes the `orders` rail's shape. Its inner flow (hold → SALIS job → capture) is
  defined in §4.3.

---

## 4. Integration contracts

For each integration, the contract specifies: who calls whom, transport, idempotency,
auth, error handling, and where the state lives.

### 4.1 Identity ↔ SALIS — Phase-1 migration adapter

**Direction:** SALIS (`gms/server/auth.ts`) calls Platform Identity.

**Why:** ADR-0003 requires one identity source of truth before mobile ships. SALIS's
existing Passport.js + `connect-pg-simple` session table must become a thin adapter so
the SALIS UX doesn't change.

| Aspect | Contract |
|---|---|
| Transport | Sync REST, server-to-server, same VPC. `Authorization: Bearer <service_token>` (a row in `identity_sessions` with `kind='service_token'`). |
| Migration table | `identity_salis_link(identity_user_id, salis_user_id, salis_garage_id, linked_at)` — already in `platform/schema/identity.ts:481-497`. One row per migrated user. |
| Login flow | SALIS `LocalStrategy.verify()` (currently `auth.ts:53-90`) becomes: `POST /identity/v1/sessions { email, password, client_id: "salis-web" }` → Identity returns `{ identity_user_id, salis_user_id, session_token }`. The SALIS Express session stores `salis_user_id` (unchanged) AND the new `identity_user_id`. |
| Session lookup | SALIS's existing `passport.deserializeUser` calls `GET /identity/v1/sessions/me` with the session token. Identity returns the canonical user record. SALIS continues to read its own `users` row for tenant data. |
| 2FA | Once mobile launches, the 2FA challenge moves into Identity. Until then, SALIS's existing 2FA flow (where present) is retained but mirrors `two_fa_satisfied_at` onto the Identity session via a status PATCH. |
| Migration semantics | **Lossless.** Existing SALIS users get a row in `identity_users` with `kind='garage_staff'` and `status='active'`; their bcrypt hash is copied verbatim into `identity_credentials.secret` with `kind='password'` (argon2 hashes for new users; bcrypt-tagged hashes accepted by `AuthService` for legacy rows, rehashed on first successful login). No password resets. |
| Idempotency | The migration job is run once; an idempotency key per `salis_user_id` prevents duplicate `identity_users` rows on rerun. |
| Failure modes | If Identity is down, SALIS returns `503` on login (no fallback to local-only auth). Logout calls are best-effort: if Identity is unreachable, SALIS clears its cookie locally and queues a session-revoke event. |
| Rollback | Phase 1 is reversible: the adapter is a feature flag. Flip it off → SALIS reverts to its local Passport path; `identity_salis_link` rows remain (harmless). |

**Open work for backend-platform-lead:** define the OpenAPI for the four Identity endpoints
(`POST /sessions`, `GET /sessions/me`, `PATCH /sessions/{id}/2fa`, `POST /users/migrate`)
in `platform/identity/openapi.yaml` when extraction starts.

### 4.2 Wallet ↔ Stripe / PayPal / mada PSP

**Direction:** Bidirectional. Outbound = charge/payout/refund commands; inbound = webhooks.

| Aspect | Contract |
|---|---|
| Outbound (charge) | `RailAdapter.charge({ amount_minor, currency, idempotency_key, source })` → returns `{ external_ref_id, status }`. The adapter creates a row in `wallet_external_movements` and calls `postTransaction({ kind: 'topup', idempotencyKey: <PSP-call-id>, … })`. |
| Idempotency | Two layers: (a) **PSP-side** idempotency key (`Idempotency-Key` header for Stripe, mada equivalent); (b) **ledger-side** `wallet_transactions.idempotency_key` unique per `(origin_app, idempotency_key)`. A retried call posts at most one tx. |
| Inbound webhook | `POST /platform/v1/wallet/webhooks/{rail}` — Express handler verifies signature, parses event, dedupes against `wallet_external_movements (rail, rail_op, external_ref_id)` unique index, then calls `postTransaction()`. Responds 2xx immediately on duplicate (idempotent). |
| Retry semantics | The PSP retries until it gets 2xx. Our handler is idempotent and side-effect-free on replay. **No background queue** for inbound — Stripe/mada expect synchronous ack. |
| Webhook signature | Stripe: `Stripe-Signature` HMAC; mada: per-PSP contract (likely shared-secret HMAC); PayPal: WebhookEvent verify API. Failures return 400 (not 500) so the PSP marks malformed events and doesn't retry forever. |
| Reversal flow | Stripe `charge.refunded` → posts a `kind='refund'` transaction with `reversesTxId` pointing at the original `topup` tx. Original is marked `status='reversed'`. |
| Disputes / chargebacks | Recorded as a separate `wallet_external_movements` row with `rail_op='dispute'`; freezes the user's `hold` and `cash` accounts pending ops review (status moves to `frozenAt` on those accounts). |
| Currency | Stripe = USD/EUR (B2B legacy). mada = SAR only. The ledger enforces matching currency per tx via DB check; cross-currency requires a FX bridge tx (out of scope in Phase 1). |
| PCI scope | We never touch card PANs. mada PSP hosted fields (or 3DS redirect) collect them; we receive a token + the `external_ref_id`. Wallet schema stores zero PAN data. |

### 4.3 Wallet ↔ Booking flow (Wedge 1)

**Direction:** BookingOrchestrator drives the choreography.

Sequence — happy path:

1. Consumer taps "Book service" in mobile → BFF → `BookingOrchestrator.create(input)`.
2. **Authorize hold:** `WalHolds.authorize({ userId, amount_minor, currency, originApp:'booking', originRefKind:'booking', originRefId, expiresAt: now+30min })`.
   - Internally calls `postTransaction({ kind: 'booking_authorize', lines: [debit user.hold +X, credit user.cash +X] })`.
   - Returns `{ hold_id, authorize_tx_id }`.
3. **Create job in SALIS:** `POST gms/api/jobs` (existing SALIS endpoint), payload includes `{ identity_user_id, hold_id }`. SALIS persists the job-card and returns `{ job_id }`. BookingOrchestrator writes `booking { id, job_id, hold_id }`.
4. **On service completion** (garage marks job done in SALIS → SALIS emits an `Order.completed` event over an internal HTTP webhook → BookingOrchestrator):
   - `WalHolds.capture({ holdId, payeeAccountId: garage.payable, platformFee_minor })`.
   - Posts `kind='booking_capture'`: `debit user.hold -X`, `credit garage.payable +(X-fee)`, `credit platform.revenue +fee`.
   - Posts an async event to NotificationHub: `booking.captured`.
5. **On cancellation before completion:** `WalHolds.release({ holdId })` → `kind='booking_release'`: `debit user.hold -X`, `credit user.cash +X`.
6. **On no-show / expiry:** the `holds_expires_idx` sweeper (cron, every minute) picks up holds where `expires_at < now() AND status='active'` and calls `release()` with reason `'expired'`.

Failure modes & idempotency:

| Failure | Behavior |
|---|---|
| SALIS job-create returns 5xx after hold posted | Background compensating job releases the hold within 30 min anyway; orchestrator surfaces "booking failed — funds released" to the user. Idempotency key for hold = `booking_{client_correlation_id}`. |
| Capture is called twice | `wallet_transactions.idempotency_key` unique on `(origin_app='booking', idempotency_key=hold_id+'-capture')` — second call is a no-op. |
| Hold expired before capture | Capture call returns `409 hold_expired`; SALIS job is moved to `payment_failed` status; ops follow-up. |
| Network partition between Wallet & SALIS | BookingOrchestrator persists its own `booking` row first with `status='authorizing'` so the post-mortem trail exists even when both calls fail. |

### 4.4 Identity ↔ Nafath (KYC tier upgrade)

**Direction:** Mobile/web initiates; Nafath is OIDC IdP; KycService writes back.

| Aspect | Contract |
|---|---|
| Trigger | User attempts an action that requires `kyc.tier >= tier2` (e.g. wallet topup above the unverified ceiling, listing as a tow-truck driver). |
| Flow | Mobile → BFF → `KycService.startVerification({ userId })` → returns an OIDC redirect URL (Nafath authorization endpoint). Mobile opens it in an in-app browser. User approves on Nafath mobile app (push from Nafath itself). Nafath redirects back to `bff/identity/kyc/callback` with an auth code. KycService exchanges code for an ID token, verifies signature against Nafath's JWKS, extracts the verified `national_id` claim, and updates `identity_kyc { tier='tier2', national_id_cipher: <envelope-encrypted>, nafath_verified_at: now() }`. |
| Auth | Standard OIDC. Client ID / secret stored in env (vault later). Nafath enforces 2FA on its side. |
| PII | The plaintext national ID never leaves KycService; it's envelope-encrypted with a per-record DEK (KMS-backed; KMS TBD — **OQ-4**). The `national_id_cipher` column stores the cipher; the column is excluded from API responses outside platform-staff scope. |
| Idempotency | Re-starting a verification creates a new authorization request; the callback handler uses Nafath's `nonce` to dedupe replays. |
| Failure modes | Nafath denial → KYC row stays at previous tier; audit log writes `kyc_rejected`. Provider downtime → `503` to client with `retry_after` header. |
| Tier-3 (IBAN/bank) | Out of scope for the Wedge-1 booking flow (only payouts to garages need tier-3). Will be wired separately when payout rail goes live. |

### 4.5 Notifications & Orders — placeholder contracts

Stubbed so mini-apps don't accidentally couple to a future shape.

| Capability | Stable contract |
|---|---|
| `NotificationHub.send({ userId, channel, template, locale, data })` | Async; returns immediately. Channel is `push|sms|email|in_app`. Locale defaults to the user's `identity_users.locale`. Templates live in a DB-backed registry (future). |
| `BookingOrchestrator.create(input)` | See §4.3 above. The contract is **the call**, not its internals — when Orders becomes its own rail, the call signature is preserved. |

---

## 5. Non-functional requirements catalog

NFRs are **per-rail**, with deltas where Wave-2 changes them.

### Availability

| Component | Phase 1 MVP | Wave 2 target | Rationale |
|---|---|---|---|
| Identity | 99.9% (≈ 8.7h / yr) | 99.95% | Login outages block every mini-app, but the consumer audience at MVP is small and recovery is fast. |
| Wallet (ledger) | 99.95% (≈ 4.4h / yr) | 99.99% | Money. Outages block bookings AND erode trust. Higher than Identity because wallet failures are user-visible as failed payments. |
| Wallet (webhook ingest) | 99.9% | 99.95% | PSPs retry for hours; brief downtime is recoverable. |
| BookingOrchestrator | 99.5% | 99.9% | Single mini-app at MVP; we can fall back to direct SALIS booking. |
| SALIS (existing) | unchanged (current SLA) | 99.9% | Inherits whatever SLA SALIS has today. |

### Latency budgets (p95, server-side)

| Path | Budget | Notes |
|---|---|---|
| Identity login (`POST /identity/v1/sessions`) | **< 300 ms** | argon2id verification is the dominant cost (~120 ms target). |
| Identity session lookup (`GET /identity/v1/sessions/me`) | < 50 ms | Cache the parsed session in Redis once it's in the path. |
| Wallet `postTransaction()` | **< 100 ms** | Single DB transaction; journal lines + balance_cached update under one BEGIN. |
| Wallet read (account balance) | < 30 ms | Read from `balance_cached`; reconciliation job catches drift. |
| Booking create end-to-end (authorize + SALIS job-create) | < 800 ms | Two synchronous network hops. |
| KYC start (`/kyc/start`) | < 200 ms | Just issues an OIDC redirect URL. |

### Throughput estimates

| Metric | MVP (Wave 1, KSA only) | Wave 2 |
|---|---|---|
| Daily active consumers | 5–20k | 100–250k |
| Bookings / day | 200–2k | 10–50k |
| Wallet tx / sec (peak) | < 5 | 50–200 |
| Webhook events / sec (peak) | < 2 | 20–100 |
| Identity logins / day | 5–20k | 50–250k |

These are sized to inform pool/replica decisions, not to over-engineer.

### RPO / RTO

| Asset | RPO | RTO | How |
|---|---|---|---|
| Wallet ledger | **≤ 1 min** | **≤ 15 min** | Postgres PITR + cross-AZ replication; manual failover. The ledger is append-only so log replay is safe. |
| Identity users + credentials | ≤ 5 min | ≤ 30 min | Same Postgres cluster; lower tier than ledger because identity state is recoverable from external IdPs and recent backups. |
| Identity sessions | ≤ 1 hour | session reissue is cheap | Acceptable to drop active sessions on disaster (forces relogin). |
| SALIS jobs / inventory | inherited from SALIS today | inherited | Out of scope for this doc. |

Confirming the user's proposed numbers: RPO ≤ 1 min and RTO ≤ 15 min for the wallet are
correct for Phase 1. Tightening to RPO ≤ 30 s would require synchronous standby — defer
until SAMA PSP partner contract specifies it.

### Data residency (PDPL)

- **Production Postgres for `platform/*` schemas must reside in KSA.** Today Neon (used
  by SALIS — `gms/server/db.ts:25`) doesn't have a KSA region. This forces a database
  provider choice for the platform monolith: either a KSA-region managed Postgres
  (STC Cloud, Mobily, OracleCloud KSA) or self-managed on AWS me-central-1. See **OQ-2**.
- SALIS today continues on its current provider; consumer PII (`identity_profiles`,
  `identity_kyc`) is only persisted in the platform DB, so the KSA residency requirement
  binds only the platform side at MVP.
- All cross-border data movement (Stripe, PayPal) is for B2B charges only and stays
  inside SALIS's existing data flow until/unless those rails serve consumers.
- Encryption: at rest (Postgres TDE / volume), in transit (TLS 1.2+), KMS-managed
  envelope encryption for `national_id_cipher`, `iban_cipher`, `access_token_cipher`,
  `refresh_token_cipher`.

### Security gates

- Every change to `platform/identity/` or `platform/wallet/` requires `security-lead`
  sign-off before merge (ADR-0002, ADR-0003).
- Wallet writes are gated by an active session with `two_fa_satisfied_at` within the
  last 15 min (for human-initiated wallet flows). Service tokens are exempt but bounded
  by `client_id` allowlist.
- All inbound webhooks verify signature before parsing payload.

---

## 6. Open questions / decisions deferred

These are **not** decided in S1. Each lists what would force the decision.

| ID | Question | Forces a decision when… | Suggested ADR |
|---|---|---|---|
| **OQ-1** | One Postgres cluster for platform + SALIS, or two? | (a) PDPL audit forces SALIS data into KSA region → unifies clusters; (b) cross-domain JOINs become painful (today blocked by `identity_salis_link` indirection); (c) operational cost of two clusters exceeds threshold. Until then: two. | **ADR-0006: Shared vs separate Postgres for SALIS and platform** |
| **OQ-2** | Which KSA-resident Postgres provider for `platform/*`? (STC Cloud / Mobily / AWS me-central-1 self-managed / OracleCloud KSA) | Before any production consumer PII lands. Realistically: before the mobile beta. | **ADR-0007: KSA Postgres hosting** |
| **OQ-3** | Which SAMA-licensed PSP partner for stored value, and what's the legal accounting split between our internal ledger and the PSP's regulated balance? | Hard gate before any consumer can hold a wallet balance. The `business-analyst` track is already accelerating this (per S0 next-steps in `platform/README.md`). | **ADR-0008: Stored-value PSP partner & ledger ownership** |
| **OQ-4** | KMS for envelope encryption (national_id, IBAN, OAuth tokens) — bring our own AWS KMS, use STC Cloud KMS, or HashiCorp Vault self-hosted? | Before `identity_kyc` writes a single Nafath-verified row in production. | **ADR-0009: KMS for PII envelope encryption** |
| **OQ-5** | When to extract the dispatch engine from the monolith (Wave-2 trigger)? | Roadside concurrent active jobs cross ~500 or geo-query p95 > 100 ms. ADR-0001 already commits to extracting it first; the timing is empirical. | Supersedes ADR-0001 when triggered |
| **OQ-6** | BFF deployment shape — separate deployable from the platform monolith, or same process with a different entrypoint? | Mobile traffic exceeds platform monolith capacity, OR the BFF needs different scaling (e.g. WebSocket fan-out). Until then: same process, different entrypoint. | **ADR-0010: BFF deployment shape** |
| **OQ-7** | Redis as session cache for Identity in MVP, or stay Postgres-only? | Login latency p95 > 300 ms target, OR session lookups dominate Postgres CPU. The current decision (Postgres-only) is consistent with ADR-0001's "don't over-provision". | — (operational tuning) |
| **OQ-8** | Wallet currency multi-region — does SAR + USD coexist in MVP, or SAR only until Wave 2? | The schema supports both today; product gating not yet defined. | — (product decision) |

---

## Cross-references

- **ADR-0001** — Modular monolith first → drives the single-deployable choice in §2 and the dispatch-extraction footnote.
- **ADR-0002** — Double-entry ledger → drives `postTransaction()` as the single writer in §3 and the wallet NFRs in §5.
- **ADR-0003** — Identity Phase-1 extraction → drives the SALIS adapter contract in §4.1.
- **ADR-0004** — Wedge sequence → drives the booking flow being §4.3 (and not, e.g., roadside).
- **ADR-0005** — `platform/` next to `gms/` → drives the two-monolith container layout in §2.

---

*Doc owner: System Architect. Next review: when the first of OQ-1, OQ-2, or OQ-3 forces
a decision, or before backend-platform-lead begins the Identity extraction (Phase 1).*
