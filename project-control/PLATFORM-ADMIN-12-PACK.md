# Platform & administration — 12-screen implementation pack

**Date:** 2026-11-18 · **Branch:** `feat/platform-admin-12` · **Base:** `ffcf7e09` (main)
**Status:** NOT APPLIED and NOT TESTED. Every change below is specified against file
fragments verified through the GitHub API on 2026-11-18, but the authoring session had
no checkout and no Postgres, so no gate, typecheck, or test has run. Apply in a local
checkout, then run the AGENTS.md gates before merging: from `app/`:
`npm run gates && npm run typecheck && npm test`; from `server/` and
`packages/contract/`: `npm run typecheck && npm test`.

Scope: the 12 "Platform and administration" entries (Dashboard; Notification Center;
Notifications; Parts Network; Incoming; Orders; Requests; Parts Supply Network;
Parts Network Dashboard; My Requests; Incoming Requests; System Integrations).
The five completed screens (Members, Quotations, Send Request, Marketplace, OEM) are
untouched by every patch below.

Already applied on this branch (no code risk): deletion of the three unreferenced
spec-orphan screens `app/src/screens/parts/PartsNetworkDashboardSpec.tsx`,
`PartsNetworkMyRequests.tsx`, `PartsNetworkIncomingRequests.tsx` — recorded as deleted
in `project-control/FEATUREMAP_TRIAGE.md` wave 3 but never actually removed; they
carried hard-coded fixture rows (`MY_REQUESTS`, `INCOMING_REQUESTS`). The routed
screens are `PartsNetworkDashboard` / `PartsNetworkRequests` / `PartsNetworkIncoming`
in `app/src/screens/network/parts-network/requests.tsx`, mapped by
`app/src/screens/domains/parts.ts`. `app/src/screens/public/Marketplace.tsx` was
NOT deleted: the brief orders the completed Marketplace screen preserved, and the
orphan was left alone out of caution. Decide separately.

---

## R1 + R2 — Server-scoped KPIs and server-side direction filtering

### Facts established (no server change needed)

- `server/src/registry.ts` already allowlists the filters:
  - `partsNetworkRequests`: `filterable: ['direction', 'status', 'urgency', 'memberId']`
    (with the comment that `direction` exists precisely so the Incoming view is a
    filtered read over this one collection),
  - `partsNetworkOrders`: `filterable: ['direction', 'status', 'memberId', 'requestId']`.
- `app/src/data/repository/http.ts` and `app/src/data/http/client.ts` already serialize
  `query.filter` into `filter[field]=value`; `client.test.ts` pins the wire format.
- `usePagedCollection(key, { pageSize: 1, filter })` keeps the `{ rows, page }`
  envelope, so `page.total` is a server-computed count (capped at `COUNT_CEILING`
  5,000 with `totalIsLowerBound`). `app/src/screens/dashboard/main-dashboard-parts.tsx`
  already uses exactly this pattern for `estimates` — copy it.

### Patch A — `app/src/screens/network/parts-network/requests.tsx`

The file holds three screens: `PartsNetworkDashboard`, `PartsNetworkRequests`,
`PartsNetworkIncoming`.

1. Imports: add `usePagedCollection` to the `useCollection` import from
   `@/data/useCollection`.

2. `PartsNetworkDashboard` — replace the page-one-derived counts. Today:
   `memberRows.filter((m) => m.status === 'active').length`,
   `requestRows.filter((r) => r.direction === 'outgoing' && r.status === 'open').length`,
   and `incomingCount = requestRows.filter((r) => r.direction === 'incoming' && r.status === 'open').length`.
   Add beside the existing reads:

   ```ts
   const activeMembers = usePagedCollection('partsNetworkMembers', { pageSize: 1, filter: { status: 'active' } })
   const openOutgoing = usePagedCollection('partsNetworkRequests', { pageSize: 1, filter: { direction: 'outgoing', status: 'open' } })
   const openIncoming = usePagedCollection('partsNetworkRequests', { pageSize: 1, filter: { direction: 'incoming', status: 'open' } })
   ```

   and use `activeMembers.data?.page.total ?? 0`, `openOutgoing.data?.page.total ?? 0`,
   `openIncoming.data?.page.total ?? 0` in the `Stat[]` and the incoming badge.
   Treat `totalIsLowerBound === true` as "5,000+" in the caption if the design needs a
   string; otherwise render the number as-is.

