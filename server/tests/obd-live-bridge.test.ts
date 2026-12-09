/** MVP-16 §5.1 — the live OBD bridge adapter.
 *
 *  The contract tests drive `liveObdBridge` through an injected `fetch`, the
 *  same way the Moyasar and Unifonic suites drive theirs against a local HTTP
 *  mock: no test-only code path in the adapter, no database, no app.
 *
 *  The one property this file exists to pin: **it must never fabricate a
 *  scan.** A happy reply is recorded exactly as the bridge read it, flagged
 *  `mock: false`; an unreachable bridge, an error status, a non-JSON body, a
 *  missing `dtcs` array (read as empty it means "car is clear"), a DTC with
 *  no code, or a missing `readAt` are all refused as a 503
 *  `external_dependency_unavailable` — the same envelope every provider
 *  failure uses, with the bridge's own payload kept for the log.
 */
import { describe, expect, it } from 'vitest'
import { loadIntegrationConfig } from '../src/integrations/config'
import { liveObdBridge, obdBridgeFor, unconfiguredObdBridge, type ObdCommand } from '../src/integrations/obd'
import { ProviderFailure } from '../src/integrations/http'

const LIVE = loadIntegrationConfig({
  OBD_TRANSPORT: 'live',
  OBD_BRIDGE_URL: 'https://obd.example.internal/',
  OBD_BRIDGE_TOKEN: 'bridge-token',
})

/** A JSON 200 from the bridge. */
function ok(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })
}

/** Every request the fake bridge received, and the reply to give. */
function bridge(reply: () => Response | Promise<Response>) {
  const seen: { url: string; method: string; authorization: string | undefined; body: unknown }[] = []
  const fetchImpl: typeof fetch = async (input, init) => {
    seen.push({
      url: String(input),
      method: String(init?.method),
      authorization: (init?.headers as Record<string, string>)?.authorization,
      body: init?.body ? JSON.parse(String(init.body)) : null,
    })
    return reply()
  }
  return { seen, fetchImpl }
}

const COMMAND: ObdCommand = {
  deviceId: '01JOBDDEVICE000000000001X',
  deviceCode: 'OBD-014',
  knownDtcs: [{ code: 'P0420', description: 'Catalyst efficiency', severity: 'moderate' }],
}

const READ = { status: 'faults_found', dtcs: [{ code: 'P0301', description: 'Cylinder 1 misfire', severity: 'high' }], readAt: '2026-10-24T08:00:00Z' }

describe('a usable bridge reply is recorded exactly as the bridge read it', () => {
  it('POSTs rescan with the bearer token and the command body, and maps the reply', async () => {
    const fake = bridge(() => ok(READ))
    const result = await liveObdBridge(LIVE, fake.fetchImpl).rescan(COMMAND)
    expect(fake.seen).toEqual([
      {
        url: 'https://obd.example.internal/v1/devices/OBD-014/rescan',
        method: 'POST',
        authorization: 'Bearer bridge-token',
        body: { deviceId: COMMAND.deviceId, knownDtcs: COMMAND.knownDtcs },
      },
    ])
    expect(result).toEqual({ deviceId: COMMAND.deviceId, status: 'faults_found', dtcs: READ.dtcs, readAt: READ.readAt, mock: false })
  })

  it('POSTs clear the same way, and an empty DTC list is a real answer — the car is clear', async () => {
    const fake = bridge(() => ok({ status: 'clear', dtcs: [], readAt: READ.readAt }))
    const result = await liveObdBridge(LIVE, fake.fetchImpl).clearCodes(COMMAND)
    expect(fake.seen[0]?.url).toBe('https://obd.example.internal/v1/devices/OBD-014/clear')
    expect(result.status).toBe('clear')
    expect(result.dtcs).toEqual([])
    expect(result.mock).toBe(false)
  })

  it('keeps description and severity when the bridge sends them, and empties them when it does not', async () => {
    const fake = bridge(() => ok({ status: 'faults_found', dtcs: [{ code: 'P0420' }], readAt: READ.readAt }))
    const result = await liveObdBridge(LIVE, fake.fetchImpl).rescan(COMMAND)
    expect(result.dtcs).toEqual([{ code: 'P0420', description: '', severity: '' }])
  })
})

describe('an unusable reply is a 503, never a fabricated scan', () => {
  const cases: [name: string, reply: () => Response | Promise<Response>][] = [
    ['an unreachable bridge', () => Promise.reject(new Error('connect ECONNREFUSED'))],
    ['an error status', () => new Response('boom', { status: 500 })],
    ['a non-JSON body', () => ok('scanned ok')],
    ['an empty body', () => new Response('', { status: 200 })],
    ['no dtcs array — the dangerous case', () => ok({ status: 'ready', readAt: READ.readAt })],
    ['dtcs that is not an array', () => ok({ status: 'ready', dtcs: null, readAt: READ.readAt })],
    ['a DTC with no code', () => ok({ status: 'faults_found', dtcs: [{ description: 'nothing' }], readAt: READ.readAt })],
    ['no readAt', () => ok({ status: 'ready', dtcs: [] })],
    ['a readAt that is not a timestamp', () => ok({ status: 'ready', dtcs: [], readAt: 'yesterday' })],
    ['no device status', () => ok({ dtcs: [], readAt: READ.readAt })],
  ]

  for (const [name, reply] of cases) {
    it(`${name}: ProviderFailure, 503, external_dependency_unavailable`, async () => {
      const fake = bridge(reply)
      const failure = await liveObdBridge(LIVE, fake.fetchImpl).rescan(COMMAND).then(
        () => null,
        (error: unknown) => error,
      )
      expect(failure, name).toBeInstanceOf(ProviderFailure)
      const error = failure as ProviderFailure
      expect(error.status).toBe(503)
      expect(error.code).toBe('external_dependency_unavailable')
      expect(error.message).not.toContain('bridge-token')
    })
  }
})

describe('the factory selects the transport honestly', () => {
  it('live with both credentials is the live bridge', () => {
    const selected = obdBridgeFor(LIVE)
    expect(selected.name).toBe('live')
    expect(selected.configured).toBe(true)
  })

  it('live selected without a credential stays unconfigured — no fallback to the mock', () => {
    for (const source of [
      { OBD_TRANSPORT: 'live' },
      { OBD_TRANSPORT: 'live', OBD_BRIDGE_URL: 'https://obd.example.internal' },
      { OBD_TRANSPORT: 'live', OBD_BRIDGE_TOKEN: 'bridge-token' },
    ]) {
      const config = loadIntegrationConfig(source)
      expect(config.obdConfigured).toBe(false)
      expect(obdBridgeFor(config).name).toBe('unconfigured')
    }
  })

  it('mock and the default are unchanged', () => {
    expect(obdBridgeFor(loadIntegrationConfig({ OBD_TRANSPORT: 'mock' })).name).toBe('mock')
    expect(obdBridgeFor(loadIntegrationConfig({}))).toBe(unconfiguredObdBridge)
  })
})
