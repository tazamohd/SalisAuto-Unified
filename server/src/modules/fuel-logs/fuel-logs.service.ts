/** Fuel log rules (MM-04): judging and writing an imported CSV, writing one
 *  fill, and the reconciliation that reads the fills back.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `fuel-logs.repository.ts`. The route has already checked the `vehicles`
 *  (and, for a real import, `admin`) grant before any of this runs. Why an
 *  import is all-or-nothing, and why the reconciliation flags rather than
 *  refuses, is written at the top of `routes/fuel-logs.ts`.
 */
import { ulid } from 'ulid'
import {
  CsvParseError,
  FUEL_LOG_IMPORT_SPEC,
  IMPORT_MAX_CHARS,
  IMPORT_MAX_ROWS,
  checkImportHeaders,
  fuelTotalHalalas,
  fromLitresMilli,
  parseCsv,
  reconcileFuelLog,
  toLitresMilli,
  validateImportRow,
  type FuelLogCreate,
  type FuelLogIssue,
  type ImportRowError,
} from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { ApiError, badRequest, notFound } from '../../http/errors'
import * as repo from './fuel-logs.repository'
import type { FuelLogRow } from './fuel-logs.repository'

export type { FuelLogRow } from './fuel-logs.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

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
  const rows = await repo.listLiveVehiclePlates(tx)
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
    const all = await repo.listLiveVehiclePlates(tx)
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
    const existing = await repo.listLiveFillKeys(tx, vehicleIds)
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

/* ──────────────────────────────────────────────────────────── import */

export interface ImportOutcome {
  entity: 'fuelLogs'
  dryRun: boolean
  rows: number
  valid: number
  created: number
  errors: ImportRowError[]
}

/** Judge a CSV and, unless this is a dry run, write every row of it — or none.
 *  A dry run reports what the file would do and writes nothing; a real run
 *  with any problem is refused (422) before a single row is written. */
export async function importFuelLogs(
  tx: Tx,
  principal: Principal,
  csv: string,
  dryRun: boolean,
  meta: AuditMeta = {},
): Promise<ImportOutcome> {
  const { valid, errors } = await judge(tx, csv)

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
    const inserted = await repo.insertFuelLog(tx, {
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
    if (!inserted) throw notFound('Fuel log')
    written.push(inserted.id)
    await writeAudit(tx, {
      actor: principal,
      action: 'create',
      entity: 'fuel_log',
      entityId: inserted.id,
      after: inserted,
      source: 'import',
      ...meta,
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
}

/* ─────────────────────────────────────────────────────────── one fill */

/** One fill, typed in. */
export async function createFuelLog(
  tx: Tx,
  principal: Principal,
  input: FuelLogCreate,
  meta: AuditMeta = {},
): Promise<FuelLogRow> {
  /* The vehicle is looked up under the caller's RLS, so a vehicle id from
   * another tenant is not found rather than found. */
  const vehicle = await repo.findLiveVehicle(tx, input.vehicleId)
  if (!vehicle) throw notFound('Vehicle')

  const litresMilli = toLitresMilli(input.litres)
  const totalHalalas = fuelTotalHalalas(input.priceHalalasPerLitre, litresMilli)
  const row = await repo.insertFuelLog(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    vehicleId: vehicle.id,
    vehicleLabel: vehicle.makeModel,
    litres: input.litres,
    priceHalalasPerLitre: input.priceHalalasPerLitre,
    totalHalalas,
    odometerKm: input.odometerKm ?? null,
    driverId: input.driverId ?? null,
    driverName: input.driverName ?? null,
    station: input.station,
    filledAt: input.filledAt ? new Date(input.filledAt) : new Date(),
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Fuel log')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'fuel_log',
    entityId: row.id,
    after: row,
    ...meta,
  })
  return row
}

/* ───────────────────────────────────────────────────── reconciliation */

/** The two rules, over the caller's own scope, with the *previous* fill on
 *  the same vehicle as the comparison. A vehicle's fills are read in time
 *  order, so "the previous fill" is a fact about the same car rather than
 *  about the whole list. */
export async function reconciliation(tx: Tx, principal: Principal, vehicleId: string | undefined) {
  const fills = await repo.listFillsForReconciliation(tx, principal, vehicleId)

  /* The tank sizes, for the vehicles these fills belong to. A vehicle with
   * no recorded tank size is not judged on litres, and is reported as
   * unmeasured rather than as clean. */
  const vehicleIds = [...new Set(fills.map((fill) => fill.vehicleId))]
  const capacityByVehicle = new Map<string, number | null>()
  if (vehicleIds.length > 0) {
    const rows = await repo.listTankCapacities(tx, vehicleIds)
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
}
