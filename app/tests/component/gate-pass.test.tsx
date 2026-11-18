import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { GatePass } from '@/screens/workshop/GatePass'

/** The barrier — the guard's screen (MM-09).
 *
 *  The delivery sign-off says the customer took the keys; this screen says
 *  when the car actually left. What is proven here is the layer above the
 *  transport: the screen shows the pass it is given, the scan the guard types
 *  reaches the API as the code they typed, the vehicle that left is named
 *  afterwards, and a role that may not edit job cards is not handed the
 *  scanner in the first place.
 *
 *  The write path itself — a pass that can only be spent once — is proven
 *  end to end against the database in `server/tests/gate-pass.test.ts`.
 */

const spies = vi.hoisted(() => ({
  scanGatePass: vi.fn(),
  issueGatePass: vi.fn(),
}))

vi.mock('@/screens/workshop/gate-pass-api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/workshop/gate-pass-api')>(
    '@/screens/workshop/gate-pass-api'
  )
  return { ...actual, ...spies }
})

const rows = vi.hoisted(() => ({
  gatePasses: [] as Record<string, unknown>[],
}))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: (rows as Record<string, Record<string, unknown>[]>)[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})


function pass(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    _id: '01JGATEPASS000000000000001',
    _version: 1,
    _createdAt: '2026-10-17T09:00:00.000Z',
    _updatedAt: '2026-10-17T09:00:00.000Z',
    jobCardId: '01JJOB0000000000000000001',
    code: 'H7KM2P9QRS',
    status: 'issued',
    expiresAt: '2026-10-18T09:00:00.000Z',
    vehicleLabel: 'Toyota Camry 2022',
    customerName: 'Ahmed Al-Rashid',
    jobCardCode: 'JC-4821',
    usedAt: null,
    ...over,
  }
}

describe('Gate Pass — the barrier (MM-09)', () => {
  it('names the vehicles waiting at the gate and the ones that have left', async () => {
    rows.gatePasses = [
      pass(),
      pass({
        _id: '01JGATEPASS000000000000002',
        code: 'M4TV8W2KZY',
        status: 'used',
        usedAt: '2026-10-17T11:30:00.000Z',
        vehicleLabel: 'Nissan Patrol 2021',
        customerName: 'Fatima Al-Zahrani',
        jobCardCode: 'JC-9012',
      }),
    ]

    renderWithProviders(<GatePass />, { role: 'advisor' })

    expect(await screen.findByRole('heading', { name: 'Gate Pass' })).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText(/H7KM2P9QRS/)).toBeInTheDocument()
    expect(screen.getByText('Nissan Patrol 2021')).toBeInTheDocument()
    expect(screen.getAllByText(/Released/).length).toBe(1)
    expect(screen.getAllByText(/Waiting at the gate/).length).toBe(1)
  })

  it('sends the code the guard typed to the API and names the vehicle that left', async () => {
    rows.gatePasses = []
    spies.scanGatePass.mockResolvedValue(
      pass({
        status: 'used',
        usedAt: '2026-10-17T11:30:00.000Z',
        vehicleLabel: 'Toyota Camry 2022',
        customerName: 'Ahmed Al-Rashid',
      })
    )

    const user = userEvent.setup()
    renderWithProviders(<GatePass />, { role: 'advisor' })
    await screen.findByRole('heading', { name: 'Gate Pass' })

    await user.type(screen.getByLabelText('Gate pass code'), 'H7KM2P9QRS')
    await user.click(screen.getByRole('button', { name: 'Release vehicle' }))

    await waitFor(() => expect(spies.scanGatePass).toHaveBeenCalledWith('H7KM2P9QRS'))
    expect(await screen.findByText('Vehicle released')).toBeInTheDocument()
    expect(screen.getAllByText(/Toyota Camry 2022/).length).toBeGreaterThan(0)
  })

  it('says plainly that a refused pass was not accepted', async () => {
    rows.gatePasses = []
    spies.scanGatePass.mockRejectedValue(new Error('This gate pass was already used.'))

    const user = userEvent.setup()
    renderWithProviders(<GatePass />, { role: 'advisor' })
    await screen.findByRole('heading', { name: 'Gate Pass' })

    await user.type(screen.getByLabelText('Gate pass code'), 'H7KM2P9QRS')
    await user.click(screen.getByRole('button', { name: 'Release vehicle' }))

    expect(await screen.findByText('The pass was not accepted')).toBeInTheDocument()
    expect(screen.getByText('This gate pass was already used.')).toBeInTheDocument()
  })

  it('does not hand the scanner to a role that may not edit job cards', async () => {
    rows.gatePasses = []

    renderWithProviders(<GatePass />, { role: 'customer' })
    await screen.findByRole('heading', { name: 'Gate Pass' })

    expect(screen.queryByLabelText('Gate pass code')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Release vehicle' })).not.toBeInTheDocument()
  })
})
