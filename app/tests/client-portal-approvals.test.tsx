import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { useLocation } from 'react-router'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClientPortalApprovals } from '@/screens/portals/client/ClientPortalApprovals'

/** `ClientPortalApprovals` — the estimates a customer has been sent to approve.
 *
 *  Estimates are read through a mocked `usePagedCollection`. The screen asks
 *  the server for `status = sent` only, sorts each row into awaiting / signed /
 *  past validity from the fields the API returns, counts them only when the
 *  list holds every row, and hands approval to `CustomerApproval`'s
 *  one-time-code flow rather than signing anything itself. */

const state = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  total: 0,
  lowerBound: false,
  queries: [] as unknown[],
}))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: (_key: string, query: unknown) => {
      state.queries.push(query)
      return {
        data: {
          rows: state.rows,
          page: { page: 1, pageSize: 200, total: state.total, totalPages: 1, totalIsLowerBound: state.lowerBound },
        },
        isLoading: false,
        isError: false,
        error: null,
        refetch: () => undefined,
      }
    },
  }
})

const { ClientPortalApprovals } = await import('@/screens/portals/client/ClientPortalApprovals')

function estimate(code: string, over: Record<string, unknown> = {}) {
  return {
    _id: `01J${code}`,
    _createdAt: '2026-11-01T08:00:00.000Z',
    id: code,
    cust: 'Gulf Logistics',
    veh: 'Isuzu D-Max 2023',
    amount: '',
    status: 'sent',
    totalHalalas: 286_000,
    validUntil: '2099-01-01T00:00:00.000Z',
    customerSignedAt: null,
    ...over,
  }
}

beforeEach(() => {
  state.rows = [
    estimate('EST-0001'),
    estimate('EST-0002', { totalHalalas: 142_000 }),
    estimate('EST-0003', { customerSignedAt: '2026-11-02T09:00:00.000Z' }),
    estimate('EST-0004', { validUntil: '2026-01-01T00:00:00.000Z' }),
  ]
  state.total = 4
  state.lowerBound = false
  state.queries = []
})

afterEach(() => {
  vi.clearAllMocks()
})

const table = () => within(screen.getByRole('table', { name: 'Estimates awaiting approval' }))
const tile = (name: string) => within(screen.getByRole('group', { name }))

function Where() {
  const location = useLocation()
  return <output aria-label="location">{`${location.pathname}${location.search}`}</output>
}

function WithLocation() {
  return (
    <>
      <ClientPortalApprovals />
      <Where />
    </>
  )
}

describe('ClientPortalApprovals', () => {
  it('asks the server for sent estimates only', () => {
    renderScreen(ClientPortalApprovals, { role: 'customer' })
    expect(state.queries[0]).toMatchObject({ filter: { status: 'sent' } })
  })

  it('counts awaiting, signed and lapsed estimates and adds the awaiting totals in halalas', () => {
    renderScreen(ClientPortalApprovals, { role: 'customer' })

    expect(tile('Awaiting your decision').getByText('2')).toBeInTheDocument()
    // 2,860.00 + 1,420.00, from the server's integer totals.
    expect(tile('Value awaiting').getByText('4,280.00 SAR')).toBeInTheDocument()
    expect(tile('Signed by you').getByText('1')).toBeInTheDocument()
    expect(tile('Past validity').getByText('1')).toBeInTheDocument()
  })

  it('marks each row with where it stands', () => {
    renderScreen(ClientPortalApprovals, { role: 'customer' })

    expect(table().getAllByText('Awaiting your approval')).toHaveLength(2)
    expect(table().getByText('Signed · with the workshop')).toBeInTheDocument()
    expect(table().getByText('Past its validity date')).toBeInTheDocument()
  })

  it('offers approval only on an unsigned, unexpired estimate', () => {
    renderScreen(ClientPortalApprovals, { role: 'customer' })

    expect(screen.getByRole('button', { name: 'Review and approve EST-0001' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Review and approve EST-0002' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review and approve EST-0003' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Review and approve EST-0004' })).toBeNull()
    expect(screen.getByRole('button', { name: 'View estimate EST-0003' })).toBeInTheDocument()
  })

  it('hands approval to the customer one-time-code screen for that estimate', () => {
    renderScreen(WithLocation, { role: 'customer' })

    fireEvent.click(screen.getByRole('button', { name: 'Review and approve EST-0001' }))
    expect(screen.getByLabelText('location')).toHaveTextContent('/customer-approval?estimate=01JEST-0001')
  })

  it('withholds the counts when the list holds fewer estimates than the server has', () => {
    state.total = 250
    renderScreen(ClientPortalApprovals, { role: 'customer' })

    expect(screen.getByText(/estimates are loaded\. The counts need all of them/)).toBeInTheDocument()
    expect(tile('Awaiting your decision').getByText('—')).toBeInTheDocument()
    expect(screen.queryByText('4,280.00 SAR')).toBeNull()
  })

  it('shows no value when an awaiting row carries no server total', () => {
    state.rows = [estimate('EST-0001'), estimate('EST-0002', { totalHalalas: undefined })]
    state.total = 2
    renderScreen(ClientPortalApprovals, { role: 'customer' })

    expect(tile('Awaiting your decision').getByText('2')).toBeInTheDocument()
    expect(tile('Value awaiting').getByText('—')).toBeInTheDocument()
  })

  it('says so when nothing is waiting', () => {
    state.rows = []
    state.total = 0
    renderScreen(ClientPortalApprovals, { role: 'customer' })

    expect(screen.getByText('Nothing is waiting for your approval')).toBeInTheDocument()
  })

  it('states the approval modes the portal does not offer', () => {
    renderScreen(ClientPortalApprovals, { role: 'customer' })
    expect(screen.getByText(/Approving line by line, automatic approval under a limit and a credit limit are not offered/)).toBeInTheDocument()
  })
})

describe('ClientPortalApprovals — phone', () => {
  beforeEach(() => setViewportWidth(390))
  afterEach(() => setViewportWidth(1280))

  it('lists each estimate as a card with its action across the foot', async () => {
    renderScreen(ClientPortalApprovals, { role: 'customer' })
    expect(screen.getByRole('heading', { level: 1, name: 'Estimate approvals' })).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getAllByText('EST-0001').length).toBeGreaterThan(0)
    const review = screen.getByRole('button', { name: 'Review and approve EST-0001' })
    expect(review.className).toContain('w-full')
  })
})
