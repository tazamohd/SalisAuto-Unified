/** Fuel log (MM-04) — the fills a workshop records, the CSV it records them
 *  from, and the reconciliation that reads them back.
 *
 *  Three endpoints, and the order they make sense in:
 *
 *  - `POST /fuel-logs/import` — the **first** way in, because a garage's fuel
 *    history already exists as a spreadsheet (the pump's own app, a fuel-card
 *    provider's report, a bookkeeper's sheet). The body is `{ csv }`, parsed by
 *    the contract's RFC 4180 reader, and every row is checked against the same
 *    schema a single create uses — so an import can never accept a row a
 *    single create would refuse.
 *  - `POST /fuel-logs` — one fill, typed in.
 *  - `GET /fuel-logs/reconciliation` — what does not add up.
 *
 *  **The plate is the vehicle.** A receipt carries a plate, not a ULID, so the
 *  importer resolves it — under the caller's own RLS, so a plate belonging to
 *  another tenant resolves to nothing rather than to someone else's car. The
 *  resolution is a lookup on the *normalised* plate (no spaces, upper case),
 *  the way the OBD bridge joins a device to a vehicle, because Saudi plates
 *  are written `RUH 4821` on paper and `RUH4821` in a spreadsheet.
 *
 *  **A failed import writes nothing.** The whole file is judged first; if any
 *  row has any problem the request is refused (422) and not one row is
 *  written. A partial import of a fuel history is worse than no import: the
 *  garage would reconcile against a file that is missing receipts.
 *
 *  **Reconciliation flags, it does not refuse.** The two rules — an odometer
 *  that went backwards, and more litres than the tank holds — are computed on
 *  read (`reconcileFuelLog` in `@salis/contract`), never at import. A
 *  receipt that contradicts the previous one is exactly the receipt a garage
 *  needs to have recorded, and refusing it would hide it. The same two rules
 *  are *not* a CHECK on the table, for the same reason.
 *
 *  **What is not measured, and is named rather than zeroed.** A vehicle whose
 *  tank size was never recorded cannot be judged on litres at all, so the
 *  reconciliation reports `tankSizeRecorded: false` for it and counts those
 *  vehicles separately. It is not reported as passing. There is no
 *  consumption figure either (litres per 100 km), because that needs a full
 *  tank at both ends and nothing here records when a tank was last full.
 *
 *  **Who.** Reads need `vehicles:v`. Writing a fill needs `vehicles:c` — the
 *  grant that authorises creating one record — and an *import* also needs
 *  `admin:c`, because writing a thousand receipts in one request is an
 *  administrative act, not a bigger version of the front-desk one. That is the
 *  same rule the generic importer uses (`routes/data-import.ts`), and it moves
 *  no cell of the RBAC matrix.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import {
  CsvParseError,
  FUEL_LOG_IMPORT_SPEC,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  checkImportHeaders,
  fuelLogCreate,
  fuelTotalHalalas,
  fromLitresMilli,
  importRequest,
  parseCsv,
  reconcileFuelLog,
  toLitresMilli,
  validateImportRow,
  type FuelLogIssue,
  type ImportRowError,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import { fuelLogs, vehicles } from '../db/schema'
import { withTenant, type Tx } from '../db/tenant'
import { ApiError, badRequest, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import type { RouteDeps } from './collections'

/** The rows one reconciliation view returns. A bound, not a permission: the
 *  view is a report over the caller's own scope, and a tenant with more fuel
 *  history than this gets the worst first. */
export const RECONCILIATION_ROW_LIMIT = 200

/** How a plate is written on a receipt and how it is stored. Saudi plates are
 *  `RUH 4821` on paper and `RUH4821` in a spreadsheet, and the two are the
 *  same car. */
function normalisePlate(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase()
}

interface ResolvedVehicle {
  id: string
  label: string
  tankCapacityMilli: number | null
}

/** The vehicle a plate names, under the caller's RLS.
 *
 *  A plate that matches nothing is `null` — not an error, because the caller's
 *  scope may simply not reach that car, and saying "not found" would confirm
 *  the plate exists elsewhere. The importer reports it as a row error. */
