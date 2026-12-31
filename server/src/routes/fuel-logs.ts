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
 *
 *  The rules live in `modules/fuel-logs/fuel-logs.service.ts` and the queries
 *  in `fuel-logs.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import { IMPORT_MAX_CHARS, fuelLogCreate, importRequest } from '@salis/contract'
import { withTenant } from '../db/tenant'
import { badRequest } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as fuel from '../modules/fuel-logs/fuel-logs.service'
import type { RouteDeps } from './collections'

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

    return withTenant(deps.db, principal, (tx) =>
      fuel.importFuelLogs(tx, principal, body.data.csv, dryRun, metaOf(request)),
    )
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

    const row = await withTenant(deps.db, principal, (tx) =>
      fuel.createFuelLog(tx, principal, body.data, metaOf(request)),
    )
    reply.code(201)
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

  /* ── the reconciliation ────────────────────────────────────────────────── */
  /* The two rules, over the caller's own scope, with the *previous* fill on
   * the same vehicle as the comparison (`fuel-logs.service.reconciliation`). */
  app.get('/fuel-logs/reconciliation', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'vehicles', 'v')

    const query = request.query as { vehicleId?: string }

    return withTenant(deps.db, principal, (tx) => fuel.reconciliation(tx, principal, query.vehicleId))
  })
}
