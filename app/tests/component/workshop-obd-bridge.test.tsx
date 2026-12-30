import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OBDDiagnostics } from '@/screens/workshop/OBDDiagnostics'
import { RepositoryError } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** The OBD scan-tool bridge is an external dependency (gov-access G-29): the
 *  live adapter posts to `{OBD_BRIDGE_URL}`, which no deployment has. The
 *  server refuses the command with a 503 `external_dependency_unavailable`,
 *  and the screen's whole job is to say that — never to fake a scan, and
 *  never to call an endpoint nobody named.
 *
 *  Nothing here contacts a bridge. The refusal is the one the server itself
 *  raises; what is proved is the state the screen enters when it gets one,
 *  and that no reading appears that was not taken. */

const state = vi.hoisted(() => ({
  rescan: vi.fn(),
  clearCodes: vi.fn(),
  readings: vi.fn(),
  integrations: vi.fn(),
}))

vi.mock('@/data/repository', async (original) => {
  const actual = await original<typeof import('@/data/repository')>()
  return {
    ...actual,
    get diagnostics() {
      return {
        rescan: state.rescan,
        clearCodes: state.clearCodes,
        readings: state.readings,
        integrations: state.integrations,
      }
    },
  }
})

/** The refusal the server raises when the bridge is not deployed. */
function bridgeRefused(): RepositoryError {
  return new RepositoryError(
    'external_dependency_unavailable',
    'The OBD scan-tool bridge is not deployed in this environment.',
    { status: 503 },
  )
}

beforeEach(() => {
  setViewportWidth(1280)
  state.rescan.mockReset().mockRejectedValue(bridgeRefused())
  state.clearCodes.mockReset().mockRejectedValue(bridgeRefused())
  state.readings.mockReset().mockResolvedValue({ rows: [] })
  state.integrations.mockReset().mockResolvedValue({
    integrations: [
      {
        id: 'obd_bridge',
        configured: false,
        dependency: 'OBD_BRIDGE_URL',
        requires: ['OBD_BRIDGE_URL'],
      },
    ],
  })
})

describe('OBDDiagnostics — the bridge is an external dependency', () => {
  it('says the bridge is not connected, in the server\'s words, when a command is refused', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')

    await user.click(screen.getByRole('button', { name: /Re-scan/ }))

    expect(await screen.findByText('OBD bridge not connected')).toBeInTheDocument()
    expect(
      screen.getByText('The OBD scan-tool bridge is not deployed in this environment.'),
    ).toBeInTheDocument()
    expect(state.rescan).toHaveBeenCalledTimes(1)
  })

  it('records the missing access this deployment needs', async () => {
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')

    expect(
      screen.getByText(/The OBD bridge is not configured in this deployment/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Commands refuse until it is connected; nothing is faked/)).toBeInTheDocument()
  })

  it('shows no reading it did not take', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')

    await user.click(screen.getByRole('button', { name: /Re-scan/ }))
    await screen.findByText('OBD bridge not connected')

    /* The DTC list on screen is the reference catalogue, not this car's
     * codes — and no scan result was invented to go with it. */
    expect(screen.getByText('Trouble code reference')).toBeInTheDocument()
    expect(screen.queryByText(/Scan complete/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/No trouble codes/i)).not.toBeInTheDocument()
  })

  it('clears codes through the same refusal, not through a faked command', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OBDDiagnostics />, { role: 'technician' })
    await screen.findAllByText('Toyota Camry 2021')

    await user.click(screen.getByRole('button', { name: /Clear codes/ }))

    expect(await screen.findByText('OBD bridge not connected')).toBeInTheDocument()
    expect(state.clearCodes).toHaveBeenCalledTimes(1)
  })
})
