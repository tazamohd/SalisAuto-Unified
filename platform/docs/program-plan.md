# SALIS Super App — Program Plan (S1.5 round)

> **Status:** S1 architecture round complete. C4 + integration contracts shipped in
> `platform/docs/architecture.md`. Identity + Wallet schemas merged. **Migration not yet
> hardened.** This plan dispatches the next wave of work, agent by agent, with the goal of
> finishing the rails and shipping **Wedge 1 (Garage service booking)** as the first
> consumer flow.
>
> Owner: System Architect. Last refreshed: 2026-06-20.
> Read-first: `platform/docs/architecture.md`, `platform/docs/ADRs.md`, the seven docs in
> `docs/super-app/`, `platform/schema/identity.ts`, `platform/schema/wallet.ts`,
> `platform/migrations/0000_init_rails.sql`.

---

## Table of contents

1. State of the program (executive view)
2. The gap map
3. Per-agent execution plans (15 plans)
4. Cross-cutting risks
5. Recommended new ADRs (drafts of 0006–0012)
6. The next 4 sprints (S1.5 → S4.5) — punch list

---

## 1. State of the program (executive view)

### 1.1 Where SALIS AUTO (`gms/`) is today

| Dimension | Reality |
|---|---|
| Posture | "Production-ready" multi-tenant garage ERP, marketed at 93.75% module coverage. Real shape: large TypeScript Express monolith with ~67 route files in `gms/server/routes/`, ~250 REST endpoints, ~150+ Drizzle tables in `gms/shared/schema.ts`. |
| Auth | Passport.js + LocalStrategy + bcrypt(10 rounds) + connect-pg-simple sessions + speakeasy 2FA. Solid for B2B; bcrypt is the weak link the migration must absorb without password resets. |
| Multi-tenancy | Tenant guard middleware enforced per route (see `gms/CLAUDE.md` Tier-1 rule). "Missing tenant guard = Critical finding" is already an accepted norm. |
| KSA features | ZATCA Phase 1 QR live (`shared/zatcaUtils.ts`, `shared/vatUtils.ts`, `shared/hijriUtils.ts`), 15% VAT, Hijri dates, Arabic RTL, Twilio SMS. **ZATCA Phase 2 clearance not implemented.** |
| Payments | Stripe + PayPal for B2B charges. No wallet, no SAR-native rail, no mada/STC Pay/SADAD/Apple Pay. |
| Real-time | `ws` WebSocket chat for service updates (`gms/server/websocket.ts`). No PostGIS, no Redis. |
| Observability | Sentry (browser + node) wired, request-id middleware, helmet CSP, rate limiting. No OTel, no Prometheus/Grafana, no SLO definitions. |
| Tech debt hotspots | `server/db.ts` has `// @ts-nocheck` and embeds platform-specific notes about OneDrive + embedded-postgres crashes. PG18 fallback unstable. Test infra fragile under load. Demo-mode logic baked into auth (a maintenance burden the rails extraction can clean up). |
| Risk surface | 65 route files × shared `storage.ts` Repository = high blast radius on any breaking schema change. Direct DB session table coupling to Passport. |

**Bottom line:** SALIS is a credible B2B supply backbone but is monolithic, single-tenant-storage-shaped, and has zero of the rails the super app needs (Identity-as-service, Wallet, PostGIS, Notifications hub). It will pay a tax during Identity extraction — but the bridge pattern in `identity_salis_link` makes that tax bounded.

### 1.2 Where the platform rails are today (S0/S1 outcome)

| Artifact | Status |
|---|---|
| `platform/README.md` | ✅ Scaffold + integration narrative |
| `platform/docs/ADRs.md` (0001–0005) | ✅ Locked |
| `platform/docs/architecture.md` | ✅ C4 L1/L2/L3, integration contracts §4.1–4.5, NFR catalog §5, open questions OQ-1 to OQ-8 |
| `platform/schema/identity.ts` | ✅ 10 tables · enums · unique indexes · audit log · SALIS bridge |
| `platform/schema/wallet.ts` | ✅ 6 tables · double-entry primitives · holds · external rail mirror · reconciliation |
| `platform/migrations/0000_init_rails.sql` | ⚠ Applies cleanly, **but** has 4 KNOWN CRITICAL security gaps and 4 KNOWN schema bugs — see §3 plan for `database-lead`. |
| `platform/db/migrate.ts` + `drizzle.config.ts` | ✅ Uses `PLATFORM_DATABASE_URL` (isolated from `DATABASE_URL`) |
| `platform/identity/` service | ❌ Not implemented (Drizzle schema only) |
| `platform/wallet/` service | ❌ Not implemented (no `postTransaction()` yet) |
| `platform/bff/`, `platform/notifications/`, `platform/orders/`, `platform/dispatch/`, `platform/design-system/`, `platform/mobile/` | ❌ Empty placeholders in README |

**Hard gates open:**

1. The 4 CRITICAL fixes (C-1 immutability trigger, C-2 sum-to-zero deferred constraint, C-3 PCI scrub trigger, C-4 currency-match trigger) MUST land in `0001_security_hardening.sql` before any wallet service code is written. `security-lead` blocks merge of `platform/wallet/` until done.
2. The 4 schema bugs (missing FKs on `walletAccounts.ownerId` for typed kinds, missing FK on `walletHolds.userId`, missing FKs on `walletTransactions.{reversesTxId, reversedByTxId, initiatedByUserId}`, missing composite PK declaration on `identity_user_roles`) MUST be fixed in the same migration.
3. KMS choice (ADR-0009) MUST land before `identity_kyc` writes a single Nafath row in prod.
4. KSA-resident Postgres choice (ADR-0007) MUST land before mobile beta.
5. SAMA PSP partner selection (ADR-0008) is the slowest non-engineering blocker — `business-analyst` track must accelerate.

### 1.3 Where Fleetco is today — and the recommendation

**Read of `fleetco/`:** A second `rest-express` Vite/React/Express app rooted in OneDrive. `package.json` is a slimmed-down clone of `gms/` (no Stripe, PayPal, Twilio, Sentry, Helmet, RBAC, OpenAI, Drizzle tests). `server/index.ts` is a single-tenant stub with NO auth middleware, NO rate limiting, NO CSP, just `express.json` + a raw `registerRoutes` + a top-level `seedData()`. Schema is a fleet-specific telemetry data model (vehicles, drivers, routes, fuelLevel, GPS lat/long as `real`, no PostGIS, no multi-tenant fields).

**Recommendation: ARCHIVE THE CODE; REUSE THE SCHEMA AS DOMAIN INPUT FOR WAVE 2 FLEET POD.**

Rationale:
- Fleetco has no rails, no security posture, no tests, no production usage signal in this repo.
- The schema is *useful* as a domain catalogue for the Wave-2 Fleet Pod (vehicle telemetry fields, driver safety scores, route stops) — `system-analyst` should mine it.
- The UI components are commodity Radix/Tailwind primitives — the shared `platform/design-system/` will supersede them.
- Two competing app shells is a maintenance tax; consolidate on `platform/` + `gms/`.

**Action:** Move `fleetco/` to `archive/fleetco-2026-06/` at the start of S1.5. Extract `fleetco/shared/schema.ts` into `docs/super-app/research/fleetco-schema-reference.md` for the Wave-2 Fleet Pod. **Do not delete it until system-analyst has mined it for the Wave-2 SRS.**

### 1.4 The 5 most consequential open decisions

(Cross-references to the open questions in `platform/docs/architecture.md` §6.)

| # | Decision | Forces it | Owner | Target sprint |
|---|---|---|---|---|
| **D1** | KMS for envelope encryption (ADR-0009 ↔ OQ-4) | First Nafath KYC write | `security-lead` + `devops-sre-lead` | S2 |
| **D2** | KSA-resident Postgres provider (ADR-0007 ↔ OQ-2) | Mobile beta with consumer PII | `devops-sre-lead` + `system-architect` | S2 |
| **D3** | SAMA-licensed PSP partner (ADR-0008 ↔ OQ-3) | First consumer wallet balance | `business-analyst` + Founder | S2-S4 external |
| **D4** | Shared vs separate Postgres for SALIS + platform (ADR-0006 ↔ OQ-1) | PDPL audit; pain of cross-DB joins | `database-lead` + `system-architect` | S3 |
| **D5** | BFF deployment shape (ADR-0010 ↔ OQ-6) | Mobile + fleet web traffic shape | `devops-sre-lead` | S3 |

### 1.5 The single critical path to consumer launch

```
S1.5  database-lead: fix migration (C-1..C-4 + 4 bugs)
   ↓
S2    security-lead re-review PASS  +  backend-platform-lead: identity service
   ↓                                       +  KMS choice (D1)
S2-S3 backend-platform-lead: wallet service (postTransaction, holds)  +  KSA Postgres choice (D2)
   ↓
S3    SALIS users → identity_users migration (zero-downtime)
   ↓
S4    Booking Orchestrator (Orders rail) + Notifications hub  +  PSP partner contracted (D3)
   ↓
S5    Mobile shell (Expo) + design-system v1
   ↓
S6    Wedge 1 backend complete; mobile booking UI integrated
   ↓
S7    QA hardening, security re-review, load tests, ZATCA Ph2 wired
   ↓
S8    Closed-beta launch in 1 city, 5 garages
   ↓
S9-10 Public launch
```

**Killers in priority order:** PSP partner selection (D3, external), KMS choice + KSA Postgres choice (D1+D2, blocks prod), Wallet service implementation (E8, on critical path), SALIS auth migration (data-integrity-sensitive).

---

## 2. The gap map

