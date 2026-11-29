import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderScreen } from '../helpers/render'

/** Staff Performance Review (`Staff-Performance-Review`, BLK-013 pack U) on a
 *  live build.
 *
 *  Two sections, two audiences: the management list for a role holding
 *  `performance:v`, and "My reviews" for every staff member. The collection
 *  hooks and the three bespoke calls (`submitReview`, `acknowledgeReview`,
 *  `useMyReviews`) are mocked so each state is reached on purpose. The rules
 *  — no self-review, every criterion rated at submit, identity-only
 *  acknowledgement, no drafts shown to their subject — are the server's and are
 *  proven in `server/tests/performance-reviews.test.ts`.
 */

type Read = {
  rows: Record<string, unknown>[]
  isLoading: boolean
  isError: boolean
  error: { message: string } | null
}

const state = vi.hoisted(() => ({
  reviews: { rows: [], isLoading: false, isError: false, error: null } as Read,
  criteria: { rows: [], isLoading: false, isError: false, error: null } as Read,
  mine: { rows: [], isLoading: false, isError: false, error: null } as Read,
  employees: [] as Record<string, unknown>[],
}))
const refetchReviews = vi.hoisted(() => vi.fn())
const refetchMine = vi.hoisted(() => vi.fn())
const update = vi.hoisted(() => vi.fn())
const submit = vi.hoisted(() => vi.fn())
const acknowledge = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    usePagedCollection: () => {
      const s = state.reviews
      return {
        data: s.isLoading || s.isError ? undefined : { rows: s.rows, page: { page: 1, pageSize: 200, total: s.rows.length, totalPages: 1 } },
        isLoading: s.isLoading,
        isError: s.isError,
        error: s.error,
        refetch: refetchReviews,
      }
    },
    useCollection: (key: string) => {
      if (key === 'employees') return { data: state.employees, isLoading: false, isError: false, error: null, refetch: vi.fn() }
      const s = state.criteria
      return { data: s.isLoading || s.isError ? undefined : s.rows, isLoading: s.isLoading, isError: s.isError, error: s.error, refetch: vi.fn() }
    },
    useUpdate: () => ({ mutateAsync: update, isPending: false }),
    useCreate: () => ({ mutateAsync: vi.fn(), isPending: false }),
  }
})

vi.mock('@/screens/hr/performance-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/performance-api')>()
  return {
    ...actual,
    submitReview: submit,
    acknowledgeReview: acknowledge,
    useMyReviews: () => {
      const s = state.mine
      return {
        data: s.isLoading || s.isError ? undefined : { rows: s.rows, criteria: CRITERIA_LABELS },
        isLoading: s.isLoading,
        isError: s.isError,
        error: s.error,
        refetch: refetchMine,
      }
    },
  }
})

const CRITERIA_LABELS = [
  { code: 'QUALITY', label: 'Quality of work', labelAr: 'جودة العمل', active: true },
  { code: 'TEAMWORK', label: 'Teamwork', labelAr: 'العمل الجماعي', active: true },
]

const { StaffPerformanceReview } = await import('@/screens/hr/StaffPerformanceReview')

function criterion(code: string, label: string, sort: number) {
  return { _id: `01CRIT${code}`, code, label, labelAr: null, description: null, sort, active: true }
}

function review(over: Record<string, unknown> = {}) {
  return {
    _id: '01REVIEW0001',
    _version: 1,
    employeeId: '01EMP0001',
    employeeName: 'Ahmed Al-Rashid',
    reviewerId: '01USERHR',
    reviewerName: 'HR Manager',
    periodStart: '2026-04-01',
    periodEnd: '2026-06-30',
    ratings: {},
    averageRating: null,
    comments: null,
    employeeComment: null,
    status: 'draft',
    submittedAt: null,
    acknowledgedAt: null,
    ...over,
  }
}

beforeEach(() => {
  state.reviews = { rows: [review()], isLoading: false, isError: false, error: null }
  state.criteria = {
    rows: [criterion('QUALITY', 'Quality of work', 10), criterion('TEAMWORK', 'Teamwork', 20)],
    isLoading: false,
    isError: false,
    error: null,
  }
  state.mine = { rows: [], isLoading: false, isError: false, error: null }
  state.employees = []
  update.mockResolvedValue(review())
  submit.mockResolvedValue(review({ status: 'submitted' }))
  acknowledge.mockResolvedValue(review({ status: 'acknowledged' }))
})

afterEach(() => vi.clearAllMocks())

