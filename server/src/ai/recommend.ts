/** Loads the rows each AI2 recommender needs, under the caller's tenant
 *  context, and hands them to the pure functions in `./algorithms.ts`.
 *
 *  Every read here runs inside `withTenant`, so RLS bounds it exactly as it
 *  bounds the collection screens: a job card or vehicle id from another
 *  organization is simply absent, and the answer is the usual 404. The
 *  aggregates are SQL because they are cross-record sums the list endpoints
 *  cap at 200 rows (§A10) — a client-side sum would be a fraction of the
 *  history reported as the whole of it.
 */
import { sql, type SQL } from 'drizzle-orm'
import { fieldHidden } from '@salis/contract'
import type { Principal, Tx } from '../db/tenant'
import { notFound } from '../http/errors'
import {
  forecastInventory,
  freeSlots,
  predictDiagnostics,
  predictMaintenance,
  rankParts,
  rankTechnicians,
  type AssignmentResult,
  type DiagnosticsResult,
  type InventoryForecastResult,
  type MaintenanceResult,
  type PartsResult,
  type ScheduleResult,
  type StockLevel,
} from './algorithms'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

const n = (value: number | string | null | undefined) => (value == null ? 0 : Number(value))

const dayOf = (value: string | Date | null | undefined): string | null => {
  if (value == null) return null
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

/** Today in Riyadh, as the workshop's calendar reads it. */
export async function riyadhToday(tx: Tx): Promise<string> {
  const [row] = await rows<{ d: string | Date }>(tx, sql`select (now() at time zone 'Asia/Riyadh')::date as d`)
  return dayOf(row?.d) ?? new Date().toISOString().slice(0, 10)
}

interface JobFacts {
  id: string
  branch_id: string | null
  service: string
  vehicle_id: string | null
  make_model: string | null
}

async function jobFacts(tx: Tx, jobCardId: string): Promise<JobFacts> {
  const [job] = await rows<JobFacts>(
    tx,
    sql`
      select j.id, j.branch_id, j.service, j.vehicle_id, v.make_model
        from job_cards j
        left join vehicles v on v.id = j.vehicle_id and v.deleted_at is null
       where j.id = ${jobCardId} and j.deleted_at is null
       limit 1
    `,
  )
  if (!job) throw notFound('Job card')
  return job
}

export async function recommendParts(tx: Tx, principal: Principal, jobCardId: string): Promise<PartsResult> {
  const job = await jobFacts(tx, jobCardId)
  const make = job.make_model
  const [counts] = await rows<{ service_estimates: number | string; make_estimates: number | string }>(
    tx,
    sql`
      select
        (select count(distinct e.id) from estimates e join job_cards j on j.id = e.job_card_id
          where e.deleted_at is null and j.service = ${job.service}) as service_estimates,
        (select count(distinct e.id) from estimates e join vehicles v on v.id = e.vehicle_id
          where e.deleted_at is null and ${make}::text is not null and v.make_model = ${make}) as make_estimates
    `,
  )
  const usage = await rows<{ sku: string; service_hits: number | string; make_hits: number | string }>(
    tx,
    sql`
      select l.part_sku as sku,
             count(distinct e.id) filter (where j.service = ${job.service}) as service_hits,
             count(distinct e.id) filter (where ${make}::text is not null and v.make_model = ${make}) as make_hits
        from estimate_lines l
        join estimates e on e.id = l.estimate_id and e.deleted_at is null
        left join job_cards j on j.id = e.job_card_id
        left join vehicles v on v.id = e.vehicle_id
       where l.part_sku is not null and l.deleted_at is null
         and (j.service = ${job.service} or (${make}::text is not null and v.make_model = ${make}))
       group by l.part_sku
    `,
  )
  const skus = usage.map((u) => u.sku)
  const stockRows =
    skus.length > 0
      ? await rows<{ sku: string; name: string; on_hand: number; reserved: number; price_halalas: number | string }>(
          tx,
          sql`select sku, name, on_hand, reserved, price_halalas from parts
               where deleted_at is null and sku in ${sql`(${sql.join(skus.map((s) => sql`${s}`), sql`, `)})`}`,
        )
      : []
  const stock = new Map<string, StockLevel>(
    stockRows.map((r) => [
      r.sku,
      { sku: r.sku, name: r.name, onHand: n(r.on_hand), reserved: n(r.reserved), priceHalalas: n(r.price_halalas) },
    ]),
  )
  const result = rankParts({
    service: job.service,
    makeModel: make,
    serviceEstimates: n(counts?.service_estimates),
    makeEstimates: n(counts?.make_estimates),
    usage: usage.map((u) => ({ sku: u.sku, serviceHits: n(u.service_hits), makeHits: n(u.make_hits) })),
    stock,
  })
  if (!fieldHidden('Estimate prices', principal.role)) return result
  return { ...result, recommendations: result.recommendations.map((part) => ({ ...part, priceHalalas: null })) }
}

export async function recommendAssignment(tx: Tx, jobCardId: string): Promise<AssignmentResult> {
  const job = await jobFacts(tx, jobCardId)
  const techs = await rows<{
    id: string
    name: string
    specialty: string | null
    open_jobs: number | string
    service_history: number | string
  }>(
    tx,
    sql`
      select t.id, t.name, t.specialty,
             (select count(*) from job_cards j where j.assigned_tech_id = t.id and j.deleted_at is null
                and j.status in ('pending', 'in_progress')) as open_jobs,
             (select count(*) from job_cards j where j.assigned_tech_id = t.id and j.deleted_at is null
                and j.status in ('completed', 'delivered') and j.service = ${job.service}) as service_history
        from technicians t
       where t.deleted_at is null
         and (${job.branch_id}::text is null or t.branch_id is null or t.branch_id = ${job.branch_id})
    `,
  )
  return rankTechnicians({
    jobCardId,
    service: job.service,
    technicians: techs.map((t) => ({
      id: t.id,
      name: t.name,
      specialty: t.specialty,
      openJobs: n(t.open_jobs),
      serviceHistory: n(t.service_history),
    })),
  })
}

export async function recommendSchedule(tx: Tx, date: string | undefined, durationMins: number): Promise<ScheduleResult> {
  const day = date ?? (await riyadhToday(tx))
  const bays = await rows<{ bay: string }>(
    tx,
    sql`select distinct bay from appointments
         where deleted_at is null and scheduled_date >= (${day}::date - 90) and scheduled_date <= ${day}::date + 30`,
  )
  const techs = await rows<{ id: string }>(tx, sql`select id from technicians where deleted_at is null order by id`)
  const booked = await rows<{ bay: string; technician_id: string | null; start_minute: number; duration_mins: number }>(
    tx,
    sql`select bay, technician_id, start_minute, duration_mins from appointments
         where deleted_at is null and scheduled_date = ${day}::date and status not in ('cancelled', 'no-show')`,
  )
  return freeSlots({
    date: day,
    durationMins,
    bays: bays.map((b) => b.bay),
    technicianIds: techs.map((t) => t.id),
    booked: booked.map((b) => ({
      bay: b.bay,
      technicianId: b.technician_id,
      startMinute: n(b.start_minute),
      durationMins: n(b.duration_mins),
    })),
  })
}

export async function predictVehicleMaintenance(tx: Tx, vehicleId: string): Promise<MaintenanceResult> {
  const [vehicle] = await rows<{ id: string; last_service_at: string | Date | null }>(
    tx,
    sql`select id, last_service_at from vehicles where id = ${vehicleId} and deleted_at is null limit 1`,
  )
  if (!vehicle) throw notFound('Vehicle')
  const visits = await rows<{ d: string | Date }>(
    tx,
    sql`select distinct (created_at at time zone 'Asia/Riyadh')::date as d from job_cards
         where vehicle_id = ${vehicleId} and deleted_at is null and status <> 'cancelled'`,
  )
  const fleet = await rows<{ gap: number | string }>(
    tx,
    sql`
      select gap from (
        select d - lag(d) over (partition by vehicle_id order by d) as gap
          from (select distinct vehicle_id, (created_at at time zone 'Asia/Riyadh')::date as d
                  from job_cards where vehicle_id is not null and deleted_at is null and status <> 'cancelled') v
      ) g where gap is not null and gap > 0
      limit 5000
    `,
  )
  const days = visits.flatMap((v) => (dayOf(v.d) ? [dayOf(v.d) as string] : []))
  const last = dayOf(vehicle.last_service_at)
  if (last) days.push(last)
  return predictMaintenance({ vehicleId, visitDays: days, fleetIntervalsDays: fleet.map((f) => n(f.gap)) })
}

export async function predictVehicleDiagnostics(tx: Tx, vehicleId: string): Promise<DiagnosticsResult> {
  const [vehicle] = await rows<{ id: string; plate: string; make_model: string }>(
    tx,
    sql`select id, plate, make_model from vehicles where id = ${vehicleId} and deleted_at is null limit 1`,
  )
  if (!vehicle) throw notFound('Vehicle')
  /* A reading reaches a vehicle through the device that took it, by plate —
   * the link the OBD console itself uses. */
  const history = await rows<{
    code: string
    description: string | null
    reads: number | string
    recurrences: number | string
    last_read: string | Date
  }>(
    tx,
    sql`
      select r.dtc_code as code, max(r.description) as description, count(*) as reads,
             count(*) filter (where exists (
               select 1 from obd_dtc_readings c join obd_devices cd on cd.id = c.device_id
                where cd.plate = ${vehicle.plate} and c.dtc_code = r.dtc_code and c.cleared
                  and c.read_at < r.read_at and c.deleted_at is null)) as recurrences,
             max(r.read_at) as last_read
        from obd_dtc_readings r
        join obd_devices d on d.id = r.device_id
       where d.plate = ${vehicle.plate} and r.deleted_at is null and not r.cleared
       group by r.dtc_code
    `,
  )
  const [peerCount] = await rows<{ peers: number | string }>(
    tx,
    sql`select count(distinct v.plate) as peers from vehicles v
         where v.deleted_at is null and v.make_model = ${vehicle.make_model} and v.id <> ${vehicle.id}
           and exists (select 1 from obd_devices d where d.plate = v.plate and d.deleted_at is null)`,
  )
  const peerCodes = await rows<{ code: string; description: string | null; peers: number | string }>(
    tx,
    sql`
      select r.dtc_code as code, max(r.description) as description, count(distinct v.plate) as peers
        from obd_dtc_readings r
        join obd_devices d on d.id = r.device_id
        join vehicles v on v.plate = d.plate and v.deleted_at is null
       where v.make_model = ${vehicle.make_model} and v.id <> ${vehicle.id} and r.deleted_at is null
       group by r.dtc_code
    `,
  )
  return predictDiagnostics({
    vehicleId,
    makeModel: vehicle.make_model,
    history: history.map((h) => ({
      code: h.code,
      description: h.description,
      reads: n(h.reads),
      recurrences: n(h.recurrences),
      lastRead: h.last_read instanceof Date ? h.last_read.toISOString() : String(h.last_read),
    })),
    peerVehicles: n(peerCount?.peers),
    peerCodes: peerCodes.map((p) => ({ code: p.code, description: p.description, peers: n(p.peers) })),
  })
}

export async function forecastStock(
  tx: Tx,
  options: { windowDays: number; leadTimeDays: number; horizonDays: number },
): Promise<InventoryForecastResult> {
  const parts = await rows<{
    id: string
    sku: string
    name: string
    on_hand: number
    reserved: number
    reorder_level: number
  }>(
    tx,
    sql`select id, sku, name, on_hand, reserved, reorder_level from parts where deleted_at is null order by sku limit 500`,
  )
  const usage = await rows<{ part_id: string; day_index: number | string; qty: number | string }>(
    tx,
    sql`
      select part_id,
             ((now() at time zone 'Asia/Riyadh')::date - (created_at at time zone 'Asia/Riyadh')::date) as day_index,
             sum(qty) as qty
        from inventory_movements
       where type = 'out' and deleted_at is null
         and created_at >= now() - make_interval(days => ${options.windowDays})
       group by part_id, day_index
    `,
  )
  const byPart = new Map<string, number[]>()
  for (const u of usage) {
    const index = n(u.day_index)
    if (index < 0 || index >= options.windowDays) continue
    const series = byPart.get(u.part_id) ?? new Array<number>(options.windowDays).fill(0)
    series[index] = (series[index] ?? 0) + n(u.qty)
    byPart.set(u.part_id, series)
  }
  return forecastInventory({
    leadTimeDays: options.leadTimeDays,
    horizonDays: options.horizonDays,
    parts: parts.map((p) => ({
      partId: p.id,
      sku: p.sku,
      name: p.name,
      onHand: n(p.on_hand),
      reserved: n(p.reserved),
      reorderLevel: n(p.reorder_level),
      dailyUsage: byPart.get(p.id) ?? new Array<number>(options.windowDays).fill(0),
    })),
  })
}
