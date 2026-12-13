import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { CustomerAppServiceTracking } from '@/screens/customer-app/CustomerApp'

/** The customer app ported onto the workshop-flow boards: `CustomerHome` and
 *  `CustomerJob`. What is pinned is what the port added on real data — the
 *  stage rail with one current step, the three shortcuts going somewhere
 *  real, and the approval action appearing only when the server says an
 *  estimate waits on this customer, for this job. */

const live = vi.hoisted(() => ({
  api: null as {
    list: ReturnType<typeof vi.fn>
    openApproval: ReturnType<typeof vi.fn>
    payOnline: ReturnType<typeof vi.fn>
  } | null,
  navigate: vi.fn(),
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

vi.mock('react-router', async (importOriginal) => {
  const mod = await importOriginal<typeof import('react-router')>()
  return { ...mod, useNavigate: () => live.navigate }
})

const NO_PICKUP = { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null }
const APPROVAL = { estimateId: 'e1', estimateCode: 'EST-77', linkExpiresAt: '2026-11-01T00:00:00.000Z' }

function card(overrides: Record<string, unknown>) {
  return {
    jobCardId: '01JOB000000000000000000001',
    code: 'A3F8B2C1',
    vehicleLabel: 'Toyota Camry 2022',
    stage: 'estimate',
    approval: null,
    pickup: NO_PICKUP,
    invoices: [],
    ...overrides,
  }
}

beforeEach(() => {
  live.navigate.mockReset()
  live.api = { list: vi.fn(), openApproval: vi.fn(), payOnline: vi.fn() }
})

async function home() {
  const { CustomerAppHome } = await import('@/screens/customer-app/CustomerApp')
  return renderWithProviders(<CustomerAppHome />, { role: 'customer', route: '/customer-app/home' })
}

async function tracking() {
  const { CustomerAppServiceTracking } = await import('@/screens/customer-app/CustomerApp')
  return renderWithProviders(<CustomerAppServiceTracking />, { role: 'customer', route: '/customer-app/service-tracking' })
}

describe('CustomerHome', () => {
  it('greets the customer, shows the stage rail with exactly one current step, and the four quick actions', async () => {
    live.api!.list.mockResolvedValue({ cards: [] })
    await home()
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    /* `find`, not `get`: the rail renders inside `activeJob`, which comes from
     * `useCollection('jobs')` — so it has always waited on a resolved read,
     * while the heading is there on the first paint. The fixtures now arrive
     * through a dynamic import (`data/repository/deferred-fixtures.ts`), one
     * microtask later than they used to, which is enough to lose a race this
     * assertion was only ever winning by luck. */
    const rail = await screen.findByRole('list', { name: 'Service stages' })
    expect(within(rail).getAllByRole('listitem')).toHaveLength(6)
    expect(rail.querySelectorAll('[aria-current="step"]')).toHaveLength(1)

    const shortcuts = screen.getByRole('navigation', { name: 'Quick actions' })
    expect(within(shortcuts).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/customer-portal/booking',
      '/customer-app/service-tracking',
      '/customer-app/orders',
      '/customer-app/appointments',
    ])
  })

  it('shows the approval card only when the server says an estimate is waiting, and opens the minted link', async () => {
    live.api!.list.mockResolvedValue({ cards: [card({ approval: APPROVAL })] })
    live.api!.openApproval.mockResolvedValue({ path: '/estimate-approval?token=abc', expiresAt: APPROVAL.linkExpiresAt })
    await home()
    expect(await screen.findByText('Approval needed')).toBeInTheDocument()
    expect(screen.getByText('EST-77')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Review and approve' }))
    await waitFor(() => expect(live.navigate).toHaveBeenCalledWith('/estimate-approval?token=abc'))
  })

  it('fixture build (no API): no approval card is drawn', async () => {
    live.api = null
    await home()
    expect(await screen.findByRole('list', { name: 'Service stages' })).toBeInTheDocument()
    expect(screen.queryByText('Approval needed')).not.toBeInTheDocument()
  })
})

describe('CustomerJob (service tracking)', () => {
  it('offers "Review and approve" when this job has an estimate waiting', async () => {
    live.api!.list.mockResolvedValue({ cards: [card({ approval: APPROVAL })] })
    await tracking()
    expect(await screen.findByRole('button', { name: 'Review and approve' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/customer-app/home')
  })

  it('counts the stages before the current one as complete, matching the timeline\'s "Done" labels', async () => {
    /* It used to count the stage the car is in as complete too, so the
     * summary read one stage ahead of the timeline beneath it. */
    live.api!.list.mockResolvedValue({ cards: [] })
    await tracking()
    const timeline = await screen.findByRole('list', { name: 'Progress' })
    const steps = within(timeline).getAllByRole('listitem')
    const done = within(timeline).queryAllByText('Done').length
    expect(within(timeline).getAllByText('In progress')).toHaveLength(1)
    expect(screen.getByText(`${done} / ${steps.length}`)).toBeInTheDocument()
  })

  it('does not offer another job’s approval on this job', async () => {
    live.api!.list.mockResolvedValue({ cards: [card({ code: 'SOMEOTHER', approval: APPROVAL })] })
    await tracking()
    expect(await screen.findByText('Progress')).toBeInTheDocument()
    await waitFor(() => expect(live.api!.list).toHaveBeenCalled())
    // Let the work query settle, so the absence below is after the data, not before it.
    await act(async () => {
      await live.api!.list.mock.results[0].value
    })
    expect(screen.queryByRole('button', { name: 'Review and approve' })).not.toBeInTheDocument()
  })
})
