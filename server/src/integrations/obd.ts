/** The OBD bridge — adapter interface, an honest mock, a live HTTP adapter
 *  that never fabricates a scan, and a refusing default (§40, F-029, MVP-16
 *  §5.1).
 *
 *  Re-scanning a vehicle and clearing its trouble codes are commands to a
 *  physical scan tool, reached through an on-prem bridge. Two ways to ship
 *  that:
 *
 *   - a handler that returns a plausible scan result, which is how a workshop
 *     app reaches production telling a technician a car is clear when nothing
 *     read it; or
 *   - this: the adapter interface is defined, the mock is explicit and labels
 *     every response as a mock, and the unconfigured default *refuses* with a
 *     503 naming the credentials that are missing.
 *
 *  The live adapter (`liveObdBridge`, MVP-16 §5.1) POSTs the bridge and keeps
 *  the same rule: whatever the bridge does not clearly say was read is a 503,
 *  never a scan result. `mock: true` stays reserved for the mock transport.
 *
 *  `status()` is what a deployment check and the diagnostics screen read, so
 *  "is the bridge live" has an answer instead of being discovered when a
 *  technician trusts a fabricated clear.
 */
import type { IntegrationConfig, IntegrationStatus } from './config'
import { callProvider, ProviderFailure, type FetchLike } from './http'

/** A command's outcome, whichever command it was. */
export interface ObdResult {
  deviceId: string
  /** The device status after the command (`ready`, `scanning`, `clear`). */
  status: string
  /** DTCs the device reports after the command — empty after a successful
   *  clear, populated after a re-scan that found faults. */
  dtcs: { code: string; description: string; severity: string }[]
  readAt: string
  /** True when the result came from the mock, never a real device. A consumer
   *  that shows the reading must be able to say it was not a live scan. */
  mock: boolean
}

export interface ObdCommand {
  deviceId: string
  deviceCode: string
  /** Codes currently on the device, so the mock can echo or clear them
   *  deterministically rather than inventing new ones. */
  knownDtcs: { code: string; description: string; severity: string }[]
}

/** The adapter every OBD transport implements. The live implementation POSTs
 *  to the bridge (`liveObdBridge`); the shape is fixed here so the route never
 *  changes when a deployment selects it. */
export interface ObdBridge {
  readonly name: string
  readonly configured: boolean
  rescan(command: ObdCommand): Promise<ObdResult>
  clearCodes(command: ObdCommand): Promise<ObdResult>
}

export class ObdBridgeUnavailable extends Error {
  readonly requires: readonly string[]
  readonly detail: string
  constructor(requires: readonly string[]) {
    super('The OBD bridge is not configured in this deployment.')
    this.name = 'ObdBridgeUnavailable'
    this.requires = requires
    this.detail =
      `Set ${requires.join(', ')} and deploy a bridge adapter, then set OBD_TRANSPORT. ` +
      'Until then no device is commanded and no reading is recorded.'
  }
}

const REQUIRES = ['OBD_BRIDGE_URL', 'OBD_BRIDGE_TOKEN'] as const

/** The default. Refuses rather than pretending a car was scanned. */
export const unconfiguredObdBridge: ObdBridge = {
  name: 'unconfigured',
  configured: false,
  async rescan() {
    throw new ObdBridgeUnavailable(REQUIRES)
  },
  async clearCodes() {
    throw new ObdBridgeUnavailable(REQUIRES)
  },
}

/** Development / test transport. Deterministic, and every response is flagged
 *  `mock: true`. A re-scan echoes the codes already known to the device (a real
 *  scan would re-read them); a clear returns an empty set and a `clear` status.
 *  It talks to no hardware and says so. */
export const mockObdBridge: ObdBridge = {
  name: 'mock',
  configured: false,
  async rescan(command) {
    return {
      deviceId: command.deviceId,
      status: command.knownDtcs.length > 0 ? 'faults_found' : 'ready',
      dtcs: command.knownDtcs,
      readAt: new Date().toISOString(),
      mock: true,
    }
  },
  async clearCodes(command) {
    return {
      deviceId: command.deviceId,
      status: 'clear',
      dtcs: [],
      readAt: new Date().toISOString(),
      mock: true,
    }
  },
}

/* --------------------------------------------------------------- live */

/** The bridge contract, as the on-prem service defines it (MVP-16 §5.1):
 *
 *   POST {OBD_BRIDGE_URL}/v1/devices/{deviceCode}/rescan
 *   POST {OBD_BRIDGE_URL}/v1/devices/{deviceCode}/clear
 *   Authorization: Bearer {OBD_BRIDGE_TOKEN}
 *
 *   body:     { deviceId, knownDtcs: [{ code, description, severity }] }
 *   response: { status, dtcs: [{ code, description, severity }], readAt }
 */
const PROVIDER = 'The OBD bridge'