async function resolveVehicle(tx: Tx, plate: string): Promise<ResolvedVehicle | null> {
  const wanted = normalisePlate(plate)
  if (wanted === '') return null
  const rows = await tx
    .select({
      id: vehicles.id,
      plate: vehicles.plate,
      makeModel: vehicles.makeModel,
      tankCapacity: vehicles.tankCapacityLitres,
    })
    .from(vehicles)
    .where(isNull(vehicles.deletedAt))
  /* The comparison is done here rather than in SQL because the stored plate
   * keeps its spacing (`RUH 4821`) and the file's may not. The row set is one
   * tenant's vehicles, so this is a scan of a small table, not a cross-tenant
   * one — RLS has already narrowed it. */
  const match = rows.find((row) => normalisePlate(row.plate) === wanted)
  if (!match) return null
  return {
    id: match.id,
    label: match.makeModel,
    tankCapacityMilli: match.tankCapacity == null ? null : toLitresMilli(match.tankCapacity),
  }
}

interface JudgedRow {
  line: number
  plate: string
  filledAt: string
  litres: number
  priceHalalasPerLitre: number
  odometerKm: number | null
  driverName: string | null
  station: string
  notes: string | null
}

interface Judged {
  valid: JudgedRow[]
  errors: ImportRowError[]
}

/** The whole file, judged.
 *
 *  Every row is checked for shape first (numbers, a date, a station), then for
 *  the two things only the database can answer: does the plate name a vehicle
 *  this caller can see, and is the row a duplicate of a row already in the
 *  file. A row that fails either is reported against its line, and the file is
 *  refused as a whole. */
async function judge(tx: Tx, csv: string): Promise<Judged> {
  let doc
  try {
    doc = parseCsv(csv, { maxRows: IMPORT_MAX_ROWS, maxChars: IMPORT_MAX_CHARS })
  } catch (error) {
    if (error instanceof CsvParseError) throw badRequest(error.message, 'csv')
    throw error
  }

  const headerProblems = checkImportHeaders(FUEL_LOG_IMPORT_SPEC, doc.headers)
  if (headerProblems.length > 0) {
    throw badRequest(
      `${headerProblems.join('; ')}. Accepted columns: ${FUEL_LOG_IMPORT_SPEC.columns.map((c) => c.name).join(', ')}.`,
      'csv',
    )
  }

  const errors: ImportRowError[] = []
  const valid: JudgedRow[] = []

  doc.rows.forEach((cells, index) => {
    const line = doc.lines[index] ?? index + 2
    const judged = validateImportRow(FUEL_LOG_IMPORT_SPEC, doc.headers, cells, line)
    if (!judged.input) {
      errors.push(...judged.errors)
      return
    }
    const row = judged.input as unknown as {
      plate: string
      filledAt: string
      litres: number
      priceHalalasPerLitre: number
      odometerKm?: number
      driverName?: string
      station: string
      notes?: string
    }
    valid.push({
      line,
      plate: row.plate,
      filledAt: row.filledAt,
      litres: row.litres,
      priceHalalasPerLitre: row.priceHalalasPerLitre,
      odometerKm: row.odometerKm ?? null,
      driverName: row.driverName ?? null,
      station: row.station,
      notes: row.notes ?? null,
    })
  })

  /* The plate must name a car this caller can see. A plate that names nothing
   * is reported against its line — the file is refused as a whole rather than
   * half-imported. */
  const plates = [...new Set(valid.map((row) => normalisePlate(row.plate)))]
  const resolved = new Map<string, ResolvedVehicle | null>()
  if (plates.length > 0) {
    const all = await tx
      .select({
        id: vehicles.id,
        plate: vehicles.plate,
        makeModel: vehicles.makeModel,
        tankCapacity: vehicles.tankCapacityLitres,
      })
      .from(vehicles)
      .where(isNull(vehicles.deletedAt))
    for (const row of all) {
      const key = normalisePlate(row.plate)
      if (!plates.includes(key)) continue
      resolved.set(key, {
        id: row.id,
        label: row.makeModel,
        tankCapacityMilli: row.tankCapacity == null ? null : toLitresMilli(row.tankCapacity),
      })
    }
    for (const plate of plates) if (!resolved.has(plate)) resolved.set(plate, null)
  }

  const accepted: JudgedRow[] = []
  for (const row of valid) {
    const vehicle = resolved.get(normalisePlate(row.plate))
    if (!vehicle) {
      errors.push({ line: row.line, column: 'plate', message: `no vehicle in your scope carries the plate "${row.plate}"` })
      continue
    }
    accepted.push(row)
  }

  /* A fill that is already recorded is a fill that would be recorded twice.
   *  Re-importing the same file is the ordinary way that happens - the person
   *  who runs the import twice, or two people running it at once - and a
   *  duplicated receipt inflates the spend and puts a second fill between the
   *  first and the next one, which the reconciliation then reads as a
   *  backwards odometer. There is no receipt number to key on, so the match is
   *  the whole fill: the same car, the same instant, the same litres, the
   *  same price and the same odometer. A second fill at the same instant with
   *  a *different* number is two facts and is allowed. */
  const vehicleIds = [...new Set(accepted.map((row) => resolved.get(normalisePlate(row.plate))!.id))]
  const recorded = new Set<string>()
  if (vehicleIds.length > 0) {
    const existing = await tx
      .select({
        vehicleId: fuelLogs.vehicleId,
        litres: fuelLogs.litres,
        priceHalalasPerLitre: fuelLogs.priceHalalasPerLitre,
        odometerKm: fuelLogs.odometerKm,
        filledAt: fuelLogs.filledAt,
      })
      .from(fuelLogs)
      .where(and(inArray(fuelLogs.vehicleId, vehicleIds), isNull(fuelLogs.deletedAt)))
    for (const row of existing) {
      recorded.add(
        [
          row.vehicleId,
          new Date(row.filledAt).getTime(),
          toLitresMilli(row.litres),
          row.priceHalalasPerLitre,
          row.odometerKm ?? '',
        ].join('|'),
      )
    }
  }
  const fresh: JudgedRow[] = []
  for (const row of accepted) {
    const vehicle = resolved.get(normalisePlate(row.plate))!
    const key = [
      vehicle.id,
      new Date(row.filledAt).getTime(),
      toLitresMilli(row.litres),
      row.priceHalalasPerLitre,
      row.odometerKm ?? '',
    ].join('|')
    if (recorded.has(key)) {
      errors.push({ line: row.line, column: 'filledAt', message: 'this fill is already recorded' })
      continue
    }
    fresh.push(row)
  }

  /* Two fills on one plate at the same instant with the same litres are the
   * same receipt written twice. Two fills at the same instant with *different*
   * litres are two facts (a car refuelled twice), and are allowed — a file that
   * repeats itself with a changed number is a file worth importing. */
  const seen = new Set<string>()
  const deduped: JudgedRow[] = []
  for (const row of fresh) {
    const key = [
      normalisePlate(row.plate),
      row.filledAt,
      row.litres,
      row.priceHalalasPerLitre,
      row.odometerKm ?? '',
    ].join('|')
    if (seen.has(key)) {
      errors.push({ line: row.line, column: 'filledAt', message: 'this fill is already in the file' })
      continue
    }
    seen.add(key)
    deduped.push(row)
  }

  errors.sort((a, b) => a.line - b.line)
  return { valid: deduped, errors }
}