describe('the management list', () => {
  it('shows a dash, never a zero, for an unrated review', () => {
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getAllByText('Ahmed Al-Rashid').length).toBeGreaterThan(0)
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
    expect(screen.queryByText('0.0')).not.toBeInTheDocument()
  })

  it('shows the loading state', () => {
    state.reviews = { rows: [], isLoading: true, isError: false, error: null }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('Loading reviews...')).toBeInTheDocument()
  })

  it('shows an error with a Retry that re-reads', () => {
    state.reviews = { rows: [], isLoading: false, isError: true, error: { message: 'Reviews failed to load.' } }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('Reviews failed to load.')).toBeInTheDocument()
    const alert = screen.getByText('Reviews failed to load.').closest('[role="alert"]') as HTMLElement
    fireEvent.click(within(alert).getByRole('button', { name: /Retry/ }))
    expect(refetchReviews).toHaveBeenCalled()
  })

  it('shows the empty state with no reviews', () => {
    state.reviews = { rows: [], isLoading: false, isError: false, error: null }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('No reviews yet')).toBeInTheDocument()
  })

  it('says whose job it is when no criteria are configured, and offers HR the form', () => {
    state.criteria = { rows: [], isLoading: false, isError: false, error: null }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getAllByText('No review criteria configured').length).toBeGreaterThan(0)
    expect(screen.getByText('HR sets the criteria reviews are rated on.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add criterion/ })).toBeInTheDocument()
  })
})

describe('rating and submitting', () => {
  it('keeps Submit disabled until every criterion is rated, and saves a draft', async () => {
    state.reviews = { rows: [review({ ratings: { QUALITY: 4 }, averageRating: 4 })], isLoading: false, isError: false, error: null }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    fireEvent.click(screen.getAllByRole('button', { name: /Open/ })[0]!)
    expect(screen.getByRole('button', { name: /Submit review/ })).toBeDisabled()
    expect(screen.getByText('Rate every criterion to submit.')).toBeInTheDocument()

    const group = screen.getByRole('radiogroup', { name: 'Rating for Teamwork' })
    fireEvent.click(within(group).getByRole('radio', { name: '5 out of 5' }))
    fireEvent.click(screen.getByRole('button', { name: /Save draft/ }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ id: '01REVIEW0001', patch: { ratings: { QUALITY: 4, TEAMWORK: 5 }, comments: '' } }),
    )
  })

  it('submits a fully rated draft through the action, not a PATCH', async () => {
    state.reviews = {
      rows: [review({ ratings: { QUALITY: 4, TEAMWORK: 3 }, averageRating: 3.5 })],
      isLoading: false,
      isError: false,
      error: null,
    }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getAllByText('3.5').length).toBeGreaterThan(0)
    fireEvent.click(screen.getAllByRole('button', { name: /Open/ })[0]!)
    const button = screen.getByRole('button', { name: /Submit review/ })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(submit).toHaveBeenCalledWith('01REVIEW0001'))
    expect(update).not.toHaveBeenCalled()
  })

  it('offers no Submit to a manager on someone else’s draft', () => {
    state.reviews = { rows: [review({ ratings: { QUALITY: 4, TEAMWORK: 3 } })], isLoading: false, isError: false, error: null }
    renderScreen(StaffPerformanceReview, { role: 'manager' })
    fireEvent.click(screen.getAllByRole('button', { name: /Open/ })[0]!)
    expect(screen.queryByRole('button', { name: /Submit review/ })).not.toBeInTheDocument()
  })
})

describe('my reviews', () => {
  it('hides the management list from a technician and shows only their own', () => {
    state.mine = {
      rows: [review({ _id: '01REVIEWMINE', employeeName: 'Saeed Al-Zahrani', status: 'submitted', ratings: { QUALITY: 4, TEAMWORK: 5 }, averageRating: 4.5 })],
      isLoading: false,
      isError: false,
      error: null,
    }
    renderScreen(StaffPerformanceReview, { role: 'technician' })
    expect(screen.queryByText('Reviews', { selector: 'h2' })).not.toBeInTheDocument()
    expect(screen.getByText('My reviews')).toBeInTheDocument()
    expect(screen.getByText('Quality of work')).toBeInTheDocument()
    expect(screen.getByText('4.5')).toBeInTheDocument()
  })

  it('acknowledges a submitted review with the optional comment', async () => {
    state.mine = {
      rows: [review({ _id: '01REVIEWMINE', status: 'submitted', ratings: { QUALITY: 4 } })],
      isLoading: false,
      isError: false,
      error: null,
    }
    renderScreen(StaffPerformanceReview, { role: 'technician' })
    fireEvent.change(screen.getByLabelText('Your comment (optional)'), { target: { value: 'Thanks.' } })
    fireEvent.click(screen.getByRole('button', { name: /Acknowledge/ }))
    await waitFor(() => expect(acknowledge).toHaveBeenCalledWith('01REVIEWMINE', 'Thanks.'))
  })

  it('shows loading, error with Retry, and empty for my reviews', () => {
    state.mine = { rows: [], isLoading: true, isError: false, error: null }
    const first = renderScreen(StaffPerformanceReview, { role: 'technician' })
    expect(screen.getByText('Loading your reviews...')).toBeInTheDocument()
    first.unmount()

    state.mine = { rows: [], isLoading: false, isError: true, error: { message: 'Could not read your reviews.' } }
    const second = renderScreen(StaffPerformanceReview, { role: 'technician' })
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }))
    expect(refetchMine).toHaveBeenCalled()
    second.unmount()

    state.mine = { rows: [], isLoading: false, isError: false, error: null }
    renderScreen(StaffPerformanceReview, { role: 'technician' })
    expect(screen.getByText('No reviews have been shared with you yet')).toBeInTheDocument()
  })
})

