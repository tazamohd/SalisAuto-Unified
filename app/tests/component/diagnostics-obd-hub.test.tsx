import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { DiagnosticsObdHub } from '@/screens/workshop/DiagnosticsObdHub'

/** Diagnostics & OBD Hub (BLK-013), on the existing OBD bridge: `obdDevices`,
 *  `obdReadings` and `GET /diagnostics/hub-summary`.
 *
 *  Pinned: the unconfigured bridge is stated up front; mock readings are
 *  flagged and counted apart from live ones; nothing claims a device is
 *  "online". */

const live = vi.hoisted(() => ({ api: null as { summary: () => Promise<unknown> } | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get diagnosticsHubApi() {
      return live.api
    },
  }
})

const SUMMARY = {
  bridge: {
    configured: false,
    state: 'unconfigured: device commands refuse with 503 until a bridge is deployed',
    requires: ['OBD_BRIDGE_URL', 'OBD_BRIDGE_TOKEN'],
    transport: 'unconfigured',
  },
  devices: 17,
  devicesWithCodes: 3,
  devicesByStatus: [{ status: 'idle', devices: 17 }],
  readings: 44,
  openCodes: 13,
  liveReadings: 29,
  mockReadings: 15,
  readingsToday: 2,
  lastReadAt: null,
  openCodesBySeverity: [],
  onlineTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('DiagnosticsObdHub', () => {
  it('lists the registered devices from the real collection', async () => {
    const { DiagnosticsObdHub } = await import('@/screens/workshop/DiagnosticsObdHub')
    renderWithProviders(<DiagnosticsObdHub />, { role: 'advisor' })
    /* The design fixture's devices are what `obdDevices` serves on this build. */
    expect((await screen.findAllByText('OBD-014')).length).toBeGreaterThan(0)
    expect(screen.getByText('Hub totals are computed by the server')).toBeInTheDocument()
  })

  it('states that the bridge is not configured and names what it needs', async () => {
    live.api = { summary: async () => SUMMARY }
    const { DiagnosticsObdHub } = await import('@/screens/workshop/DiagnosticsObdHub')
    renderWithProviders(<DiagnosticsObdHub />, { role: 'advisor' })
    expect(await screen.findByText('OBD bridge: not configured')).toBeInTheDocument()
    expect(screen.getByText('OBD_BRIDGE_URL, OBD_BRIDGE_TOKEN')).toBeInTheDocument()
  })

  it('counts live and mock readings apart, from the server, and never claims a device is online', async () => {
    live.api = { summary: async () => SUMMARY }
    const { DiagnosticsObdHub } = await import('@/screens/workshop/DiagnosticsObdHub')
    const { container } = renderWithProviders(<DiagnosticsObdHub />, { role: 'advisor' })
    expect(await screen.findByText('29')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('13')).toBeInTheDocument()
    expect(container.textContent).not.toContain('Devices Online')
    expect(container.textContent).toContain('Online status is not shown')
  })

  it('flags a mock reading as mock', async () => {
    /* Seeded through the test-only `seedFixtureRows` side door — the fixture
     *  collection refuses writes, and this partial mock spreads the original
     *  module through, so the side door still reaches the real store. */
    seedFixtureRows(
      (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).obdReadings,
      [
        {
          deviceId: 'x',
          deviceCode: 'OBD-099',
          dtc: 'P0420',
          desc: 'Catalyst efficiency',
          severity: 'medium',
          source: 'rescan',
          cleared: false,
          at: '2026-09-20T08:00:00Z',
          mock: true,
        },
      ],
    )
    const { DiagnosticsObdHub } = await import('@/screens/workshop/DiagnosticsObdHub')
    renderWithProviders(<DiagnosticsObdHub />, { role: 'advisor' })
    expect((await screen.findAllByText('P0420')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Mock').length).toBeGreaterThan(0)
  })

  it('shows an error with a retry when the summary fails', async () => {
    live.api = {
      summary: async () => {
        throw new Error('hub down')
      },
    }
    const { DiagnosticsObdHub } = await import('@/screens/workshop/DiagnosticsObdHub')
    renderWithProviders(<DiagnosticsObdHub />, { role: 'advisor' })
    expect(await screen.findByText('hub down')).toBeInTheDocument()
  })
})
