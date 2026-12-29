import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { INSPECTION_CATEGORIES } from '@/screens/workshop/inspection-points'
import { renderWithProviders } from '../helpers/render'

/** The 28 December retest gaps on the job card: the complaint, the quoted
 *  total, what the next stage still needs, and cancelling a card. Live mode is
 *  faked at the repository seam, as in `job-card-detail-live.test.tsx`. */
const h = vi.hoisted(() => ({
  jobGet: vi.fn(),
  invoices: vi.fn(),
  estimates: vi.fn(),
  findings: vi.fn(),
  workLines: vi.fn(),
  issuedParts: vi.fn(),
  notes: vi.fn(),
  addNote: vi.fn(),
  breakdown: vi.fn(),
  history: vi.fn(),
  bayBoard: vi.fn(),
  transition: vi.fn(),
  cancel: vi.fn(),
  cancellation: vi.fn(),
}))

const ID = '01JOBAAAAAAAAAAAAAAAAAAAAA'
const JOB = {
  id: 'JOB-7', _id: ID, cust: 'Customer One', veh: 'Camry', svc: 'repair', st: 'in_progress', pr: 'medium', stage: 'repair',
  plate: 'RUH 4821', customerId: '01CUSAAAAAAAAAAAAAAAAAAAAA', assignedTechId: null, assignedTechName: 'Omar Tech', expectedMinutes: null,
}
const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 50, total: rows.length, totalPages: 1 } })

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const empty = async () => page([])
  return {
    ...actual,
    isLive: true,
    jobNotesApi: { list: h.notes, add: h.addNote },
    jobTotalsApi: { totals: vi.fn(), breakdown: h.breakdown },
    history: { job: h.history, estimate: vi.fn() },
    repository: {
      ...actual.repository,
      jobs: { ...actual.repository.jobs, get: h.jobGet, list: async () => page([JOB]) },
      invoices: { ...actual.repository.invoices, list: h.invoices },
      estimates: { ...actual.repository.estimates, list: h.estimates },
      inspectionFindings: { ...actual.repository.inspectionFindings, list: h.findings },
      invoiceLines: { ...actual.repository.invoiceLines, list: empty },
      technicians: { ...actual.repository.technicians, list: empty },
      /* A customer record with no phone on it. */
      customers: { ...actual.repository.customers, list: empty, get: async () => ({ _id: JOB.customerId, name: JOB.cust, phone: null }) },
      vehicles: { ...actual.repository.vehicles, list: empty },
      partWarranties: { ...actual.repository.partWarranties, list: empty },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchWorkLines: h.workLines,
    fetchIssuedParts: h.issuedParts,
    transitionJob: h.transition,
    cancelJob: h.cancel,
    fetchJobCancellation: h.cancellation,
    fetchExpectedDuration: async () => ({ mayAssign: true, prefill: null }),
    fetchJobAssignment: async () => ({ offer: null }),
  }
})

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return { ...actual, opsApi: { bayBoard: h.bayBoard, partWarrantySettings: async () => ({ photosRequired: false }) } }
})

const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')
const { RepositoryError } = await import('@/data/repository')

const CHECKED_IN = { odometerKm: 41_250, fuelEighths: 4, complaint: 'Grinding when braking', reportedIssues: null }
const card = (patch: Record<string, unknown>) => h.jobGet.mockResolvedValue({ ...JOB, ...CHECKED_IN, ...patch })
const show = async (role = 'owner', language: 'en' | 'ar' = 'en') => {
  renderWithProviders(<JobCardDetail />, { route: '/job-card-detail?id=JOB-7', role: role as never, language })
  await screen.findByRole('heading', { level: 1, name: 'JOB-7' })
}
const quote = (id: string, status: string, totalHalalas: number | null) => ({ _id: id, id, status, totalHalalas, jobCardId: ID })

beforeEach(() => {
  vi.resetAllMocks()
  card({})
  h.invoices.mockResolvedValue(page([]))
  h.estimates.mockResolvedValue(page([]))
  h.findings.mockResolvedValue(page([]))
  h.workLines.mockResolvedValue({ rows: [] })
  h.issuedParts.mockResolvedValue({ jobCardId: ID, jobCode: 'JOB-7', rows: [] })
  h.notes.mockResolvedValue({ jobCardId: ID, total: 0, rows: [] })
  h.breakdown.mockResolvedValue({ invoicesVisible: true, estimatesVisible: true, total: null })
  h.history.mockResolvedValue({ entityId: ID, entries: [], sodConflicts: [] })
  h.bayBoard.mockResolvedValue({ bays: [] })
  h.cancel.mockResolvedValue({})
  h.transition.mockResolvedValue({})
  h.cancellation.mockResolvedValue({ reason: 'Opened twice', cancelledAt: '2026-12-28T09:00:00Z', cancelledByName: 'Sara Manager' })
})

describe('the complaint', () => {
  it('shows the one the card was opened with when check-in added nothing', async () => {
    await show()
    const panel = within(screen.getByTestId('complaint-panel'))
    expect(panel.getByText('Grinding when braking')).toBeInTheDocument()
    expect(panel.queryByText('Not recorded')).toBeNull()
  })

  it('shows both when the counter wrote something else', async () => {
    card({ reportedIssues: 'Also pulls to the left' })
    await show()
    const panel = within(screen.getByTestId('complaint-panel'))
    expect(panel.getByText('Grinding when braking')).toBeInTheDocument()
    expect(panel.getByText('Also pulls to the left')).toBeInTheDocument()
  })
})

