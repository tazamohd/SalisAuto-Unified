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
  it('draws the five stages with exactly one current step, and the three shortcuts', async () => {
    live.api!.list.mockResolvedValue({ cards: [] })
    await home()
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    /* `find`, not `get`: the rail waits on the jobs read, while the heading is
     * there on the first paint. */
    const rail = await screen.findByRole('list', { name: 'Service stages' })
    expect(within(rail).getAllByRole('listitem').map((step) => step.textContent)).toEqual([
      'Check-in — In progress',
      'Inspection — Pending',
      'Approval — Pending',
      'Repair — Pending',
      'Ready — Pending',
    ])
    expect(rail.querySelectorAll('[aria-current="step"]')).toHaveLength(1)

    const shortcuts = screen.getByRole('navigation', { name: 'Quick actions' })
    expect(within(shortcuts).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/customer-portal/booking',
      '/customer-app/orders',
      '/portal-communications',
    ])
  })

  it('names what waits for approval, marks that stage, and opens the minted link', async () => {
    const items = [{ description: 'Rear brake pads', descriptionAr: 'فحمات خلفية' }]
    live.api!.list.mockResolvedValue({ cards: [card({ approval: { ...APPROVAL, items } })] })
    live.api!.openApproval.mockResolvedValue({ path: '/estimate-approval?token=abc', expiresAt: APPROVAL.linkExpiresAt })
    await home()
    expect(await screen.findByRole('heading', { name: '1 item needs your approval' })).toBeInTheDocument()
    expect(screen.getByText('Rear brake pads')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Service stages' })).getByText('Awaiting your approval')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Review and respond' }))
    await waitFor(() => expect(live.navigate).toHaveBeenCalledWith('/estimate-approval?token=abc'))
  })

  it('shows every job that waits, and marks no stage for another car’s estimate', async () => {
    const two = [
      { description: 'Rear brake pads', descriptionAr: null },
      { description: 'Air filter', descriptionAr: null },
    ]
    live.api!.list.mockResolvedValue({
      cards: [
        card({ jobCardId: 'J-A', code: 'OTHER1', approval: { ...APPROVAL, items: two } }),
        card({ jobCardId: 'J-B', code: 'OTHER2', approval: { ...APPROVAL, items: [] } }),
      ],
    })
    await home()
    expect(await screen.findByRole('heading', { name: '2 items need your approval' })).toBeInTheDocument()
    expect(screen.getByText('Rear brake pads, Air filter')).toBeInTheDocument()
    // An estimate with no lines is named by its number.
    expect(screen.getByRole('heading', { name: 'An estimate needs your approval' })).toBeInTheDocument()
    expect(screen.getByText('EST-77')).toBeInTheDocument()
    expect(screen.queryByText('Awaiting your approval')).not.toBeInTheDocument()
  })

  it('says so, with a retry, when the approvals cannot be read', async () => {
    live.api!.list.mockRejectedValue(new Error('down'))
    await home()
    expect(await screen.findByText('We could not check whether anything needs your approval.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('fixture build (no API): no approval card is drawn', async () => {
    live.api = null
    await home()
    expect(await screen.findByRole('list', { name: 'Service stages' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review and respond' })).not.toBeInTheDocument()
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
