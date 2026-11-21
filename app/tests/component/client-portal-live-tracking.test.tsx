import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClientPortalLiveTracking } from '@/screens/portals/client/ClientPortalLiveTracking'

/** Client portal · Live Tracking. Besides the progress rail, the page carries
 *  the customer's three work cards — Approval needed, Ready for pickup (the
 *  gate-pass code) and the invoice balance — by reusing `CustomerWorkCards`,
 *  so the code and every figure are the server's `GET /customer-app/work`. */

const live = vi.hoisted(() => ({
  api: null as {
    list: ReturnType<typeof vi.fn>
    openApproval: ReturnType<typeof vi.fn>
    payOnline: ReturnType<typeof vi.fn>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerWorkApi() {
      return live.api
    },
  }
})

const NO_PICKUP = { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null }

/** The `jobs` collection behind the progress rail. Only its failure matters
 *  here, so the rows stay empty and `fails` is the one switch. */
const jobs = vi.hoisted(() => ({ fails: false }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...mod,
    useCollection: (key: string, ...rest: unknown[]) =>
      key === 'jobs' && jobs.fails
        ? { data: [], isLoading: false, isError: true, error: new Error('The server could not be reached.'), refetch: () => undefined }
        : (mod.useCollection as (key: string, ...rest: unknown[]) => unknown)(key, ...rest),
  }
})

beforeEach(() => {
  live.api = { list: vi.fn(), openApproval: vi.fn(), payOnline: vi.fn() }
  jobs.fails = false
})

async function mount() {
  const { ClientPortalLiveTracking } = await import('@/screens/portals/client/ClientPortalLiveTracking')
  return renderWithProviders(<ClientPortalLiveTracking />, { role: 'customer' })
}

describe('ClientPortalLiveTracking work cards', () => {
  it('shows the approval card, the pickup code and the server balance under the tracking', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        {
          jobCardId: '01JOB000000000000000000001',
          code: 'JC-1001',
          vehicleLabel: 'Toyota Camry 2022',
          stage: 'estimate',
          approval: { estimateId: 'e1', estimateCode: 'EST-77', linkExpiresAt: '2026-11-01T00:00:00.000Z' },
          pickup: NO_PICKUP,
          invoices: [],
        },
        {
          jobCardId: '01JOB000000000000000000002',
          code: 'JC-1002',
          vehicleLabel: 'Honda Accord 2020',
          stage: 'invoiced',
          approval: null,
          pickup: { ...NO_PICKUP, state: 'issued', code: 'K7M2Q9XA4B', expiresAt: '2026-11-01T00:00:00.000Z' },
          invoices: [
            { id: 'i1', code: 'INV-9', status: 'partial', totalHalalas: 20_000, paidHalalas: 5_000, balanceHalalas: 15_000 },
          ],
        },
      ],
    })
    await mount()
    expect(await screen.findByText('Approval needed')).toBeInTheDocument()
    expect(screen.getByText('EST-77')).toBeInTheDocument()
    expect(screen.getByText('Ready for pickup')).toBeInTheDocument()
    expect(screen.getByText('K7M2Q9XA4B')).toBeInTheDocument()
    expect(screen.getByText('INV-9')).toBeInTheDocument()
    expect(screen.getByText('Balance')).toBeInTheDocument()
    expect(live.api!.list).toHaveBeenCalledTimes(1)
  })

  it('withholds the code and says why while the invoice is unpaid', async () => {
    live.api!.list.mockResolvedValue({
      cards: [
        {
          jobCardId: '01JOB000000000000000000003',
          code: 'JC-1003',
          vehicleLabel: 'Kia Sportage 2021',
          stage: 'delivery',
          approval: null,
          pickup: { ...NO_PICKUP, state: 'not_issued', reason: 'awaiting_payment' },
          invoices: [],
        },
      ],
    })
    await mount()
    expect(await screen.findByText('Ready for pickup')).toBeInTheDocument()
    expect(
      screen.getByText('Your pickup code has not been issued yet. It is released once your invoice is paid.'),
    ).toBeInTheDocument()
  })

  it('shows no work cards on a build without the API, and the tracking still renders', async () => {
    live.api = null
    await mount()
    expect(await screen.findByText('Live Tracking')).toBeInTheDocument()
    expect(screen.queryByText('Approval needed')).not.toBeInTheDocument()
    expect(screen.queryByText('Ready for pickup')).not.toBeInTheDocument()
  })

  /** The two reads are independent: the rail comes from the `jobs` collection
   *  and the cards from `GET /customer-app/work`. A customer whose car is
   *  waiting on its pickup code still needs the code when the jobs request
   *  fails, so the error belongs beside the cards and not instead of them. */
  it('still shows the pickup code when the jobs collection fails', async () => {
    jobs.fails = true
    live.api!.list.mockResolvedValue({
      cards: [
        {
          jobCardId: '01JOB000000000000000000009',
          code: 'JC-1009',
          vehicleLabel: 'Toyota Camry',
          stage: 'delivery',
          approval: null,
          pickup: { state: 'issued', code: 'G7H2K4', expiresAt: '2026-11-01T10:00:00.000Z', usedAt: null, reason: null },
          invoices: [],
        },
      ],
    })
    await mount()
    expect(await screen.findByText('G7H2K4')).toBeInTheDocument()
  })
})
