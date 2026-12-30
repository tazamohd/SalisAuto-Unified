/** BLK-013 pack R: the call center.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { meta } from '../../present'
import { define, type CollectionDef } from '../types'

export const CALL_CENTER_COLLECTIONS: readonly CollectionDef[] = [
  /* ── BLK-013 pack R: call center ── */
  /** Call logs — the calls agents have handled, as they record them
   *  (`drizzle/0037`). Written through the generic router with the
   *  `callLogs` writer, which derives the code, the agent, the duration and
   *  every link snapshot, and guards `status` with the `callLog` lifecycle.
   *
   *  Gated on `callcenter`: the callcenter role holds `vcedx`, owner and
   *  manager `vx`, advisor and front desk `v`. No cell of the matrix moves.
   *
   *  `id` is the CALL code and `_id` the ULID, like every coded document.
   *  Snapshots are `''` for an empty link; the links, the end time, the
   *  duration and the follow-up date are `null` when unknown — a call with no
   *  end time has no duration, and a `0` would read as a measurement. */
  define({
    key: 'callLogs',
    path: 'call-logs',
    table: s.callLogs,
    module: 'callcenter',
    entity: 'call_log',
    search: ['code', 'phone', 'customerName', 'vehicleLabel', 'agentName', 'jobCode', 'notes'],
    sortable: ['code', 'startedAt', 'durationSeconds', 'status', 'direction', 'disposition', 'followUpDue', 'createdAt'],
    filterable: [
      'status',
      'direction',
      'disposition',
      'agentId',
      'customerId',
      'vehicleId',
      'appointmentId',
      'jobCardId',
      'followUpDue',
    ],
    defaultSort: { column: 'startedAt', dir: 'desc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.code,
      code: row.code,
      direction: row.direction,
      phone: row.phone,
      disposition: row.disposition,
      status: row.status,
      customerId: row.customerId ?? null,
      customerName: row.customerName ?? '',
      vehicleId: row.vehicleId ?? null,
      vehicleLabel: row.vehicleLabel ?? '',
      appointmentId: row.appointmentId ?? null,
      appointmentLabel: row.appointmentLabel ?? '',
      jobCardId: row.jobCardId ?? null,
      jobCode: row.jobCode ?? '',
      agentId: row.agentId,
      agentName: row.agentName,
      startedAt: new Date(row.startedAt as Date).toISOString(),
      endedAt: row.endedAt ? new Date(row.endedAt as Date).toISOString() : null,
      durationSeconds: row.durationSeconds ?? null,
      notes: row.notes ?? '',
      followUpDue: row.followUpDue ?? null,
      resolvedAt: row.resolvedAt ? new Date(row.resolvedAt as Date).toISOString() : null,
    }),
  }),
  /* ── end pack R ── */
]
