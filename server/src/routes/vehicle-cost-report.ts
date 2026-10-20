/** MM-05 — the per-vehicle and per-fleet cost report (total cost of ownership).
 *
 *  `GET /reports/vehicle-costs` rolls up, for a date window, what each vehicle
 *  cost: the workshop invoices raised against it (split into parts, labour and
 *  fees) and the fuel put in it (`fuel_logs`, MM-04). `groupBy=fleet` folds the
 *  same vehicles into their fleets; `format=csv` downloads the table.
 *
 *  What is counted, and why it is written down here rather than left to infer:
 *
 *  - **Job cost is the invoice, not the job card.** A job card carries no price;
 *    the money a vehicle's work cost is on the invoice raised for it. An invoice
 *    belongs to a vehicle through its own `vehicle_id`, else through its job
 *    card's. Draft, rejected and cancelled invoices are not costs and are left
 *    out; an invoice that names neither vehicle nor job is reported separately
 *    as `unattributed`, never dropped and never spread over the fleet.
 *  - **The window is Riyadh calendar days** on `coalesce(issued_at, created_at)`
 *    for invoices and `filled_at` for fuel — the same half-open rule the VAT
 *    return uses (`taxPointRange`), so the last day of the window is whole.
 *  - **Every figure is integer halalas computed in SQL**, over the caller's whole
 *    tenant scope under RLS, never over a page. The part/labour/fee split sums
 *    each line rounded to the halala; the invoice's own subtotal rounds once over
 *    all its lines, so the difference is reported as `roundingHalalas` instead of
 *    being forced into a category. Hence, per row:
 *    `subtotal = parts + labour + fees + rounding` and
 *    `invoiced = subtotal - discount + vat`.
 *  - **Credit notes reduce the cost.** `jobsNetHalalas = invoiced - credited`,
 *    and `totalCostHalalas = jobsNetHalalas + fuelHalalas`. VAT is included on the
 *    invoice side because it is what was paid; fuel receipts are recorded gross.
 *  - **Other costs.** The schema holds no further per-vehicle cost source today:
 *    `expenses` has no vehicle key, and `tyre_sets` and loaner agreements carry
 *    no price. Anything a workshop bills for beyond parts and labour arrives as
 *    an invoice `fee` line and is counted there.
 *  - **A fleet reaches its vehicles through its customers**
 *    (`customers.fleet_id` -> `vehicles.customer_id`), the one link the schema
 *    has — the same one `GET /fleets/:id/metrics` uses. A vehicle whose owner is
 *    in no fleet appears in the per-vehicle view only.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { fleets } from '../db/schema'
import { withTenant } from '../db/tenant'
import { badRequest, notFound } from '../http/errors'
import { principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { Database } from '../db/client'
import { toCsv } from './collections'
import { num, parseRange, rows, taxPointRange, whereFrom } from './finance-reports'

export interface VehicleCostReportDeps {
  db: Database
}

/** Invoices that are not a cost: never issued, refused by ZATCA, or withdrawn. */
const NOT_A_COST = ['draft', 'rejected', 'cancelled'] as const

export interface VehicleCostRow {
  vehicleId: string
  plate: string
  vehicleLabel: string
  fleetId: string | null
  fleetName: string | null
  invoiceCount: number
  partsHalalas: number
  labourHalalas: number
  feesHalalas: number
  roundingHalalas: number
  subtotalHalalas: number
  discountHalalas: number
  vatHalalas: number
  invoicedHalalas: number
  creditedHalalas: number
  jobsNetHalalas: number
  fuelCount: number
  fuelMilliLitres: number
  fuelHalalas: number
  totalCostHalalas: number
}

export interface FleetCostRow extends Omit<VehicleCostRow, 'vehicleId' | 'plate' | 'vehicleLabel' | 'fleetId' | 'fleetName'> {
  fleetId: string
  fleetName: string
  vehicleCount: number
}

const SUM_KEYS = [
  'invoiceCount',
  'partsHalalas',
  'labourHalalas',
  'feesHalalas',
  'roundingHalalas',
  'subtotalHalalas',
  'discountHalalas',
  'vatHalalas',
  'invoicedHalalas',
  'creditedHalalas',
  'jobsNetHalalas',
  'fuelCount',
  'fuelMilliLitres',
  'fuelHalalas',
  'totalCostHalalas',
] as const

type SumKey = (typeof SUM_KEYS)[number]
type Sums = Record<SumKey, number>

function zeroSums(): Sums {
  return Object.fromEntries(SUM_KEYS.map((key) => [key, 0])) as Sums
}

function addInto(target: Sums, source: Sums): void {
  for (const key of SUM_KEYS) target[key] += source[key]
}

/** The invoice-side figures of a row that has no vehicle, for `unattributed`. */
interface UnattributedRow {
  invoiceCount: number
  partsHalalas: number
  labourHalalas: number
  feesHalalas: number
  roundingHalalas: number
  subtotalHalalas: number
  discountHalalas: number
  vatHalalas: number
  invoicedHalalas: number
  creditedHalalas: number
}