3. `PartsNetworkIncoming` — today `useCollection('partsNetworkRequests')` with the
   incoming slice taken on the client. Change the read to:

   ```ts
   const requests = useCollection('partsNetworkRequests', { filter: { direction: 'incoming' } })
   ```

   and delete the client-side `direction === 'incoming'` filter so rows beyond page one
   remain visible. Keep any client-side text search as-is (that is a `q` concern, not
   direction).

4. `PartsNetworkRequests` (My Requests) — the outgoing list reads
   `useCollection('partsNetworkRequests')`; give it
   `{ filter: { direction: 'outgoing' } }` if the screen is the outgoing-only view
   (verify against the design: bits.tsx notes users only ever create `outgoing`
   requests). If the screen intentionally shows both directions in tabs, move the tab
   state into the query (`filter: { direction: tab }`) instead of filtering rows.

### Patch B — `app/src/screens/network/parts-network/members.tsx` (`PartsSupplyNetwork`)

Today: `const orders = useCollection('partsNetworkOrders')` then
`orderRows.filter((o) => o.direction === 'inbound')` and `.filter((o) => o.status === 'shipped')`.
Move both into the query per tab:

```ts
const fulfilment = usePagedCollection('partsNetworkOrders', { filter: { direction: 'inbound' } })
const shipments = usePagedCollection('partsNetworkOrders', { filter: { status: 'shipped' } })
```

and render `page.total` for the tab badges / section counts.

### Patch C — `app/src/screens/network/parts-network/trading.tsx` (Orders)

The Direction column already renders `We buy` / `We fulfil` from the row. If the screen
offers direction tabs, drive them with `filter: { direction }` exactly as in Patch A.
(Verify in the file; no fragment showed a client direction filter here, so this may be
a no-op.)

### Patch D — Dashboard `useCollection('jobs')`

`main-dashboard-parts.tsx` reads `const jobs = useCollection('jobs')` unfiltered.
Audit every consumer: any KPI derived from that array is page-one-derived. Convert to
the estimates pattern (`pageSize: 1` + `filter: { status: … }`) for counts, and keep
the unfiltered read only for lists that genuinely render rows (e.g. "active jobs"
table — and give that one an explicit small `pageSize` + sort).

---

## R3 — Ship/receive transitions and authorization

### Verified good (no change)

- Lifecycle: `writers.ts` declares `lifecycle: 'partsNetworkOrder'` on the order writer,
  so the generic PATCH and bulk-update both pass through
  `PARTS_NETWORK_ORDER_STATUS_TRANSITIONS` (`packages/contract/src/rules/transitions.ts`):
  born `placed` (only via `POST /parts-network/quotations/:id/accept`), `placed → shipped → received`,
  `placed → received` (counter collection), `cancelled` until arrival; `received` and
  `cancelled` are final.
- Timestamps are server-derived in the writer (`shippedAt` on `shipped`/`received`,
  `receivedAt` on `received`, `cancelledAt` on `cancelled`) — never client input.
- The accept action is one `withTenant` transaction: quotation `accepted`, sibling
  quotations `rejected`, request `ordered`, order + lines created; gated on `network:a`;
  money computed server-side from quotation lines; quantities checked against
  `qtyAvailable`.

### Patch E — external principals may ship, never receive or cancel

Facts: `network:e` is held by owner, manager, parts, procurement — and **supplier**
(`vce`, `project/handoff/RBAC.md`). `0069_portal_scopes.sql` (`r_external`) narrows a
supplier to their own member's orders, but nothing found in the writer stops an
external principal from setting `received` or `cancelled` on those rows.

