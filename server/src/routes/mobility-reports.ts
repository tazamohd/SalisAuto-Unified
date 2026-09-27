/** Vehicle & mobility read models, counted over every record (§A10) — BLK-013
 *  wave 2, pack AD.
 *
 *    GET /loaners/status            vehicles:v      every loaner, its derived availability
 *    GET /towing/summary            appointments:v  tow requests by state, this month's deliveries
 *    GET /vehicle-storage/summary   vehicles:v      what is stored now, days and (configured) fees
 *    GET /tires/status              vehicles:v      every tracked tire, its latest tread and state
 *    GET /vehicle-health            vehicles:v      recorded signals per vehicle (+ jobcards:v)
 *    GET /vehicle-lookup/vin        vehicles:v      the organization's vehicles carrying a VIN
 *
 *  Why endpoints rather than client sums: each figure is a cross-record
 *  aggregate and the list endpoints cap `pageSize` at 200.
 *
 *  Every one is for workshop staff. A customer holds `vehicles:v` and
 *  `appointments:vc` for their own portal records, and `r_self` already
 *  empties these tables for them — but a fleet's availability or a yard's
 *  storage position is not a portal question, so the self and external
 *  scopes are refused outright rather than answered with zeros.
 *
 *  What is deliberately not reported, because nothing records it: a tow ETA
 *  ("delayed"), a live position, a tow price, a tire-rotation schedule, a
 *  vehicle health score. Each is a literal `false` flag rather than a zero
 *  that reads as a measurement. Values only the organization can decide — the
 *  storage fee and free period, the tread thresholds — are read from
 *  `org_decisions` (D-120…D-123) and reported as not configured when unset.
 */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  ORG_DECISIONS,
  inspectionSeverityLadder,
  normalizeVin,
  dotManufactureDate,
  type LoanerAvailability,
  type LoanerStatus,
  type LoanerStatusRow,
  type StorageReason,
  type StorageSummary,
  type TireStatusReport,
  type TireStatusRow,
  type TowingSummary,
  type VehicleHealth,
  type VehicleHealthRow,
  type VinLookup,
} from '@salis/contract'
import { isoTimestamp, todayIso } from '../compliance-derive'
import { withTenant, type Tx } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import {
  accruedFee,
  chargeableDays,
  daysStored,
  loanOverdue,
  monthsBetween,
  normalizeIdent,
  treadStateOf,
} from '../mobility-derive'
import { hasPermission, requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'
import { readOrgDecision } from './org-decisions'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function requireStaff(principal: { scope: string }): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden('This view is for workshop staff.')
  }
}

function monthBounds(today: string): { month: string; from: string; to: string } {
  const [y, m] = today.split('-').map(Number) as [number, number]
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
  return { month: today.slice(0, 7), from: `${today.slice(0, 7)}-01`, to: next }
}

/** Vehicles returned per health report; the counts always cover all of them. */
export const HEALTH_ROW_LIMIT = 200

