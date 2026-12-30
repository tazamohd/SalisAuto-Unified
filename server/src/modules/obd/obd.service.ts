/** OBD device commands (§40, F-029): re-scanning a device and clearing its
 *  trouble codes through the OBD bridge, and the device's reading history.
 *
 *  The bridge (`integrations/obd.ts`) is handed in by the caller. When it is
 *  not configured it throws `ObdBridgeUnavailable` from inside the
 *  transaction, so nothing is written; the route turns that into the 503.
 *  Queries live in `obd.repository.ts`; the grants (`jobcards:e` for a
 *  command, `jobcards:v` for a read) are checked by the route.
 */
import { ulid } from 'ulid'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import type { ObdBridge, ObdCommand } from '../../integrations/obd'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import * as repo from './obd.repository'
import type { ReadingRow } from './obd.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

function deviceDef() {
  const def = collectionByKey('obdDevices')
  if (!def) throw new Error('collection "obdDevices" is not registered')
  return def
}

async function loadDevice(tx: Tx, id: string) {
  return findOne(tx, deviceDef(), id)
}

/** The DTCs the command runs against. For a re-scan, the codes a live device
 *  would read — the mock echoes these to stay deterministic; a live bridge
 *  ignores them and reads the hardware. Drawn from the KB, capped, ordered so
 *  the mock is repeatable. For a clear, the device's own uncleared readings. */
async function knownDtcs(tx: Tx, source: 'rescan' | 'clear', deviceId: string): Promise<ObdCommand['knownDtcs']> {
  if (source === 'clear') {
    const rows = await repo.listUnclearedReadings(tx, deviceId)
    return rows.map((r) => ({ code: r.dtcCode, description: r.description ?? '', severity: r.severity ?? '' }))
  }
  const rows = await repo.listKnownCodes(tx, 3)
  return rows.map((r) => ({ code: r.code, description: r.description, severity: r.severity }))
}

/** Asks the bridge to re-scan the device, then records what it read. */
export async function rescan(tx: Tx, principal: Principal, bridge: ObdBridge, id: string, meta: AuditMeta = {}) {
  const device = await loadDevice(tx, id)
  const deviceId = String(device.id)
  const candidates = await knownDtcs(tx, 'rescan', deviceId)
  const result = await bridge.rescan({
    deviceId,
    deviceCode: String(device.code),
    knownDtcs: candidates,
  })
  return recordReadings(
    tx,
    principal,
    {
      device,
      deviceId,
      source: 'rescan',
      result,
    },
    meta,
  )
}

/** Asks the bridge to clear the device's codes, then closes out its
 *  uncleared readings. */
export async function clearCodes(tx: Tx, principal: Principal, bridge: ObdBridge, id: string, meta: AuditMeta = {}) {
  const device = await loadDevice(tx, id)
  const deviceId = String(device.id)
  const outstanding = await knownDtcs(tx, 'clear', deviceId)
  const result = await bridge.clearCodes({
    deviceId,
    deviceCode: String(device.code),
    knownDtcs: outstanding,
  })

  /* A clear closes out the device's uncleared readings — the history is
   * kept, marked cleared, rather than deleted. */
  await repo.markReadingsCleared(tx, deviceId, principal.userId)

  await repo.updateDevice(tx, deviceId, { dtcCount: 0, status: result.status, updatedBy: principal.userId })

  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'obd_device',
    entityId: deviceId,
    before: { dtcCount: device.dtcCount },
    after: { command: 'clear_codes', status: result.status, cleared: outstanding.length, mock: result.mock },
    ...meta,
  })

  return { command: 'clear_codes', deviceId, status: result.status, cleared: outstanding.length, mock: result.mock }
}

/** The device's reading history, as stored. */
export async function deviceReadings(tx: Tx, id: string): Promise<ReadingRow[]> {
  const device = await loadDevice(tx, id)
  return repo.listDeviceReadings(tx, String(device.id))
}

/** Persists the DTCs a re-scan produced and updates the device, then audits the
 *  command. Returns the command summary. */
async function recordReadings(
  tx: Tx,
  principal: Principal,
  input: {
    device: Record<string, unknown>
    deviceId: string
    source: 'rescan'
    result: { status: string; dtcs: { code: string; description: string; severity: string }[]; readAt: string; mock: boolean }
  },
  meta: AuditMeta,
) {
  const { device, deviceId, result } = input
  if (result.dtcs.length > 0) {
    await repo.insertReadings(
      tx,
      result.dtcs.map((dtc) => ({
        id: ulid(),
        orgId: principal.orgId,
        branchId: principal.branchId,
        deviceId,
        deviceCode: String(device.code),
        dtcCode: dtc.code,
        description: dtc.description,
        severity: dtc.severity,
        source: 'rescan',
        cleared: false,
        readAt: new Date(result.readAt),
        mock: result.mock,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      })),
    )
  }

  await repo.updateDevice(tx, deviceId, { dtcCount: result.dtcs.length, status: result.status, updatedBy: principal.userId })

  await writeAudit(tx, {
    actor: principal,
    action: 'command',
    entity: 'obd_device',
    entityId: deviceId,
    before: { dtcCount: device.dtcCount },
    after: { command: 'rescan', status: result.status, found: result.dtcs.length, mock: result.mock },
    ...meta,
  })

  return {
    command: 'rescan',
    deviceId,
    status: result.status,
    found: result.dtcs.length,
    dtcs: result.dtcs,
    mock: result.mock,
  }
}
