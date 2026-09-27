/** Predictive, forecasting & optimization read models (BLK-013 wave 2, pack AJ).
 *
 *  `GET /predictive/inventory-forecast`            Smart-Inventory-Forecasting
 *  `GET /predictive/parts-associations`            Smart-Parts-Recommendations
 *  `GET /predictive/parts-recommendations/:jobId`  Smart-Parts-Recommender
 *  `GET /predictive/maintenance`                   Predictive-Maintenance
 *  `GET /predictive/diagnostics`                   Predictive-Diagnostics
 *  `GET /predictive/assignment`                    Smart-Assignment (queue)
 *  `GET /predictive/assignment/:jobId`             Smart-Assignment (ranking)
 *  `GET /predictive/scheduling`                    AI-Scheduling
 *  `GET /predictive/pricing`                       Dynamic-Pricing, Intelligent-Price-Optimizer
 *  `GET /predictive/pricing/:partId/history`       Dynamic-Pricing (price history)
 *
 *  **No model, no guess.** There is no trained ML model in this system. Each
 *  endpoint aggregates recorded rows here, in SQL, and hands the series to a
 *  named deterministic method in `@salis/contract/rules` (`rules/predictive.ts`):
 *  a moving average or simple exponential smoothing of recorded stock issues,
 *  co-occurrence counts on past invoices, the average of a vehicle's recorded
 *  service intervals, a frequency count of recorded trouble codes and
 *  inspection findings, a sort with stated keys, a margin against a target
 *  band. Each response names its method and echoes every parameter it ran on
 *  with the `[D]` decision that governs it; a parameter the organization has
 *  not set is reported as not configured and the figure that needs it is
 *  absent, never defaulted.
 *
 *  **Read-only.** Nothing here writes. Assigning a technician is the ordinary
 *  job-card update (`PATCH /jobs/:id`, `jobcards:e`); changing a price is the
 *  ordinary part update (`PATCH /inventory/:id`, `inventory:e`); a reorder rule
 *  or requisition is only ever created by a person (pack AB's routes).
 *
 *  **Aggregated here, not in the browser (§A10).** Every count, series and
 *  summary is computed over the caller's whole RLS-visible set; the screens
 *  page what this returns. Money is integer halalas, shares are integer basis
 *  points. Dates are UTC.
 *
 *  **Isolation.** RLS scopes every read; an id from another tenant resolves to
 *  nothing and is a 404. Portal principals (`self`, `external`) are refused
 *  outright: these are the workshop's own planning views. */
import { sql, type SQL } from 'drizzle-orm'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { ORG_DECISIONS, fieldHidden, jobService, type OrgDecisionKey, type OrgDecisionValue } from '@salis/contract'
import {
  associationRules,
  bookedMinutesWithin,
  daysOfCover,
  daysUntil,
  forecastWeeklyDemand,
  freeBaySlots,
  marginBps,
  marginSuggestion,
  projectNextService,
  projectedNeed,
  rankTechnicians,
  segmentItemFrequency,
  shareBps,
  suggestedReorderPoint,
  weeklySeries,
  type AssociationRule,
  type BaySlot,
  type SegmentItem,
} from '@salis/contract/rules'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { badRequest, forbidden, notFound } from '../http/errors'
import { principalOf } from '../http/context'
import { hasPermission, requirePermission } from '../security/permissions'
import { readOrgDecision } from './org-decisions'
import type { RouteDeps } from './collections'

async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)) as unknown as T[]
}

function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

function iso(value: Date | string | null | undefined): string | null {
  if (value == null) return null
  return new Date(value).toISOString()
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10)
}

/** Two decimals at the boundary, for a rate that is a mean of whole units. */
function round2(value: number | null): number | null {
  return value === null ? null : Math.round(value * 100) / 100
}

function requireStaff(principal: Principal): void {
  if (principal.scope === 'external' || principal.scope === 'self') {
    throw forbidden('This view is for workshop staff.')
  }
}

interface SettingEcho<K extends OrgDecisionKey> {
  key: K
  decision: string
  configured: boolean
  value: OrgDecisionValue<K> | null
}

async function setting<K extends OrgDecisionKey>(tx: Tx, orgId: string, key: K): Promise<SettingEcho<K>> {
  const value = await readOrgDecision(tx, orgId, key)
  return { key, decision: ORG_DECISIONS[key].decision, configured: value !== null, value }
}

function paging(request: FastifyRequest, fallback = 50): { page: number; pageSize: number; q: string } {
  const query = (request.query ?? {}) as Record<string, unknown>
  const page = query.page === undefined ? 1 : Number(query.page)
  const pageSize = query.pageSize === undefined ? fallback : Number(query.pageSize)
  if (!Number.isInteger(page) || page < 1) throw badRequest('"page" must be a positive whole number.', 'page')
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 200) {
    throw badRequest('"pageSize" must be between 1 and 200.', 'pageSize')
  }
  const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : ''
  return { page, pageSize, q }
}

function pageOf<T>(all: readonly T[], page: number, pageSize: number) {
  const total = all.length
  return {
    page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    rows: all.slice((page - 1) * pageSize, page * pageSize),
  }
}

const ULID_OR_CODE = /^[0-9A-Za-z-]{1,32}$/

