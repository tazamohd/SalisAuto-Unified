/** Loyalty: every query behind the program settings, the tiers, the points
 *  ledger and the invoices a customer can still earn on.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`, so RLS
 *  already narrows the caller to the rows they may see) and returns rows, or
 *  `undefined` when nothing matched. `loyalty_entries` is append-only in the
 *  database: nothing here updates or deletes an entry.
 */
import { and, asc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { customers, invoices, loyaltyEntries, loyaltySettings, loyaltyTiers } from '../../db/schema'
import type { Tx } from '../../db/tenant'

export type EntryRow = typeof loyaltyEntries.$inferSelect
export type SettingsRow = typeof loyaltySettings.$inferSelect
export type InvoiceRow = typeof invoices.$inferSelect

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

/* ──────────────────────────────────────────────────── settings and tiers */

export function listTiers(tx: Tx): Promise<{ id: string; name: string; minLifetimePoints: number }[]> {
  return tx
    .select({ id: loyaltyTiers.id, name: loyaltyTiers.name, minLifetimePoints: loyaltyTiers.minLifetimePoints })
    .from(loyaltyTiers)
    .where(isNull(loyaltyTiers.deletedAt))
    .orderBy(asc(loyaltyTiers.minLifetimePoints))
}

export async function findSettings(tx: Tx): Promise<SettingsRow | undefined> {
  const [row] = await tx
    .select()
    .from(loyaltySettings)
    .where(isNull(loyaltySettings.deletedAt))
    .limit(1)
  return row
}

export async function updateSettingsRate(tx: Tx, id: string, earnHalalasPerPoint: number, userId: string): Promise<void> {
  await tx
    .update(loyaltySettings)
    .set({ earnHalalasPerPoint, updatedBy: userId })
    .where(eq(loyaltySettings.id, id))
}

export async function insertSettings(tx: Tx, values: typeof loyaltySettings.$inferInsert): Promise<void> {
  await tx.insert(loyaltySettings).values(values)
}

export async function deleteOrgTiers(tx: Tx, orgId: string): Promise<void> {
  await tx.delete(loyaltyTiers).where(eq(loyaltyTiers.orgId, orgId))
}

export async function insertTiers(tx: Tx, values: (typeof loyaltyTiers.$inferInsert)[]): Promise<void> {
  await tx.insert(loyaltyTiers).values(values)
}

/* ──────────────────────────────────────────────────────────── customers */

export async function findCustomer(
  tx: Tx,
  id: string,
  options: { forUpdate?: boolean } = {},
): Promise<{ id: string; name: string; phone: string; branchId: string | null } | undefined> {
  const base = tx
    .select({ id: customers.id, name: customers.name, phone: customers.phone, branchId: customers.branchId })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)))
    .limit(1)
  const found = options.forUpdate ? await base.for('update') : await base
  return found[0]
}

/* ─────────────────────────────────────────────────────────────── ledger */

export async function ledgerTotals(
  tx: Tx,
  customerId: string,
): Promise<{ balance: string | number; lifetime: string | number; entries: number } | undefined> {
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
  return totals
}

export interface LedgerEntryRow {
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
}

/** The newest entries first, with the invoice code and the entry that
 *  reversed each one, if any. */
export function listEntries(tx: Tx, customerId: string, limit: number): Promise<LedgerEntryRow[]> {
  return rows<LedgerEntryRow>(
    tx,
    sql`
      select e.id, e.kind, e.points, e.source, e.spend_halalas, e.invoice_id, i.code as invoice_code,
             e.reverses_entry_id, r.id as reversed_by, e.note, e.created_at, e.created_by
        from ${loyaltyEntries} e
        left join ${invoices} i on i.id = e.invoice_id
        left join ${loyaltyEntries} r on r.reverses_entry_id = e.id
       where e.customer_id = ${customerId}
       order by e.created_at desc, e.id desc
       limit ${limit}
    `,
  )
}

export async function insertEntry(tx: Tx, values: typeof loyaltyEntries.$inferInsert): Promise<EntryRow | undefined> {
  const [row] = await tx.insert(loyaltyEntries).values(values).returning()
  return row
}

export async function findEntry(tx: Tx, id: string): Promise<EntryRow | undefined> {
  const [row] = await tx.select().from(loyaltyEntries).where(eq(loyaltyEntries.id, id)).limit(1)
  return row
}

export async function findReversalOf(tx: Tx, entryId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: loyaltyEntries.id })
    .from(loyaltyEntries)
    .where(eq(loyaltyEntries.reversesEntryId, entryId))
    .limit(1)
  return row
}

export async function findEarnForInvoice(tx: Tx, invoiceId: string): Promise<{ id: string } | undefined> {
  const [row] = await tx
    .select({ id: loyaltyEntries.id })
    .from(loyaltyEntries)
    .where(and(eq(loyaltyEntries.invoiceId, invoiceId), eq(loyaltyEntries.kind, 'earn')))
    .limit(1)
  return row
}

/* ────────────────────────────────────────────────────────────── program */

export async function programTotals(tx: Tx): Promise<Record<string, string | number | null> | undefined> {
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
  return totals
}

/** A name/phone filter for the members list; `q` is matched as a literal,
 *  with LIKE's own wildcards escaped. */
function memberFilter(q: string): SQL {
  const needle = q ? `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null
  return needle ? sql`and (c.name ilike ${needle} or c.phone ilike ${needle})` : sql``
}

export async function countMembers(tx: Tx, q: string): Promise<{ members: number } | undefined> {
  const [count] = await rows<{ members: number }>(
    tx,
    sql`
      select count(distinct e.customer_id)::int as members
        from ${loyaltyEntries} e
        join ${customers} c on c.id = e.customer_id and c.deleted_at is null
       where true ${memberFilter(q)}
    `,
  )
  return count
}

export function listMembers(
  tx: Tx,
  q: string,
  limit: number,
): Promise<
  {
    id: string
    name: string
    phone: string
    balance: string | number
    lifetime: string | number
    entries: number
    last_entry_at: string | Date
  }[]
> {
  return rows(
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
       where true ${memberFilter(q)}
       group by c.id, c.name, c.phone
       order by max(e.created_at) desc
       limit ${limit}
    `,
  )
}

/* ───────────────────────────────────────────────────────────── invoices */

export async function findInvoice(tx: Tx, id: string): Promise<InvoiceRow | undefined> {
  const [invoice] = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, id), isNull(invoices.deletedAt)))
    .limit(1)
  return invoice
}

/** The customer's invoices that could still earn: issued, with cleared
 *  payments, and not yet earned on. */
export function listEarnableInvoices(
  tx: Tx,
  customerId: string,
): Promise<{ id: string; code: string; status: string; paid_halalas: string | number }[]> {
  return rows(
    tx,
    sql`
      select i.id, i.code, i.status, i.paid_halalas
        from ${invoices} i
       where i.customer_id = ${customerId}
         and i.deleted_at is null
         and i.status not in ('draft', 'cancelled')
         and i.paid_halalas > 0
         and not exists (
           select 1 from ${loyaltyEntries} e where e.invoice_id = i.id and e.kind = 'earn')
       order by i.created_at desc
       limit 50
    `,
  )
}
