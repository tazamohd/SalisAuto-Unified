# Architecture Decision Records

Each ADR captures one significant decision: context, options considered, choice, consequences.
ADRs are append-only; supersede them, never edit history.

---

## ADR-0001 — Modular monolith first, extract only under proven load

**Status:** Accepted (S0)
**Date:** 2026-06-20

### Context
SALIS AUTO is a single TypeScript Express app with ~250 endpoints, organized into routes +
services. We're building a super app on top of it (Identity, Wallet, multiple mini-apps,
mobile clients). The temptation is to fan out into 20+ microservices because "Uber/Careem
do that." At our stage (pre-launch, single eng pod, no traffic) this would burn the runway.

### Options
1. **Modular monolith** — keep one deployable, enforce clean module boundaries via package
   structure (`platform/identity/`, `platform/wallet/`, etc.). Extract only when a specific
   module needs independent scaling.
2. **Microservices from day 1** — split rails into independently-deployed services with
   their own DBs, communicating over gRPC/REST/events.
3. **Hybrid** — monolith for everything except dispatch (which has Uber-scale realtime load).

### Decision
**Option 1** — modular monolith with explicit module boundaries. The dispatch engine
(option 3's exception) will be extracted later, only when geo-matching load justifies it.

### Consequences
- (+) Fastest path to launch; one repo, one CI, one deploy.
- (+) Refactors stay safe — TypeScript types catch cross-module breakage at compile time.
- (+) Easy local dev; one `npm run dev`.
- (−) Discipline required to prevent rails from leaking into mini-apps. Enforced by
  package boundaries + lint rules.
- (−) Cannot scale modules independently until extracted. Acceptable until traffic forces it.

---

## ADR-0002 — Full double-entry wallet ledger from day 1

**Status:** Accepted (S0)
**Date:** 2026-06-20

### Context
A super app lives on its wallet. Multiple mini-apps will credit/debit balances (booking
charges, roadside payouts, parts purchases, insurance refunds, rental deposits). Three
patterns were considered:

### Options
1. **Direct Stripe charges** per booking. No wallet. Customer pays Stripe → we transfer to
   garage. Fastest, but no balance/credit, no cross-mini-app value, will be rebuilt later.
2. **Escrow lite** — Stripe Connect destinations + a thin transactions table. Customer
   pays → funds held → garage paid on completion. Ships in 2 weeks, but evolving to a true
   ledger is a painful migration.
3. **Full double-entry ledger** — immutable journal entries (debit + credit lines summing to
   zero per transaction), accounts per (entity, currency), balances derived from sums.
   Auditable from day one. ~4-6 weeks before first consumer flow.

### Decision
**Option 3** — full double-entry ledger. Reasons: (a) SAMA-regulated stored value requires
auditable history; (b) any non-trivial mini-app expansion (cashback, loyalty credits, refunds
as balance, insurance payouts) demands real accounting; (c) the migration cost from option 2
to 3 is higher than building it right the first time.

### Consequences
- (+) Auditable from day one — every money movement has matching debit/credit lines.
- (+) SAMA PSP partner conversation is easier (we present them a proper ledger).
- (+) Future mini-apps (insurance, rentals) don't force a wallet rewrite.
- (−) ~4-6 weeks of platform work before booking can ship.
- (−) Operational complexity: every transaction must atomically write balanced journal lines.
  Enforced via DB constraints + a single `postTransaction()` API.
- (−) Security gate: `security-lead` reviews every change to `platform/wallet/`.

### Invariants
- For every `tx_id`, `SUM(amount_minor WHERE direction='debit') = SUM(amount_minor WHERE direction='credit')`.
- Journal lines are **immutable**. Corrections post a new reversing transaction.
- Account balance = `SUM(amount_minor)` over its journal lines, with signs by direction.
- All amounts stored as `bigint` minor units (halalas/cents) — never floats.

---

## ADR-0003 — Identity rail extracted in Phase 1, before mobile

**Status:** Accepted (S0)
**Date:** 2026-06-20

### Context
SALIS today has Passport.js + session-based auth + 2FA in `gms/server/auth.ts`. The consumer
mobile app needs its own auth surface. Three options:

### Options
1. **Build consumer auth fresh, bridge to SALIS later** — Auth0 or fresh JWT for consumer,
   link to SALIS user records by phone or email later. Fastest mobile MVP.
2. **Extract SALIS auth into `platform/identity/` before consumer mobile ships** — one
   Passport/OIDC module serves SALIS admin + provider + consumer mobile.
3. **Hybrid** — shared user/role tables, separate token issuers (sessions for SALIS, JWT
   for mobile).

### Decision
**Option 2** — extract Identity into a shared rail before mobile ships. Aligns with the
super-app principle ("never fork a rail"). Disruption to SALIS is bounded (auth is well-
encapsulated already).

### Consequences
- (+) One account per human across all mini-apps; cross-mini-app cross-sell is trivial.
- (+) No rework when mini-app #2 ships.
- (+) Nafath/Absher KYC integrates in one place.
- (−) ~3-5 weeks of platform work before mobile auth can ship.
- (−) SALIS gets touched: `gms/server/auth.ts` becomes a thin adapter over `platform/identity/`.
- (−) Migration of existing SALIS user records must be lossless (no password resets).

---

## ADR-0004 — Wedge service sequence: Booking → Roadside → Parts → Inspection

**Status:** Accepted (S0)
**Date:** 2026-06-20

### Context
Four candidate first-wedge services were considered. The user accepted "build all four,
one by one." Ordering is driven by: (a) supply readiness, (b) regulatory weight,
(c) rail dependencies.

### Decision
| Order | Service | Why this order |
|---|---|---|
| 1 | **Garage service booking** | Supply LIVE in SALIS. Needs only Identity + Wallet + Orders. Lowest regulatory burden (ZATCA only, already integrated). Proves the rails. |
| 2 | **Roadside assistance / towing** | Forces the dispatch rail (PostGIS + Redis pub/sub). Tow-truck supply network and TGA operating-card approval start in parallel from S0. |
| 3 | **Parts marketplace** | Needs Typesense/Meilisearch + supplier onboarding + logistics. Reuses Identity + Wallet + Orders + Notifications. |
| 4 | **Periodic inspection booking** | Thin wedge to Fahes/MVPI centers. Smallest revenue per booking but easiest cross-sell from #1. |

### Consequences
- Phase 2 = ship #1 + measure. Phase 3 = ship #2 (forces dispatch rail extraction).
- Parallel: SAMA PSP partnership + TGA roadside license tracks run from S0; both are slower
  than code and will block GA, not engineering.
- Mini-apps share design-system, mobile shell, identity, wallet — each new wedge is
  thinner than the last.

---

## ADR-0005 — `platform/` lives next to `gms/` and `fleetco/` (no monorepo migration yet)

**Status:** Accepted (S0)
**Date:** 2026-06-20

### Context
User answered "keep it" for repo topology — don't migrate to pnpm workspaces/Nx yet.
But the platform rails need a home.

### Decision
Create top-level `platform/` directory. SALIS (`gms/`) and `fleetco/` stay untouched.
Cross-package imports use relative paths (`../platform/schema/wallet`) until/unless a
monorepo migration is run later.

### Consequences
- (+) Zero disruption to SALIS dev workflow.
- (+) Reversible — `platform/` can fold into a monorepo later without breaking SALIS.
- (−) No cross-package TS path aliases until monorepo migration. Tolerable until
  ergonomics demand it.
- (−) `platform/identity/` will eventually need to import / be imported by `gms/server/`.
  Until the monorepo exists, we use a `file:../platform` install or symlink.