In `server/src/writers.ts`, in the `partsNetworkOrders` writer's `toColumns`
(or `afterWrite` — verify which hook receives the principal/ctx), add:

```ts
/* An external (supplier-portal) principal fulfils: it may mark its own orders
 * `shipped` and nothing else. Receiving is the buyer's act; cancelling is the
 * staff's. RLS already narrows the rows they can see; this narrows the moves. */
if (ctx.principal.scope === 'external' && 'status' in input && input.status !== 'shipped') {
  throw forbidden('A supplier can only mark an order as shipped.')
}
```

Verify against the actual code: the principal's scope field name (`scope`), the
`forbidden` helper's import path (`server/src/http/errors.ts`), and whether `ctx`
is the writer context that carries the principal. Add tests in
`server/tests/` (see Test plan): supplier PATCH `status: 'received'` → 403;
supplier PATCH `status: 'shipped'` → 200; staff receive → 200.

### Owner decision still required (do NOT code)

Audit `audit-2026-11-14/11-business-domain.md` D-17 (VERIFIED): a network order marked
`received` neither stocks inventory nor creates a payable. The audit recommends
converting the accepted quotation to a purchase order and receiving through
procurement. That is a product decision — flag it, don't build it here.

---

## R4 — Notification read ownership at the user level

### Decision (per the brief: decide after examining schema and product policy)

Examined: `server/drizzle/0023_notifications.sql` (a deliberately per-tenant feed —
"a staff member can view, mark read and dismiss" — one `read_at` column, index
`(org_id, branch_id, read_at)`, restrictive `r_self` denying the customer scope);
the contract (`packages/contract/src/entities/notification.ts`: single `read`/`readAt`);
the writer (`server/src/writers.ts`: `read` ↔ `readAt` server-side translation,
`read: false` clears it — pinned by `server/tests/notifications.test.ts`);
and `server/src/notify/notify.ts`, whose inbox abstraction already anticipates a
per-user replacement.