/** The recorded job card, by id or by its human code, under RLS. */
async function findJob(tx: Tx, idOrCode: string) {
  if (!ULID_OR_CODE.test(idOrCode)) throw notFound('Job card')
  const [job] = await rows<{
    id: string
    code: string
    customer_name: string
    vehicle_id: string | null
    vehicle_label: string
    service: string
    status: string
    stage: string
    priority: string
    assigned_tech_id: string | null
    version: number
    make_model: string | null
  }>(
    tx,
    sql`select j.id, j.code, j.customer_name, j.vehicle_id, j.vehicle_label, j.service, j.status, j.stage,
               j.priority, j.assigned_tech_id, j.version, v.make_model
          from job_cards j
          left join vehicles v on v.id = j.vehicle_id and v.deleted_at is null
         where j.deleted_at is null and (j.id = ${idOrCode} or j.code = ${idOrCode})
         limit 1`,
  )
  if (!job) throw notFound('Job card')
  return job
}

/* ─────────────────────────────────────────────── shared: invoice baskets */

interface Basket {
  invoiceId: string
  makeModel: string | null
  service: string | null
  skus: string[]
}

/** One basket per live invoice (not a draft, not cancelled): the distinct
 *  part SKUs its `part` lines carry, and the make/model and job service it was
 *  raised for when those are recorded. Labour and fee lines are not parts. */
async function invoiceBaskets(tx: Tx): Promise<Basket[]> {
  const found = await rows<{ id: string; make_model: string | null; service: string | null; skus: string[] }>(
    tx,
    sql`select i.id, v.make_model, j.service, array_agg(distinct l.part_sku) as skus
          from invoices i
          join invoice_lines l on l.invoice_id = i.id and l.deleted_at is null
                              and l.kind = 'part' and l.part_sku is not null and l.part_sku <> ''
          left join job_cards j on j.id = i.job_card_id and j.deleted_at is null
          left join vehicles v on v.id = coalesce(i.vehicle_id, j.vehicle_id) and v.deleted_at is null
         where i.deleted_at is null and i.status not in ('draft','cancelled')
         group by i.id, v.make_model, j.service`,
  )
  return found.map((row) => ({ invoiceId: row.id, makeModel: row.make_model, service: row.service, skus: row.skus ?? [] }))
}

/** A display name per SKU: the part's own name where the part is recorded,
 *  else the most recent invoice line's description. */
async function skuNames(tx: Tx, skus: readonly string[]): Promise<Map<string, { name: string; partId: string | null; available: number | null }>> {
  const names = new Map<string, { name: string; partId: string | null; available: number | null }>()
  if (skus.length === 0) return names
  const list = sql`(${sql.join(
    [...new Set(skus)].map((s) => sql`${s}`),
    sql`, `,
  )})`
  for (const line of await rows<{ part_sku: string; description: string }>(
    tx,
    sql`select distinct on (part_sku) part_sku, description from invoice_lines
         where deleted_at is null and kind = 'part' and part_sku in ${list}
         order by part_sku, created_at desc`,
  )) {
    names.set(line.part_sku, { name: line.description, partId: null, available: null })
  }
  for (const part of await rows<{ id: string; sku: string; name: string; on_hand: number; reserved: number }>(
    tx,
    sql`select id, sku, name, on_hand, reserved from parts where deleted_at is null and sku in ${list}`,
  )) {
    names.set(part.sku, { name: part.name, partId: part.id, available: num(part.on_hand) - num(part.reserved) })
  }
  return names
}

const JOB_OPEN = sql`('pending','in_progress')`
const JOB_DONE = sql`('completed','delivered')`

