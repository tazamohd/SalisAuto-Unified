/** The loyalty program: its settings, its points ledger, and the customer's own
 *  read of it (BLK-013 wave 2, pack AG).
 *
 *  `Loyalty-Program` and `Customer-Loyalty` both showed an honest gap naming a
 *  collection that did not exist. Nothing in the schema held a point.
 *  `drizzle/0044_crm_loyalty.sql` adds the three tables this serves:
 *
 *    loyalty_settings   the org's earn rate (halalas of paid spend per point)
 *    loyalty_tiers      tiers by lifetime points earned
 *    loyalty_entries    the ledger — append-only IN THE DATABASE
 *
 *  **The ledger is the balance.** A customer's balance is `SUM(points)` over
 *  their entries, computed on every read and stored nowhere, so there is no
 *  cached figure that can drift from the entries that justify it. A mistake is
 *  never edited away: it is corrected by a `reversal` (the exact negation of
 *  one earlier entry, at most once) or an `adjust` with a reason. UPDATE,
 *  DELETE and TRUNCATE are refused by statement-level triggers, and the app
 *  role holds neither grant (`scripts/migrate.ts`).
 *
 *  **No entry may leave a balance below zero.** Every write here first takes a
 *  row lock on the customer, then sums, then inserts — so two redemptions
 *  racing for the same points serialize on the lock and the second sees the
 *  first. The database's insert guard takes the same lock and repeats the
 *  check, so the invariant holds even for a write that never came through this
 *  file. That covers reversals too: reversing an earn whose points have
 *  already been spent is refused — reverse the redemption first.
 *
 *  **Earning is derived, never typed.** An `earn` names a paid invoice; the
 *  spend is that invoice's cleared payments (`paid_halalas`, maintained by the
 *  payment route) and the points are `floor(spend / rate)`. One invoice earns
 *  once (a partial unique index). A goodwill grant with no invoice is an
 *  `adjust`, which needs `crm:e` and a reason.
 *
 *  What is deliberately absent: point expiry. Nothing records an expiry
 *  policy, so the summary says `expiryTracked: false` rather than a zero
 *  "expiring soon" figure. Lifetime points — what tiers key off — are earns
 *  net of their reversals; adjustments and referral grants are counted in the
 *  balance, and referral grants (an `earn`) in lifetime too.
 *
 *  RBAC: staff routes are gated on `crm` (view `v`, earn/redeem `c`, reverse
 *  and adjust `e`); the program settings write on `settings:e`, the module
 *  that already governs org configuration. The customer's own read,
 *  `GET /portal/loyalty`, is gated on `portalcustomer:v` for a `self`-scoped
 *  login and narrowed by RLS (`r_self`: `customer_id = app_customer()`).
 *
 *  The rules live in `modules/loyalty/loyalty.service.ts` and the queries in
 *  `modules/loyalty/loyalty.repository.ts`; this file is HTTP only.
 */
import type { FastifyInstance } from 'fastify'
import { loyaltyEntryCreate, loyaltyReversalCreate, loyaltySettingsUpdate } from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant } from '../db/tenant'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { iso, parseBody, requireCustomerPortal } from './crm-loyalty-common'
import * as loyalty from '../modules/loyalty/loyalty.service'
import type { EntryRow, PresentedEntry } from '../modules/loyalty/loyalty.service'

export interface LoyaltyDeps {
  db: Database
}

function presentEntry(row: EntryRow): Omit<PresentedEntry, 'invoiceCode' | 'reversedByEntryId'> {
  return {
    id: row.id,
    kind: row.kind,
    points: row.points,
    source: row.source,
    spendHalalas: row.spendHalalas ?? null,
    invoiceId: row.invoiceId ?? null,
    reversesEntryId: row.reversesEntryId ?? null,
    note: row.note ?? null,
    createdAt: iso(row.createdAt) ?? '',
    createdBy: row.createdBy ?? null,
  }
}

export function registerLoyaltyRoutes(app: FastifyInstance, deps: LoyaltyDeps): void {
  /* ---------------------------------------------------------- settings */
  app.get('/crm/loyalty/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, (tx) => loyalty.settings(tx))
  })

  app.put('/crm/loyalty/settings', async (request) => {
    const principal = principalOf(request)
    /* Org configuration, so the module that already governs it — owner and
     * superadmin `vcedax`, manager `ve` — not `crm`, which an advisor holds. */
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(loyaltySettingsUpdate, request.body, 'Invalid loyalty settings.')
    return withTenant(deps.db, principal, (tx) => loyalty.updateSettings(tx, principal, input, metaOf(request)))
  })

  /* ----------------------------------------------------------- summary */
  app.get('/crm/loyalty/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, (tx) => loyalty.summary(tx))
  })

  /* ----------------------------------------------------------- members */
  app.get('/crm/loyalty/members', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const q = String((request.query as { q?: unknown }).q ?? '').trim().slice(0, 100)
    return withTenant(deps.db, principal, (tx) => loyalty.members(tx, q))
  })

  /* ------------------------------------------------ one customer's ledger */
  app.get('/crm/loyalty/customers/:customerId', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const { customerId } = request.params as { customerId: string }
    return withTenant(deps.db, principal, (tx) => loyalty.customerLedger(tx, customerId))
  })

  /* ---------------------------------------------------- earn/redeem/adjust */
  app.post('/crm/loyalty/customers/:customerId/entries', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'c')
    const input = parseBody(loyaltyEntryCreate, request.body, 'Invalid loyalty entry.')
    /* An adjustment is a correction by hand — it can grant points with no
     * invoice behind them — so it takes the edit grant as well. */
    if (input.kind === 'adjust') requirePermission(principal, 'crm', 'e')
    const { customerId } = request.params as { customerId: string }

    const result = await withTenant(deps.db, principal, (tx) =>
      loyalty.createEntry(tx, principal, customerId, input, metaOf(request)),
    )

    reply.code(201)
    return { entry: presentEntry(result.entry), balance: result.balance }
  })

  /* ------------------------------------------------------------ reversal */
  app.post('/crm/loyalty/entries/:entryId/reverse', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const input = parseBody(loyaltyReversalCreate, request.body, 'Invalid reversal.')
    const { entryId } = request.params as { entryId: string }

    const result = await withTenant(deps.db, principal, (tx) =>
      loyalty.reverseEntry(tx, principal, entryId, input, metaOf(request)),
    )

    reply.code(201)
    return { entry: presentEntry(result.entry), balance: result.balance }
  })

  /* ------------------------------------------- the customer's own ledger */
  app.get('/portal/loyalty', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    requireCustomerPortal(principal)
    return withTenant(deps.db, principal, (tx) => loyalty.portalLedger(tx, principal))
  })
}