**Decision: design (a) — shared feed + per-user read receipts.** The 0023 product
statement is about *visibility* (the feed is the tenant's), and nothing in the brief
asks to change who can see a notification — only who owns its read state. Per-user
fan-out (b) would change visibility, multiply rows, and rework retention; it needs a
product decision this brief does not contain. Receipts keep the feed and make `read`
per user.

### Patch F — migration `server/drizzle/0162_notification_reads.sql`

Follow the conventions of `0023_notifications.sql` and `0155_parts_network_lines.sql`
(`--> statement-breakpoint` separators; policies wrapped so the file is re-appliable;
FORCE ROW LEVEL SECURITY; tenant policy on `app_org()`; `r_self` restrictive):

```sql
-- Notification read receipts (platform-admin 12). The notifications feed stays a
-- per-tenant directory (0023); read state moves from the row's single `read_at`
-- to one receipt per (notification, user), so one staff member marking an alert
-- read no longer marks it read for the whole tenant.
CREATE TABLE IF NOT EXISTS "notification_reads" (
  "notification_id" uuid NOT NULL,
  "org_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "read_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "notification_reads_pk" PRIMARY KEY ("notification_id", "user_id")
);
--> statement-breakpoint
ALTER TABLE "notification_reads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_reads" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
DO $$ BEGIN
  CREATE POLICY r_tenant ON "notification_reads" FOR ALL
    USING (org_id = app_org())
    WITH CHECK (org_id = app_org());
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
-- A user reads and writes only their own receipts; the customer (self) scope is
-- refused outright, same as the feed itself in 0023.
DO $$ BEGIN
  CREATE POLICY r_self ON "notification_reads" AS RESTRICTIVE FOR ALL
    USING (app_scope() <> 'self' AND user_id = app_user())
    WITH CHECK (app_scope() <> 'self' AND user_id = app_user());
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notification_reads_org_user_idx"
  ON "notification_reads" ("org_id", "user_id", "read_at");
```

**Before committing:** re-measure the next free migration number on fresh main
(main was at 0161 on 2026-11-18); check the exact types of `notifications.id` /
`users.id` (uuid vs text/ULID) and the tenant-policy function names (`app_org()`,
`app_user()`, `app_scope()`) against 0023/0069; add the FK constraints the house
style uses (see `0141_money_stock_reference_integrity.sql` for the NOT VALID
pattern); add the journal entry to `server/drizzle/meta/_journal.json`; declare the
table in `server/src/db/schema.ts`; then `npm run db:snapshot && npm run check-migrations`.
Do NOT backfill: existing rows' tenant-wide `read_at` is not attributable to any
user; leave receipts empty and keep `notifications.read_at` as the legacy fallback
only if product wants old read state preserved for everyone (default: ignore it and
let it fade; drop the column in a later migration once screens stop reading it).

### Patch G — contract `packages/contract/src/entities/notification.ts`

Keep `notificationCreate`/`notificationUpdate` shapes (`read` stays the only writable
flag). Document on `notificationRow` that `read`/`readAt` are now **per caller**:
derived from the caller's receipt, not the row. No zod shape change is required —
the wire fields keep their names and types, only their provenance changes.

### Patch H — server read path (`server/src/registry.ts` notifications def)

`read`/`readAt` must be derived per caller. The collection `augment(tx, rows)` hook
runs inside the caller's RLS transaction, and the caller is ambient in SQL as
`app_user()` — so no framework change is needed:

```ts
augment: async (tx, rows) => {
  if (rows.length === 0) return rows
  const receipts = await tx
    .select({ notificationId: s.notificationReads.notificationId, readAt: s.notificationReads.readAt })
    .from(s.notificationReads)
    .where(inArray(s.notificationReads.notificationId, rows.map((r) => String(r.id))))
  // RLS already narrows receipts to (org, this user): app_user() via r_self policy.
  const byId = new Map(receipts.map((r) => [String(r.notificationId), r.readAt]))
  return rows.map((row) => {
    const readAt = byId.get(String(row.id))
    return { ...row, readAt: readAt ?? null }
  })
},
```

The existing `present` (`read: row.readAt != null`, ISO `readAt`) then works
unchanged. Verify: whether `augment` also runs on `findOne` (it must, for the detail
read); the drizzle table name after the schema.ts declaration.

### Patch I — server write path (`server/src/writers.ts` notifications writer)

Replace the `read` → `readAt` column translation with a receipt write. If the writer
framework's `afterWrite` hook receives `(tx, principal, row)` use it; otherwise give
notifications a small bespoke route (`POST /notifications/:id/read` and `/read` with
`{ read: false }`) — check `routes/collections.ts` for the hook signature first.
Sketch:

```ts
/* `read` is now per user: a receipt row keyed (notification, user). Marking read
 * upserts the caller's receipt; marking unread deletes it. The feed row is never
 * touched, so one person's read state is nobody else's. */
if (input.read === true) {
  await tx.insert(s.notificationReads)
    .values({ notificationId: row.id, orgId: principal.orgId, userId: principal.userId })
    .onConflictDoNothing()
} else if (input.read === false) {
  await tx.delete(s.notificationReads)
    .where(and(eq(s.notificationReads.notificationId, row.id),
               eq(s.notificationReads.userId, principal.userId)))
}
```

Keep rejecting a client-supplied `readAt` (never accept a timestamp — same discipline
as `equipmentWarranties.claimedAt`). The `notifications.read_at` column becomes
write-only-legacy: stop writing it here.

### Patch J — UI (NotificationCenter + Notifications screens)

No layout change: the screens already render `read`/`readAt` from the row — which is
now per caller. Verify the unread badge/count source: if any badge counts
`rows.filter((n) => !n.read).length` over the first page, replace with a
`usePagedCollection('notifications', { pageSize: 1, filter: … })` total — which
requires adding a filterable dimension for unread. Cheapest honest option: the
presenter already emits `read`; add `'read'` is NOT filterable today
(`filterable: ['category', 'severity']`), so either extend the registry allowlist
with a server-side unread predicate (a filter value the list layer maps to
"no receipt for this user"), or accept page-scoped badge counts and note the
limitation. Prefer the former: add `filterable: [..., 'read']` and special-case it in
`query.ts` as `NOT EXISTS (receipt for app_user())` — flag this as the one place the
generic filter loop needs a per-collection predicate hook; keep it minimal.

### Patch K — localization / gates sweep for every touched screen

Every new string in both languages (Arabic + English), translated aria-labels,
logical CSS only, blue/orange tokens only, no hex literals. Then
`npm run registry` if any screen registration changed (none should).

---

## R5 — Integration honesty

Verified already landed (MVP-16): `server/drizzle/0108_integration_center.sql` status
constraint (`not_connected | needs_credentials | sandbox | live`), `hasAdapter` in
`packages/contract/src/entities/integration-center.ts` (true for exactly 3 of 30:
`zatca`, `card_gateway`, `sms_whatsapp`),
`app/src/components/ui/IntegrationStatusBadge.tsx`,
`GET /api/v1/diagnostics/integrations` + `GET /api/v1/integration-center`,
`server/tests/integration-status-honesty.test.ts` and `integration-center.test.ts`,
and the `GovAccessNotConfigured` → 503 bilingual pattern under `server/src/gov/`.

Remaining (small): the Nov-10 audit flagged stale citations in
`docs/gov-access/REGISTER.md` — it cites `zatca-discount-treatment.md` (absent),
`labour-systems.md` (planned, unwritten) and `docs/gov-access/README.md` (absent).
Either write the three docs or correct the register to mark them PLANNED. Provider
access still owed by the owner, not by code: ZATCA production onboarding, Moyasar
live keys, Unifonic production sender.

---

## Test plan (run in a checkout with Postgres 16; DATABASE_URL + DATABASE_ADMIN_URL)

Extend the existing suites (`server/tests/notifications.test.ts`,
`server/tests/transitions.test.ts`, the harness in `server/tests/harness.ts`):

1. **Volume**: seed >25 network requests/orders across both directions; Incoming and
   My Requests must list rows beyond page one (pageSize 25) — the regression this
   pack exists to fix.
2. **Multi-tenant**: tenant B cannot read/filter/count tenant A's requests, orders,
   or notification receipts (404/empty, never cross-tenant rows).
3. **Multi-user notifications**: two users in one tenant — user 1 marks read; user 2
   still sees unread; user 1 unmarks; only user 1's receipt is gone.
4. **Unauthorized writes**: advisor (no `network` grant) PATCH order → 403; supplier
   PATCH `status: 'received'`/`'cancelled'` → 403 (Patch E); supplier PATCH
   `status: 'shipped'` on another member's order → 404 (RLS); customer scope on
   `notification_reads` → refused by `r_self`.
5. **Event ordering**: accept quotation twice (409), ship twice, receive before ship
   (allowed — counter collection), cancel after received (422), version-conflict
   PATCH (409 via `IF_MATCH_VERSION_HEADER`).
6. **App**: mobile layout (`useIsMobile` branches) for Requests/Incoming/Orders;
   Arabic/RTL render; axe/a11y pass on the three screens; error/loading/empty states
   (the screens already have `ErrorState`/`EmptyState` — re-verify after the filter
   changes, since a filtered empty result must show the empty state, not an error).
7. **KPI honesty**: with >25 open requests, the dashboard stat equals the SQL count,
   not 25.

## Owner decisions this pack does not make

1. The 105-screen checklist: not in the repo (exhaustive search 2026-11-16..18).
   Provide it, or nominate `project-control/tracker/tracker-data.json` as the record
   the 12 verdicts should be written into.
2. D-17 (receive neither stocks nor bills) — product decision.
3. Whether `notifications.read_at` legacy column is dropped now or later.
4. `app/src/screens/public/Marketplace.tsx` orphan: delete or keep (preserved here
   because the brief protects "Marketplace").
5. Provider access: ZATCA production, Moyasar live, Unifonic production.