export function registerMobilityReportRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═════════════════════════════════════════════════════════════ loaners */
  app.get('/loaners/status', async (request): Promise<LoanerStatus> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const today = todayIso()

    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<{
        id: string
        code: string
        plate: string
        make_model: string
        status: LoanerStatusRow['status']
        loan_id: string | null
        loan_code: string | null
        loan_status: 'reserved' | 'out' | null
        customer_name: string | null
        job_card_code: string | null
        due_back_on: string | null
        out_at: string | Date | null
      }>(
        tx,
        sql`
          select v.id, v.code, v.plate, v.make_model, v.status,
                 l.id as loan_id, l.code as loan_code, l.status as loan_status,
                 l.customer_name, l.job_card_code, l.due_back_on::text as due_back_on, l.out_at
            from loaner_vehicles v
            left join loaner_loans l
              on l.org_id = v.org_id and l.loaner_vehicle_id = v.id
             and l.status in ('reserved','out') and l.deleted_at is null
           where v.deleted_at is null
           order by v.plate asc
        `,
      )
      const counts = { fleet: 0, available: 0, reserved: 0, onLoan: 0, outOfService: 0, retired: 0, overdue: 0 }
      const out = found.map((row): LoanerStatusRow => {
        let availability: LoanerAvailability
        if (row.status === 'retired') availability = 'retired'
        else if (row.loan_status === 'out') availability = 'on_loan'
        else if (row.loan_status === 'reserved') availability = 'reserved'
        else if (row.status === 'out_of_service') availability = 'out_of_service'
        else availability = 'available'
        if (row.status !== 'retired') counts.fleet += 1
        if (availability === 'available') counts.available += 1
        if (availability === 'reserved') counts.reserved += 1
        if (availability === 'on_loan') counts.onLoan += 1
        if (availability === 'out_of_service') counts.outOfService += 1
        if (availability === 'retired') counts.retired += 1
        const overdue = row.loan_status ? loanOverdue(row.loan_status, row.due_back_on, today) : false
        if (overdue) counts.overdue += 1
        return {
          loanerVehicleId: row.id,
          code: row.code,
          plate: row.plate,
          makeModel: row.make_model,
          status: row.status,
          availability,
          loan:
            row.loan_id && row.loan_code && row.loan_status
              ? {
                  loanId: row.loan_id,
                  code: row.loan_code,
                  status: row.loan_status,
                  customerName: row.customer_name ?? '',
                  jobCardCode: row.job_card_code,
                  dueBackOn: row.due_back_on,
                  overdue,
                  outAt: isoTimestamp(row.out_at),
                }
              : null,
        }
      })
      return { today, counts, rows: out }
    })
  })

  /* ═════════════════════════════════════════════════════════════ towing */
  app.get('/towing/summary', async (request): Promise<TowingSummary> => {
    const principal = principalOf(request)
    requirePermission(principal, 'appointments', 'v')
    requireStaff(principal)
    const today = todayIso()
    const { month, from, to } = monthBounds(today)

    return withTenant(deps.db, principal, async (tx) => {
      const [row] = await rows<Record<string, number | string | null>>(
        tx,
        sql`
          select count(*) filter (where status in ('requested','dispatched','en_route'))::int as active,
                 count(*) filter (where status = 'requested')::int as requested,
                 count(*) filter (where status = 'dispatched')::int as dispatched,
                 count(*) filter (where status = 'en_route')::int as en_route,
                 count(*) filter (where status = 'delivered'
                                    and delivered_at >= ${today}::date
                                    and delivered_at < ${today}::date + 1)::int as delivered_today,
                 count(*) filter (where status = 'delivered'
                                    and delivered_at >= ${from}::date and delivered_at < ${to}::date)::int as delivered_month,
                 count(*) filter (where status = 'cancelled'
                                    and cancelled_at >= ${from}::date and cancelled_at < ${to}::date)::int as cancelled_month,
                 avg(extract(epoch from (delivered_at - created_at)) / 60)
                   filter (where status = 'delivered'
                             and delivered_at >= ${from}::date and delivered_at < ${to}::date) as avg_minutes
            from tow_requests
           where deleted_at is null
        `,
      )
      const delivered = num(row?.delivered_month)
      return {
        today,
        month,
        counts: {
          active: num(row?.active),
          requested: num(row?.requested),
          dispatched: num(row?.dispatched),
          enRoute: num(row?.en_route),
          deliveredToday: num(row?.delivered_today),
          deliveredThisMonth: delivered,
          cancelledThisMonth: num(row?.cancelled_month),
        },
        avgRequestToDeliveredMinutes:
          delivered > 0 && row?.avg_minutes != null ? Math.round(num(row.avg_minutes)) : null,
        deliveredSample: delivered,
        etaTracked: false,
      }
    })
  })

  /* ════════════════════════════════════════════════════ vehicle storage */
  app.get('/vehicle-storage/summary', async (request): Promise<StorageSummary> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const today = todayIso()
    const { from, to } = monthBounds(today)

    return withTenant(deps.db, principal, async (tx) => {
      const dailyFee = await readOrgDecision(tx, principal.orgId, 'storage.dailyFeeHalalas')
      const freeDays = await readOrgDecision(tx, principal.orgId, 'storage.freeDays')
      const stored = await rows<{
        id: string
        code: string
        plate: string
        vehicle_label: string
        owner_name: string | null
        slot_code: string | null
        reason: StorageReason
        stored_on: string
      }>(
        tx,
        sql`
          select id, code, plate, vehicle_label, owner_name, slot_code, reason, stored_on::text as stored_on
            from vehicle_storage_records
           where deleted_at is null and status = 'stored'
           order by stored_on asc, code asc
        `,
      )
      const [released] = await rows<{ n: number | string }>(
        tx,
        sql`
          select count(*)::int as n
            from vehicle_storage_records
           where deleted_at is null and status = 'released'
             and released_on >= ${from}::date and released_on < ${to}::date
        `,
      )
      let chargeable = 0
      let accrued = 0
      const out = stored.map((row) => {
        const days = daysStored(row.stored_on, null, today)
        const extra = chargeableDays(days, freeDays)
        const fee = accruedFee(extra, dailyFee)
        if (extra !== null && extra > 0) chargeable += 1
        if (fee !== null) accrued += fee
        return {
          storageId: row.id,
          code: row.code,
          plate: row.plate,
          vehicleLabel: row.vehicle_label,
          ownerName: row.owner_name,
          slotCode: row.slot_code,
          reason: row.reason,
          storedOn: row.stored_on,
          daysStored: days,
          chargeableDays: extra,
          accruedFeeHalalas: fee,
        }
      })
      return {
        today,
        config: {
          dailyFeeHalalas: dailyFee,
          freeDays,
          decisions: {
            dailyFee: ORG_DECISIONS['storage.dailyFeeHalalas'].decision,
            freeDays: ORG_DECISIONS['storage.freeDays'].decision,
          },
        },
        counts: {
          stored: out.length,
          chargeable: freeDays === null ? null : chargeable,
          releasedThisMonth: num(released?.n),
        },
        accruedFeeHalalas: dailyFee === null || freeDays === null ? null : accrued,
        rows: out,
      }
    })
  })

  /* ═══════════════════════════════════════════════════════════════ tires */
  app.get('/tires/status', async (request): Promise<TireStatusReport> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const today = todayIso()

    return withTenant(deps.db, principal, async (tx) => {
      const legalMin = await readOrgDecision(tx, principal.orgId, 'tires.legalMinTreadTenthsMm')
      const replaceSoon = await readOrgDecision(tx, principal.orgId, 'tires.replaceSoonTreadTenthsMm')
      const found = await rows<{
        id: string
        vehicle_id: string
        plate: string
        position: TireStatusRow['position']
        brand: string
        size: string
        status: TireStatusRow['status']
        dot_week_year: string | null
        fitted_on: string
        depth: number | null
        measured_on: string | null
        readings: number | string
      }>(
        tx,
        sql`
          select t.id, t.vehicle_id, t.plate, t.position, t.brand, t.size, t.status, t.dot_week_year,
                 t.fitted_on::text as fitted_on,
                 r.depth_tenths_mm as depth, r.measured_on::text as measured_on,
                 (select count(*) from tire_tread_readings c
                   where c.tire_id = t.id and c.org_id = t.org_id and c.deleted_at is null)::int as readings
            from tire_records t
            left join lateral (
              select depth_tenths_mm, measured_on
                from tire_tread_readings r
               where r.tire_id = t.id and r.org_id = t.org_id and r.deleted_at is null
               order by r.measured_on desc, r.created_at desc
               limit 1
            ) r on true
           where t.deleted_at is null and t.status <> 'removed'
           order by t.plate asc, t.position asc
        `,
      )
      const counts = { tracked: 0, fitted: 0, stored: 0, belowLegal: 0, replaceSoon: 0, noReading: 0 }
      const out = found.map((row): TireStatusRow => {
        const depth = row.depth == null ? null : num(row.depth)
        const state = treadStateOf(depth, legalMin, replaceSoon)
        const manufacturedOn = row.dot_week_year ? dotManufactureDate(row.dot_week_year) : null
        counts.tracked += 1
        if (row.status === 'fitted') counts.fitted += 1
        if (row.status === 'stored') counts.stored += 1
        if (state === 'below_legal') counts.belowLegal += 1
        if (state === 'replace_soon') counts.replaceSoon += 1
        if (state === 'no_reading') counts.noReading += 1
        return {
          tireId: row.id,
          vehicleId: row.vehicle_id,
          plate: row.plate,
          position: row.position,
          brand: row.brand,
          size: row.size,
          status: row.status,
          dotWeekYear: row.dot_week_year,
          manufacturedOn,
          ageMonths: manufacturedOn && manufacturedOn <= today ? monthsBetween(manufacturedOn, today) : null,
          fittedOn: row.fitted_on,
          latestDepthTenthsMm: depth,
          latestMeasuredOn: row.measured_on,
          readings: num(row.readings),
          treadState: state,
        }
      })
      return {
        today,
        config: {
          legalMinTenthsMm: legalMin,
          replaceSoonTenthsMm: replaceSoon,
          decisions: {
            legalMin: ORG_DECISIONS['tires.legalMinTreadTenthsMm'].decision,
            replaceSoon: ORG_DECISIONS['tires.replaceSoonTreadTenthsMm'].decision,
          },
        },
        counts: {
          tracked: counts.tracked,
          fitted: counts.fitted,
          stored: counts.stored,
          belowLegal: legalMin === null ? null : counts.belowLegal,
          replaceSoon: replaceSoon === null ? null : counts.replaceSoon,
          noReading: counts.noReading,
        },
        rows: out,
        rotationTracked: false,
      }
    })
  })

  /* ═══════════════════════════════════════════════════════ vehicle health */
  /* The recorded signals per vehicle, side by side — never a score. Job,
   * inspection and DTC signals are the `jobcards` module's records, so they
   * are included only for a caller holding `jobcards:v`; without it they are
   * withheld (null), not zero. */
  app.get('/vehicle-health', async (request): Promise<VehicleHealth> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const today = todayIso()
    const workshop = hasPermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const legalMin = await readOrgDecision(tx, principal.orgId, 'tires.legalMinTreadTenthsMm')
      const replaceSoon = await readOrgDecision(tx, principal.orgId, 'tires.replaceSoonTreadTenthsMm')

      const vehicleRows = await rows<{
        id: string
        plate: string
        make_model: string
        owner_name: string | null
        vin: string | null
      }>(
        tx,
        sql`select id, plate, make_model, owner_name, vin from vehicles where deleted_at is null order by plate asc`,
      )

      type Jobs = { total: number; open: number; lastAt: string | null }
      const jobs = new Map<string, Jobs>()
      type Inspection = NonNullable<VehicleHealthRow['latestInspection']>
      const inspections = new Map<string, Inspection>()
      const deviceCodes: { plate: string; vin: string; codes: string[] }[] = []

      if (workshop) {
        const jobRows = await rows<{ vehicle_id: string; total: number; open: number; last_at: string | Date | null }>(
          tx,
          sql`
            select vehicle_id, count(*)::int as total,
                   count(*) filter (where status in ('pending','in_progress'))::int as open,
                   max(created_at) as last_at
              from job_cards
             where deleted_at is null and vehicle_id is not null
             group by vehicle_id
          `,
        )
        for (const r of jobRows) {
          jobs.set(r.vehicle_id, { total: num(r.total), open: num(r.open), lastAt: isoTimestamp(r.last_at) })
        }

        const findingRows = await rows<Record<string, string | number | Date | null>>(
          tx,
          sql`
            select distinct on (j.vehicle_id)
                   j.vehicle_id, j.code, max(f.created_at) as recorded_at,
                   count(*) filter (where f.severity = 'ok')::int as ok,
                   count(*) filter (where f.severity = 'monitor')::int as monitor,
                   count(*) filter (where f.severity = 'attention')::int as attention,
                   count(*) filter (where f.severity = 'urgent')::int as urgent,
                   count(*) filter (where f.severity = 'unsafe')::int as unsafe
              from job_cards j
              join inspection_findings f
                on f.job_card_id = j.id and f.org_id = j.org_id and f.deleted_at is null
             where j.deleted_at is null and j.vehicle_id is not null
             group by j.vehicle_id, j.id, j.code, j.created_at
             order by j.vehicle_id, j.created_at desc
          `,
        )
        for (const r of findingRows) {
          const counts = Object.fromEntries(
            inspectionSeverityLadder.map((s) => [s, num(r[s] as number)]),
          ) as Inspection['counts']
          inspections.set(String(r.vehicle_id), {
            jobCardCode: String(r.code),
            recordedAt: isoTimestamp(r.recorded_at) ?? '',
            counts,
          })
        }

        /* A DTC reading is stored against the scan device, not the vehicle.
         * It is attributed to a vehicle only through the device's own
         * recorded plate or VIN — i.e. the vehicle the device is recorded as
         * connected to now — and only uncleared, non-mock readings count. */
        const devices = await rows<{ plate: string | null; vin: string | null; codes: string[] | null }>(
          tx,
          sql`
            select d.plate, d.vin,
                   array_remove(array_agg(distinct r.dtc_code), null) as codes
              from obd_devices d
              left join obd_dtc_readings r
                on r.device_id = d.id and r.org_id = d.org_id and r.deleted_at is null
               and r.cleared = false and r.mock = false
             where d.deleted_at is null
             group by d.id, d.plate, d.vin
          `,
        )
        for (const d of devices) {
          deviceCodes.push({ plate: normalizeIdent(d.plate), vin: normalizeIdent(d.vin), codes: d.codes ?? [] })
        }
      }

      const tireRows = await rows<{ vehicle_id: string; depth: number | null }>(
        tx,
        sql`
          select t.vehicle_id, r.depth_tenths_mm as depth
            from tire_records t
            left join lateral (
              select depth_tenths_mm from tire_tread_readings r
               where r.tire_id = t.id and r.org_id = t.org_id and r.deleted_at is null
               order by r.measured_on desc, r.created_at desc
               limit 1
            ) r on true
           where t.deleted_at is null and t.status = 'fitted'
        `,
      )
      const tires = new Map<string, { fitted: number; belowLegal: number; replaceSoon: number }>()
      for (const t of tireRows) {
        const entry = tires.get(t.vehicle_id) ?? { fitted: 0, belowLegal: 0, replaceSoon: 0 }
        entry.fitted += 1
        const state = treadStateOf(t.depth == null ? null : num(t.depth), legalMin, replaceSoon)
        if (state === 'below_legal') entry.belowLegal += 1
        if (state === 'replace_soon') entry.replaceSoon += 1
        tires.set(t.vehicle_id, entry)
      }

      const counts = {
        vehicles: 0,
        flagged: 0,
        withUrgentFindings: 0,
        withActiveDtc: 0,
        withTireBelowLegal: 0,
        neverInspected: 0,
      }
      const all = vehicleRows.map((v): VehicleHealthRow => {
        const plate = normalizeIdent(v.plate)
        const vin = normalizeIdent(v.vin)
        const matched = workshop
          ? deviceCodes.filter((d) => (plate && d.plate === plate) || (vin && d.vin === vin))
          : []
        const activeCodes = [...new Set(matched.flatMap((d) => d.codes))].sort()
        const inspection = workshop ? inspections.get(v.id) ?? null : null
        const tire = tires.get(v.id)
        const urgent = inspection ? inspection.counts.urgent + inspection.counts.unsafe > 0 : false
        const belowLegal = legalMin === null ? null : tire?.belowLegal ?? 0
        const flagged = urgent || activeCodes.length > 0 || (belowLegal ?? 0) > 0
        counts.vehicles += 1
        if (flagged) counts.flagged += 1
        if (urgent) counts.withUrgentFindings += 1
        if (activeCodes.length > 0) counts.withActiveDtc += 1
        if ((belowLegal ?? 0) > 0) counts.withTireBelowLegal += 1
        if (workshop && !inspection) counts.neverInspected += 1
        return {
          vehicleId: v.id,
          plate: v.plate,
          makeModel: v.make_model,
          ownerName: v.owner_name,
          jobs: workshop ? jobs.get(v.id) ?? { total: 0, open: 0, lastAt: null } : null,
          latestInspection: inspection,
          dtc: workshop ? { devices: matched.length, activeCodes } : null,
          tires: tire
            ? {
                fitted: tire.fitted,
                belowLegal: legalMin === null ? null : tire.belowLegal,
                replaceSoon: replaceSoon === null ? null : tire.replaceSoon,
              }
            : null,
          flagged,
        }
      })
      const severity = (r: VehicleHealthRow) =>
        (r.latestInspection ? r.latestInspection.counts.unsafe * 4 + r.latestInspection.counts.urgent * 2 : 0) +
        (r.dtc?.activeCodes.length ?? 0) +
        (r.tires?.belowLegal ?? 0)
      all.sort((a, b) => Number(b.flagged) - Number(a.flagged) || severity(b) - severity(a) || a.plate.localeCompare(b.plate))
      return {
        today,
        workshopSignals: workshop,
        counts: {
          vehicles: counts.vehicles,
          flagged: counts.flagged,
          withUrgentFindings: workshop ? counts.withUrgentFindings : null,
          withActiveDtc: workshop ? counts.withActiveDtc : null,
          withTireBelowLegal: legalMin === null ? null : counts.withTireBelowLegal,
          neverInspected: workshop ? counts.neverInspected : null,
        },
        rows: all.slice(0, HEALTH_ROW_LIMIT),
        limit: HEALTH_ROW_LIMIT,
        scoreComputed: false,
      }
    })
  })

  /* ═══════════════════════════════════════════════════════════ VIN lookup */
  /* The decoding itself is `decodeVin` in `@salis/contract`, run by the
   * screen — a pure function with no network call. This answers the one
   * question that needs the database: which of the organization's vehicles
   * carries this VIN. Compared with spacing and hyphens stripped, because the
   * design's own seed writes VINs with display spacing. */
  app.get('/vehicle-lookup/vin', async (request): Promise<VinLookup> => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')
    requireStaff(principal)
    const raw = (request.query as { vin?: unknown }).vin
    const normalized = typeof raw === 'string' ? normalizeVin(raw) : ''
    if (!/^[A-Z0-9]{1,17}$/.test(normalized)) throw badRequest('Send a VIN of up to 17 letters and digits.', 'vin')

    return withTenant(deps.db, principal, async (tx) => {
      const found = await rows<{
        id: string
        plate: string
        make_model: string
        owner_name: string | null
        mileage_km: number
      }>(
        tx,
        sql`
          select id, plate, make_model, owner_name, mileage_km
            from vehicles
           where deleted_at is null
             and upper(regexp_replace(coalesce(vin, ''), '[^A-Za-z0-9]', '', 'g')) = ${normalized}
           order by plate asc
           limit 20
        `,
      )
      return {
        normalized,
        matches: found.map((v) => ({
          vehicleId: v.id,
          plate: v.plate,
          makeModel: v.make_model,
          ownerName: v.owner_name,
          mileageKm: num(v.mileage_km),
        })),
      }
    })
  })
}