/** A reply that cannot be trusted is a refused command, not a best-effort
 *  scan. The property that matters: **the adapter must never fabricate a
 *  scan.** An unreachable bridge and an error status are `callProvider`'s
 *  `ProviderFailure` (503, provider detail logged, never sent to the client);
 *  a 200 whose body does not clearly say what the device read is the dangerous
 *  one — read as empty it would mean "car is clear" — so it lands here. */
function refuse(message: string, reply: unknown): ProviderFailure {
  return new ProviderFailure(PROVIDER, `${PROVIDER} did not report a usable scan result, so nothing was recorded. ${message}`, 200, reply)
}

/** Turns a bridge reply into an `ObdResult`, refusing anything that would have
 *  to be guessed: a non-JSON body, a missing device status, a missing `dtcs`
 *  array (the dangerous case), a DTC with no code, or a `readAt` that is not a
 *  timestamp. An empty `dtcs` array is a real answer — the car is clear. */
function bridgeResult(command: ObdCommand, reply: unknown): ObdResult {
  if (typeof reply !== 'object' || reply === null) throw refuse('The reply was not a JSON object.', reply)
  const { status, dtcs, readAt } = reply as { status?: unknown; dtcs?: unknown; readAt?: unknown }
  if (typeof status !== 'string' || !status.trim()) throw refuse('The reply carried no device status.', reply)
  if (!Array.isArray(dtcs)) throw refuse('The reply carried no DTC list; an absent list is not an empty one.', reply)
  if (typeof readAt !== 'string' || Number.isNaN(new Date(readAt).getTime())) {
    throw refuse('The reply carried no read timestamp.', reply)
  }
  const codes = dtcs.map((entry) => {
    if (typeof entry !== 'object' || entry === null || typeof (entry as { code?: unknown }).code !== 'string' || !(entry as { code: string }).code.trim()) {
      throw refuse('The DTC list carried a code with no code value.', reply)
    }
    const dtc = entry as { code: string; description?: unknown; severity?: unknown }
    return { code: dtc.code, description: String(dtc.description ?? ''), severity: String(dtc.severity ?? '') }
  })
  return { deviceId: command.deviceId, status, dtcs: codes, readAt, mock: false }
}

/** The live transport. POSTs the on-prem bridge with the bearer token, and
 *  records exactly what the bridge read — `mock: false`, always. `fetchImpl`
 *  is injected so the contract tests drive this adapter against a local HTTP
 *  mock with no test-only code path in it. */
export function liveObdBridge(config: IntegrationConfig, fetchImpl: FetchLike = fetch): ObdBridge {
  const base = config.OBD_BRIDGE_URL.replace(/\/+$/, '')
  async function command(action: 'rescan' | 'clear', input: ObdCommand): Promise<ObdResult> {
    const { body } = await callProvider<unknown>(
      PROVIDER,
      {
        method: 'POST',
        url: `${base}/v1/devices/${encodeURIComponent(input.deviceCode)}/${action}`,
        headers: { authorization: `Bearer ${config.OBD_BRIDGE_TOKEN}` },
        body: { deviceId: input.deviceId, knownDtcs: input.knownDtcs },
      },
      fetchImpl,
    )
    return bridgeResult(input, body)
  }
  return {
    name: 'live',
    configured: true,
    rescan: (input) => command('rescan', input),
    clearCodes: (input) => command('clear', input),
  }
}

export function obdBridgeFor(config: IntegrationConfig): ObdBridge {
  switch (config.OBD_TRANSPORT) {
    case 'mock':
      return mockObdBridge
    /* `live` reaches the bridge only with both credentials (`obdConfigured`).
     * Selected without them it stays unconfigured and refuses naming the keys —
     * the same no-silent-fallback rule every live transport follows. */
    case 'live':
      return config.obdConfigured ? liveObdBridge(config) : unconfiguredObdBridge
    default:
      return unconfiguredObdBridge
  }
}

export function obdStatus(config: IntegrationConfig, bridge: ObdBridge): IntegrationStatus {
  const missing = REQUIRES.filter((key) => !String(config[key as 'OBD_BRIDGE_URL' | 'OBD_BRIDGE_TOKEN']).trim())
  return {
    id: 'obd',
    configured: config.obdConfigured,
    requires: REQUIRES,
    state:
      bridge.name === 'live'
        ? 'live bridge: device commands POST the bridge and record what it reads — an unusable reply is a 503, never a scan'
        : bridge.name === 'mock'
          ? 'mock transport: deterministic responses flagged mock, no hardware is touched'
          : config.OBD_TRANSPORT === 'live' && missing.length > 0
            ? `selected without its credentials (${missing.join(', ')} missing): device commands refuse with 503 until the bridge is configured`
            : 'unconfigured: device commands refuse with 503 until a bridge is deployed',
    dependency: 'on-prem OBD bridge service',
  }
}