const nameOf = (row: VehicleCostRow | FleetCostRow): string => ('plate' in row ? row.plate : row.fleetName)

export function registerVehicleCostReportRoutes(app: FastifyInstance, deps: VehicleCostReportDeps): void {
  app.get('/reports/vehicle-costs', async (request, reply) => {
    const principal = principalOf(request)
    /* The report reads invoice money and fuel records, so it needs both grants. */
    requirePermission(principal, 'invoices', 'v')
    requirePermission(principal, 'vehicles', 'v')

    const query = (request.query ?? {}) as Record<string, unknown>
    const range = parseRange(request)
    const groupBy = query.groupBy === undefined || query.groupBy === '' ? 'vehicle' : query.groupBy
    if (groupBy !== 'vehicle' && groupBy !== 'fleet') {
      throw badRequest('"groupBy" must be "vehicle" or "fleet".', 'groupBy')
    }
    const format = query.format === undefined || query.format === '' ? 'json' : query.format
    if (format !== 'json' && format !== 'csv') throw badRequest('"format" must be "json" or "csv".', 'format')
    const idOf = (key: 'vehicleId' | 'fleetId'): string | null => {
      const value = query[key]
      if (value === undefined || value === '') return null
      if (typeof value !== 'string' || value.length > 26) throw badRequest(`"${key}" is not a valid id.`, key)
      return value
    }
    const vehicleId = idOf('vehicleId')
    const fleetId = idOf('fleetId')

    const result = await withTenant(deps.db, principal, async (tx) => {
      if (fleetId) {
        const found = await rows<{ id: string }>(tx, sql`select id from ${fleets} where id = ${fleetId} and deleted_at is null`)
        /* Another tenant's fleet is invisible under RLS: 404, never 403. */
        if (found.length === 0) throw notFound('Fleet')
      }

      const invoiceWhere = whereFrom([
        sql`i.deleted_at is null`,
        sql`i.status not in (${sql.join(NOT_A_COST.map((s) => sql`${s}`), sql`, `)})`,
        ...taxPointRange(sql`coalesce(i.issued_at, i.created_at)`, range),
      ])
      const fuelWhere = whereFrom([sql`f.deleted_at is null`, ...taxPointRange(sql`f.filled_at`, range)])

      /* One invoice -> one row of line splits. `ln` is per invoice, so joining
       * it to `inv` cannot multiply the header figures. */
      const base: SQL = sql`
        with inv as (
          select i.id, coalesce(i.vehicle_id, jc.vehicle_id) as vid,
                 i.subtotal_halalas, i.discount_halalas, i.tax_halalas, i.total_halalas, i.credited_halalas
          from invoices i
          left join job_cards jc on jc.id = i.job_card_id
          where ${invoiceWhere}
        ),
        ln as (
          select il.invoice_id,
                 coalesce(sum(case when il.kind = 'part'   then round(il.qty * il.unit_price_halalas) else 0 end), 0)::bigint as parts,
                 coalesce(sum(case when il.kind = 'labour' then round(il.qty * il.unit_price_halalas) else 0 end), 0)::bigint as labour,
                 coalesce(sum(case when il.kind = 'fee'    then round(il.qty * il.unit_price_halalas) else 0 end), 0)::bigint as fees
          from invoice_lines il
          where il.deleted_at is null and il.invoice_id in (select id from inv)
          group by il.invoice_id
        ),
        jobs as (
          select inv.vid,
                 count(*)::int as invoice_count,
                 coalesce(sum(ln.parts), 0)::bigint as parts,
                 coalesce(sum(ln.labour), 0)::bigint as labour,
                 coalesce(sum(ln.fees), 0)::bigint as fees,
                 coalesce(sum(inv.subtotal_halalas), 0)::bigint as subtotal,
                 coalesce(sum(inv.discount_halalas), 0)::bigint as discount,
                 coalesce(sum(inv.tax_halalas), 0)::bigint as vat,
                 coalesce(sum(inv.total_halalas), 0)::bigint as invoiced,
                 coalesce(sum(inv.credited_halalas), 0)::bigint as credited
          from inv left join ln on ln.invoice_id = inv.id
          group by inv.vid
        ),
        fuel as (
          select f.vehicle_id as vid,
                 count(*)::int as fuel_count,
                 round(coalesce(sum(f.litres), 0) * 1000)::bigint as milli_litres,
                 coalesce(sum(f.total_halalas), 0)::bigint as fuel_halalas
          from fuel_logs f
          where ${fuelWhere}
          group by f.vehicle_id
        )`

      const filters: SQL[] = []
      if (vehicleId) filters.push(sql`v.id = ${vehicleId}`)
      if (fleetId) filters.push(sql`c.fleet_id = ${fleetId}`)

      const raw = await rows<Record<string, string | number | null>>(
        tx,
        sql`${base}
          select v.id as vehicle_id, v.plate, v.make_model as vehicle_label,
                 c.fleet_id, fl.name as fleet_name,
                 coalesce(j.invoice_count, 0) as invoice_count,
                 coalesce(j.parts, 0) as parts, coalesce(j.labour, 0) as labour, coalesce(j.fees, 0) as fees,
                 coalesce(j.subtotal, 0) as subtotal, coalesce(j.discount, 0) as discount,
                 coalesce(j.vat, 0) as vat, coalesce(j.invoiced, 0) as invoiced, coalesce(j.credited, 0) as credited,
                 coalesce(fu.fuel_count, 0) as fuel_count, coalesce(fu.milli_litres, 0) as milli_litres,
                 coalesce(fu.fuel_halalas, 0) as fuel_halalas
          from vehicles v
          left join customers c on c.id = v.customer_id
          left join fleets fl on fl.id = c.fleet_id
          left join jobs j on j.vid = v.id
          left join fuel fu on fu.vid = v.id
          where (j.vid is not null or fu.vid is not null) and ${whereFrom(filters)}
          order by v.id`,
      )

      const vehicleRows: VehicleCostRow[] = raw.map((r) => {
        const subtotal = num(r.subtotal as number)
        const parts = num(r.parts as number)
        const labour = num(r.labour as number)
        const fees = num(r.fees as number)
        const invoiced = num(r.invoiced as number)
        const credited = num(r.credited as number)
        const fuelHalalas = num(r.fuel_halalas as number)
        return {
          vehicleId: String(r.vehicle_id),
          plate: String(r.plate),
          vehicleLabel: String(r.vehicle_label),
          fleetId: r.fleet_id === null ? null : String(r.fleet_id),
          fleetName: r.fleet_name === null ? null : String(r.fleet_name),
          invoiceCount: num(r.invoice_count as number),
          partsHalalas: parts,
          labourHalalas: labour,
          feesHalalas: fees,
          roundingHalalas: subtotal - parts - labour - fees,
          subtotalHalalas: subtotal,
          discountHalalas: num(r.discount as number),
          vatHalalas: num(r.vat as number),
          invoicedHalalas: invoiced,
          creditedHalalas: credited,
          jobsNetHalalas: invoiced - credited,
          fuelCount: num(r.fuel_count as number),
          fuelMilliLitres: num(r.milli_litres as number),
          fuelHalalas,
          totalCostHalalas: invoiced - credited + fuelHalalas,
        }
      })

      /* Invoices that reach no vehicle. Only meaningful for the whole tenant: a
       * vehicle or fleet filter asks about specific vehicles. */
      let unattributed: UnattributedRow | null = null
      if (!vehicleId && !fleetId) {
        const [u] = await rows<Record<string, string | number>>(
          tx,
          sql`${base}
            select coalesce(j.invoice_count, 0) as invoice_count, coalesce(j.parts, 0) as parts,
                   coalesce(j.labour, 0) as labour, coalesce(j.fees, 0) as fees,
                   coalesce(j.subtotal, 0) as subtotal, coalesce(j.discount, 0) as discount,
                   coalesce(j.vat, 0) as vat, coalesce(j.invoiced, 0) as invoiced,
                   coalesce(j.credited, 0) as credited
            from (select 1) one left join jobs j on j.vid is null`,
        )
        if (u && num(u.invoice_count as number) > 0) {
          const subtotal = num(u.subtotal as number)
          const parts = num(u.parts as number)
          const labour = num(u.labour as number)
          const fees = num(u.fees as number)
          unattributed = {
            invoiceCount: num(u.invoice_count as number),
            partsHalalas: parts,
            labourHalalas: labour,
            feesHalalas: fees,
            roundingHalalas: subtotal - parts - labour - fees,
            subtotalHalalas: subtotal,
            discountHalalas: num(u.discount as number),
            vatHalalas: num(u.vat as number),
            invoicedHalalas: num(u.invoiced as number),
            creditedHalalas: num(u.credited as number),
          }
        }
      }
      return { vehicleRows, unattributed }
    })

    let outRows: (VehicleCostRow | FleetCostRow)[]
    if (groupBy === 'fleet') {
      const byFleet = new Map<string, FleetCostRow>()
      for (const row of result.vehicleRows) {
        if (row.fleetId === null || row.fleetName === null) continue
        let entry = byFleet.get(row.fleetId)
        if (!entry) {
          entry = { fleetId: row.fleetId, fleetName: row.fleetName, vehicleCount: 0, ...zeroSums() }
          byFleet.set(row.fleetId, entry)
        }
        entry.vehicleCount += 1
        addInto(entry, row)
      }
      outRows = [...byFleet.values()]
    } else {
      outRows = result.vehicleRows
    }
    outRows.sort((a, b) => b.totalCostHalalas - a.totalCostHalalas || nameOf(a).localeCompare(nameOf(b)))

    const totals = zeroSums()
    for (const row of outRows) addInto(totals, row)

    if (format === 'csv') {
      const label = groupBy === 'fleet' ? 'fleetName' : 'plate'
      const totalRow = { [label]: 'TOTAL', ...totals }
      const date = new Date().toISOString().slice(0, 10)
      reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', `attachment; filename="vehicle-costs-${groupBy}-${date}.csv"`)
      return toCsv([...outRows, totalRow])
    }
    return { range, groupBy, rows: outRows, totals, unattributed: result.unattributed }
  })
}
