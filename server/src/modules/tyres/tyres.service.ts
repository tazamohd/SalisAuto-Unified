/** Tyre management rules: recording a tread measurement — appended to the
 *  ledger and made the tyre's current reading in the same transaction, under
 *  the tyre's lock and version — and the tyre summary.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `tyres.repository.ts`. The route has already
 *  checked the grant (`vehicles:e` or `jobcards:e` to measure, `vehicles:v`
 *  for the summary) and parsed the body; it presents the row this returns.
 *  The "why" is written at the top of `routes/workshop-ops/tyres.ts`.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import { LEGAL_MIN_TREAD_TENTHS, type tyreMeasurementCreate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import * as repo from './tyres.repository'
import type { TyreMeasurementRow } from './tyres.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/** The driver returns bigint sums as strings and counts as numbers. */
function num(value: number | string | null | undefined): number {
  if (value == null) return 0
  return typeof value === 'number' ? value : Number(value)
}

/** Appends a tread reading to the tyre's ledger and makes it the tyre's
 *  current one. Depth is an integer of tenths of a millimetre. */
export async function recordTreadMeasurement(
  tx: Tx,
  principal: Principal,
  tyreId: string,
  body: z.infer<typeof tyreMeasurementCreate>,
  meta: AuditMeta = {},
): Promise<TyreMeasurementRow> {
  const tyre = await repo.findLiveTyreForUpdate(tx, tyreId)
  if (!tyre) throw notFound('Tyre')
  const jobCardId = body.jobCardId ? String((await findOne(tx, jobsDef(), body.jobCardId)).id) : null

  const measuredAt = new Date()
  const row = await repo.insertMeasurement(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: tyre.branchId ?? principal.branchId,
    tyreId: tyre.id,
    tyreSetId: tyre.tyreSetId,
    treadTenthsMm: body.treadTenthsMm,
    pressureKpa: body.pressureKpa ?? null,
    jobCardId,
    note: body.note ?? null,
    measuredAt,
    measuredBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Tyre measurement')

  const updated = await repo.setLatestTread(tx, tyre, body.treadTenthsMm, measuredAt, principal.userId)
  if (!updated) throw conflict('This tyre changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'tyre_measurement',
    entityId: row.id,
    before: { tyreId: tyre.id, latestTreadTenthsMm: tyre.latestTreadTenthsMm },
    after: row,
    ...meta,
  })
  return row
}

/** Sets by status, tyres measured and never measured, tyres below the legal
 *  minimum, and the size of the measurement ledger. */
export async function tyreSummary(tx: Tx) {
  const bySetStatus = await repo.countSetsByStatus(tx)
  const tyreTotals = await repo.tyreTreadTotals(tx)
  const ledger = await repo.countMeasurements(tx)
  const setsByStatus = bySetStatus.map((row) => ({ status: row.status, sets: num(row.sets) }))
  const measured = num(tyreTotals?.measured)
  return {
    sets: setsByStatus.reduce((sum, row) => sum + row.sets, 0),
    setsByStatus,
    tyres: num(tyreTotals?.tyres),
    measured,
    neverMeasured: num(tyreTotals?.tyres) - measured,
    belowLegalMinimum: num(tyreTotals?.below),
    legalMinimumTenthsMm: LEGAL_MIN_TREAD_TENTHS,
    measurements: num(ledger?.measurements),
  }
}