export function registerPredictiveRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ═══════════════════════════════════════════════ inventory forecast
   * Demand is what the stock ledger records leaving the shelf: `out`
   * movements (issues to jobs and counter sales). Transfers move stock
   * between branches, damage and adjustments are not demand, and invoice part
   * lines are not added on top — an issued part that is also invoiced would
   * otherwise count twice. Bucketed in SQL into rolling 7-day weeks counted
   * back from now; a week with no issues is a zero. */
  app.get('/predictive/inventory-forecast', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const { page, pageSize, q } = paging(request)

    return withTenant(deps.db, principal, async (tx) => {
      const method = await setting(tx, principal.orgId, 'forecast.method')
      const window = await setting(tx, principal.orgId, 'forecast.windowWeeks')
      const alpha = await setting(tx, principal.orgId, 'forecast.smoothingAlphaPct')
      const horizon = await setting(tx, principal.orgId, 'forecast.horizonDays')
      const leadTime = await setting(tx, principal.orgId, 'procurement.reorderLeadTimeDays')
      const settings = { method, window, alpha, horizon, leadTime }

      const missing = [
        ...(method.configured ? [] : [method.key]),
        ...(window.configured ? [] : [window.key]),
        ...(method.value === 'exponential_smoothing' && !alpha.configured ? [alpha.key] : []),
      ]
      const configured = missing.length === 0
      const base = {
        method: 'Weekly issues from the stock ledger (out movements), forecast by the configured method.',
        demandSource: 'inventory_movements.type = out',
        configured,
        missing,
        settings,
      }
      if (!configured) {
        return { ...base, summary: null, ...pageOf([], page, pageSize) }
      }
      const windowWeeks = window.value as number

      const parts = await rows<{
        id: string
        sku: string
        name: string
        on_hand: number
        reserved: number
        rule_point: number | null
        rule_status: string | null
      }>(
        tx,
        sql`select p.id, p.sku, p.name, p.on_hand, p.reserved, r.reorder_point as rule_point, r.status as rule_status
              from parts p
              left join reorder_rules r on r.part_id = p.id and r.deleted_at is null
             where p.deleted_at is null
             order by p.name, p.sku`,
      )
      const issued = await rows<{ part_id: string; bucket: number; qty: string | number }>(
        tx,
        sql`select m.part_id,
                   floor(extract(epoch from (now() - m.created_at)) / 604800)::int as bucket,
                   sum(m.qty) as qty
              from inventory_movements m
             where m.deleted_at is null and m.type = 'out'
               and m.created_at <= now()
               and m.created_at > now() - make_interval(days => ${windowWeeks * 7})
             group by 1, 2`,
      )
      const byPart = new Map<string, { bucket: number; qty: number }[]>()
      for (const row of issued) {
        const list = byPart.get(row.part_id) ?? []
        list.push({ bucket: num(row.bucket), qty: num(row.qty) })
        byPart.set(row.part_id, list)
      }

      const all = parts.map((part) => {
        const series = weeklySeries(byPart.get(part.id) ?? [], windowWeeks)
        const weekly = forecastWeeklyDemand(series, {
          method: method.value as 'moving_average' | 'exponential_smoothing',
          alphaPct: alpha.value,
        })
        const daily = weekly === null ? null : weekly / 7
        const available = num(part.on_hand) - num(part.reserved)
        const need = daily !== null && horizon.value !== null ? projectedNeed(daily, horizon.value) : null
        return {
          _id: part.id,
          sku: part.sku,
          name: part.name,
          onHand: num(part.on_hand),
          reserved: num(part.reserved),
          available,
          weeklySeries: series,
          issuedInWindow: series.reduce((s, v) => s + v, 0),
          weeklyForecast: round2(weekly),
          dailyForecast: round2(daily),
          daysOfCover: daily === null ? null : daysOfCover(available, daily),
          projectedNeed: need,
          shortfall: need === null ? null : Math.max(0, need - available),
          suggestedReorderPoint:
            daily !== null && leadTime.value !== null ? suggestedReorderPoint(daily, leadTime.value) : null,
          reorderRule: part.rule_point === null ? null : { reorderPoint: num(part.rule_point), status: part.rule_status },
        }
      })

      const filtered = q
        ? all.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
        : all
      /* Soonest to run out first; parts with no recorded demand last. */
      filtered.sort(
        (a, b) =>
          (a.daysOfCover ?? Number.MAX_SAFE_INTEGER) - (b.daysOfCover ?? Number.MAX_SAFE_INTEGER) ||
          a.name.localeCompare(b.name),
      )
      const withDemand = all.filter((p) => p.issuedInWindow > 0)
      return {
        ...base,
        summary: {
          parts: all.length,
          withDemand: withDemand.length,
          shortfalls: horizon.value === null ? null : all.filter((p) => (p.shortfall ?? 0) > 0).length,
          unitsIssuedInWindow: all.reduce((s, p) => s + p.issuedInWindow, 0),
        },
        ...pageOf(filtered, page, pageSize),
      }
    })
  })

  /* ═════════════════════════════════════════ parts association rules */
  app.get('/predictive/parts-associations', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const query = (request.query ?? {}) as Record<string, unknown>
    const sku = typeof query.sku === 'string' && query.sku.trim() ? query.sku.trim() : null

    return withTenant(deps.db, principal, async (tx) => {
      const minSupport = await setting(tx, principal.orgId, 'recommend.minSupportCount')
      const minConfidence = await setting(tx, principal.orgId, 'recommend.minConfidenceBps')
      const baskets = await invoiceBaskets(tx)
      const configured = minSupport.configured && minConfidence.configured
      const base = {
        method: 'Co-occurrence of part SKUs on past invoices (support = invoices carrying both; confidence = support / invoices carrying the first).',
        basketSource: 'invoices not in draft or cancelled; their part lines',
        configured,
        missing: [
          ...(minSupport.configured ? [] : [minSupport.key]),
          ...(minConfidence.configured ? [] : [minConfidence.key]),
        ],
        settings: { minSupport, minConfidence },
        baskets: baskets.length,
      }
      if (!configured) return { ...base, rules: [], byMakeModel: [], byService: [], truncated: false }

      const thresholds = { minSupport: minSupport.value as number, minConfidenceBps: minConfidence.value as number }
      let rules: AssociationRule[] = associationRules(
        baskets.map((b) => b.skus),
        thresholds,
      )
      if (sku) rules = rules.filter((r) => r.antecedent === sku)
      const byMakeModel = segmentItemFrequency(
        baskets.filter((b) => b.makeModel).map((b) => ({ segment: b.makeModel as string, items: b.skus })),
        thresholds,
      )
      const byService = segmentItemFrequency(
        baskets.filter((b) => b.service).map((b) => ({ segment: b.service as string, items: b.skus })),
        thresholds,
      )
      const CAP = 200
      const names = await skuNames(tx, [
        ...rules.slice(0, CAP).flatMap((r) => [r.antecedent, r.consequent]),
        ...byMakeModel.slice(0, CAP).map((s) => s.item),
        ...byService.slice(0, CAP).map((s) => s.item),
      ])
      const nameOf = (s: string) => names.get(s)?.name ?? s
      const segment = (list: SegmentItem[]) =>
        list.slice(0, CAP).map((s) => ({ ...s, itemName: nameOf(s.item) }))
      return {
        ...base,
        truncated: rules.length > CAP || byMakeModel.length > CAP || byService.length > CAP,
        totals: { rules: rules.length, byMakeModel: byMakeModel.length, byService: byService.length },
        rules: rules.slice(0, CAP).map((r) => ({
          ...r,
          antecedentName: nameOf(r.antecedent),
          consequentName: nameOf(r.consequent),
        })),
        byMakeModel: segment(byMakeModel),
        byService: segment(byService),
      }
    })
  })

  /* ═════════════════════════════ parts suggested for one job card */
  app.get('/predictive/parts-recommendations/:jobId', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    requirePermission(principal, 'jobcards', 'v')
    const { jobId } = request.params as { jobId: string }

    return withTenant(deps.db, principal, async (tx) => {
      const job = await findJob(tx, jobId)
      const minSupport = await setting(tx, principal.orgId, 'recommend.minSupportCount')
      const minConfidence = await setting(tx, principal.orgId, 'recommend.minConfidenceBps')
      const onJob = (
        await rows<{ part_sku: string }>(
          tx,
          sql`select distinct l.part_sku from estimate_lines l
                join estimates e on e.id = l.estimate_id and e.deleted_at is null
               where l.deleted_at is null and l.kind = 'part' and l.part_sku is not null
                 and e.job_card_id = ${job.id}
              union
              select distinct l.part_sku from invoice_lines l
                join invoices i on i.id = l.invoice_id and i.deleted_at is null
               where l.deleted_at is null and l.kind = 'part' and l.part_sku is not null
                 and i.job_card_id = ${job.id}`,
        )
      ).map((r) => r.part_sku)
      const configured = minSupport.configured && minConfidence.configured
      const jobOut = {
        _id: job.id,
        code: job.code,
        vehicleLabel: job.vehicle_label,
        makeModel: job.make_model,
        service: job.service,
        partsOnJob: onJob,
      }
      const base = {
        method: 'Parts that co-occur on past invoices with the parts already on this job, and parts invoiced for the same make/model or service.',
        configured,
        missing: [
          ...(minSupport.configured ? [] : [minSupport.key]),
          ...(minConfidence.configured ? [] : [minConfidence.key]),
        ],
        settings: { minSupport, minConfidence },
        job: jobOut,
      }
      if (!configured) return { ...base, baskets: 0, suggestions: [] }

      /* The job's own invoices are history about *this* job, not evidence
       * for it; leave them out so a suggestion never cites itself. */
      const baskets = await invoiceBaskets(tx)
      const ownInvoices = new Set(
        (
          await rows<{ id: string }>(tx, sql`select id from invoices where deleted_at is null and job_card_id = ${job.id}`)
        ).map((r) => r.id),
      )
      const history = baskets.filter((b) => !ownInvoices.has(b.invoiceId))
      const thresholds = { minSupport: minSupport.value as number, minConfidenceBps: minConfidence.value as number }
      const present = new Set(onJob)

      type Reason =
        | { kind: 'co_occurrence'; with: string; support: number; confidenceBps: number; baseCount: number }
        | { kind: 'make_model'; segment: string; support: number; confidenceBps: number; baseCount: number }
        | { kind: 'service'; segment: string; support: number; confidenceBps: number; baseCount: number }
      const suggestions = new Map<string, Reason[]>()
      const add = (item: string, reason: Reason) => {
        if (present.has(item)) return
        const list = suggestions.get(item) ?? []
        list.push(reason)
        suggestions.set(item, list)
      }
      for (const rule of associationRules(history.map((b) => b.skus), thresholds)) {
        if (!present.has(rule.antecedent)) continue
        add(rule.consequent, {
          kind: 'co_occurrence',
          with: rule.antecedent,
          support: rule.support,
          confidenceBps: rule.confidenceBps,
          baseCount: rule.antecedentCount,
        })
      }
      if (job.make_model) {
        for (const s of segmentItemFrequency(
          history.filter((b) => b.makeModel === job.make_model).map((b) => ({ segment: job.make_model as string, items: b.skus })),
          thresholds,
        )) {
          add(s.item, { kind: 'make_model', segment: s.segment, support: s.support, confidenceBps: s.confidenceBps, baseCount: s.segmentBaskets })
        }
      }
      for (const s of segmentItemFrequency(
        history.filter((b) => b.service === job.service).map((b) => ({ segment: job.service, items: b.skus })),
        thresholds,
      )) {
        add(s.item, { kind: 'service', segment: s.segment, support: s.support, confidenceBps: s.confidenceBps, baseCount: s.segmentBaskets })
      }

      const names = await skuNames(tx, [...suggestions.keys(), ...onJob])
      const list = [...suggestions.entries()]
        .map(([item, reasons]) => ({
          sku: item,
          name: names.get(item)?.name ?? item,
          partId: names.get(item)?.partId ?? null,
          available: names.get(item)?.available ?? null,
          topSupport: Math.max(...reasons.map((r) => r.support)),
          reasons,
        }))
        .sort((a, b) => b.topSupport - a.topSupport || b.reasons.length - a.reasons.length || a.sku.localeCompare(b.sku))
      return {
        ...base,
        job: { ...jobOut, partsOnJob: onJob.map((s) => ({ sku: s, name: names.get(s)?.name ?? s })) },
        baskets: history.length,
        suggestions: list.slice(0, 50),
      }
    })
  })

  /* ═════════════════════════════════════════════ predictive maintenance
   * A vehicle's recorded service dates are the days a job card (not
   * cancelled) was opened for it, plus the `last_service_at` its record
   * carries. No odometer reading is recorded per service, so nothing here
   * is projected from mileage. */
  app.get('/predictive/maintenance', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'vehicles', 'v')
    const { page, pageSize, q } = paging(request)

    return withTenant(deps.db, principal, async (tx) => {
      const minIntervals = await setting(tx, principal.orgId, 'maintenance.minRecordedIntervals')
      const dueSoon = await setting(tx, principal.orgId, 'maintenance.dueSoonDays')
      const interval = await setting(tx, principal.orgId, 'portal.serviceIntervalDays')
      const today = todayUtc()

      const vehicles = await rows<{
        id: string
        plate: string
        make_model: string
        last_service: string | null
        visits: string[] | null
        next_booking: string | null
      }>(
        tx,
        sql`select v.id, v.plate, v.make_model,
                   to_char(v.last_service_at at time zone 'UTC', 'YYYY-MM-DD') as last_service,
                   (select array_agg(distinct to_char(j.created_at at time zone 'UTC', 'YYYY-MM-DD'))
                      from job_cards j
                     where j.vehicle_id = v.id and j.deleted_at is null and j.status <> 'cancelled') as visits,
                   (select to_char(min(a.scheduled_date), 'YYYY-MM-DD')
                      from appointments a
                     where a.vehicle_id = v.id and a.deleted_at is null
                       and a.status in ('awaiting','confirmed')
                       and a.scheduled_date >= ${today}::date) as next_booking
              from vehicles v
             where v.deleted_at is null
             order by v.plate`,
      )

      const all = vehicles.map((v) => {
        const dates = [...(v.visits ?? []), ...(v.last_service ? [v.last_service] : [])]
        const projection = projectNextService({
          serviceDates: dates,
          minIntervals: minIntervals.value,
          configuredIntervalDays: interval.value,
        })
        const daysLeft = projection.method ? daysUntil(projection.dueOn, today) : null
        const status =
          daysLeft === null
            ? 'no_projection'
            : daysLeft < 0
              ? 'overdue'
              : dueSoon.value !== null && daysLeft <= dueSoon.value
                ? 'due_soon'
                : 'scheduled'
        return {
          _id: v.id,
          plate: v.plate,
          makeModel: v.make_model,
          recordedServices: [...new Set(dates)].length,
          recordedIntervals: projection.recordedIntervals,
          lastServiceOn: projection.lastServiceOn,
          method: projection.method,
          reason: projection.method ? null : projection.reason,
          intervalDays: projection.method ? projection.intervalDays : null,
          dueOn: projection.method ? projection.dueOn : null,
          daysUntilDue: daysLeft,
          status,
          nextBooking: v.next_booking,
        }
      })
      const filtered = q
        ? all.filter((v) => v.plate.toLowerCase().includes(q) || v.makeModel.toLowerCase().includes(q))
        : all
      filtered.sort(
        (a, b) =>
          (a.daysUntilDue ?? Number.MAX_SAFE_INTEGER) - (b.daysUntilDue ?? Number.MAX_SAFE_INTEGER) ||
          a.plate.localeCompare(b.plate),
      )
      return {
        method: 'Last recorded service plus the vehicle’s own average recorded interval (when it has enough recorded intervals), otherwise plus the configured service interval.',
        serviceSource: 'job cards opened for the vehicle (not cancelled) and the vehicle’s recorded last service date',
        mileageTracked: false,
        settings: { minIntervals, dueSoon, interval },
        today,
        summary: {
          vehicles: all.length,
          projected: all.filter((v) => v.method !== null).length,
          ownAverage: all.filter((v) => v.method === 'own_average').length,
          configuredInterval: all.filter((v) => v.method === 'configured_interval').length,
          overdue: all.filter((v) => v.status === 'overdue').length,
          dueSoon: dueSoon.configured ? all.filter((v) => v.status === 'due_soon').length : null,
          booked: all.filter((v) => v.nextBooking !== null).length,
        },
        ...pageOf(filtered, page, pageSize),
      }
    })
  })

  /* ═════════════════════════════════════════════ predictive diagnostics */
  app.get('/predictive/diagnostics', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const dtc = await rows<{
        dtc_code: string
        description: string | null
        severity: string | null
        readings: string | number
        devices: string | number
        last_read: Date | string
      }>(
        tx,
        sql`select r.dtc_code,
                   (array_agg(r.description order by r.read_at desc))[1] as description,
                   (array_agg(r.severity order by r.read_at desc))[1] as severity,
                   count(*) as readings, count(distinct r.device_id) as devices, max(r.read_at) as last_read
              from obd_dtc_readings r
             where r.deleted_at is null and r.mock = false
             group by r.dtc_code
             order by count(*) desc, r.dtc_code
             limit 200`,
      )
      const [mock] = await rows<{ n: string | number }>(
        tx,
        sql`select count(*) as n from obd_dtc_readings where deleted_at is null and mock = true`,
      )
      const inspected = await rows<{ make_model: string; jobs: string | number }>(
        tx,
        sql`select v.make_model, count(distinct f.job_card_id) as jobs
              from inspection_findings f
              join job_cards j on j.id = f.job_card_id and j.deleted_at is null
              join vehicles v on v.id = j.vehicle_id and v.deleted_at is null
             where f.deleted_at is null
             group by v.make_model`,
      )
      const jobsByMake = new Map(inspected.map((r) => [r.make_model, num(r.jobs)]))
      const findings = await rows<{
        make_model: string
        category: string
        item: string
        occurrences: string | number
        jobs: string | number
        vehicles: string | number
        worst: string
        last_at: Date | string
      }>(
        tx,
        sql`select v.make_model, f.category, f.item, count(*) as occurrences,
                   count(distinct f.job_card_id) as jobs, count(distinct j.vehicle_id) as vehicles,
                   (array_agg(f.severity order by case f.severity when 'unsafe' then 4 when 'urgent' then 3
                                                  when 'attention' then 2 when 'monitor' then 1 else 0 end desc))[1] as worst,
                   max(f.created_at) as last_at
              from inspection_findings f
              join job_cards j on j.id = f.job_card_id and j.deleted_at is null
              join vehicles v on v.id = j.vehicle_id and v.deleted_at is null
             where f.deleted_at is null and f.severity <> 'ok'
             group by v.make_model, f.category, f.item
             order by count(distinct f.job_card_id) desc, v.make_model, f.category, f.item
             limit 300`,
      )
      return {
        method: 'Frequency counts of recorded trouble codes and non-ok inspection findings. No likelihood or failure window is predicted.',
        dtcSource: 'obd_dtc_readings, excluding readings from the mock bridge',
        dtcAttribution: 'device',
        mockReadingsExcluded: num(mock?.n),
        dtc: dtc.map((d) => ({
          code: d.dtc_code,
          description: d.description,
          severity: d.severity,
          readings: num(d.readings),
          devices: num(d.devices),
          lastReadAt: iso(d.last_read),
        })),
        findings: findings.map((f) => {
          const inspectedJobs = jobsByMake.get(f.make_model) ?? 0
          return {
            makeModel: f.make_model,
            category: f.category,
            item: f.item,
            occurrences: num(f.occurrences),
            jobs: num(f.jobs),
            vehicles: num(f.vehicles),
            inspectedJobs,
            shareBps: shareBps(num(f.jobs), inspectedJobs),
            worstSeverity: f.worst,
            lastRecordedAt: iso(f.last_at),
          }
        }),
        summary: {
          distinctCodes: dtc.length,
          readings: dtc.reduce((s, d) => s + num(d.readings), 0),
          makeModelsInspected: jobsByMake.size,
          recurringFindings: findings.filter((f) => num(f.jobs) > 1).length,
        },
      }
    })
  })

  /* ═════════════════════════════════════════════════ smart assignment */
  const requireAssigner = (principal: Principal) => {
    requireStaff(principal)
    /* A technician's own scope sees only their own jobs, so every other
     * technician's workload would read as zero — a ranking built on that is
     * wrong, not merely narrower. */
    if (principal.scope === 'own') throw forbidden('This view is for staff who assign work.')
    requirePermission(principal, 'jobcards', 'v')
  }

  const workloads = (tx: Tx, service: string | null) =>
    rows<{
      id: string
      name: string
      specialty: string | null
      open_jobs: string | number
      same_service_completed: string | number
      appointments_today: string | number
    }>(
      tx,
      sql`select t.id, t.name, t.specialty,
                 (select count(*) from job_cards j where j.deleted_at is null and j.assigned_tech_id = t.id
                     and j.status in ${JOB_OPEN}) as open_jobs,
                 (select count(*) from job_cards j where j.deleted_at is null and j.assigned_tech_id = t.id
                     and j.status in ${JOB_DONE} and j.service = ${service}) as same_service_completed,
                 (select count(*) from appointments a where a.deleted_at is null and a.technician_id = t.id
                     and a.scheduled_date = ${todayUtc()}::date and a.status not in ('cancelled','no-show')) as appointments_today
            from technicians t
           where t.deleted_at is null
           order by t.name`,
    )

  app.get('/predictive/assignment', async (request) => {
    const principal = principalOf(request)
    requireAssigner(principal)
    const techniciansIncluded = hasPermission(principal, 'technicians', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const [totals] = await rows<{ open: string | number; unassigned: string | number }>(
        tx,
        sql`select count(*) as open, count(*) filter (where assigned_tech_id is null) as unassigned
              from job_cards where deleted_at is null and status in ${JOB_OPEN}`,
      )
      const jobs = await rows<{
        id: string
        code: string
        customer_name: string
        vehicle_label: string
        service: string
        status: string
        stage: string
        priority: string
        assigned_tech_id: string | null
        tech_name: string | null
        version: number
        created_at: Date | string
      }>(
        tx,
        sql`select j.id, j.code, j.customer_name, j.vehicle_label, j.service, j.status, j.stage, j.priority,
                   j.assigned_tech_id, t.name as tech_name, j.version, j.created_at
              from job_cards j
              left join technicians t on t.id = j.assigned_tech_id
             where j.deleted_at is null and j.status in ${JOB_OPEN}
             order by (j.assigned_tech_id is null) desc,
                      case j.priority when 'urgent' then 0 when 'high' then 1 when 'medium' then 2 else 3 end,
                      j.created_at asc
             limit 200`,
      )
      const technicians = techniciansIncluded ? await workloads(tx, null) : []
      return {
        techniciansIncluded,
        totals: { open: num(totals?.open), unassigned: num(totals?.unassigned) },
        truncated: num(totals?.open) > jobs.length,
        jobs: jobs.map((j) => ({
          _id: j.id,
          code: j.code,
          customerName: j.customer_name,
          vehicleLabel: j.vehicle_label,
          service: j.service,
          status: j.status,
          stage: j.stage,
          priority: j.priority,
          assignedTechId: j.assigned_tech_id,
          assignedTechName: techniciansIncluded ? j.tech_name : null,
          version: num(j.version),
          openedAt: iso(j.created_at),
        })),
        technicians: technicians.map((t) => ({
          _id: t.id,
          name: t.name,
          specialty: t.specialty,
          openJobs: num(t.open_jobs),
          appointmentsToday: num(t.appointments_today),
        })),
      }
    })
  })

  app.get('/predictive/assignment/:jobId', async (request) => {
    const principal = principalOf(request)
    requireAssigner(principal)
    requirePermission(principal, 'technicians', 'v')
    const { jobId } = request.params as { jobId: string }

    return withTenant(deps.db, principal, async (tx) => {
      const job = await findJob(tx, jobId)
      const specialties = await setting(tx, principal.orgId, 'assignment.serviceSpecialties')
      const mapping = specialties.value as Partial<Record<string, string[]>> | null
      const qualifying = mapping ? (mapping[job.service] ?? null) : null
      const candidates = (await workloads(tx, job.service)).map((t) => ({
        id: t.id,
        name: t.name,
        specialty: t.specialty,
        openJobs: num(t.open_jobs),
        sameServiceCompleted: num(t.same_service_completed),
        appointmentsToday: num(t.appointments_today),
      }))
      const today = new Map(candidates.map((c) => [c.id, c.appointmentsToday]))
      const ranked = rankTechnicians(candidates, { qualifyingSpecialties: qualifying })
      return {
        method: 'Ranked by: specialty qualifies for the service (when configured), then fewest open jobs, then most completed jobs of the same service, then name.',
        settings: { specialties },
        skillMatchUsed: qualifying !== null,
        qualifyingSpecialties: qualifying,
        mayAssign: hasPermission(principal, 'jobcards', 'e'),
        job: {
          _id: job.id,
          code: job.code,
          customerName: job.customer_name,
          vehicleLabel: job.vehicle_label,
          service: job.service,
          status: job.status,
          priority: job.priority,
          assignedTechId: job.assigned_tech_id,
          version: num(job.version),
        },
        candidates: ranked.map((c) => ({ ...c, appointmentsToday: today.get(c.id) ?? 0, current: c.id === job.assigned_tech_id })),
      }
    })
  })

  /* ═══════════════════════════════════════════════════════ AI scheduling
   * Free bay windows for a date and a job length, from the recorded
   * appointments, earliest-fit, within the configured working day. */
  app.get('/predictive/scheduling', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'appointments', 'v')
    const techniciansIncluded = hasPermission(principal, 'technicians', 'v') && principal.scope !== 'own'
    const query = (request.query ?? {}) as Record<string, unknown>
    const date = typeof query.date === 'string' && query.date ? query.date : todayUtc()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
      throw badRequest('"date" must be a YYYY-MM-DD date.', 'date')
    }
    const duration = Number(query.durationMins)
    if (!Number.isInteger(duration) || duration < 5 || duration > 24 * 60) {
      throw badRequest('"durationMins" must be a whole number of minutes between 5 and 1440.', 'durationMins')
    }
    const serviceParsed = query.service === undefined || query.service === '' ? null : jobService.safeParse(query.service)
    if (serviceParsed && !serviceParsed.success) throw badRequest('"service" is not a known job service.', 'service')
    const service = serviceParsed ? serviceParsed.data : null

    return withTenant(deps.db, principal, async (tx) => {
      const bays = await setting(tx, principal.orgId, 'scheduling.bays')
      const start = await setting(tx, principal.orgId, 'scheduling.workdayStartMinute')
      const end = await setting(tx, principal.orgId, 'scheduling.workdayEndMinute')
      const specialties = await setting(tx, principal.orgId, 'assignment.serviceSpecialties')
      const missing = [bays, start, end].filter((s) => !s.configured).map((s) => s.key)
      const invertedHours = start.value !== null && end.value !== null && start.value >= end.value
      const configured = missing.length === 0 && !invertedHours

      const booked = await rows<{
        bay: string
        start_minute: number
        duration_mins: number
        technician_id: string | null
      }>(
        tx,
        sql`select bay, start_minute, duration_mins, technician_id from appointments
             where deleted_at is null and scheduled_date = ${date}::date
               and status not in ('cancelled','no-show')`,
      )
      const slots: BaySlot[] = booked.map((b) => ({
        bay: b.bay,
        scheduledDate: date,
        startMinute: num(b.start_minute),
        durationMins: num(b.duration_mins),
      }))
      const base = {
        method: 'Earliest-fit gaps in each configured bay between recorded appointments, within the working day; the same overlap rule the booking route enforces.',
        settings: { bays, start, end, specialties },
        configured,
        missing,
        invertedHours,
        techniciansIncluded,
        date,
        durationMins: duration,
        service,
        appointmentsOnDate: booked.length,
      }
      if (!configured) return { ...base, utilisationBps: null, suggestions: [] }

      const bayList = bays.value as string[]
      const free = freeBaySlots({
        bays: bayList,
        scheduledDate: date,
        startMinute: start.value as number,
        endMinute: end.value as number,
        durationMins: duration,
        booked: slots,
      })
      const capacity = bayList.length * ((end.value as number) - (start.value as number))
      const bookedMinutes = bookedMinutesWithin({
        bays: bayList,
        scheduledDate: date,
        startMinute: start.value as number,
        endMinute: end.value as number,
        booked: slots,
      })

      const mapping = specialties.value as Partial<Record<string, string[]>> | null
      const qualifying = service && mapping ? (mapping[service] ?? null) : null
      const techs = techniciansIncluded ? await workloads(tx, service) : []
      const suggestions = free.slice(0, 50).map((slot) => {
        const window = { startMinute: slot.startMinute, endMinute: slot.startMinute + duration }
        const busyTechs = new Set(
          booked
            .filter(
              (b) =>
                b.technician_id !== null &&
                num(b.start_minute) < window.endMinute &&
                window.startMinute < num(b.start_minute) + num(b.duration_mins),
            )
            .map((b) => b.technician_id as string),
        )
        const ranked = rankTechnicians(
          techs
            .filter((t) => !busyTechs.has(t.id))
            .map((t) => ({
              id: t.id,
              name: t.name,
              specialty: t.specialty,
              openJobs: num(t.open_jobs),
              sameServiceCompleted: num(t.same_service_completed),
            })),
          { qualifyingSpecialties: qualifying },
        )
        return {
          bay: slot.bay,
          startMinute: slot.startMinute,
          endMinute: slot.startMinute + duration,
          gapEndMinute: slot.gapEndMinute,
          freeTechnicians: techniciansIncluded ? ranked.slice(0, 3) : null,
          freeTechnicianCount: techniciansIncluded ? ranked.length : null,
        }
      })
      return {
        ...base,
        skillMatchUsed: qualifying !== null,
        bookedMinutes,
        capacityMinutes: capacity,
        utilisationBps: shareBps(bookedMinutes, capacity),
        totalSuggestions: free.length,
        suggestions,
      }
    })
  })

  /* ═════════════════════════════════════════════════ pricing & margins */
  app.get('/predictive/pricing', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const costVisible = !fieldHidden('Part cost / margin', principal.role)
    const { page, pageSize, q } = paging(request)
    const query = (request.query ?? {}) as Record<string, unknown>
    const position = typeof query.position === 'string' ? query.position : ''
    if (position && !['below', 'within', 'above'].includes(position)) {
      throw badRequest('"position" must be below, within or above.', 'position')
    }

    return withTenant(deps.db, principal, async (tx) => {
      const min = await setting(tx, principal.orgId, 'pricing.targetMarginMinBps')
      const max = await setting(tx, principal.orgId, 'pricing.targetMarginMaxBps')
      const invertedBand = min.value !== null && max.value !== null && min.value > max.value
      const bandConfigured = min.configured && max.configured && !invertedBand

      const parts = await rows<{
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
      }>(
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
      const all = parts.map((p) => {
        const price = num(p.price_halalas)
        const cost = costVisible && p.cost_halalas !== null ? num(p.cost_halalas) : null
        const suggestion =
          bandConfigured && cost !== null
            ? marginSuggestion({ priceHalalas: price, costHalalas: cost, minBps: min.value as number, maxBps: max.value as number })
            : null
        return {
          _id: p.id,
          sku: p.sku,
          name: p.name,
          version: num(p.version),
          priceHalalas: price,
          costHalalas: cost,
          marginBps: cost === null ? null : marginBps(price, cost),
          invoiced: {
            lines: num(p.lines),
            qty: p.qty === null ? 0 : Math.round(num(p.qty) * 100) / 100,
            minUnitPriceHalalas: p.min_price === null ? null : num(p.min_price),
            maxUnitPriceHalalas: p.max_price === null ? null : num(p.max_price),
            lastUnitPriceHalalas: p.last_price === null ? null : num(p.last_price),
            lastInvoicedAt: iso(p.last_at),
          },
          position: suggestion?.position ?? null,
          suggestedPriceHalalas: suggestion?.suggestedPriceHalalas ?? null,
        }
      })
      let filtered = q ? all.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) : all
      if (position) filtered = filtered.filter((p) => p.position === position)
      return {
        method: 'Gross margin on the sell price, (price − cost) / price, against the configured target band. Suggestions are never applied automatically.',
        costVisible,
        bandConfigured,
        invertedBand,
        settings: { min, max },
        summary: {
          parts: all.length,
          costRecorded: costVisible ? all.filter((p) => p.costHalalas !== null).length : null,
          invoicedParts: all.filter((p) => p.invoiced.lines > 0).length,
          below: bandConfigured && costVisible ? all.filter((p) => p.position === 'below').length : null,
          within: bandConfigured && costVisible ? all.filter((p) => p.position === 'within').length : null,
          above: bandConfigured && costVisible ? all.filter((p) => p.position === 'above').length : null,
        },
        mayChangePrice: hasPermission(principal, 'inventory', 'e'),
        ...pageOf(filtered, page, pageSize),
      }
    })
  })

  app.get('/predictive/pricing/:partId/history', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'inventory', 'v')
    const invoicesVisible = hasPermission(principal, 'invoices', 'v')
    const { partId } = request.params as { partId: string }
    if (!ULID_OR_CODE.test(partId)) throw notFound('Part')

    return withTenant(deps.db, principal, async (tx) => {
      const [part] = await rows<{ id: string; sku: string; name: string; price_halalas: string | number }>(
        tx,
        sql`select id, sku, name, price_halalas from parts where deleted_at is null and id = ${partId} limit 1`,
      )
      if (!part) throw notFound('Part')
      const lines = await rows<{
        code: string
        status: string
        at: Date | string
        qty: number
        unit_price_halalas: string | number
        total: string | number
      }>(
        tx,
        sql`select i.code, i.status, coalesce(i.issued_at, i.created_at) as at, l.qty, l.unit_price_halalas,
                   count(*) over () as total
              from invoice_lines l
              join invoices i on i.id = l.invoice_id and i.deleted_at is null
                             and i.status not in ('draft','cancelled')
             where l.deleted_at is null and l.kind = 'part' and l.part_sku = ${part.sku}
             order by coalesce(i.issued_at, i.created_at) desc, l.id desc
             limit 200`,
      )
      return {
        part: { _id: part.id, sku: part.sku, name: part.name, priceHalalas: num(part.price_halalas) },
        invoicesVisible,
        total: num(lines[0]?.total),
        history: lines.map((l) => ({
          invoiceCode: invoicesVisible ? l.code : null,
          status: l.status,
          at: iso(l.at),
          qty: num(l.qty),
          unitPriceHalalas: num(l.unit_price_halalas),
        })),
      }
    })
  })
}