| Capability | Current state | Target state (Wedge 1 launch) | Gap | Owner agent | Blocking dep | Regulatory dep |
|---|---|---|---|---|---|---|
| **Identity rail** | Drizzle schema only | OpenAPI + service module + SALIS adapter + Nafath stub | **L** | `backend-platform-lead` | C-1..C-4 fixed; ADR-0009 KMS | Nafath/Absher OIDC client registration |
| **Wallet rail** | Drizzle schema only | `postTransaction()`, holds API, webhook ingest, reconciliation cron | **XL** | `backend-platform-lead` + `database-lead` + `security-lead` | All Identity gates; ADR-0008 PSP | SAMA stored-value scope (PSP-held) |
| **Wallet migration hardening** | Migration has 4 CRITICAL gaps + 4 bugs | `0001_security_hardening.sql` lands; security-lead PASS | **M** | `database-lead` | none — start now | — |
| **Notifications hub** | gms has Twilio SMS only | `NotificationHub.send()` + push (FCM/APNs) + email + in-app + DB template registry | **M** | `backend-platform-lead` | Identity (user → channel) | PDPL consent flags |
| **Orders rail (Booking)** | none | `BookingOrchestrator.create()` + SALIS job-card webhook + capture/release flow | **L** | `backend-platform-lead` | Wallet holds API; SALIS jobs API | ZATCA Ph2 invoice clearance |
| **Catalog rail** | none | (deferred to Wedge 3 / Parts marketplace) | n/a | — | — | — |
| **Dispatch rail (PostGIS+Redis)** | none | Design doc only (Wedge 2 blocker) | **L** (design) / **XL** (build) | `dispatch-realtime-lead` | none for design | TGA (Wedge 2) |
| **BFF / API gateway** | none | Express subprocess with auth-pinning + WS upgrade + rate-limit + correlation IDs | **M** | `backend-platform-lead` | Identity service | — |
| **Consumer mobile app** | none | Expo shell with navigation, env config, splash, onboarding wired to Identity | **M** (shell) / **XL** (full Wedge 1) | `mobile-lead` | Identity service; design-system v1 | App store accounts (KSA region) |
| **Design system** | gms uses shadcn/Radix; fleetco duplicates | `platform/design-system/` shared package; AR RTL flip strategy; primitives | **M** | `frontend-web-lead` | none | a11y (WCAG 2.2) |
| **Observability** | Sentry only | OTel SDK + Prometheus + Grafana dashboards + SLO definitions per rail | **L** | `devops-sre-lead` | none for SLO doc; infra for Prom | — |
| **CI/CD** | None at platform level | GitHub Actions (lint, typecheck, unit, integration, migration-apply, security scan, coverage gate) for `platform/` | **M** | `devops-sre-lead` | — | — |
| **Containerization** | gms Dockerfile + docker-compose | `platform/Dockerfile` + multi-service compose for dev (Postgres + Redis + platform + gms) | **M** | `devops-sre-lead` | — | — |
| **Secrets management** | `.env` files, Replit Secrets | Doppler / AWS Secrets Manager / Vault decision + rollout | **M** | `devops-sre-lead` + `security-lead` | — | PDPL (KSA-resident secrets) |
| **ZATCA Phase 2 (clearance)** | Phase 1 QR only | Cleared invoices via Fatoora API + signed XML cache | **L** | `backend-platform-lead` (clearance client) + `business-analyst` (registration) | — | ZATCA registration |
| **SAMA PSP partnership** | Not started | Term sheet signed with one licensed PSP for stored value | **XL external** | `business-analyst` + Founder | — | SAMA licensure regime |
| **TGA roadside operating cards** | Not started | Operating card track open (blocks Wedge 2 GA only) | **XL external** | `business-analyst` | — | TGA |
| **Nafath / Absher / Yakeen** | Not started | OIDC client registered; sandbox creds; integration tested | **L external + M internal** | `business-analyst` (registration) + `backend-platform-lead` (integration) | KMS choice | Nafath onboarding |
| **SALIS multi-tenant hardening** | Tenant guards already enforced | All net-new platform routes carry the same guard pattern; tenant scoping reviewed in `security-lead` quarterly audit | **S–M** | `security-lead` + `backend-platform-lead` | — | — |
| **SALIS users → identity_users migration** | Bridge table designed | Migration script + dual-write window + Identity adapter + flip + bridge backfill | **L** | `database-lead` + `backend-platform-lead` | Identity service alive | PDPL audit on migration log |
| **Fleetco disposition** | Lives in repo | Archived; schema mined into Wave-2 SRS | **S** | `system-analyst` + `devops-sre-lead` (move) | — | — |
| **Event pipeline / analytics** | none | Outbox table + emitter on Identity/Wallet/Booking; sink (start: Postgres) → later BigQuery | **L** | `data-ai-lead` + `database-lead` | — | PDPL (consent on analytics events) |
| **AI features (support bot, surge, fraud)** | none | Design doc; support bot prototype on SALIS FAQ corpus (cheap proof) | **M** | `data-ai-lead` | OpenAI key present in gms env | — |
| **Documentation portal** | Markdown in `docs/` and `gms/` everywhere | Docusaurus (or chosen) at `docs/portal/`, AR + EN, OpenAPI auto-generated, runbook templates | **M** | `docs-specialist` | — | — |

---

## 3. Per-agent execution plans

