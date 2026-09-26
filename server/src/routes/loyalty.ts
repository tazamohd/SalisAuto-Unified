/** The loyalty program: its settings, its points ledger, and the customer's own
 *  read of it (BLK-013 wave 2, pack AG).
 *
 *  `Loyalty-Program` and `Customer-Loyalty` both showed an honest gap naming a
 *  collection that did not exist. Nothing in the schema held a point.
 *  `drizzle/0031_crm_loyalty.sql` adds the three tables this serves:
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
 */
import { and, asc, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  loyaltyEntryCreate,
  loyaltyReversalCreate,
  loyaltySettingsUpdate,
  pointsForSpend,
  tierFor,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { customers, invoices, loyaltyEntries, loyaltySettings, loyaltyTiers } from '../db/schema'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { conflict, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import { iso, ledgerError, num, parseBody, requireCustomerPortal, rows } from './crm-loyalty-common'

export interface LoyaltyDeps {
  db: Database
}

/** The newest entries a ledger read returns. The balance and lifetime are
 *  computed over every entry regardless; this caps only the listed history,
 *  and `entryCount` says how many exist. */
const LEDGER_PAGE = 500
const MEMBERS_PAGE = 200

type EntryRow = typeof loyaltyEntries.$inferSelect

export interface TierView {
  id: string
  name: string
  minLifetimePoints: number
}

export async function readTiers(tx: Tx): Promise<TierView[]> {
  const tiers = await tx
    .select({ id: loyaltyTiers.id, name: loyaltyTiers.name, minLifetimePoints: loyaltyTiers.minLifetimePoints })
    .from(loyaltyTiers)
    .where(isNull(loyaltyTiers.deletedAt))
    .orderBy(asc(loyaltyTiers.minLifetimePoints))
  return tiers
}

async function readSettings(tx: Tx) {
  const [row] = await tx
    .select()
    .from(loyaltySettings)
    .where(isNull(loyaltySettings.deletedAt))
    .limit(1)
  return row ?? null
}

/** The customer row, under the caller's RLS — so a customer in another tenant
 *  or another branch is the same 404 as one that never existed. `forUpdate`
 *  takes the lock every ledger write for this customer serializes on. */
export async function loadCustomer(tx: Tx, id: string, options: { forUpdate?: boolean } = {}) {
  const base = tx
    .select({ id: customers.id, name: customers.name, phone: customers.phone, branchId: customers.branchId })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  const row = found[0]
  if (!row) throw notFound('Customer')
  return row
}

/** Balance and lifetime points for one customer, over every entry. Lifetime is
 *  earns net of the reversals of earns — what the customer has genuinely
 *  earned, which is what a tier rewards. */
export async function ledgerTotals(tx: Tx, customerId: string): Promise<{ balance: number; lifetime: number; entries: number }> {
  const [totals] = await rows<{ balance: string | number; lifetime: string | number; entries: number }>(
    tx,
    sql`
      select
        coalesce(sum(e.points), 0)::bigint as balance,
        (coalesce(sum(e.points) filter (where e.kind = 'earn'), 0)
          + coalesce(sum(e.points) filter (where e.kind = 'reversal' and o.kind = 'earn'), 0))::bigint as lifetime,
        count(*)::int as entries
      from ${loyaltyEntries} e
      left join ${loyaltyEntries} o on o.id = e.reverses_entry_id
      where e.customer_id = ${customerId}
    `,
  )
  return { balance: num(totals?.balance), lifetime: num(totals?.lifetime), entries: num(totals?.entries) }
}

interface PresentedEntry {
  id: string
  kind: string
  points: number
  source: string
  spendHalalas: number | null
  invoiceId: string | null
  invoiceCode: string | null
  reversesEntryId: string | null
  reversedByEntryId: string | null
  note: string | null
  createdAt: string
  createdBy: string | null
}

async function listEntries(tx: Tx, customerId: string): Promise<PresentedEntry[]> {
  const found = await rows<{
    id: string
    kind: string
    points: number
    source: string
    spend_halalas: string | number | null
    invoice_id: string | null
    invoice_code: string | null
    reverses_entry_id: string | null
    reversed_by: string | null
    note: string | null
    created_at: string | Date
    created_by: string | null
  }>(
    tx,
    sql`
      select e.id, e.kind, e.points, e.source, e.spend_halalas, e.invoice_id, i.code as invoice_code,
             e.reverses_entry_id, r.id as reversed_by, e.note, e.created_at, e.created_by
        from ${loyaltyEntries} e
        left join ${invoices} i on i.id = e.invoice_id
        left join ${loyaltyEntries} r on r.reverses_entry_id = e.id
       where e.customer_id = ${customerId}
       order by e.created_at desc, e.id desc
       limit ${LEDGER_PAGE}
    `,
  )
  return found.map((row) => ({
    id: row.id,
    kind: row.kind,
    points: num(row.points),
    source: row.source,
    spendHalalas: row.spend_halalas == null ? null : num(row.spend_halalas),
    invoiceId: row.invoice_id,
    invoiceCode: row.invoice_code,
    reversesEntryId: row.reverses_entry_id,
    reversedByEntryId: row.reversed_by,
    note: row.note,
    createdAt: iso(row.created_at) ?? '',
    createdBy: row.created_by,
  }))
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

function tierView(lifetime: number, tiers: readonly TierView[]) {
  const tier = tierFor(lifetime, tiers)
  const next = tiers.find((candidate) => candidate.minLifetimePoints > lifetime) ?? null
  return {
    tier: tier ? { name: tier.name, minLifetimePoints: tier.minLifetimePoints } : null,
    nextTier: next ? { name: next.name, minLifetimePoints: next.minLifetimePoints, pointsToGo: next.minLifetimePoints - lifetime } : null,
  }
}

/** Refuses an entry that would take the balance below zero. Called under the
 *  customer lock, so the balance it reads cannot move before the insert. */
function assertAffordable(balance: number, delta: number): void {
  if (delta < 0 && balance + delta < 0) {
    throw conflict(
      `That would leave the customer with a negative points balance: the balance is ${balance} and this entry is ${delta}.`,
    )
  }
}

async function insertEntry(tx: Tx, values: typeof loyaltyEntries.$inferInsert): Promise<EntryRow> {
  try {
    const [row] = await tx.insert(loyaltyEntries).values(values).returning()
    if (!row) throw notFound('Loyalty entry')
    return row
  } catch (error) {
    throw ledgerError(error)
  }
}

/** Appends one entry for a customer, the path every ledger write in this pack
 *  takes (the referral reward included): lock the customer, check the
 *  balance, insert, audit. Returns the entry and the balance after it. */
export async function appendEntry(
  tx: Tx,
  input: {
    principal: Principal
    customerId: string
    kind: 'earn' | 'redeem' | 'reversal' | 'adjust'
    points: number
    source: 'invoice' | 'referral' | 'staff'
    spendHalalas?: number | null
    invoiceId?: string | null
    reversesEntryId?: string | null
    note?: string | null
    meta: ReturnType<typeof metaOf>
  },
): Promise<{ entry: EntryRow; balance: number }> {
  const customer = await loadCustomer(tx, input.customerId, { forUpdate: true })
  const before = await ledgerTotals(tx, customer.id)
  assertAffordable(before.balance, input.points)

  const entry = await insertEntry(tx, {
    id: ulid(),
    orgId: input.principal.orgId,
    /* The guard trigger overwrites this with the customer's branch anyway;
     * set here too so the row says the same thing before and after it. */
    branchId: customer.branchId,
    customerId: customer.id,
    kind: input.kind,
    points: input.points,
    source: input.source,
    spendHalalas: input.spendHalalas ?? null,
    invoiceId: input.invoiceId ?? null,
    reversesEntryId: input.reversesEntryId ?? null,
    note: input.note ?? null,
    createdBy: input.principal.userId,
    updatedBy: input.principal.userId,
  })

  await writeAudit(tx, {
    actor: input.principal,
    action: 'create',
    entity: 'loyalty_entry',
    entityId: entry.id,
    after: entry,
    reason: input.note ?? null,
    ...input.meta,
  })
  return { entry, balance: before.balance + input.points }
}

export function registerLoyaltyRoutes(app: FastifyInstance, deps: LoyaltyDeps): void {
  /* ---------------------------------------------------------- settings */
  app.get('/crm/loyalty/settings', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const settings = await readSettings(tx)
      return {
        configured: settings !== null,
        earnHalalasPerPoint: settings?.earnHalalasPerPoint ?? null,
        tiers: await readTiers(tx),
        updatedAt: iso(settings?.updatedAt),
      }
    })
  })

  app.put('/crm/loyalty/settings', async (request) => {
    const principal = principalOf(request)
    /* Org configuration, so the module that already governs it — owner and
     * superadmin `vcedax`, manager `ve` — not `crm`, which an advisor holds. */
    requirePermission(principal, 'settings', 'e')
    const input = parseBody(loyaltySettingsUpdate, request.body, 'Invalid loyalty settings.')

    return withTenant(deps.db, principal, async (tx) => {
      const before = await readSettings(tx)
      const beforeTiers = await readTiers(tx)
      if (before) {
        await tx
          .update(loyaltySettings)
          .set({ earnHalalasPerPoint: input.earnHalalasPerPoint, updatedBy: principal.userId })
          .where(eq(loyaltySettings.id, before.id))
      } else {
        await tx.insert(loyaltySettings).values({
          id: ulid(),
          orgId: principal.orgId,
          earnHalalasPerPoint: input.earnHalalasPerPoint,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
      }
      /* The tier list is replaced whole: a tier is a threshold and a name,
       * with nothing hanging off it — a customer's tier is computed from
       * their lifetime points on every read, never stored against a tier. */
      await tx.delete(loyaltyTiers).where(eq(loyaltyTiers.orgId, principal.orgId))
      if (input.tiers.length) {
        await tx.insert(loyaltyTiers).values(
          input.tiers.map((tier) => ({
            id: ulid(),
            orgId: principal.orgId,
            name: tier.name,
            minLifetimePoints: tier.minLifetimePoints,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })),
        )
      }
      const after = await readSettings(tx)
      const tiers = await readTiers(tx)
      await writeAudit(tx, {
        actor: principal,
        action: before ? 'update' : 'create',
        entity: 'loyalty_settings',
        entityId: after?.id ?? null,
        before: before ? { earnHalalasPerPoint: before.earnHalalasPerPoint, tiers: beforeTiers } : null,
        after: { earnHalalasPerPoint: input.earnHalalasPerPoint, tiers },
        ...metaOf(request),
      })
      return {
        configured: true,
        earnHalalasPerPoint: after?.earnHalalasPerPoint ?? input.earnHalalasPerPoint,
        tiers,
        updatedAt: iso(after?.updatedAt),
      }
    })
  })

  /* ----------------------------------------------------------- summary */
  /* Program-wide totals over every entry (§A10): the members list caps at
   * 200, so tiles counted from it would be a page wearing the program's
   * label. */
  app.get('/crm/loyalty/summary', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<Record<string, string | number | null>>(
        tx,
        sql`
          select
            count(distinct customer_id)::int                                        as members,
            count(*)::int                                                           as entries,
            coalesce(sum(points), 0)::bigint                                        as outstanding,
            coalesce(sum(points) filter (where kind = 'earn'), 0)::bigint           as earned,
            coalesce(-sum(points) filter (where kind = 'redeem'), 0)::bigint        as redeemed,
            count(*) filter (where kind = 'reversal')::int                          as reversals,
            coalesce(sum(points) filter (where kind = 'adjust'), 0)::bigint         as adjusted
          from ${loyaltyEntries}
        `,
      )
      return {
        members: num(totals?.members),
        entries: num(totals?.entries),
        outstandingPoints: num(totals?.outstanding),
        earnedPoints: num(totals?.earned),
        redeemedPoints: num(totals?.redeemed),
        reversals: num(totals?.reversals),
        adjustedPoints: num(totals?.adjusted),
        /* Nothing records an expiry policy, so no "expiring soon" figure
         * exists to report — named rather than shown as zero. */
        expiryTracked: false,
      }
    })
  })

  /* ----------------------------------------------------------- members */
  app.get('/crm/loyalty/members', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const q = String((request.query as { q?: unknown }).q ?? '').trim().slice(0, 100)
    const needle = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null

    return withTenant(deps.db, principal, async (tx) => {
      const tiers = await readTiers(tx)
      const filter = needle ? sql`and (c.name ilike ${needle} or c.phone ilike ${needle})` : sql``
      const [count] = await rows<{ members: number }>(
        tx,
        sql`
          select count(distinct e.customer_id)::int as members
            from ${loyaltyEntries} e
            join ${customers} c on c.id = e.customer_id and c.deleted_at is null
           where true ${filter}
        `,
      )
      const members = await rows<{
        id: string
        name: string
        phone: string
        balance: string | number
        lifetime: string | number
        entries: number
        last_entry_at: string | Date
      }>(
        tx,
        sql`
          select c.id, c.name, c.phone,
                 coalesce(sum(e.points), 0)::bigint as balance,
                 (coalesce(sum(e.points) filter (where e.kind = 'earn'), 0)
                   + coalesce(sum(e.points) filter (where e.kind = 'reversal' and o.kind = 'earn'), 0))::bigint as lifetime,
                 count(*)::int as entries,
                 max(e.created_at) as last_entry_at
            from ${loyaltyEntries} e
            join ${customers} c on c.id = e.customer_id and c.deleted_at is null
            left join ${loyaltyEntries} o on o.id = e.reverses_entry_id
           where true ${filter}
           group by c.id, c.name, c.phone
           order by max(e.created_at) desc
           limit ${MEMBERS_PAGE}
        `,
      )
      return {
        total: num(count?.members),
        limit: MEMBERS_PAGE,
        rows: members.map((row) => {
          const lifetime = num(row.lifetime)
          return {
            customerId: row.id,
            name: row.name,
            phone: row.phone,
            balance: num(row.balance),
            lifetime,
            entries: num(row.entries),
            tier: tierFor(lifetime, tiers)?.name ?? null,
            lastEntryAt: iso(row.last_entry_at),
          }
        }),
      }
    })
  })

  /* ------------------------------------------------ one customer's ledger */
  app.get('/crm/loyalty/customers/:customerId', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'v')
    const { customerId } = request.params as { customerId: string }
    return withTenant(deps.db, principal, async (tx) => {
      const customer = await loadCustomer(tx, customerId)
      const totals = await ledgerTotals(tx, customer.id)
      const tiers = await readTiers(tx)
      const settings = await readSettings(tx)
      /* The customer's invoices that could still earn: issued, with cleared
       * payments, and not yet earned on. The points are what the server would
       * compute right now — the screen offers these instead of asking anyone
       * to type an invoice id or a spend. */
      const earnable = await rows<{ id: string; code: string; status: string; paid_halalas: string | number }>(
        tx,
        sql`
          select i.id, i.code, i.status, i.paid_halalas
            from ${invoices} i
           where i.customer_id = ${customer.id}
             and i.deleted_at is null
             and i.status not in ('draft', 'cancelled')
             and i.paid_halalas > 0
             and not exists (
               select 1 from ${loyaltyEntries} e where e.invoice_id = i.id and e.kind = 'earn')
           order by i.created_at desc
           limit 50
        `,
      )
      return {
        customer: { id: customer.id, name: customer.name, phone: customer.phone },
        balance: totals.balance,
        lifetime: totals.lifetime,
        entryCount: totals.entries,
        ...tierView(totals.lifetime, tiers),
        entries: await listEntries(tx, customer.id),
        earnableInvoices: earnable.map((row) => ({
          id: row.id,
          code: row.code,
          status: row.status,
          paidHalalas: num(row.paid_halalas),
          points: settings ? pointsForSpend(num(row.paid_halalas), settings.earnHalalasPerPoint) : null,
        })),
      }
    })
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

    const result = await withTenant(deps.db, principal, async (tx) => {
      const meta = metaOf(request)
      if (input.kind === 'earn') {
        const settings = await readSettings(tx)
        if (!settings) {
          throw ruleViolated('No loyalty program is configured: set an earn rate before points can be earned.')
        }
        /* Lock the customer before looking at the invoice, so a second earn
         * for the same invoice waits here and then meets the one-earn check. */
        const customer = await loadCustomer(tx, customerId, { forUpdate: true })
        const [invoice] = await tx
          .select()
          .from(invoices)
          .where(and(eq(invoices.id, input.invoiceId), isNull(invoices.deletedAt)))
          .limit(1)
        if (!invoice) throw notFound('Invoice')
        if (invoice.customerId !== customer.id) {
          throw ruleViolated('That invoice belongs to a different customer.', 'invoiceId')
        }
        if (invoice.status === 'draft' || invoice.status === 'cancelled') {
          throw ruleViolated(`A ${invoice.status} invoice earns no points.`, 'invoiceId')
        }
        const [already] = await tx
          .select({ id: loyaltyEntries.id })
          .from(loyaltyEntries)
          .where(and(eq(loyaltyEntries.invoiceId, invoice.id), eq(loyaltyEntries.kind, 'earn')))
          .limit(1)
        if (already) throw conflict('That invoice has already earned points.')
        const spend = invoice.paidHalalas
        const earned = pointsForSpend(spend, settings.earnHalalasPerPoint)
        if (earned <= 0) {
          throw ruleViolated('The paid amount on that invoice earns no points at the current rate.', 'invoiceId')
        }
        return appendEntry(tx, {
          principal,
          customerId: customer.id,
          kind: 'earn',
          points: earned,
          source: 'invoice',
          spendHalalas: spend,
          invoiceId: invoice.id,
          note: input.note ?? null,
          meta,
        })
      }
      if (input.kind === 'redeem') {
        return appendEntry(tx, {
          principal,
          customerId,
          kind: 'redeem',
          points: -input.points,
          source: 'staff',
          note: input.note ?? null,
          meta,
        })
      }
      return appendEntry(tx, {
        principal,
        customerId,
        kind: 'adjust',
        points: input.points,
        source: 'staff',
        note: input.note,
        meta,
      })
    })

    reply.code(201)
    return { entry: presentEntry(result.entry), balance: result.balance }
  })

  /* ------------------------------------------------------------ reversal */
  app.post('/crm/loyalty/entries/:entryId/reverse', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'crm', 'e')
    const input = parseBody(loyaltyReversalCreate, request.body, 'Invalid reversal.')
    const { entryId } = request.params as { entryId: string }

    const result = await withTenant(deps.db, principal, async (tx) => {
      const [original] = await tx.select().from(loyaltyEntries).where(eq(loyaltyEntries.id, entryId)).limit(1)
      if (!original) throw notFound('Loyalty entry')
      if (original.kind === 'reversal') throw conflict('A reversal cannot itself be reversed.')
      /* Lock first, then look for an existing reversal: a second reversal
       * racing this one waits on the lock and then finds this one. */
      await loadCustomer(tx, original.customerId, { forUpdate: true })
      const [existing] = await tx
        .select({ id: loyaltyEntries.id })
        .from(loyaltyEntries)
        .where(eq(loyaltyEntries.reversesEntryId, original.id))
        .limit(1)
      if (existing) throw conflict('That entry has already been reversed.')
      return appendEntry(tx, {
        principal,
        customerId: original.customerId,
        kind: 'reversal',
        points: -original.points,
        source: 'staff',
        reversesEntryId: original.id,
        note: input.note ?? `Reverses ${original.kind} ${original.id}`,
        meta: metaOf(request),
      })
    })

    reply.code(201)
    return { entry: presentEntry(result.entry), balance: result.balance }
  })

  /* ------------------------------------------- the customer's own ledger */
  app.get('/portal/loyalty', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'portalcustomer', 'v')
    requireCustomerPortal(principal)
    return withTenant(deps.db, principal, async (tx) => {
      /* RLS answers "which customer": under `self`, `customers` narrows to
       * `id = app_customer()` and `loyalty_entries` to
       * `customer_id = app_customer()`. A login with no customer link sees
       * no customer row, and gets the same 404 as anyone else with nothing. */
      if (!principal.customerId) throw notFound('Loyalty account')
      const customer = await loadCustomer(tx, principal.customerId).catch(() => {
        throw notFound('Loyalty account')
      })
      const totals = await ledgerTotals(tx, customer.id)
      const tiers = await readTiers(tx)
      return {
        balance: totals.balance,
        lifetime: totals.lifetime,
        entryCount: totals.entries,
        ...tierView(totals.lifetime, tiers),
        entries: await listEntries(tx, customer.id),
      }
    })
  })
}