describe('the quoted total', () => {
  it('names each open estimate apart from the totals', async () => {
    h.estimates.mockResolvedValue(page([quote('EST-2', 'sent', 46_000), quote('EST-1', 'rejected', 99_900)]))
    await show()
    const quoted = within(await screen.findByTestId('quoted-totals'))
    expect(quoted.getByText('Quoted, awaiting approval')).toBeInTheDocument()
    expect(quoted.getByText('460.00 SAR')).toBeInTheDocument()
    expect(quoted.queryByText('EST-1')).toBeNull()
    expect(screen.queryByText('Grand Total')).toBeNull()
  })

  it('shows no figure when the server withheld it', async () => {
    h.estimates.mockResolvedValue(page([quote('EST-2', 'draft', null)]))
    await show()
    const quoted = within(await screen.findByTestId('quoted-totals'))
    expect(quoted.getByText('Hidden for your role')).toBeInTheDocument()
    expect(quoted.queryByText(/SAR/)).toBeNull()
  })

  it('is not drawn for a role that may not read money', async () => {
    h.estimates.mockResolvedValue(page([quote('EST-2', 'sent', 46_000)]))
    await show('technician')
    expect(screen.queryByTestId('quoted-totals')).toBeNull()
    expect(screen.queryByText('460.00 SAR')).toBeNull()
  })
})

describe('what the next stage still needs', () => {
  it('names the missing check-in items in Arabic, and keeps the exception from an advisor', async () => {
    card({ stage: 'checkin', st: 'pending', odometerKm: null, fuelEighths: null })
    await show('advisor', 'ar')
    const gap = within(screen.getByTestId('stage-gap'))
    expect(gap.getByText('قراءة العداد')).toBeInTheDocument()
    expect(gap.getByText('مستوى الوقود')).toBeInTheDocument()
    expect(gap.queryByText('شكوى العميل')).toBeNull()
    expect(gap.queryByRole('button')).toBeNull()
  })

  it('lists only the unrecorded points, and sends a manager’s written exception on its own', async () => {
    const user = userEvent.setup()
    const all = INSPECTION_CATEGORIES.flatMap(({ label, items }) => items.map((item) => ({ category: label, item, severity: 'ok', _id: item })))
    h.findings.mockResolvedValue(page(all.filter((row) => row.item !== 'Seats')))
    card({ stage: 'inspection' })
    await show('manager')
    const gap = within(await screen.findByTestId('stage-gap'))
    expect(gap.getAllByRole('listitem').map((node) => node.textContent)).toEqual(['Seats'])

    await user.click(gap.getByRole('button', { name: 'Continue with an exception' }))
    const dialog = within(await screen.findByRole('dialog'))
    const confirm = dialog.getByRole('button', { name: 'Continue with an exception' })
    expect(confirm).toBeDisabled()
    await user.type(dialog.getByRole('textbox', { name: 'Reason' }), 'Seats removed by the customer')
    await user.click(confirm)
    await waitFor(() =>
      expect(h.transition).toHaveBeenCalledWith(ID, 'estimate', undefined, undefined, 'Seats removed by the customer'),
    )
  })

  it('says nothing once everything is recorded', async () => {
    card({ stage: 'checkin', st: 'pending' })
    await show()
    expect(screen.queryByTestId('stage-gap')).toBeNull()
  })
})

describe('cancelling the card', () => {
  const openMenu = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getByRole('button', { name: 'More actions' }))

  it('needs a reason, and shows the server’s refusal in the dialog', async () => {
    const user = userEvent.setup()
    h.cancel.mockRejectedValueOnce(
      new RepositoryError('rule_violated', 'raw', { messages: { en: 'An invoice exists.', ar: 'توجد فاتورة.' } } as never),
    )
    await show('manager')
    await openMenu(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Cancel job' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByRole('button', { name: 'Cancel job' })).toBeDisabled()
    await user.type(dialog.getByRole('textbox', { name: 'Reason' }), 'Opened twice')
    await user.click(dialog.getByRole('button', { name: 'Cancel job' }))
    expect(h.cancel).toHaveBeenCalledWith(ID, 'Opened twice')
    expect(await dialog.findByText('An invoice exists.')).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Cancel job' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it.each([
    ['an advisor', 'advisor', 'repair'],
    ['a card at quality check', 'manager', 'qc'],
  ])('is not offered for %s', async (_what, role, stage) => {
    const user = userEvent.setup()
    card({ stage })
    await show(role)
    await openMenu(user)
    await screen.findByRole('menuitem', { name: 'Print' })
    expect(screen.queryByRole('menuitem', { name: 'Cancel job' })).toBeNull()
  })

  it('shows why a cancelled card was cancelled, and offers no work on it', async () => {
    card({ st: 'cancelled', stage: 'inspection' })
    await show('manager')
    const notice = within(screen.getByTestId('job-cancelled'))
    expect(await notice.findByText('Opened twice')).toBeInTheDocument()
    expect(notice.getByText(/Sara Manager/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Advance/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continue inspection' })).toBeNull()
    expect(screen.queryByTestId('stage-gap')).toBeNull()
  })
})
