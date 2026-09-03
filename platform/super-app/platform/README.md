# platform/

Shared rails for the SALIS automotive super app. This directory is the home of every
cross-mini-app capability — Identity, Wallet/Ledger, Notifications, Orders, Catalog,
Dispatch — and the BFF/API gateway that fronts them.

> SALIS AUTO (`gms/`) remains the **B2B supply backbone** (multi-tenant garage ERP).
> `platform/` is the **demand-side + shared rails** layer that consumes SALIS as supply.
>
> Rule: every mini-app reuses these rails. If a new service forces forking a rail,
> fix the rail instead.

## Locked decisions (from S0 round)

| Decision | Choice |
|---|---|
| Architecture | **Modular monolith first** (extract only when load justifies it) |
| Repo topology | **Keep `gms/` + `fleetco/` as-is**; add `platform/` for shared rails |
| Identity rail | **Extract in Phase 1** — one Identity module for SALIS admin + provider + consumer |
| Wallet rail | **Full double-entry ledger from day 1** (immutable journal, derived balances) |
| Wedge sequence | **Booking → Roadside → Parts → Inspection** (one at a time) |
| Stack | TS end-to-end · React 18/Vite (web) · React Native/Expo (mobile) · Express/BFF · Postgres + Drizzle + PostGIS · Redis · WebSockets · OpenAI |

See `platform/docs/ADRs.md` for the full rationale.

## Layout (target)

```
platform/
├── README.md
├── docs/
│   └── ADRs.md                  # architecture decision records
├── schema/                      # Drizzle schemas for the shared rails
│   ├── identity.ts              # users, credentials, KYC, roles, sessions, OAuth
│   ├── wallet.ts                # accounts, journal (double-entry), ledger views
│   ├── notifications.ts         # (future) push/SMS/email/in-app channels
│   ├── orders.ts                # (future) order/booking/catalog rail
│   └── index.ts                 # barrel
├── identity/                    # (future) identity service module
├── wallet/                      # (future) wallet service module (debit/credit ops)
├── notifications/               # (future) notifications hub
├── orders/                      # (future) orders + catalog
├── bff/                         # (future) BFF/API gateway
├── design-system/               # (future) shared UI package (web + RN)
└── mobile/                      # (future) Expo consumer app
```

## How this integrates with SALIS

- **Identity:** SALIS's existing `users`/`sessions`/2FA logic migrates into `platform/identity/`.
  Both SALIS admin and the consumer mobile app authenticate against the same module.
- **Wallet:** SALIS payments (Stripe/PayPal) continue to exist for direct B2B charges but
  consumer flows credit/debit through the wallet first; settlement to garages flows out
  of the wallet on service completion.
- **Bookings:** Consumer booking → wallet hold → SALIS job-card creation. Booking is a thin
  orchestration layer on top of SALIS's existing job-card APIs.

## Running migrations

### Prerequisites

Set the `PLATFORM_DATABASE_URL` environment variable pointing at the platform Postgres database.
This is intentionally separate from `DATABASE_URL` (used by `gms/`) to prevent accidental
cross-schema interference. Both can point at the same Postgres cluster on different logical
databases, or at completely separate clusters.

```bash
export PLATFORM_DATABASE_URL="postgresql://user:pass@localhost:5432/platform_dev"
```

### Install dependencies

From the `platform/` directory:

```bash
npm install
```

### Apply the migration

```bash
npm run db:migrate
```

This runs `platform/db/migrate.ts`, which uses Drizzle's `migrate()` runner to apply every
SQL file in `platform/migrations/` in journal order.

### Generate a new migration after schema changes

```bash
npm run db:generate
```

Drizzle Kit diffs `platform/schema/index.ts` against the last snapshot in
`platform/migrations/meta/` and writes a new numbered SQL file.

### Explore the schema interactively

```bash
npm run db:studio
```

Opens Drizzle Studio in the browser at `https://local.drizzle.studio`.

### Push schema without a migration file (dev shortcut only)

```bash
npm run db:push
```

Pushes the current schema directly to the database without generating a migration file.
Do not use in production — use `db:migrate` instead.

---

## Next steps

The S0 round produced this scaffold + Identity + Wallet schemas. Next planning round:
1. `system-architect` produces C4 diagrams + integration contracts for Identity/Wallet ↔ SALIS.
2. `backend-platform-lead` extracts SALIS auth into `platform/identity/` (Phase 1 work).
3. `database-lead` ships the Drizzle migrations for the wallet ledger.
4. `security-lead` reviews the wallet schema (hard gate before any money flows).
5. `business-analyst` accelerates the SAMA PSP partner conversation (parallel track, slowest path).