export function registerFuelLogRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* ── the import ─────────────────────────────────────────────────────────── */
  /* JSON-escaping can roughly double a CSV's length, so the body ceiling sits
   * above the character limit the contract enforces on the CSV itself — the
   * same reasoning as `routes/data-import.ts`. */
  app.post('/fuel-logs/import', { bodyLimit: IMPORT_MAX_CHARS * 3 }, async (request) => {
    const principal = principalOf(request)
    const dryRun = String((request.query as { dryRun?: string }).dryRun ?? 'false') === 'true'

    requirePermission(principal, 'vehicles', 'c')
    if (!dryRun) requirePermission(principal, 'admin', 'c')

    const body = importRequest.safeParse(request.body ?? {})
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid import.', issue?.path.join('.'))
    }

    return withTenant(deps.db, principal, async (tx) => {
      const { valid, errors } = await judge(tx, body.data.csv)

      if (dryRun) {
        return {
          entity: 'fuelLogs',
          dryRun: true,
          rows: valid.length + errors.length,
          valid: valid.length,
          created: 0,
          errors,
        }
      }
      if (errors.length > 0) {
        throw new ApiError(
          'validation_failed',
          `${errors.length} problem(s) in ${valid.length + errors.length} row(s); nothing was imported. Run a dry run to see each one.`,
        )
      }

      const plates = [...new Set(valid.map((row) => row.plate))]
      const vehiclesByPlate = new Map<string, ResolvedVehicle>()
      for (const plate of plates) {
        const vehicle = await resolveVehicle(tx, plate)
        if (!vehicle) {
          /* Cannot happen: `judge` refused any row whose plate did not resolve.
           * It is a guard, not a guess — if the vehicle were deleted between
           * the judgement and the write, the transaction must not write a row
           * pointing at nothing. */
          throw new ApiError('validation_failed', `The plate "${plate}" no longer names a vehicle in your scope.`)
        }
        vehiclesByPlate.set(normalisePlate(plate), vehicle)
      }

      const written: string[] = []
      for (const row of valid) {
        const vehicle = vehiclesByPlate.get(normalisePlate(row.plate))!
        const litresMilli = toLitresMilli(row.litres)
        const totalHalalas = fuelTotalHalalas(row.priceHalalasPerLitre, litresMilli)
        const [inserted] = await tx
          .insert(fuelLogs)
          .values({
            id: ulid(),
            orgId: principal.orgId,
            branchId: principal.branchId,
            vehicleId: vehicle.id,
            vehicleLabel: vehicle.label,
            litres: row.litres,
            priceHalalasPerLitre: row.priceHalalasPerLitre,
            totalHalalas,
            odometerKm: row.odometerKm,
            driverId: null,
            driverName: row.driverName,
            station: row.station,
            filledAt: new Date(row.filledAt),
            notes: row.notes,
            createdBy: principal.userId,
            updatedBy: principal.userId,
          })
          .returning()
        if (!inserted) throw notFound('Fuel log')
        written.push(inserted.id)
        await writeAudit(tx, {
          actor: principal,
          action: 'create',
          entity: 'fuel_log',
          entityId: inserted.id,
          after: inserted,
          source: 'import',
          ...metaOf(request),
        })
      }

      return {
        entity: 'fuelLogs',
        dryRun: false,
        rows: valid.length,
        valid: valid.length,
        created: written.length,
        errors: [] as ImportRowError[],
      }
    })
  })

  /* ── one fill, typed in ────────────────────────────────────────────────── */
  app.post('/fuel-logs', async (request, reply) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'c')

    const body = fuelLogCreate.safeParse(request.body ?? {})
    if (!body.success) {
      const issue = body.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid fuel log.', issue?.path.join('.'))
    }

    const created = await withTenant(deps.db, principal, async (tx) => {
      /* The vehicle is looked up under the caller's RLS, so a vehicle id from
       * another tenant is not found rather than found. */
      const [vehicle] = await tx
        .select({
          id: vehicles.id,
          makeModel: vehicles.makeModel,
        })
        .from(vehicles)
        .where(and(eq(vehicles.id, body.data.vehicleId), isNull(vehicles.deletedAt)))
        .limit(1)
      if (!vehicle) throw notFound('Vehicle')

      const litresMilli = toLitresMilli(body.data.litres)
      const totalHalalas = fuelTotalHalalas(body.data.priceHalalasPerLitre, litresMilli)
      const [row] = await tx
        .insert(fuelLogs)
        .values({
          id: ulid(),
          orgId: principal.orgId,
          branchId: principal.branchId,
          vehicleId: vehicle.id,
          vehicleLabel: vehicle.makeModel,
          litres: body.data.litres,
          priceHalalasPerLitre: body.data.priceHalalasPerLitre,
          totalHalalas,
          odometerKm: body.data.odometerKm ?? null,
          driverId: body.data.driverId ?? null,
          driverName: body.data.driverName ?? null,
          station: body.data.station,
          filledAt: body.data.filledAt ? new Date(body.data.filledAt) : new Date(),
          notes: body.data.notes ?? null,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!row) throw notFound('Fuel log')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'fuel_log',
        entityId: row.id,
        after: row,
        ...metaOf(request),
      })
      return {
        _id: row.id,
        vehicleId: row.vehicleId,
        vehicleLabel: row.vehicleLabel,
        litres: row.litres,
        priceHalalasPerLitre: row.priceHalalasPerLitre,
        totalHalalas: row.totalHalalas,
        odometerKm: row.odometerKm ?? null,
        driverId: row.driverId ?? null,
        driverName: row.driverName ?? null,
        station: row.station,
        filledAt: new Date(row.filledAt).toISOString(),
        notes: row.notes ?? null,
      }
    })
    reply.code(201)
    return created
  })

  /* ── the reconciliation ────────────────────────────────────────────────── */
  /* The two rules, over the caller's own scope, with the *previous* fill on
   * the same vehicle as the comparison. A vehicle's fills are read in time
   * order, so "the previous fill" is a fact about the same car rather than
   * about the whole list. */
  app.get('/fuel-logs/reconciliation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')

    const query = request.query as { vehicleId?: string }

    return withTenant(deps.db, principal, async (tx) => {
      const conditions = [isNull(fuelLogs.deletedAt)]
      if (query.vehicleId) conditions.push(eq(fuelLogs.vehicleId, query.vehicleId))

      const fills = (await tx
        .select({
          id: fuelLogs.id,
          vehicleId: fuelLogs.vehicleId,
          vehicleLabel: fuelLogs.vehicleLabel,
          litres: fuelLogs.litres,
          odometerKm: fuelLogs.odometerKm,
          station: fuelLogs.station,
          driverName: fuelLogs.driverName,
          totalHalalas: fuelLogs.totalHalalas,
          filledAt: fuelLogs.filledAt,
        })
        .from(fuelLogs)
        .where(and(...conditions))
        .orderBy(sql`${fuelLogs.filledAt} asc`, sql`${fuelLogs.id} asc`)) as unknown as Array<{
        id: string
        vehicleId: string
        vehicleLabel: string
        litres: number
        odometerKm: number | null
        station: string
        driverName: string | null
        totalHalalas: number
        filledAt: Date
      }>

      /* The tank sizes, for the vehicles these fills belong to. A vehicle with
       * no recorded tank size is not judged on litres, and is reported as
       * unmeasured rather than as clean. */
      const vehicleIds = [...new Set(fills.map((fill) => fill.vehicleId))]
      const capacityByVehicle = new Map<string, number | null>()
      if (vehicleIds.length > 0) {
        const rows = await tx
          .select({ id: vehicles.id, tankCapacity: vehicles.tankCapacityLitres })
          .from(vehicles)
          .where(inArray(vehicles.id, vehicleIds))
        for (const row of rows) {
          capacityByVehicle.set(row.id, row.tankCapacity == null ? null : toLitresMilli(row.tankCapacity))
        }
      }

      const previousOdometer = new Map<string, number | null>()
      const assessed = fills.map((fill) => {
        const tankCapacityMilli = capacityByVehicle.get(fill.vehicleId) ?? null
        const previous = previousOdometer.get(fill.vehicleId) ?? null
        const verdict = reconcileFuelLog({
          odometerKm: fill.odometerKm ?? null,
          litresMilli: toLitresMilli(fill.litres),
          tankCapacityMilli,
          previousOdometerKm: previous,
        })
        if (fill.odometerKm != null) previousOdometer.set(fill.vehicleId, fill.odometerKm)

        const issues: FuelLogIssue[] = [...verdict.issues]
        return {
          id: fill.id,
          vehicleId: fill.vehicleId,
          vehicleLabel: fill.vehicleLabel,
          station: fill.station,
          driverName: fill.driverName ?? null,
          litres: fill.litres,
          totalHalalas: fill.totalHalalas,
          odometerKm: fill.odometerKm ?? null,
          filledAt: new Date(fill.filledAt).toISOString(),
          issues,
          odometerDropKm: verdict.odometerDropKm,
          overCapacityLitres: verdict.overCapacityMilli == null ? null : fromLitresMilli(verdict.overCapacityMilli),
          /* What could not be judged, and why. A fill with no odometer has no
           * comparison; a vehicle with no recorded tank size has no capacity
           * to compare against. Neither is a pass. */
          tankSizeRecorded: tankCapacityMilli != null,
          odometerRecorded: fill.odometerKm != null,
        }
      })

      const flagged = assessed.filter((row) => row.issues.length > 0)
      const odometerBackwards = assessed.filter((row) => row.issues.includes('odometer_backwards'))
      const aboveTankCapacity = assessed.filter((row) => row.issues.includes('above_tank_capacity'))
      const unmeasuredTank = new Set(
        assessed.filter((row) => !row.tankSizeRecorded).map((row) => row.vehicleId),
      )
      const unmeasuredOdometer = assessed.filter((row) => !row.odometerRecorded).length

      return {
        fills: assessed.length,
        vehicles: new Set(assessed.map((row) => row.vehicleId)).size,
        flagged: flagged.length,
        odometerBackwards: odometerBackwards.length,
        aboveTankCapacity: aboveTankCapacity.length,
        /** Vehicles whose fills cannot be checked against a tank size, because
         *  no tank size is recorded for them. */
        vehiclesWithoutTankSize: unmeasuredTank.size,
        /** Fills with no odometer, which cannot be compared to a previous fill. */
        fillsWithoutOdometer: unmeasuredOdometer,
        /** No consumption figure exists: litres per 100 km needs a full tank at
         *  both ends, and nothing records when a tank was last full. */
        consumptionTracked: false,
        rows: flagged.slice(0, RECONCILIATION_ROW_LIMIT),
        truncated: flagged.length > RECONCILIATION_ROW_LIMIT,
      }
    })
  })
}
