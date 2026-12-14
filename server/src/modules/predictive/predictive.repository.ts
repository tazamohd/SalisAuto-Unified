/** Predictive pricing: every query behind the pricing read models — each part
 *  with a summary of the prices it was invoiced at, and one part's invoiced
 *  price history.
 *
 *  Each function takes the caller's `tx` (opened by `withTenant()`) and
 *  returns rows, or `undefined` when nothing matched. The aggregation is done
 *  here, in SQL, over the caller's whole RLS-visible set; none of the queries
 *  names the organization, because RLS scopes every read. Numeric columns come
 *  back as the driver returns them (a string for a `bigint` or `numeric`); the
 *  service turns them into numbers.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { Tx } from '../../db/tenant'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

export interface PartPricingRow {
  id: string
  sku: string
  name: string
  price_halalas: string | number
  cost_halalas: string | number | null
  version: number
  lines: string | number
  qty: string | number | null
  min_price: string | number | null
  max_price: string | number | null
  last_price: string | number | null
  last_at: Date | string | null
}

/** Every live part, by name then SKU, with the lines it was invoiced on: an
 *  invoice counts once it has left draft and was not cancelled. */
export function listPartPricing(tx: Tx): Promise<PartPricingRow[]> {
  return rows<PartPricingRow>(
    tx,
    sql`select p.id, p.sku, p.name, p.price_halalas, p.cost_halalas, p.version,
               coalesce(h.lines, 0) as lines, h.qty, h.min_price, h.max_price, h.last_price, h.last_at
          from parts p
          left join lateral (
            select count(*) as lines, sum(l.qty) as qty,
                   min(l.unit_price_halalas) as min_price, max(l.unit_price_halalas) as max_price,
                   (array_agg(l.unit_price_halalas order by coalesce(i.issued_at, i.created_at) desc, l.id desc))[1] as last_price,
                   max(coalesce(i.issued_at, i.created_at)) as last_at
              from invoice_lines l
              join invoices i on i.id = l.invoice_id and i.deleted_at is null
                             and i.status not in ('draft','cancelled')
             where l.deleted_at is null and l.kind = 'part' and l.part_sku = p.sku
          ) h on true
         where p.deleted_at is null
         order by p.name, p.sku`,
  )
}

export interface PartRow {
  id: string
  sku: string
  name: string
  price_halalas: string | number
}

export async function findPart(tx: Tx, partId: string): Promise<PartRow | undefined> {
  const [part] = await rows<PartRow>(
    tx,
    sql`select id, sku, name, price_halalas from parts where deleted_at is null and id = ${partId} limit 1`,
  )
  return part
}

export interface PartInvoiceLineRow {
  code: string
  status: string
  at: Date | string
  qty: number
  unit_price_halalas: string | number
  total: string | number
}

/** The latest 200 invoice lines that sold a SKU, newest first, each carrying
 *  the full count in `total`. Same invoice filter as `listPartPricing`. */
export function listPartInvoiceLines(tx: Tx, sku: string): Promise<PartInvoiceLineRow[]> {
  return rows<PartInvoiceLineRow>(
    tx,
    sql`select i.code, i.status, coalesce(i.issued_at, i.created_at) as at, l.qty, l.unit_price_halalas,
               count(*) over () as total
          from invoice_lines l
          join invoices i on i.id = l.invoice_id and i.deleted_at is null
                         and i.status not in ('draft','cancelled')
         where l.deleted_at is null and l.kind = 'part' and l.part_sku = ${sku}
         order by coalesce(i.issued_at, i.created_at) desc, l.id desc
         limit 200`,
  )
}
