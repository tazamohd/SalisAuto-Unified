/** The live OBD bridge adapter (§40, F-029).
 *
 *  The adapter is the only code in this repo permitted to claim a scan came off
 *  a real device, so it is tested for the property that matters most: it refuses
 *  rather than inventing a result. A bridge that is unreachable, errors, or
 *  answers in a shape it cannot read must NEVER produce an `ObdResult` — an
 *  empty DTC list from an unreadable response is exactly how a car gets reported
 *  clear because the bridge was down.
 *
 *  No database and no socket: `fetch` is injected, so these assertions describe
 *  the adapter rather than the network.
 */
import { describe, expect, it, vi } from 'vitest'
import {
  liveObdBridgeFor,
  mockObdBridge,
  unconfiguredObdBridge,
  ObdBridgeUnavailable,
  ObdBridgeMalformed,
  type ObdCommand,
} from '../src/integrations/obd'
import { loadIntegrationConfig } from '../src/integrations/config'
import { buildAdapterRegistry } from '../src/integrations/config'

const COMMAND: ObdCommand = {
  deviceId: '01JOBDEVICE0000000001X',
  deviceCode: 'OBD-007',
  knownDtcs: [],
}

function configFor(transport: 'unconfigured' | 'mock' | 'live', url = '', token = '') {
  return loadIntegrationConfig({
    OBD_TRANSPORT: transport,
    OBD_BRIDGE_URL: url,
    OBD_BRIDGE_TOKEN: token,
  } as NodeJS.ProcessEnv)
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

describe('the live OBD bridge adapter', () => {
  it('returns exactly what the bridge reports, flagged as a real read', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({
        status: 'faults_found',
        dtcs: [{ code: 'P0301', description: 'Misfire detected', severity: 'high' }],
        readAt: '2026-10-14T06:00:00.000Z',
      }),
    )
    const bridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), fetchImpl)

    const result = await bridge.rescan(COMMAND)

    expect(result.mock).toBe(false)
    expect(result.status).toBe('faults_found')
    expect(result.dtcs).toEqual([{ code: 'P0301', description: 'Misfire detected', severity: 'high' }])
    expect(result.deviceId).toBe(COMMAND.deviceId)

    /* The bridge is addressed by the human device code and authenticated. */
    const call = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(call[0]).toBe('https://bridge.internal/v1/devices/OBD-007/rescan')
    expect((call[1].headers as Record<string, string>).authorization).toBe('Bearer secret')
  })

  it('clears through the clear action, not the rescan action', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ status: 'clear', dtcs: [] }))
    const bridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), fetchImpl)

    const result = await bridge.clearCodes(COMMAND)

    expect(result.status).toBe('clear')
    expect(result.dtcs).toEqual([])
    expect((fetchImpl.mock.calls[0] as unknown as [string])[0]).toBe(
      'https://bridge.internal/v1/devices/OBD-007/clear',
    )
  })

  it('refuses rather than reporting an empty scan when the bridge is unreachable', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('ECONNREFUSED')
    })
    const bridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), fetchImpl)

    await expect(bridge.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeMalformed)
  })

  it('refuses when the bridge answers an error status', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ error: 'scanner busy' }, 502))
    const bridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), fetchImpl)

    await expect(bridge.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeMalformed)
  })

  it('refuses a body it cannot read rather than treating it as a clear scan', async () => {
    /* The dangerous case: a 200 with no DTC list. Read as an empty result this
     * is a car reported clear, so it must raise instead. */
    const fetchImpl = vi.fn(async () => jsonResponse({ status: 'clear' }))
    const bridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), fetchImpl)

    await expect(bridge.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeMalformed)

    /* A non-JSON body is equally unreadable. */
    const html = vi.fn(async () => new Response('<html>502 Bad Gateway</html>', { status: 200 }))
    const htmlBridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), html)
    await expect(htmlBridge.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeMalformed)
  })

  it('refuses a DTC entry with no code, which cannot be shown or cleared', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ status: 'faults_found', dtcs: [{ description: 'no code' }] }))
    const bridge = liveObdBridgeFor(configFor('live', 'https://bridge.internal', 'secret'), fetchImpl)

    await expect(bridge.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeMalformed)
  })

  it('refuses when the transport says live but a credential is missing', async () => {
    const fetchImpl = vi.fn()
    const noToken = liveObdBridgeFor(configFor('live', 'https://bridge.internal', ''), fetchImpl)
    await expect(noToken.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeUnavailable)

    const noUrl = liveObdBridgeFor(configFor('live', '', 'secret'), fetchImpl)
    await expect(noUrl.rescan(COMMAND)).rejects.toBeInstanceOf(ObdBridgeUnavailable)

    expect(fetchImpl).not.toHaveBeenCalled()
  })
})

describe('adapter selection and the status surface', () => {
  it('keeps the default and the mock honest about what they are', () => {
    expect(unconfiguredObdBridge.name).toBe('unconfigured')
    expect(unconfiguredObdBridge.configured).toBe(false)
    expect(mockObdBridge.name).toBe('mock')
    expect(mockObdBridge.configured).toBe(false)
  })

  it('only calls the bridge configured when live AND both credentials are present', () => {
    expect(configFor('unconfigured', 'https://bridge.internal', 'secret').obdConfigured).toBe(false)
    expect(configFor('mock').obdConfigured).toBe(false)
    expect(configFor('live').obdConfigured).toBe(false)
    expect(configFor('live', 'https://bridge.internal').obdConfigured).toBe(false)
    expect(configFor('live', '', 'secret').obdConfigured).toBe(false)
    expect(configFor('live', 'https://bridge.internal', 'secret').obdConfigured).toBe(true)
  })

  it('reports the OBD row from the real config, never a hardcoded state', () => {
    const row = (transport: 'unconfigured' | 'mock' | 'live', url = '', token = '') =>
      buildAdapterRegistry(configFor(transport, url, token)).find((a) => a.id === 'obd')!

    expect(row('unconfigured').state).toBe('unconfigured')
    expect(row('unconfigured').requires).toContain('OBD_BRIDGE_URL')
    expect(row('mock').state).toBe('mock')
    expect(row('mock').requires).toEqual([])
    expect(row('live').state).toBe('unconfigured')
    expect(row('live').requires).toContain('OBD_BRIDGE_TOKEN')

    const live = row('live', 'https://bridge.internal', 'secret')
    expect(live.state).toBe('live')
    expect(live.configured).toBe(true)
    expect(live.requires).toEqual([])
  })
})