Format per plan: **Mission · Read-first · Constraints (don't touch) · Deliverables · Acceptance criteria · Dependencies · Estimate · Gate**.

Estimate scale: **S** ≤ 2 days · **M** ≈ 1 week · **L** ≈ 1 sprint (2 weeks) · **XL** = multi-sprint epic.

---

### 3.1 `database-lead` — Plan DB-S1.5

**Mission:** Harden `0000_init_rails.sql` to eliminate the 4 CRITICAL security findings and 4 schema bugs that block `security-lead` re-review, then design the SALIS users → identity_users zero-downtime migration plan. **This is the highest-priority unblocking work in the program.**

**Read-first (exact paths):**
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\migrations\0000_init_rails.sql`
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\schema\wallet.ts`
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\schema\identity.ts`
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\docs\architecture.md` §4.2, §4.3
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\docs\ADRs.md` ADR-0002 invariants
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\gms\shared\schema.ts` lines 86–127 (the legacy `users` table) — read to plan the migration

**Constraints (don't touch):**
- DO NOT edit `0000_init_rails.sql` directly — additive migration only (`0001_security_hardening.sql`).
- DO NOT touch `gms/shared/schema.ts` or `gms/server/auth.ts` in this plan — that's `backend-platform-lead`'s work in DB-MIG-S3.
- DO NOT change Drizzle schemas in `platform/schema/` unless additive (new triggers don't reflect there; new constraints added must round-trip via `npm run db:generate`).
- DO NOT introduce a default for `wallet_journal_lines.posted_at` that's different from the tx's `posted_at` (the snapshot semantics matter for partition pruning later).

**Deliverables:**
1. `platform/migrations/0001_security_hardening.sql` containing:
   - **C-1 immutability trigger** on `wallet_journal_lines`: BEFORE UPDATE OR DELETE → `RAISE EXCEPTION 'wallet_journal_lines are immutable'`. Add trigger function `wallet_journal_lines_immutable_fn`.
   - **C-2 sum-to-zero deferred constraint** via per-tx trigger: AFTER INSERT on `wallet_journal_lines` DEFERRABLE INITIALLY DEFERRED, function checks `SUM(CASE direction WHEN 'debit' THEN amount_minor ELSE -amount_minor END) GROUP BY tx_id, currency = 0` for the inserted tx. (Postgres has no native deferred CHECK on aggregates — implement as a constraint trigger.)
   - **C-3 PCI scrub trigger** on `wallet_external_movements`: BEFORE INSERT/UPDATE → strip any keys matching `^(card|pan|cvc|cvv|cardNumber|number)$` from `rail_payload` JSONB, write what was stripped to `wallet_external_movements_scrubbed_audit (movement_id, stripped_keys, scrubbed_at)`.
   - **C-4 currency-match trigger** on `wallet_journal_lines`: BEFORE INSERT → assert `NEW.currency = (SELECT currency FROM wallet_accounts WHERE id = NEW.account_id)` and `NEW.currency = (SELECT currency FROM wallet_transactions WHERE id = NEW.tx_id)`.
2. Schema bug fixes in the same migration:
   - **Bug-A** Add composite-PK declaration on `identity_user_roles` (replace `uniqueIndex` with `PRIMARY KEY (user_id, role_id)`); update `platform/schema/identity.ts` accordingly.
   - **Bug-B** Add FK from `wallet_holds.user_id` → `identity_users.id` (ON DELETE RESTRICT). Note: this is the only FK because `wallet_accounts.owner_id` is polymorphic by `owner_kind` and cannot get a real FK; add a CHECK comment.
   - **Bug-C** Add FK from `wallet_transactions.initiated_by_user_id` → `identity_users.id` (ON DELETE SET NULL).
   - **Bug-D** Add self-referencing FKs on `wallet_transactions.reverses_tx_id` and `reversed_by_tx_id` → `wallet_transactions.id` (ON DELETE RESTRICT).
3. **Reconciliation FK addition (separate concern):** add FK on `wallet_reconciliations.account_id` → `wallet_accounts.id` (already present in DDL — verify).
4. `platform/migrations/0001_security_hardening.sql` notes file: `platform/migrations/0001_security_hardening.notes.md` with rationale per trigger and rollback statements.
5. `platform/docs/migration-plan-salis-users.md` — design doc (no code) for the zero-downtime SALIS users → identity_users migration:
   - Phase A: **Dual-write window** — `gms/server/auth.ts` registers a post-login hook that upserts to `identity_users` + `identity_salis_link` + `identity_credentials(kind='password')` (bcrypt verbatim, tagged `algo='bcrypt'`).
   - Phase B: **Backfill job** — one-time batch import of all `gms.users` rows that didn't log in during Phase A.
   - Phase C: **Flip** — `gms/server/auth.ts` becomes the thin adapter described in `architecture.md` §4.1.
   - Phase D: **Rehash on login** — first successful bcrypt verification triggers argon2id rehash and replaces `secret`.
   - Include rollback at each phase (feature flag `USE_PLATFORM_IDENTITY`).
   - Include the SQL backfill (DDL only — no live data run).
6. `platform/db/scripts/verify-invariants.ts` — a CI-runnable check that asserts:
   - `wallet_journal_lines` cannot be updated (try, expect failure).
   - `wallet_journal_lines` cannot be deleted (try, expect failure).
   - Inserting unbalanced lines for one tx → COMMIT fails.
   - Inserting `wallet_journal_lines` with currency mismatching the account → fails.
7. Bump migration journal (`platform/migrations/meta/_journal.json`) and snapshot.

**Acceptance criteria:**
- `npm run db:migrate` against a fresh DB applies both `0000` and `0001` cleanly.
- `npm run db:migrate` applied twice is idempotent (no errors).
- `tsx db/scripts/verify-invariants.ts` exits 0 against the freshly migrated DB.
- `npm run db:generate` produces no diff (schema reflects what migration applies).
- `security-lead` re-review of the wallet migration completes with no remaining CRITICAL/HIGH findings.
- The migration-plan doc has a numbered rollback for every phase and explicit fallback if `identity_credentials` insert fails mid-flight.

**Dependencies (must land first):**
- None. Start S1.5 Day 1.

**Dependencies (what this unblocks):**
- `backend-platform-lead` Plan BP-WALLET-S2 (gated on security-lead PASS).
- `security-lead` Plan SEC-S2 re-review.
- `delivery-planner` WBS finalization.

**Estimate:** **M** (1 week — triggers are the load-bearing complexity).

**Gate:** `security-lead` PASS on the patched migration is a hard merge gate.

---

### 3.2 `security-lead` — Plan SEC-S2

**Mission:** Re-review the patched migration; produce the **wallet service threat model**; design the **KMS envelope-encryption spec** (ADR-0009) for `national_id_cipher`, `iban_cipher`, `access_token_cipher`, `refresh_token_cipher`.

**Read-first:**
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\migrations\0000_init_rails.sql` and the new `0001_security_hardening.sql` from `database-lead`
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\schema\wallet.ts`
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\platform\docs\architecture.md` §4.2, §4.4, §5.5
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\gms\server\index.ts` (helmet, rate limiting baseline)
- `C:\Users\Salisco\OneDrive\Desktop\platform\platformgf\gms\server\auth.ts`

**Constraints:**
- DO NOT propose new ADRs for items already locked (ADR-0001 to 0005).
- DO NOT write code beyond example snippets in markdown.
- DO NOT block on the SAMA PSP choice — the threat model is PSP-agnostic.

**Deliverables:**
1. `platform/docs/security/migration-review-0001.md` — re-review report: PASS / FAIL per finding (C-1..C-4 + Bug-A..D), residual risks, monitoring requirements (e.g., "alert on any `pg_audit` write to `wallet_journal_lines` that's not an INSERT").
2. `platform/docs/security/wallet-threat-model.md` — STRIDE per component (`postTransaction`, `WalHolds`, `RailAdapter`, `WalRecon`, webhook ingest) + abuse cases (double-spend, replay, signature bypass, idempotency-key collision, hold expiry race, reconciliation drift, dispute-flow PII leak). Each abuse case → mitigation → enforcement layer (DB constraint / service code / API contract / monitoring).
3. `platform/docs/security/kms-envelope-spec.md` — ADR-0009 detailed spec:
   - Compare AWS KMS (me-central-1), STC Cloud KMS, HashiCorp Vault self-hosted on the same KSA Postgres host.
   - Recommend one with rationale (cost + KSA residency + audit + envelope cost per write).
   - Define cipher format: `v1:<keyId>:<iv-b64>:<tag-b64>:<ciphertext-b64>`.
   - Per-record DEK or per-tenant DEK? (Recommend per-record DEK for `national_id_cipher` and `iban_cipher`; per-user DEK for OAuth tokens.)
   - Key rotation policy (yearly, with re-encrypt walk).
   - Service auth: how does `KycService` get a decrypt grant? (IAM role / Vault AppRole.)
   - HSM vs software-backed key.
4. `platform/docs/security/runbook-wallet-incident.md` — incident playbook for: drift detected (freeze account → security-lead review), credential dump suspected (rotate session pepper, force re-auth), webhook signature replay observed.
5. **Block-or-allow recommendation for the `platform/wallet/` implementation kickoff** — explicit signoff or hold.

**Acceptance criteria:**
- Re-review markdown lists every previously-CRITICAL finding and marks PASS or FAIL with evidence (a SQL snippet that proves the constraint enforces).
- Threat model covers every external entry point listed in `architecture.md` §4 (Identity-from-SALIS, Wallet-from-Stripe, Wallet-from-mada, Wallet-from-PayPal, KYC-from-Nafath).
- KMS spec has a comparison matrix, a decision row, and a migration plan if we swap providers later.
- Runbook covers detection, containment, eradication, recovery, lessons-learned for each scenario.
- All four documents linked from `platform/docs/security/README.md` (create if missing).

**Dependencies:** `database-lead` Plan DB-S1.5 deliverable 1 lands first.

**Estimate:** **L** (1 sprint — threat model is substantial).

**Gate:** This agent IS the gate. Output is what unblocks `backend-platform-lead`.

---

### 3.3 `backend-platform-lead` — Plan BP-WALLET-S2 (Wallet service) & BP-IDENTITY-S2 (Identity service)

> Two parallel tracks. Same agent owns both but should spawn worker sub-agents for the Identity track once Wallet is in flight.

#### Plan BP-WALLET-S2

**Mission:** Build the `platform/wallet/` service module: `postTransaction()`, hold authorize/capture/release, webhook ingest, reconciliation cron. **This is the rail every consumer flow depends on.**

**Read-first:**
- All of `platform/docs/architecture.md` (especially §3, §4.2, §4.3, §5)
- `platform/docs/ADRs.md` ADR-0002 invariants
- `platform/schema/wallet.ts`
- `platform/migrations/0001_security_hardening.sql` (after `database-lead` ships it)
- `platform/docs/security/wallet-threat-model.md` (after `security-lead` ships it)
- `gms/server/index.ts` (helmet, rate limit, request-id, Sentry patterns to mirror)

**Constraints:**
- DO NOT start before `security-lead` PASS on the migration (hard gate).
- DO NOT create new tables in `platform/wallet/` — use only what's in the schema.
- DO NOT write code that mutates `balance_cached` outside `postTransaction()` (enforced by code review).
- DO NOT use floats anywhere; all amounts are `bigint` minor units.
- DO NOT call `gms/server/storage.ts` directly — Wallet is a separate Postgres logical DB (per `architecture.md` §2 decision).
- DO NOT bundle Stripe + mada + PayPal adapter SDKs into the rail core — use a thin `RailAdapter` interface.

**Deliverables:**
1. `platform/wallet/index.ts` — barrel export.
2. `platform/wallet/types.ts` — Zod schemas for `PostTransactionInput`, `AuthorizeHoldInput`, `CaptureHoldInput`, `ReleaseHoldInput`, `RailWebhookEvent`.
3. `platform/wallet/postTransaction.ts` — the **single writer** of `wallet_journal_lines`. Signature:
   ```
   postTransaction(input: PostTransactionInput): Promise<{ txId: string; status: 'posted' }>
   ```
   Inside one `db.transaction()`: validate amount + currency + lines balance + idempotency + account.frozen_at IS NULL; insert `wallet_transactions` row (status='pending'); insert all `wallet_journal_lines`; update `wallet_accounts.balance_cached` per line; UPDATE `wallet_transactions.status = 'posted'`, `posted_at = now()`. The sum-to-zero trigger enforces on commit.
4. `platform/wallet/holds.ts` — `authorize`, `capture`, `release`, `expire` operations; each calls `postTransaction()`. `capture` accepts a `platformFee_minor`.
5. `platform/wallet/rails/index.ts` + `platform/wallet/rails/{stripe,paypal,mada-stub,manual}.ts` — `RailAdapter` interface with `charge`, `refund`, `payout`, `parseWebhook`. mada is a stub until PSP partner.
6. `platform/wallet/webhooks/express.ts` — Express subrouter mounting `POST /platform/v1/wallet/webhooks/:rail`. Verifies signature; dedupes via `wallet_external_movements (rail, rail_op, external_ref_id)` unique index; calls `postTransaction({ kind: 'topup', ... })`. Returns 2xx immediately on duplicate.
7. `platform/wallet/recon/job.ts` — nightly job: for each `wallet_accounts` row, compute derived balance from `wallet_journal_lines`, compare to `balance_cached`, write `wallet_reconciliations` row. On drift > 0: freeze account, page security-lead.
8. `platform/wallet/recon/expire-holds.ts` — sweeper cron: WHERE `expires_at < now() AND status='active'` → call `release(holdId, reason='expired')`.
9. `platform/wallet/__tests__/` — Vitest suite covering all of `qa-lead`'s acceptance criteria for this rail (see §3.12).
10. `platform/wallet/README.md` — usage doc for downstream consumers.
11. `platform/wallet/openapi.yaml` — REST contract for the wallet endpoints exposed via BFF.

#### Plan BP-IDENTITY-S2

**Mission:** Build `platform/identity/` service: signup, login (web + mobile), 2FA, OAuth (Apple/Google), Nafath stub, session lookup, SALIS adapter endpoints.

**Read-first:**
- `platform/docs/architecture.md` §3, §4.1, §4.4, §5
- `platform/schema/identity.ts`
- `gms/server/auth.ts` (the path being replaced)

**Constraints:**
- bcrypt verification MUST stay supported (legacy SALIS hashes). Rehash to argon2id on first successful login.
- All session tokens stored as SHA-256 hash; plaintext never persists.
- 2FA verification required before any wallet write (gated by `two_fa_satisfied_at < now() - 15min`).
- DO NOT implement the real Nafath flow in Wedge 1 — stub with a feature flag. Real integration in S5.

**Deliverables:**
1. `platform/identity/index.ts` barrel.
2. `platform/identity/auth/{password,totp,oauth,nafath-stub}.ts`.
3. `platform/identity/sessions.ts` — `issue`, `verify`, `revoke`, `extend` (idle bump on use).
4. `platform/identity/kyc/index.ts` — stub for Wedge 1; real impl in S5 (after KMS choice).
5. `platform/identity/migration-adapter.ts` — the endpoints `POST /identity/v1/sessions`, `GET /identity/v1/sessions/me`, `PATCH /identity/v1/sessions/{id}/2fa`, `POST /identity/v1/users/migrate` defined in `architecture.md` §4.1.
6. `platform/identity/__tests__/` — Vitest unit + integration.
7. `platform/identity/openapi.yaml`.
8. `platform/identity/README.md`.

**Acceptance criteria (combined):**
- `npm run test` in `platform/` passes 100% on a CI run that runs both Wallet and Identity suites against a clean migrated DB.
- Wallet sum-to-zero invariant test fires a `COMMIT` and expects failure.
- Capture-twice idempotency test asserts second call is no-op.
- Login latency p95 < 300ms on a stock M-series dev machine with one warm-up.
- `postTransaction()` p95 < 100ms on stock dev machine.
- Session verify returns 401 within < 10ms when token is expired.
- All endpoints documented in OpenAPI; `redocly lint` passes.
- `security-lead` re-review on the Wallet + Identity service code (separate PR) PASSes.

**Dependencies:**
- Wallet: `database-lead` DB-S1.5 landed; `security-lead` SEC-S2 PASS.
- Identity: can start in parallel with Wallet (no shared mutable state); needs KMS spec only for the KYC sub-piece.

**Estimate:** Wallet **XL** (1.5 sprints). Identity **L** (1 sprint). Run in parallel.

**Gate:** `security-lead` + `qa-lead` PASS before merge to `main` in both tracks.

---

### 3.4 `system-analyst` — Plan SA-WEDGE1-S2

**Mission:** Write the SRS, use cases, sequence diagrams, and data dictionary for **Wedge 1: Garage service booking** — the end-to-end consumer booking flow. Bridge product (PRD) → engineering (build).

**Read-first:**
- `docs/super-app/01-strategy-and-architecture.md`, `04-team-roles.md`
- `platform/docs/architecture.md` §4.3 (booking sequence)
- `gms/shared/schema.ts` — focus on `job_cards` (line 294), `appointments` (line 764), `service_templates` (line 436), `customers`/`vehicles` tables — these are the SALIS data the booking will create
- `gms/server/routes/jobcards.routes.ts`, `gms/server/routes/appointments.routes.ts` (the existing endpoints the orchestrator will call)

**Constraints:**
- DO NOT propose new SALIS tables — Wedge 1 must use the existing SALIS shape.
- DO NOT design UI (that's `mobile-lead` + `product-manager`).
- Use EARS-format ("When … the system shall …") for requirements.

**Deliverables:**
1. `docs/super-app/wedge1/srs.md` — Software Requirements Specification for the booking flow.
2. `docs/super-app/wedge1/use-cases.md` — primary actors (Consumer, Garage Service Advisor, Platform Ops); ≥8 use cases (book, reschedule, cancel pre-auth, cancel post-auth, no-show, complete-and-capture, partial-refund, dispute).
3. `docs/super-app/wedge1/sequence-diagrams.md` — Mermaid sequence diagrams for: happy path, garage cancels, customer cancels, hold expiry, ZATCA invoice clearance after capture, refund.
4. `docs/super-app/wedge1/data-dictionary.md` — every booking entity field + its source: where it lives (`platform.bookings`, `gms.job_cards`, `gms.appointments`, `gms.customers`), its type, validation rules, and **mapping**: e.g., `booking.customerName → identity_profiles.display_name OR gms.customers.name (via identity_salis_link)`.
5. `docs/super-app/wedge1/state-machine.md` — booking states: `draft → authorizing → authorized → in_service → completed_pending_capture → captured → settled`; cancellation paths; error states.
6. `docs/super-app/wedge1/interface-spec.md` — the contract between `BookingOrchestrator` and `gms` (input/output, error codes, timeout/retry semantics).
7. `docs/super-app/wedge1/traceability.md` — requirement-traceability matrix: every EARS requirement → use case → component → test ID.

**Acceptance criteria:**
- Every requirement is EARS-formatted.
- Every requirement maps to at least one use case AND at least one test (matrix is dense).
- Data dictionary includes every column the booking touches, and every nullable column has a default behavior documented.
- Sequence diagrams render in Mermaid.

**Dependencies:** None. Can start S1.5 Day 1.

**Estimate:** **L** (1 sprint).

**Gate:** `product-manager` PRD must align; consult `business-analyst` for regulatory requirement coverage.

---

### 3.5 `business-analyst` — Plan BA-REGULATORY-S2

**Mission:** Open and document three regulatory tracks: **SAMA PSP** (stored value), **TGA roadside** (Wave 2), **Nafath KYC** (Wedge 1 KYC tier upgrade). Produce a requirement matrix with target dates and engineering implications.

**Read-first:**
- `docs/super-app/01-strategy-and-architecture.md` (KSA regulatory map)
- `platform/docs/architecture.md` §5.5 (data residency), §6 (open questions)
- `gms/SAUDI_ARABIA_FEATURES.md` (what's already done for KSA in SALIS)

**Constraints:**
- DO NOT speculate on legal advice — flag everywhere external counsel is required.
- DO NOT promise launch dates — produce earliest-credible windows + risks.

**Deliverables:**
1. `docs/super-app/regulatory/sama-psp.md`:
   - Eligible KSA-licensed PSPs (HyperPay, PayTabs, Geidea, others).
   - The legal split: who holds the regulated balance, what our ledger records, the contract clauses we need (sub-merchant agreement, settlement cadence, reserve, dispute liability).
   - First-meeting agenda template.
   - 5 candidates → shortlist criteria (KSA license, mada acceptance rate, STC Pay integration, dispute SLA, settlement fee, API quality).
2. `docs/super-app/regulatory/tga-roadside.md`:
   - TGA operating-card application process for tow operators (paths: partner with licensed operators vs. apply ourselves).
   - Saudization quota math.
   - Vehicle inspection requirements.
   - Estimated timeline: best-case 6 mo, worst-case 18 mo.
3. `docs/super-app/regulatory/nafath-integration.md`:
   - Nafath onboarding process (sandbox → production credentials).
   - Required corporate docs (CR, SAMA letter if PSP, etc.).
   - Yakeen integration scope (national-ID verification vs Nafath OIDC vs Absher).
   - Engineering implications: client ID/secret rotation, redirect URIs, mobile in-app browser handling.
4. `docs/super-app/regulatory/requirements-matrix.md` — single table:
   `Regulator | Requirement | Engineering implication (file/component) | Target window | Status | Risk | Owner`.
   Cover at least: ZATCA Ph2 clearance, SAMA PSP partnership, PDPL DPO appointment + data inventory, Nafath OIDC, Absher consent, TGA operating cards (Wave 2), Insurance Authority (Wave 3), Tam e-contracts (Wave 3 rentals).
5. `docs/super-app/regulatory/zatca-phase2-plan.md` — engineering plan to upgrade `gms/shared/zatcaUtils.ts` from QR-only (Ph1) to clearance API (Ph2): UBL XML generation, ZATCA sandbox, CSID provisioning, invoice signing, clearance request, response storage.

**Acceptance criteria:**
- SAMA PSP doc names ≥3 candidate PSPs with concrete contact info or research path.
- Every regulatory requirement has an engineering implication mapped to a code path or "n/a — process only".
- Each timeline is ranged (best / expected / worst), not pointwise.
- Founder + system-architect agree the requirements-matrix is the canonical truth.

**Dependencies:** None. Start S1.5 Day 1 (this is the slowest external path).

**Estimate:** **XL** (multi-sprint; external dependencies dominate).

**Gate:** Reviewed by `system-architect` (engineering implications) and Founder (commercial implications).

---

### 3.6 `delivery-planner` — Plan DP-WBS-S2

**Mission:** Produce the **work breakdown structure** for S1.5 → S6 covering the rails finish + Wedge 1 launch. Sequence into 2-week sprints. Identify all critical-path tasks. Replace §C and §D of `docs/super-app/07-master-plan-and-schedule.md` with this output.

**Read-first:**
- This program plan (the one you're reading) — every per-agent plan in §3.
- `docs/super-app/07-master-plan-and-schedule.md` (existing skeleton)
- `platform/docs/architecture.md` (NFR catalog drives load-test scheduling)

**Constraints:**
- DO NOT reorder ADR-0004's wedge sequence (Booking → Roadside → Parts → Inspection is locked).
- DO NOT plan past Wedge 1 launch — Wave 2 sprints are appended in the next planning round.
- DO NOT estimate against the agent-army's capacity in hours; estimate in S/M/L/XL.

**Deliverables:**
1. `docs/super-app/wbs.md` — full WBS, three levels deep:
   - **Epic** (e.g., E7-Identity rail)
   - **Story** (e.g., E7.3-Nafath stub + KYC tier upgrade)
   - **Task** (e.g., E7.3.2-Define `KycService.startVerification()` contract)
   Each task: `id | description | owner agent | estimate | dependencies | gate`.
2. `docs/super-app/sprint-plan-s1.5-to-s6.md` — sprint-by-sprint commit:
   - 6 sprints (S1.5, S2, S3, S4, S5, S6) — 12 weeks.
   - Each sprint: theme, committed tasks (referencing WBS IDs), dependencies cleared, risks, gate criteria.
3. `docs/super-app/critical-path.md` — Mermaid Gantt or dependency diagram showing the critical path from S1.5 today to Wedge 1 closed beta.
4. `docs/super-app/branching-strategy.md` — Git flow for the program:
   - `main` is always deployable.
   - Feature branches under `feat/<epic-id>-<short-name>`.
   - Per-rail integration branches (`integration/wallet`, `integration/identity`) — long-lived during rail build.
   - PR gates: lint + typecheck + unit + integration + security scan + `qa-lead` review + (`security-lead` review iff auth/money).
5. `docs/super-app/definition-of-done.md` — explicit DoD: CI green · code review · security gate (if applicable) · docs updated · OpenAPI updated (if API change) · feature flag · runbook entry (if rail change).
6. Update `docs/super-app/07-master-plan-and-schedule.md` to point at the new artifacts.

**Acceptance criteria:**
- Every task in WBS has a single owner agent.
- Every dependency arrow is satisfiable (no cycles).
- The critical path includes ≤ 12 nodes (anything more is too granular for management).
- Sprint plan respects every "Dependencies (must land first)" listed in §3 of this program plan.

**Dependencies:** Reads this program plan (no other gates).

**Estimate:** **M** (1 week).

**Gate:** Reviewed by `superapp-orchestrator` (program coherence) + `system-architect` (technical correctness of dependencies).

---

### 3.7 `frontend-web-lead` — Plan FW-DESIGN-SYSTEM-S2

**Mission:** Kick off the shared design-system package at `platform/design-system/`. Build v1: tokens (colors, type, spacing — Arabic + English), primitive components (Button, Input, Card), the Arabic RTL flip strategy. Designed to be consumed by SALIS web (existing) AND the consumer mobile app via NativeWind or equivalent.

**Read-first:**
- `docs/super-app/02-tech-stack.md` (Stack table — Radix/Tailwind chosen)
- `gms/SALIS_AUTO_UIUX_DESIGN_SYSTEM.md` and `gms/client/src/i18n/` (the existing AR/RTL patterns)
- `fleetco/design_guidelines.md` (read for diff against SALIS; ignore the components)
- `~/.claude/rules/ecc/web/design-quality.md` (anti-template policy)

**Constraints:**
- DO NOT couple to `gms/client/src/components/ui/` — design-system is upstream.
- DO NOT publish to npm registry yet (use `file:../design-system` references during dev).
- DO NOT ship dark mode in v1 — pick one polished theme (light) and a deferred dark spec.
- DO NOT animate layout-bound properties (per ECC web rules).
- AR-first defaults: text direction RTL when locale starts with `ar-`; numerals respect locale.

**Deliverables:**
1. `platform/design-system/package.json` — name `@salis/design-system`, type module, peer deps on react 18.
2. `platform/design-system/tokens/` — `colors.ts`, `typography.ts`, `spacing.ts`, `radii.ts`, `motion.ts` — all defined as CSS custom properties + TS constants.
3. `platform/design-system/tokens/index.css` — `:root` with CSS variables (per ECC web `coding-style.md`).
4. `platform/design-system/components/{Button,Input,Card,Text,Stack,Heading,IconButton}/` — each: `index.tsx`, `<Name>.stories.tsx`, `<Name>.test.tsx`, `<Name>.css.ts` or Tailwind classes.
5. `platform/design-system/locale/` — `LocaleProvider`, `useLocale`, `DirectionWrapper` — the RTL flip strategy doc spelled out: physical-property avoidance (use `padding-inline-start`, not `padding-left`).
6. `platform/design-system/playground/` — a Vite app to render every component in AR and EN side-by-side.
7. `platform/design-system/README.md` + `CONTRIBUTING.md`.
8. `platform/design-system/rtl-strategy.md` — 1-pager: logical CSS properties, where Tailwind's `rtl:` variants live, font stack (Arabic-first), icon directionality rules, number formatting decision (Arabic-Indic vs Western numerals — recommend Western for KSA fintech UX, source `ICU` for parsing).
9. SALIS migration plan stub: a checklist of `gms/client/src/components/ui/*` that should converge to `@salis/design-system/*` over time. No code change in `gms/` in this plan.

**Acceptance criteria:**
- `npm run build` produces consumable ESM + types.
- Storybook (or playground) renders all 7 primitives in both directions.
- Visual regression baselines captured (Playwright screenshots — coordinate with `qa-lead`).
- AR text wraps correctly; bidi-mark-free in component output.
- a11y: every interactive primitive passes axe-core (no critical violations).

**Dependencies:** None for v1 (can start S1.5).

**Estimate:** **M** (1 week for v1; iterations forever).

**Gate:** `a11y-architect` review of primitives.

---

### 3.8 `mobile-lead` — Plan MOB-SHELL-S2

**Mission:** Scaffold the Expo consumer app shell at `platform/mobile/`. v1 contents: app entry, navigation skeleton, env config, splash + onboarding routes, wired to the Identity rail's sign-up/login. **Do not build features.**

**Read-first:**
- `docs/super-app/02-tech-stack.md` (RN/Expo locked)
- `platform/docs/architecture.md` §2 (mobile → BFF → platform), §4.1 (identity flow)
- `platform/design-system/` (use it from day one, even if it's draft)
- `platform/identity/openapi.yaml` (after `backend-platform-lead` ships)

**Constraints:**
- Expo SDK latest (managed workflow), not bare workflow.
- DO NOT add Wedge 1 booking screens — that's a separate plan after the shell is stable.
- DO NOT bundle Maps SDK in v1 (it's Wedge 1 work). Stub the location permission ask.
- DO NOT use `AsyncStorage` for sensitive tokens; use `expo-secure-store`.

**Deliverables:**
1. `platform/mobile/package.json`, `app.json`, `babel.config.js`, `tsconfig.json`.
2. `platform/mobile/src/App.tsx` — root with NavigationContainer.
3. `platform/mobile/src/navigation/{RootStack,AuthStack,AppStack}.tsx` — auth-gated tree.
4. `platform/mobile/src/screens/{Splash,Onboarding,SignIn,SignUp,PhoneVerify,OtpVerify,Home}.tsx` — minimal, design-system-driven.
5. `platform/mobile/src/api/{client,auth,session}.ts` — HTTP client, OpenAPI-derived types (use `openapi-typescript`).
6. `platform/mobile/src/storage/secureToken.ts` — wrapper over `expo-secure-store`.
7. `platform/mobile/src/config/env.ts` — `EXPO_PUBLIC_API_BASE`, `EXPO_PUBLIC_BFF_BASE`, locale defaults.
8. `platform/mobile/src/i18n/{ar,en}.json` + `LocaleProvider` consumption from `@salis/design-system`.
9. `platform/mobile/__tests__/` — Jest (Expo default).
10. `platform/mobile/README.md` — dev setup (Expo Go vs simulator), env file template, build/deploy stubs.
11. `platform/mobile/eas.json` placeholder for `eas build` config.

**Acceptance criteria:**
- `npx expo start` boots the app; AuthStack → SignIn renders.
- Sign in with a real Identity service (locally running) issues a `mobile_refresh` session and routes to Home.
- AR + EN both render in onboarding.
- Coverage ≥ 60% on the api/auth/session modules (rest of app is UI-heavy; visual regression will carry the load).

**Dependencies:**
- `platform/identity/openapi.yaml` shipped by `backend-platform-lead`.
- `@salis/design-system` v1 by `frontend-web-lead`.
- Apple Developer + Google Play accounts opened (BA track).

**Estimate:** **M** (1 week for shell). The Wedge 1 booking UI is a follow-on **L** plan.

**Gate:** `qa-lead` on the test plan; `a11y-architect` on screen reader baseline.

---

### 3.9 `dispatch-realtime-lead` — Plan DISP-DESIGN-S2

**Mission:** Design (do NOT build) the dispatch engine. Output: a design doc with PostGIS table layout, Redis pub/sub channel naming, the matching algorithm, WebSocket event protocol, surge formula. Will live in `platform/dispatch/` later. **Wedge 2 (roadside) blocks on this.**

**Read-first:**
- `docs/super-app/01-strategy-and-architecture.md` (dispatch extraction is first per ADR-0001)
- `platform/docs/architecture.md` §3 (dispatch placeholder), §6 OQ-5
- `gms/server/websocket.ts` (existing `ws` patterns)

**Constraints:**
- DO NOT write code yet (design doc only).
- DO NOT prescribe Kubernetes — assume single-process Express subprocess with Redis pub/sub for fan-out.
- DO NOT make dispatch own its DB — share the platform Postgres (PostGIS extension).

**Deliverables:**
1. `platform/docs/dispatch/design.md`:
   - PostGIS tables: `provider_locations(provider_id, point geography(Point, 4326), heading, speed, recorded_at)`, partitioned by hour with retention.
   - Indexes: GIST on `point`; covering index for `(provider_id, recorded_at DESC)`.
   - Service-area polygons: `service_areas(id, polygon geography)` + provider opt-in.
   - Redis channels: `dispatch.requests.<service-area>`, `dispatch.assignments.<provider_id>`, `dispatch.cancellations.<job_id>`. Naming convention spelled out.
   - Matching algorithm: heuristic — `score = w1 * distance_inv + w2 * rating + w3 * idle_time - w4 * recent_cancel_rate`. Tunable weights in config.
   - Surge formula: time-binned demand vs. supply ratio per service area; surge multiplier ≤ 2.0x; caps + audit.
   - WS event protocol: typed messages `{ kind: 'job.offered', payload, ttl }`, `{ kind: 'job.accepted' }`, etc.
   - Failure handling: provider WS disconnect mid-offer → automatic re-offer to next candidate within 3s.
2. `platform/docs/dispatch/data-model.md` — Drizzle schema sketch (no migration yet) for `provider_locations`, `service_areas`, `dispatch_offers`, `dispatch_assignments`.
3. `platform/docs/dispatch/load-budget.md` — back-of-envelope for Wave-2 scale: 500 concurrent active jobs, 5k providers online, 10 location updates/min/provider → ~17k loc-updates/min Redis throughput. Sizing for Upstash vs self-hosted.
4. `platform/docs/dispatch/extraction-triggers.md` — explicit numeric thresholds (per OQ-5): "Extract when active jobs > 500 OR geo-query p95 > 100ms OR location-update lag > 1s." Operational signal definitions.

**Acceptance criteria:**
- Design doc reviewed by `system-architect`.
- Load budget passes a sanity check from `devops-sre-lead` (Redis sizing).
- Matching algorithm has explicit input domain + range; surge formula has caps.

**Dependencies:** None.

**Estimate:** **L** (1 sprint, design-only).

**Gate:** `system-architect` review.

---

### 3.10 `data-ai-lead` — Plan DATA-PIPELINE-S2

**Mission:** Design the event pipeline + plan the OpenAI-powered support chatbot integration. What events to emit from the rails (Identity, Wallet, Booking) and where they land (Postgres outbox → eventually BigQuery). Initial AI use cases: support deflection, dynamic pricing for surge (Wedge 2), fraud signals on wallet (Wedge 1+).

**Read-first:**
- `platform/docs/architecture.md` (audit log table exists in identity rail)
- `gms/server/ai/` (existing AI integration patterns — OpenAI key is already wired)

**Constraints:**
- DO NOT propose Kafka in MVP — Postgres outbox is sufficient.
- DO NOT collect PII in events unless `identity.consents.marketing_*` is true (PDPL).
- DO NOT bundle a large LLM SDK in the rail path — AI is a side-process consumer of events.

**Deliverables:**
1. `platform/docs/data/event-catalog.md` — catalog of events to emit:
   - Identity: `user.signed_up`, `user.logged_in`, `user.kyc_upgraded`, `session.revoked`.
   - Wallet: `tx.posted`, `hold.authorized`, `hold.captured`, `hold.released`, `recon.drift_detected`.
   - Booking (Wedge 1): `booking.created`, `booking.authorized`, `booking.in_service`, `booking.captured`, `booking.cancelled`.
   Each event: schema (Zod), retention policy, PII fields flagged.
2. `platform/docs/data/outbox-pattern.md` — transactional outbox: insert event row in same DB tx as the business write; relay process polls + emits.
3. `platform/docs/data/warehouse-plan.md` — Postgres → BigQuery / Snowflake (decision later). Defer ETL; design schema-as-fact-tables. Include a "fly-by" 90-day retention for raw events in OLTP.
4. `platform/docs/ai/support-bot-spec.md`:
   - Corpus: `gms/SALIS_AUTO_COMPLETE_APPLICATION_DESCRIPTION.md` + `SAUDI_ARABIA_FEATURES.md` + FAQ to be written.
   - Channel: in-app chat (mobile + web), email triage assistant for support team.
   - Model: GPT-class via existing OpenAI key, with system prompt scoped to SALIS docs.
   - Deflection target: 40% of support tickets in AR/EN.
   - Guardrails: never quote prices or commit to legal/regulatory positions; escalate to human on PII share.
5. `platform/docs/ai/dynamic-pricing-spec.md` — surge pricing (Wedge 2): inputs (demand/supply ratio, time-of-day, weather, event signals), formula, audit table, regulatory disclosure (price visible before user commits).
6. `platform/docs/ai/fraud-signals-spec.md`:
   - Wallet signals: rapid topup→withdraw cycles, mismatched IP/device geo, repeated payment failures, holds released without capture > threshold.
   - First-pass: rules engine (no ML).
   - Routes to `security-lead` runbook.

**Acceptance criteria:**
- Event catalog covers every rail mentioned in `architecture.md`.
- Outbox pattern doc has SQL + Drizzle pattern + relay pseudocode.
- Support bot spec includes a sample prompt and 3 example AR/EN conversations.
- Fraud signals spec links to monitoring system (`devops-sre-lead`).

**Dependencies:** Identity + Wallet schemas (done).

**Estimate:** **L** (1 sprint, design-heavy).

**Gate:** `security-lead` on PII handling in events; `system-architect` on architectural fit.

---

### 3.11 `devops-sre-lead` — Plan DEVOPS-FOUNDATION-S2

**Mission:** Design the CI/CD topology, observability stack (Sentry + OTel + Prometheus/Grafana), SLOs per rail (Identity 99.9%, Wallet 99.95%), error budgets, the platform monolith Dockerfile, the multi-env strategy (dev/staging/prod), SALIS coexistence plan (two services on shared infra), and secrets management.

**Read-first:**
- `platform/docs/architecture.md` §5 (NFRs), §6 OQ-2/OQ-6
- `gms/server/index.ts` (Sentry patterns; helmet; rate limit)
- `gms/DEPLOYMENT.md`, `gms/docker-compose.yml` (the current SALIS infra story)

**Constraints:**
- DO NOT propose Kubernetes for MVP — managed Postgres + a single VM/PaaS suffices for closed beta.
- DO NOT pick a cloud provider without coordinating with `business-analyst` (KSA residency, OQ-2).
- DO NOT centralize secrets in env files past dev.

**Deliverables:**
1. `platform/Dockerfile` — multi-stage build for the platform monolith (node 20-alpine; non-root user; security hardened).
2. `platform/docker-compose.dev.yml` — local dev stack: postgres-16 (with postgis preinstalled), redis-7, platform, gms (linked), one tooling container.
3. `.github/workflows/platform-ci.yml` — pipeline:
   - lint (eslint)
   - typecheck (tsc)
   - migration apply on ephemeral DB
   - unit + integration (vitest)
   - security scan (npm audit + semgrep ruleset for TS)
   - coverage gate (≥80% on changed files in platform/)
   - Drizzle drift check (regenerate, fail if diff)
4. `.github/workflows/platform-deploy.yml` — staging deploy on `main`; gated prod deploy via manual approval; rollback within 5 min via image tag rollback.
5. `platform/docs/ops/slo-spec.md`:
   - Identity rail: 99.9% (login + session lookup), latency targets per `architecture.md` §5.
   - Wallet rail: 99.95% on `postTransaction`; webhook ingest 99.9%.
   - Error budget: monthly burn budget; burn-rate alerts (1h, 6h).
   - Each SLO: SLI definition (sampled metric), threshold, page-or-ticket policy.
6. `platform/docs/ops/observability-stack.md`:
   - Sentry for errors (already in gms; extend to platform).
   - OpenTelemetry SDK in platform, exporting to a collector (start: Honeycomb or self-hosted Tempo).
   - Prometheus + Grafana for SLO metrics; Loki for logs.
   - Decision matrix: managed (Grafana Cloud, Honeycomb) vs self-hosted; recommend managed for MVP.
7. `platform/docs/ops/secrets-management.md`:
   - Recommendation: Doppler for dev/staging + cloud-native (AWS Secrets Manager or STC Cloud equivalent) for prod, integrated with the KMS choice from `security-lead`.
   - Rotation policy per secret class.
   - Break-glass procedure.
8. `platform/docs/ops/environments.md`:
   - **dev** — local docker-compose; ephemeral DB.
   - **staging** — KSA-region single host; daily reset; non-PII test data.
   - **prod** — KSA-region; multi-AZ Postgres; on-call rotation defined.
   - Per-env config matrix (DB sizing, retention, observability sample rate, feature flags).
9. `platform/docs/ops/salis-coexistence.md` — how `gms/` and `platform/` are deployed side-by-side: shared VPC, separate DB clusters, shared Redis, shared secrets prefix (`gms/*`, `platform/*`), shared observability backend (Grafana folder per service).
10. `platform/docs/ops/oncall.md` — on-call rotation, escalation matrix, SEV definitions, war-room invocation criteria.

**Acceptance criteria:**
- `docker compose up` in `platform/` boots a working dev stack.
- CI green-on-main; PR coverage gate exercised by a sample PR.
- SLOs reviewed by `system-architect` (consistency with NFR catalog).
- Secrets doc reviewed by `security-lead`.

**Dependencies:** ADR-0007 (KSA hosting) preliminary recommendation from `business-analyst`.

**Estimate:** **L** (1 sprint).

**Gate:** `security-lead` on secrets + container; `system-architect` on environment design.

---

### 3.12 `qa-lead` — Plan QA-STRATEGY-S2

**Mission:** Write the test strategy: per-rail test pyramid, contract tests across rail boundaries, the load-test plan for Wallet (most critical), the Playwright E2E plan for booking (Wedge 1). Specify CI gates (lint, type-check, unit, integration, E2E, security scan, coverage thresholds).

**Read-first:**
- `platform/docs/architecture.md` (NFRs drive load-test targets)
- `~/.claude/rules/ecc/typescript/testing.md`, `web/testing.md`
- `gms/server/__tests__/` (existing test patterns to mirror)

**Constraints:**
- DO NOT propose Cypress — Playwright is the standard.
- DO NOT centralize all tests in one location — colocate (Vitest `__tests__/`) per ECC norm.
- DO NOT skip migration tests — every migration applies cleanly on CI.

**Deliverables:**
1. `platform/docs/qa/test-strategy.md`:
   - Pyramid per rail.
   - Test types: unit (Vitest), integration (Vitest + real Postgres via testcontainers), contract (consumer-driven Pact between BFF↔Wallet, BFF↔Identity), E2E (Playwright for web; Detox for mobile, or Expo's e2e harness), load (k6 for Wallet, Artillery for WS).
   - Coverage targets: 80% per ECC norm; 90% for `platform/wallet/postTransaction.ts`.
2. `platform/docs/qa/wallet-load-plan.md` — k6 scenario:
   - Scenario A: steady 50 RPS `postTransaction` over 10 min.
   - Scenario B: burst 200 RPS for 30s (webhook spike).
   - Scenario C: concurrent hold authorize → capture on same user (race).
   - Pass criteria: p95 < 100ms, 0% errors, no `wallet_reconciliations.drift` rows.
3. `platform/docs/qa/booking-e2e-plan.md` — Playwright (web admin) + Expo e2e (mobile):
   - 8 scenarios: happy path, garage cancels post-auth, customer cancels, hold expiry, payment failure, refund, dispute, ZATCA invoice fetch.
   - Visual regression on key screens at 320/375/768/1440.
4. `platform/docs/qa/contract-tests.md` — Pact contracts:
   - BFF (consumer) ↔ Identity (provider): `POST /sessions`, `GET /sessions/me`.
   - BFF ↔ Wallet: `POST /transactions`, `POST /holds/:id/capture`.
   - Mobile ↔ BFF: the auth + booking paths.
   - Salis-adapter ↔ Identity: the migration endpoints.
5. `platform/docs/qa/wallet-invariant-tests.md` — Vitest unit + integration test plan:
   - Insert unbalanced lines → expect COMMIT failure (the C-2 trigger).
   - UPDATE on `wallet_journal_lines` → expect failure (C-1).
   - DELETE on `wallet_journal_lines` → expect failure (C-1).
   - Insert line with mismatched currency → expect failure (C-4).
   - Insert payload containing `card`/`pan` → expect scrub trigger fires; payload key removed; audit row written (C-3).
   - Capture same hold twice → second call returns the original tx (idempotent).
   - Release after capture → expect 409.
   - Webhook replay → second 2xx, no second tx.
6. `platform/docs/qa/ci-gates.md` — what each CI stage enforces, severity of failure (block vs warn), retry policy on flake.
7. `platform/docs/qa/flaky-test-policy.md` — quarantine + 7-day fix SLA.

**Acceptance criteria:**
- Every NFR latency target in `architecture.md` §5 has a test that asserts it under load.
- Wallet invariant tests cover all 4 CRITICAL triggers + the 4 schema-bug fixes.
- Booking E2E covers every state in the state-machine `system-analyst` produced.

**Dependencies:** `system-analyst` SRS + state machine; rail services in flight.

**Estimate:** **L** (1 sprint to write the plan; ongoing execution).

**Gate:** This agent IS a gate (DoD requires `qa-lead` PASS on auth/money code).

---

### 3.13 `product-manager` — Plan PM-WEDGE1-PRD-S2

**Mission:** Write the PRD for **Wedge 1: Garage service booking**. Hypotheses, user stories (consumer + garage staff), acceptance criteria, KPIs, GTM plan outline, launch criteria. This is the wedge — get it right.

**Read-first:**
- `docs/super-app/01-strategy-and-architecture.md` and `ADR-0004` (wedge sequence + rationale)
- `gms/server/routes/appointments.routes.ts`, `gms/server/routes/jobcards.routes.ts` (what SALIS supports today on the supply side)
- `system-analyst`'s SRS + use cases (after they ship)
- `business-analyst`'s regulatory matrix

**Constraints:**
- DO NOT design the UI here (delegate to `mobile-lead` and design).
- DO NOT promise features that depend on Wedge 2/3 rails (no surge, no roadside cross-sell, no rental upsell in v1).
- KPIs must be measurable from the event catalog (`data-ai-lead`).

**Deliverables:**
1. `docs/super-app/wedge1/prd.md`:
   - Problem statement, target user (consumer + garage SA), why-now.
   - Hypotheses: e.g., "Saudi car owners will pre-authorize a service if the price band is shown upfront and the garage is rated ≥4.0."
   - User stories with EARS acceptance criteria — consumer side (browse → book → pay → track → review) and garage side (accept appointment → start job → complete → invoice).
   - Out-of-scope explicitly listed.
   - Pricing model: platform fee (% of capture), no surge in v1, refund policy.
   - Launch criteria: 5 garages signed up, 100 closed-beta users, NPS ≥40 in first month, 0 wallet drift incidents.
   - Telemetry: north-star metric (Bookings per Active Consumer per Month), guardrail metrics (refund rate, cancel rate, NPS, latency).
2. `docs/super-app/wedge1/gtm-outline.md` — outline (full plan owned by `marketing-growth-lead`):
   - Launch city: Riyadh.
   - Supply pre-recruitment target: 5 garages by week -4, 25 by launch.
   - Demand seeding: existing SALIS-customer garages' own customer lists; small Snapchat/TikTok seed.
   - Referral mechanic: SAR 30 credit for inviter + invitee on first booking captured.
3. `docs/super-app/wedge1/launch-checklist.md` — gates: ZATCA Ph2 wired, PSP partner contracted (D3), Nafath stub OK for tier-1 KYC, security review PASS, load test PASS, runbook ready, support bot trained.
4. `docs/super-app/wedge1/feature-flags.md` — the named flags this wedge introduces, owner, deletion criteria.

**Acceptance criteria:**
- Every user story has EARS criteria + a corresponding test ID in `qa-lead`'s booking E2E plan.
- KPIs are individually queryable from the event catalog.
- Launch checklist items each have a named owner agent.

**Dependencies:** `system-analyst` SRS (parallel — iterate together).

**Estimate:** **L** (1 sprint).

**Gate:** Founder approval; review by `marketing-growth-lead`.

---

### 3.14 `marketing-growth-lead` — Plan MKTG-WEDGE1-PRELAUNCH-S2

**Mission:** Pre-launch playbook for Wedge 1: supply pre-recruitment (garages already on SALIS), demand acquisition (Snapchat/TikTok/Google), Arabic-first messaging, referral/promo design, ASO plan, paid-vs-organic mix, expected CAC/LTV ranges.

**Read-first:**
- `docs/super-app/04-team-roles.md` Part D (marketing team blueprint)
- `gms/SALIS_AUTO_COMPLETE_APPLICATION_DESCRIPTION.md` (positioning input)
- `product-manager`'s PRD (after it ships)
- `~/.claude/skills/marketing-content-studio/` (templates already installed)

**Constraints:**
- DO NOT spend $ pre-PSP — promotional credits depend on the wallet existing.
- DO NOT promise feature parity with Careem/Uber — own the niche (automotive).
- AR-first creative; EN as secondary.

**Deliverables:**
1. `docs/super-app/marketing/prelaunch-playbook.md`:
   - Supply-side: a 6-week sequence to recruit 25 garages from the existing SALIS book.
     - Week -6: existing-customer audit (which SALIS garages are best-rated, best-located).
     - Week -5: 1:1 outreach offering 0% take rate for first 90 days, branded marketing kit.
     - Week -4: garage onboarding clinic (Riyadh, 2 sessions).
     - Week -3: first listing on the consumer app (closed alpha).
     - Week -2/-1: ramp.
   - Demand-side: paid acquisition mix.
     - Snapchat 35% / TikTok 30% / Google (Search + App campaigns) 25% / Influencer 10%.
     - Creative: 3 AR-first videos (15s, 30s, 60s), 5 static creatives.
     - Geo: Riyadh only at launch.
     - Budget framing only — actual budget owned by Founder.
   - Referral: SAR 30 credit (matches PRD).
   - PR: 1 launch press release, 3 KSA tech-press meetings, government affairs intro for ZATCA/SAMA visibility.
2. `docs/super-app/marketing/positioning.md`:
   - Tagline (AR + EN): "Your car, one tap away" / "سيارتك، بضغطة واحدة".
   - 3 positioning statements (consumer, garage, partner).
   - Competitor map (Careem Inspection, Tameeni, individual garage WhatsApp flows).
3. `docs/super-app/marketing/aso-plan.md`:
   - Store listing: title + subtitle keywords (AR + EN); screenshots strategy (5 frames each); short videos.
   - App Store + Google Play accounts (BA opens; ASO sets).
   - Initial keyword target list (AR + EN).
4. `docs/super-app/marketing/cac-ltv-model.md`:
   - Assumptions: avg booking value SAR 350, take rate 12%, first-90-days frequency 1.2/mo, retention curve.
   - Per-channel CAC range from KSA benchmarks (Snapchat KSA install CAC SAR ~25-50, Google App SAR ~35-80, TikTok SAR ~20-40 — to be validated).
   - LTV target: SAR 180 / consumer year 1.
   - Payback target: < 6 months.
5. `docs/super-app/marketing/seasonality.md` — KSA marketing calendar: Ramadan (avoid heavy spend during Iftar window — daytime + late-night sweet spots), Hajj, school terms, National Day, summer travel.
6. `docs/super-app/marketing/lifecycle-flows.md` — post-install lifecycle (welcome → KYC nudge → first booking nudge → post-booking review ask → cross-sell to inspection at Wave 1+).

**Acceptance criteria:**
- Supply-side timeline maps to actual SALIS-customer garages (BA / founder pulls the list).
- Creative briefs are AR-native, not translated.
- CAC/LTV model is a spreadsheet/notion link + reproducible assumptions.

**Dependencies:** PRD outline (`product-manager`); PSP partner gates the wallet credit (`business-analyst`).

**Estimate:** **L** (1 sprint).

**Gate:** Founder.

---

### 3.15 `docs-specialist` — Plan DOCS-PORTAL-S2

**Mission:** Design and stand up the documentation system. Where docs live (Docusaurus is the recommendation, but compare alternatives), the AR/EN bilingual strategy, OpenAPI auto-generation, runbook templates, the onboarding doc for new engineers.

**Read-first:**
- All of `docs/super-app/*.md` (the doc set this portal will serve)
- `platform/docs/*.md`
- `gms/CLAUDE.md` and `gms/*.md` (existing docs to migrate)

**Constraints:**
- DO NOT migrate content yet (this plan is design + scaffold).
- DO NOT pick a vendor SaaS (Notion, GitBook, etc.) — docs-as-code in git per ECC norm.
- Versioning matters — docs versioned per release.

**Deliverables:**
1. `docs/portal/README.md` — scaffolded Docusaurus 3 (or chosen alternative) site at `docs/portal/`.
2. `docs/portal/i18n.md` — bilingual strategy: AR (RTL) and EN, with Docusaurus's i18n; default locale ar; fallback en.
3. `docs/portal/structure.md` — IA:
   - `/getting-started/` (new engineer in 30 min)
   - `/architecture/` (C4 + ADRs + rail specs)
   - `/api/` (auto-gen from OpenAPI)
   - `/runbooks/` (one per rail per incident class)
   - `/regulatory/` (`business-analyst`'s outputs)
   - `/release-notes/`
   - `/glossary/` (AR + EN terms)
4. `docs/portal/openapi-pipeline.md` — CI step that pulls every `*/openapi.yaml` into a unified Redocly site under `/api/`.
5. `docs/portal/runbook-template.md` — runbook YAML frontmatter + sections (Symptoms, Diagnosis, Remediation, Postmortem template).
6. `docs/portal/onboarding-doc.md` — "Your first 30 minutes":
   - Clone, install, env file, run platform + gms locally.
   - Read the ADRs.
   - Read the rail you'll touch.
   - Open one PR (fix a typo).
7. `docs/portal/contribution-rules.md` — docs-as-code rules: PR-reviewed like code, every API change ships an OpenAPI diff, every rail change ships a runbook update.
8. `.github/workflows/docs.yml` — build + deploy the portal on `main` change.

**Acceptance criteria:**
- `npm run start` in `docs/portal/` serves the site locally.
- AR + EN switch works; RTL correct.
- A sample API page renders from `platform/identity/openapi.yaml` once it exists.
- Onboarding doc tested by a new agent following it end-to-end.

**Dependencies:** None for scaffolding; OpenAPI files appear as rails ship.

**Estimate:** **M** (1 week to scaffold + structure).

**Gate:** `system-architect` review of IA.

---

## 4. Cross-cutting risks

Top 10 program-level risks. P=probability (L/M/H), I=impact (L/M/H).

| # | Risk | P | I | Mitigation | Owner |
|---|---|---|---|---|---|
| **R1** | SAMA PSP partnership slips by > 6 mo, blocking wallet topups in prod | H | H | Engage 3 candidate PSPs in parallel; design wallet to function with manual-rail in early-beta (zero PSP) for a closed cohort | `business-analyst` + Founder |
| **R2** | KSA-resident Postgres choice (D2) blocks consumer PII writes | M | H | Decide D2 in S2 with `devops-sre-lead` shortlist; ship staging on STC Cloud or AWS me-central-1 early as proof | `devops-sre-lead` |
| **R3** | The 4 CRITICAL migration fixes regress wallet performance below the 100ms p95 target | M | H | Constraint triggers benchmarked under k6 load (`qa-lead` Wallet load plan); if triggers blow the budget, consider partitioning + statement-level batching | `database-lead` + `qa-lead` |
| **R4** | SALIS auth migration loses sessions / forces password resets | L | H | Dual-write window + flag-flip rollback + bcrypt-tagged credentials accepted by Identity | `database-lead` + `backend-platform-lead` |
| **R5** | `platform/wallet/` ships but is bypassed by SALIS routes still touching money directly | M | H | Code-review rule: any new `gms/server/routes/payments*.ts` change → `security-lead` MUST verify wallet-only path; lint rule blocking direct stripe calls outside `platform/wallet/rails/stripe.ts` | `security-lead` + `delivery-planner` |
| **R6** | Two Postgres clusters create a cross-DB join pain that drives a panic migration | M | M | Hard rule: rails never SELECT from SALIS; SALIS calls rails via REST only; `identity_salis_link` as the bridge | `system-architect` |
| **R7** | Mobile app rejected by App Store / Google Play for KYC handling | M | M | Apple/Google KYC compliance review before submission; Nafath redirect uses standard OIDC pattern; no in-app PII capture in v1 | `mobile-lead` + `business-analyst` |
| **R8** | OneDrive-synced repo corrupts Postgres data dir (already known in gms/CLAUDE.md) | M | M | Document & enforce: all platform Postgres dev data dirs live outside OneDrive; CI uses ephemeral DBs | `devops-sre-lead` |
| **R9** | The Fleetco code is rediscovered and forked into a third app | L | M | Archive immediately; one-line note in repo root README; remove from `tsconfig` paths if any | `delivery-planner` |
| **R10** | Wedge 1 launches before regulatory sign-off (ZATCA Ph2 or PSP), forced rollback | L | H | Launch checklist is the gate — `product-manager` PRD §launch-checklist; Founder approves; `business-analyst` confirms regulatory bar cleared | `product-manager` + Founder |
| **R11** | OpenTelemetry / Prometheus stack adds complexity that slows iteration | M | M | Use managed (Grafana Cloud or Honeycomb) for MVP; revisit at Wave 2 | `devops-sre-lead` |
| **R12** | Designer-developer handoff stalls because `platform/design-system/` is half-baked when mobile-lead starts | M | M | Spec the v1 primitives this week; mobile-lead uses unstyled fallbacks otherwise | `frontend-web-lead` |
| **R13** | Wallet reconciliation drift in prod with no on-call rota | M | H | Define on-call (`devops-sre-lead`); freeze-on-drift in code; security-lead runbook ready | `devops-sre-lead` + `security-lead` |

(13 listed for slack — pick top-10 in `delivery-planner` review.)

---

## 5. Recommended new ADRs

These are **drafts** — one-paragraph framings so the team can debate fast. Full ADRs get written by `system-architect` when triggered.

### ADR-0006 draft — Shared vs separate Postgres for SALIS and platform

**Context:** Today, `gms/` reads `DATABASE_URL` and `platform/` reads `PLATFORM_DATABASE_URL`. They can point at the same cluster or two. The trade-off is auditability + data residency vs. operational simplicity + cross-domain joins.
**Options:** (A) One cluster, two logical DBs. (B) One cluster, schemas-only. (C) Two physically separate clusters.
**Recommendation:** **(A) for MVP, (C) for prod-KSA after ADR-0007.** Logical separation today (preserves the bounded-blast-radius decision from `architecture.md` §2) without paying the cost of two clusters in dev/staging.

### ADR-0007 draft — KSA-resident Postgres hosting

**Context:** Today `gms/` runs on Neon (US/EU regions). PDPL forces platform consumer PII to KSA region.
**Options:** STC Cloud · Mobily · Oracle Cloud KSA · AWS me-central-1 self-managed.
**Recommendation:** Pilot **AWS me-central-1 RDS Postgres** for engineering velocity + audit + multi-AZ. STC Cloud as fallback if government / SAMA pushes local-only. Decision in S2 with `business-analyst` regulatory feedback.

### ADR-0008 draft — Stored-value PSP partner & ledger ownership

**Context:** Our wallet ledger is internal accounting. SAMA requires a licensed PSP to legally hold consumer balances.
**Options:** HyperPay, PayTabs, Geidea, Tap KSA, others.
**Recommendation:** Shortlist 3, run parallel diligence in S2-S3, sign one by S4. The legal-accounting split documented in `business-analyst`'s SAMA PSP doc.

### ADR-0009 draft — KMS for PII envelope encryption

**Context:** `national_id_cipher`, `iban_cipher`, OAuth token ciphers need envelope encryption.
**Options:** AWS KMS me-central-1, STC Cloud KMS, HashiCorp Vault self-hosted (KSA region).
**Recommendation:** **AWS KMS me-central-1** for MVP if ADR-0007 lands on AWS; **HashiCorp Vault self-hosted** otherwise. Tier-3 KYC writes block until this lands. Per-record DEKs for national-id; per-user DEKs for OAuth tokens.

### ADR-0010 draft — BFF deployment shape

**Context:** BFF is in the C4 L2 diagram but its deployment shape is open.
**Options:** (A) Same process as `platform/` monolith, different Express entrypoint. (B) Separate Node service. (C) Edge function (Cloudflare Workers, Lambda@Edge).
**Recommendation:** **(A) for MVP** — same process, different entrypoint. Extract when mobile traffic forces independent scaling.

### ADR-0011 draft — Fleetco disposition

**Context:** Two parallel apps in repo (`gms/` and `fleetco/`) creates maintenance tax.
**Options:** (A) Archive fleetco. (B) Merge fleetco features into gms. (C) Keep as Wave-2 fleet pod seed.
**Recommendation:** **(A) archive immediately; (C) reuse schema as input for Wave-2 SRS.**

### ADR-0012 draft — Design system distribution

**Context:** `platform/design-system/` must be consumable by both SALIS web (Vite/React) and Expo mobile.
**Options:** (A) Pure CSS-in-JS (works in RN with `react-native-unistyles` or `@tamagui/core`). (B) Tailwind + NativeWind. (C) Two separate primitive layers, shared tokens only.
**Recommendation:** **(B) Tailwind + NativeWind v4** — single token surface, primitives in JSX, both targets supported. Iterate if NativeWind compat breaks.

---

## 6. Next 4 sprints (S1.5 → S4.5) — punch list view

Two-week sprints. S1.5 starts **2026-06-22** (Monday). Each entry: theme · committed deliverables per agent (referencing the per-agent plan IDs) · dependencies cleared by end · risks watched.

### S1.5 — 2026-06-22 → 2026-07-05 — "Unblock the wallet"

**Theme:** Land the security fixes so wallet implementation can start; kick off all parallel design tracks.

| Agent | Deliverable | Plan ID |
|---|---|---|
| `database-lead` | `0001_security_hardening.sql` + bug fixes + `verify-invariants.ts` + SALIS-users migration design doc | DB-S1.5 |
| `security-lead` | Re-review report on `0001` + start threat model + KMS spec draft | SEC-S2 (start) |
| `business-analyst` | SAMA PSP candidate shortlist (3 named); Nafath OIDC onboarding kicked off; regulatory matrix v1 | BA-REGULATORY-S2 (kick) |
| `system-analyst` | Wedge 1 SRS v1 + use cases + state machine | SA-WEDGE1-S2 |
| `delivery-planner` | WBS + sprint plan v1 (this doc's sprint section formalized into `wbs.md`) | DP-WBS-S2 |
| `dispatch-realtime-lead` | Dispatch design doc draft | DISP-DESIGN-S2 |
| `data-ai-lead` | Event catalog draft | DATA-PIPELINE-S2 (start) |
| `devops-sre-lead` | `platform/Dockerfile` + dev docker-compose + CI pipeline skeleton | DEVOPS-FOUNDATION-S2 (start) |
| `frontend-web-lead` | Design system scaffold + tokens.css + Button primitive | FW-DESIGN-SYSTEM-S2 (start) |
| `docs-specialist` | Docs portal scaffold | DOCS-PORTAL-S2 (start) |
| `qa-lead` | Wallet invariant test plan | QA-STRATEGY-S2 (start) |
| `product-manager` | Wedge 1 PRD outline | PM-WEDGE1-PRD-S2 (start) |
| `marketing-growth-lead` | Supply pre-recruitment list draft | MKTG-WEDGE1-PRELAUNCH-S2 (start) |

**Dependencies cleared by end:** Security gate on migration; D1 (KMS) shortlist; SRS v1.
**Risks watched:** R1 (PSP), R3 (constraint perf), R8 (OneDrive).

---

### S2 — 2026-07-06 → 2026-07-19 — "Build the rails"

**Theme:** Identity + Wallet services land; design system v1; mobile shell starts.

| Agent | Deliverable | Plan ID |
|---|---|---|
| `backend-platform-lead` | Wallet `postTransaction` + holds + webhook ingest + recon job (no rail integration yet) | BP-WALLET-S2 |
| `backend-platform-lead` (parallel) | Identity service: signup, login, sessions, OAuth scaffolding | BP-IDENTITY-S2 |
| `security-lead` | Threat model complete; KMS spec final; ADR-0009 decision | SEC-S2 |
| `database-lead` | SALIS users migration script (in dual-write mode, flagged off) | DB-MIG-S3 (kick) |
| `qa-lead` | Wallet invariant tests written; CI runs them; load plan finalized | QA-STRATEGY-S2 |
| `devops-sre-lead` | CI/CD prod-deploy pipeline; SLO spec; secrets management doc; KSA hosting decision (ADR-0007) | DEVOPS-FOUNDATION-S2 |
| `frontend-web-lead` | Design system v1 (7 primitives, AR/EN, playground) | FW-DESIGN-SYSTEM-S2 |
| `mobile-lead` | Expo shell with onboarding screens (no Identity wire yet) | MOB-SHELL-S2 (start) |
| `system-analyst` | Wedge 1 sequence diagrams + data dictionary + interface spec | SA-WEDGE1-S2 |
| `business-analyst` | SAMA PSP first meetings completed; ZATCA Ph2 engineering plan | BA-REGULATORY-S2 |
| `data-ai-lead` | Outbox pattern doc; support-bot spec | DATA-PIPELINE-S2 |
| `product-manager` | PRD v1 complete; GTM outline | PM-WEDGE1-PRD-S2 |
| `marketing-growth-lead` | Positioning + creative brief; ASO plan draft | MKTG-WEDGE1-PRELAUNCH-S2 |
| `docs-specialist` | Portal IA + onboarding doc + runbook template | DOCS-PORTAL-S2 |

**Dependencies cleared:** Wallet service available (gated by security); Identity service available; design system consumable.
**Risks watched:** R2 (KSA hosting), R3 (perf under triggers), R5 (SALIS-bypass risk).

---

### S3 — 2026-07-20 → 2026-08-02 — "Wire the clients + start booking"

**Theme:** Mobile app actually authenticates; SALIS auth migration goes dual-write; Booking orchestrator stub.

| Agent | Deliverable |
|---|---|
| `backend-platform-lead` | Booking Orchestrator `create()` (calls Wallet `authorize` + SALIS jobs API stub); Notifications hub v1 (push + SMS); BFF subrouter with auth pinning |
| `database-lead` | SALIS users migration Phase A live in dual-write mode (flag off in prod, on in staging); backfill job script complete |
| `mobile-lead` | Mobile shell wired to Identity (sign in, sign up, OTP, session-aware HomeScreen); booking placeholder screen |
| `frontend-web-lead` | SALIS web converges 3 primitives to `@salis/design-system` (proof) |
| `dispatch-realtime-lead` | Dispatch design doc final + load budget reviewed |
| `business-analyst` | One PSP shortlisted for contract negotiation; Nafath sandbox credentials in hand |
| `data-ai-lead` | Outbox emitter implemented in Wallet + Identity (events flowing to a Postgres landing table) |
| `devops-sre-lead` | Staging env live on chosen KSA host; secrets in production-grade manager; OTel collector wired |
| `qa-lead` | Booking E2E plan complete; Pact contracts written for BFF↔Identity, BFF↔Wallet; first load run on Wallet (target met) |
| `security-lead` | Service-token threat model addendum; review Booking Orchestrator code |
| `system-analyst` | Traceability matrix updated |
| `product-manager` | PRD finalized; launch checklist authored |
| `marketing-growth-lead` | Supply-side outreach starts (week -4 in marketing playbook) |
| `docs-specialist` | OpenAPI auto-generation pipeline live |

**Dependencies cleared:** Booking authorize + capture mechanics; AR/EN mobile auth; D4 (one-vs-two clusters preliminary call).
**Risks watched:** R4 (auth migration), R6 (cross-DB pain).

---

### S4.5 — 2026-08-03 → 2026-08-16 — "Wedge 1 closing"

**Theme:** Booking happy path end-to-end on staging; ZATCA Ph2; payment rail (stripe + mada-stub); security harden for closed beta.

| Agent | Deliverable |
|---|---|
| `backend-platform-lead` | Booking capture + release; ZATCA Ph2 clearance client integrated; Stripe adapter complete; mada-stub for closed beta |
| `mobile-lead` | Wedge 1 booking UI: garage browse, slot pick, authorize, in-service tracking, completion + review |
| `database-lead` | Booking schema (`platform/bookings`) migrated; SALIS migration Phase A enabled in prod (dual-write live); Phase B backfill ready |
| `business-analyst` | PSP partner agreed in principle (LoI signed); SAMA pre-discussion held |
| `devops-sre-lead` | Production env standing up; on-call rota defined; runbooks ready for wallet drift, identity outage, webhook flood |
| `qa-lead` | Wallet load run at 200 RPS burst PASS; full Booking E2E PASS; security scan PASS; coverage gate green |
| `security-lead` | Final pre-launch security review on auth + money paths; ZATCA Ph2 client security review |
| `data-ai-lead` | Support bot prototype trained on SALIS corpus; fraud rules engine wired to wallet events |
| `frontend-web-lead` | Internal admin tools using design system: garage onboarding tool, booking moderation tool |
| `product-manager` | Closed-beta cohort defined; consent + ToS finalized; launch checklist 80% green |
| `marketing-growth-lead` | App store accounts approved; ASO baseline; first AR creative shot |
| `docs-specialist` | All rail OpenAPI live in portal; AR landing pages |
| `dispatch-realtime-lead` | (idle on Wedge 1) — start Wedge 2 spike on PostGIS schema |

**Dependencies cleared:** End-to-end booking on staging (consumer mobile → wallet → SALIS → ZATCA → capture).
**Risks watched:** R1 (PSP closure), R7 (App Store), R10 (regulatory premature launch), R13 (recon on-call).

---

## Appendix A — Path inventory (for fast reference)

```
docs/super-app/                  Strategy & program docs (read-first set)
  README.md                      START POINT
  01-strategy-and-architecture.md
  02-tech-stack.md
  03-roadmap-and-resourcing.md
  04-team-roles.md
  05-delivery-operating-model.md
  06-agent-org.md
  07-master-plan-and-schedule.md

platform/                        SHARED RAILS — the home of the super app
  README.md
  docs/
    ADRs.md                      ADRs 0001-0005 LOCKED
    architecture.md              C4 + integration contracts (S1)
    program-plan.md              <-- THIS DOC
  schema/
    identity.ts                  10 tables (users, profiles, credentials, OAuth, KYC, roles, sessions, audit log, bridge)
    wallet.ts                    6 tables (accounts, transactions, immutable journal, external rail, holds, reconciliations)
    index.ts                     Drizzle Kit entrypoint
  migrations/
    0000_init_rails.sql          ⚠ HAS 4 CRITICAL GAPS + 4 BUGS
    0001_security_hardening.sql  TBD by database-lead (DB-S1.5)
  drizzle.config.ts
  db/migrate.ts
  package.json

gms/                             SALIS AUTO (B2B garage ERP, existing)
  shared/schema.ts               150+ Drizzle tables
  server/auth.ts                 Passport+bcrypt — to become thin adapter
  server/routes/*.ts             67 route files
  server/index.ts                Express + helmet + Sentry + rate-limit

fleetco/                         TO BE ARCHIVED (recommendation ADR-0011)

.claude/
  agents/                        17 agent definitions
  skills/                        25 installed skills
```

## Appendix B — Glossary

- **Rail** — A platform-tier service every mini-app reuses (Identity, Wallet, Notifications, Orders, Dispatch).
- **Mini-app / Mission Pod** — A vertical service (Booking, Roadside, Parts, etc.) built on top of the rails.
- **Wedge** — A mini-app launched as a market entry point. Wedge 1 = Booking.
- **Wave** — A group of mini-apps launched together (Wave 1 / 2 / 3 per ADR-0004).
- **Hold** — A short-lived reservation against a user's cash account; backed by a `wallet_holds` row.
- **ZATCA Ph2** — Saudi Arabia e-invoicing clearance API (integration phase).
- **Nafath** — KSA national-ID OIDC IdP.
- **mada** — KSA domestic card scheme.
- **PSP** — Payment Service Provider (SAMA-licensed for stored value).
- **PDPL** — Personal Data Protection Law (KSA).

## Appendix C — Per-agent plan ID index

| Plan ID | Agent | Sprint |
|---|---|---|
| DB-S1.5 | database-lead | S1.5 |
| DB-MIG-S3 | database-lead | S3 |
| SEC-S2 | security-lead | S2 |
| BP-WALLET-S2 | backend-platform-lead | S2 |
| BP-IDENTITY-S2 | backend-platform-lead | S2 |
| SA-WEDGE1-S2 | system-analyst | S1.5-S2 |
| BA-REGULATORY-S2 | business-analyst | S1.5-S4 |
| DP-WBS-S2 | delivery-planner | S1.5 |
| FW-DESIGN-SYSTEM-S2 | frontend-web-lead | S1.5-S2 |
| MOB-SHELL-S2 | mobile-lead | S2 |
| DISP-DESIGN-S2 | dispatch-realtime-lead | S1.5 |
| DATA-PIPELINE-S2 | data-ai-lead | S1.5-S2 |
| DEVOPS-FOUNDATION-S2 | devops-sre-lead | S1.5-S2 |
| QA-STRATEGY-S2 | qa-lead | S1.5-S2 |
| PM-WEDGE1-PRD-S2 | product-manager | S1.5-S2 |
| MKTG-WEDGE1-PRELAUNCH-S2 | marketing-growth-lead | S1.5-S2 |
| DOCS-PORTAL-S2 | docs-specialist | S1.5-S2 |

---

_Doc owner: System Architect. Next refresh: when S1.5 closes (2026-07-05) or when D1/D2/D3 land — whichever is sooner._