describe('in Arabic', () => {
  it('renders the Arabic title and criterion labels', () => {
    state.mine = {
      rows: [review({ _id: '01REVIEWMINE', status: 'acknowledged', ratings: { QUALITY: 4 } })],
      isLoading: false,
      isError: false,
      error: null,
    }
    renderScreen(StaffPerformanceReview, { role: 'technician', language: 'ar' })
    expect(screen.getByText(arabic('Staff Performance Review'))).toBeInTheDocument()
    expect(screen.getByText(arabic('My reviews'))).toBeInTheDocument()
    expect(screen.getByText('جودة العمل')).toBeInTheDocument()
  })
})

/** Section 2 — Staff Performance Review on a phone (390x844).
 *
 *  The desk work — the criteria catalogue and the new-review form — stood
 *  between the status filter and the reviews themselves, which on a phone is
 *  two screens of scroll before the first review. On a phone the reviews come
 *  first, the opened one right under the list, and the 1–5 rating circles grow
 *  from 32px to the 44px touch floor. */
describe('the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  /** True when `first` comes before `second` in document order. */
  const precedes = (first: Element, second: Element) =>
    (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

  it('puts the reviews ahead of the criteria catalogue and the new-review form', () => {
    setViewportWidth(390)
    renderScreen(StaffPerformanceReview, { role: 'hr' })

    const list = screen.getAllByText('Ahmed Al-Rashid')[0]!
    const catalogue = screen.getByText('Review criteria')
    expect(precedes(list, catalogue)).toBe(true)
    /* The status filter is the phone's pill rail, not the desktop chip row. */
    const rail = screen.getByRole('tablist', { name: 'Filter reviews by status' })
    expect(within(rail).getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true')
  })

  it('keeps the catalogue ahead of the reviews on a desktop', () => {
    renderScreen(StaffPerformanceReview, { role: 'hr' })

    const list = screen.getAllByText('Ahmed Al-Rashid')[0]!
    const catalogue = screen.getByText('Review criteria')
    expect(precedes(catalogue, list)).toBe(true)
    expect(screen.queryByRole('tablist', { name: 'Filter reviews by status' })).not.toBeInTheDocument()
  })

  it('rates on 44px targets in the opened review', () => {
    setViewportWidth(390)
    renderScreen(StaffPerformanceReview, { role: 'hr' })

    fireEvent.click(screen.getAllByRole('button', { name: /Open/ })[0]!)
    const group = screen.getByRole('radiogroup', { name: /Quality of work/ })
    const three = within(group).getByRole('radio', { name: '3 out of 5' })
    expect(three.className).toMatch(/h-11/)

    /* The two actions are full-width, 52px buttons rather than a right-aligned
     * pair of small ones. */
    const save = screen.getByRole('button', { name: /Save draft/ })
    expect(save.className).toMatch(/h-13/)
    expect(save.className).toMatch(/w-full/)
  })

  it('keeps the 32px rating row and the small actions on a desktop', () => {
    renderScreen(StaffPerformanceReview, { role: 'hr' })

    fireEvent.click(screen.getAllByRole('button', { name: /Open/ })[0]!)
    const group = screen.getByRole('radiogroup', { name: /Quality of work/ })
    expect(within(group).getByRole('radio', { name: '3 out of 5' }).className).toMatch(/h-8/)
    expect(screen.getByRole('button', { name: /Save draft/ }).className).not.toMatch(/w-full/)
  })

  it('keeps the loading, empty and error states on a phone', () => {
    setViewportWidth(390)
    state.reviews = { rows: [], isLoading: true, isError: false, error: null }
    const loading = renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('Loading reviews...')).toBeInTheDocument()
    loading.unmount()

    state.reviews = { rows: [], isLoading: false, isError: false, error: null }
    const none = renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('No reviews yet')).toBeInTheDocument()
    none.unmount()

    state.reviews = { rows: [], isLoading: false, isError: true, error: { message: 'Reviews failed to load.' } }
    renderScreen(StaffPerformanceReview, { role: 'hr' })
    expect(screen.getByText('Reviews failed to load.')).toBeInTheDocument()
  })
})
