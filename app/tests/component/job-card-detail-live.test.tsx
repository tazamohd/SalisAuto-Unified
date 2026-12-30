import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** BOARD-007 · the job card against a live API.
 *
 *  The other suites run in the demo build, where most of these reads do not
 *  exist. Live mode is faked at the repository seam: what is proved is which
 *  reads the card makes, what it shows from them, and that a read that failed
 *  is never shown as an empty panel. */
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
const down = () => new RepositoryError('network', 'The server did not answer.')

const TOTAL = {
  jobCardId: ID, source: 'estimate', documentCount: 1, totalHalalas: 154_675, subtotalHalalas: 134_500, discountHalalas: 0,
  taxHalalas: 20_175, creditedHalalas: 0, split: { partsHalalas: 80_000, labourHalalas: 54_500, otherHalalas: 0 },
}
const totalOf = (total: unknown) => ({ invoicesVisible: true, estimatesVisible: true, total })
const bay = { id: 'b1', code: 'B3', name: 'Lift three', nameAr: null, status: 'active', occupancy: 'occupied', job: { id: ID, code: 'JOB-7' } }

const note = (id: string, body: string, authorName: string | null = 'Sara Advisor', createdAt = '2026-12-20T09:00:00Z') => ({ id, body, authorName, createdAt })
const notesOf = (...rows: ReturnType<typeof note>[]) => ({ jobCardId: ID, total: rows.length, rows })

function Where() {
  const { pathname, search } = useLocation()
  return <output data-testid="at">{pathname + search}</output>
}
const show = async (role = 'owner', route = '/job-card-detail?id=JOB-7') => {
  renderWithProviders(<><JobCardDetail /><Where /></>, { route, role: role as never })
  await screen.findByRole('heading', { level: 1, name: 'JOB-7' })
}

beforeEach(() => {
  vi.resetAllMocks()
  h.jobGet.mockResolvedValue(JOB)
  h.invoices.mockResolvedValue(page([]))
  h.estimates.mockResolvedValue(page([]))
  h.findings.mockResolvedValue(page([]))
  h.workLines.mockResolvedValue({ rows: [] })
  h.issuedParts.mockResolvedValue({ jobCardId: ID, jobCode: 'JOB-7', rows: [] })
  h.notes.mockResolvedValue(notesOf())
  h.breakdown.mockResolvedValue(totalOf(null))
  h.history.mockResolvedValue({ entityId: ID, entries: [], sodConflicts: [] })
  h.bayBoard.mockResolvedValue({ bays: [bay] })
})

describe('JobCardDetail — what the API can now supply', () => {
  it('shows the plate from the card, and the bay the board says it holds', async () => {
    await show()
    expect(screen.getAllByText('RUH 4821').length).toBeGreaterThan(1)
    expect(await screen.findByText('Service bay: B3 · Lift three')).toBeInTheDocument()
  })

  it('shows the server’s parts, labour, VAT and total, and says it is an estimate', async () => {
    h.breakdown.mockResolvedValue(totalOf(TOTAL))
    await show()
    expect(await screen.findByText('1,546.75 SAR')).toBeInTheDocument()
    for (const figure of ['800.00 SAR', '545.00 SAR', '201.75 SAR']) expect(screen.getByText(figure)).toBeInTheDocument()
    expect(screen.getByText('From the approved estimate. This job card is not invoiced yet.')).toBeInTheDocument()
    expect(h.breakdown).toHaveBeenCalledWith(ID)
  })

  it('does not take a cancelled invoice for the bill', async () => {
    h.invoices.mockResolvedValue(page([{ id: 'INV-DEAD', _id: 'x', status: 'cancelled' }]))
    await show()
    expect(await screen.findByText('Not invoiced yet')).toBeInTheDocument()
    expect(screen.queryByText('INV-DEAD')).not.toBeInTheDocument()
  })

  it('suggests only findings that are on no estimate and not ruled out', async () => {
    const finding = (item: string, over = {}) => ({ _id: item, item, itemAr: null, severity: 'attention', estimateLineId: null, reviewStatus: 'recorded', customerNote: null, internalNote: null, ...over })
    h.findings.mockResolvedValue(page([
      finding('Rear pads'), finding('Priced', { estimateLineId: 'L1' }), finding('Ruled out', { reviewStatus: 'supervisor_declined' }), finding('Fine', { severity: 'ok' }),
    ]))
    await show()
    const callout = await screen.findByRole('region', { name: /Suggestion only/ })
    expect(within(callout).getAllByRole('listitem')).toHaveLength(1)
    await userEvent.click(within(callout).getByRole('button', { name: 'Add to estimate' }))
    expect(screen.getByTestId('at')).toHaveTextContent('/workshop-estimate?id=JOB-7')
  })

  it('names the stage a move went to', async () => {
    h.history.mockResolvedValue({ entityId: ID, sodConflicts: [], entries: [
      { id: 'a1', action: 'transition', at: '2026-12-20T08:00:00Z', actorRole: null, reason: null, before: { stage: 'repair' }, after: { stage: 'qc' } },
    ] })
    await show()
    expect(await screen.findByText('Stage changed: Quality Check')).toBeInTheDocument()
  })

  it('lists the work items on a phone too, and survives a customer with no phone', async () => {
    setViewportWidth(390)
    h.workLines.mockResolvedValue({ rows: [{ lineId: 'l1', description: 'Replace pads', descriptionAr: null, kind: 'labour', done: true, note: 'Discs still good', doneBy: null, doneByName: null, doneAt: null }] })
    await show()
    expect((await screen.findAllByText(/Replace pads/)).length).toBeGreaterThan(0)
    expect(screen.getByText('Discs still good', { exact: false })).toBeInTheDocument()
    /* The board keeps the message button beside the primary, in the bottom bar. */
    await userEvent.click(screen.getByRole('button', { name: 'Update customer' }))
    expect(screen.getByTestId('at')).toHaveTextContent('/inbox/portal')
  })

  it('shows the card’s activity on a phone too (W10)', async () => {
    setViewportWidth(390)
    h.history.mockResolvedValue({ entityId: ID, sodConflicts: [], entries: [
      { id: 'a1', action: 'transition', at: '2026-12-20T08:00:00Z', actorRole: null, reason: null, before: { stage: 'repair' }, after: { stage: 'qc' } },
    ] })
    await show()
    expect(screen.getByRole('heading', { level: 2, name: 'Activity' })).toBeInTheDocument()
    expect(await screen.findByText('Stage changed: Quality Check')).toBeInTheDocument()
  })

  it('names the activity panel in Arabic on a phone, and says so when nothing is recorded', async () => {
    setViewportWidth(390)
    h.history.mockResolvedValue({ entityId: ID, sodConflicts: [], entries: [] })
    renderWithProviders(<><JobCardDetail /><Where /></>, { route: '/job-card-detail?id=JOB-7', role: 'owner', language: 'ar' })
    await screen.findByRole('heading', { level: 1, name: 'JOB-7' })
    expect(screen.getByRole('heading', { level: 2, name: 'النشاط' })).toBeInTheDocument()
    expect(await screen.findByText('لا يوجد نشاط مسجّل على بطاقة العمل هذه بعد.')).toBeInTheDocument()
  })

  it('still draws the page on a phone when the activity read fails', async () => {
    setViewportWidth(390)
    h.history.mockRejectedValue(new Error('boom'))
    await show()
    expect(screen.getByRole('heading', { level: 2, name: 'Activity' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'JOB-7' })).toBeInTheDocument()
  })

  it('draws a promised time in the promise colour', async () => {
    h.jobGet.mockResolvedValue({ ...JOB, promisedAt: '2026-12-24T14:00:00Z' })
    await show()
    const label = screen.getAllByText('Promised time').find((node) => node.tagName === 'DT')
    expect(label?.nextElementSibling).toHaveClass('text-salis-orange-ink')
  })
})

describe('JobCardDetail — a read that failed is not an empty panel', () => {
  it('says so for work items, parts, totals and activity, and asks again on retry', async () => {
    h.workLines.mockRejectedValue(down())
    h.issuedParts.mockRejectedValue(down())
    h.breakdown.mockRejectedValue(down())
    h.history.mockRejectedValue(down())
    await show()
    /* Work items, technician notes, parts, totals and activity. */
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(5), { timeout: 8000 })
    for (const empty of ['No work items yet', 'No parts recorded', 'Not invoiced yet', 'No activity yet']) expect(screen.queryByText(empty)).not.toBeInTheDocument()
    h.workLines.mockResolvedValue({ rows: [] })
    await userEvent.click(within(screen.getAllByRole('alert')[0]!).getByRole('button'))
    expect(await screen.findByText('No work items yet')).toBeInTheDocument()
  }, 15_000)

  it('reads "no approved estimate" as an answer', async () => {
    h.workLines.mockRejectedValue(new RepositoryError('not_found', 'No approved estimate.', { status: 404 }))
    await show()
    expect(await screen.findByText('No work items yet')).toBeInTheDocument()
  })
})

describe('JobCardDetail — what may be done from here', () => {
  it('keeps a refused stage move on the page in the server’s words', async () => {
    h.transition.mockRejectedValue(new RepositoryError('rule_violated', 'The repair is not finished.', { status: 422 }))
    await show()
    await userEvent.click(screen.getByRole('button', { name: 'Advance: Quality Check' }))
    expect((await screen.findAllByText('The repair is not finished.')).length).toBeGreaterThan(0)
    expect(screen.getByText('The server refused this')).toBeInTheDocument()
  })

  it('shows no card when none is chosen, and offers the ones to choose from', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'owner' })
    expect(await screen.findByRole('heading', { name: 'Choose a job card' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'JOB-7' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument()
  })

  it('opens the customer’s conversation, and the part request for the technician alone', async () => {
    await show('owner')
    expect(screen.queryByRole('button', { name: 'Request parts' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Update customer' }))
    expect(screen.getByTestId('at')).toHaveTextContent(`/inbox/${encodeURIComponent(`portal:${JOB.customerId}`)}`)
  })

  it('sends the technician to a part request for this card', async () => {
    await show('technician')
    expect(screen.queryByRole('button', { name: 'Update customer' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Request parts' }))
    expect(screen.getByTestId('at')).toHaveTextContent(`/technician-portal-parts?job=${ID}`)
  })

  it('prints the job card sheet, and the menu closes by keyboard and by clicking away', async () => {
    const opened = vi.spyOn(window, 'open').mockReturnValue(null)
    await show()
    const more = screen.getByRole('button', { name: 'More actions' })
    await userEvent.click(more)
    expect(screen.getByRole('menuitem', { name: 'Print' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'Share link' })).toHaveFocus()
    await userEvent.keyboard('{Escape}')
    expect(more).toHaveFocus()
    await userEvent.click(more)
    await userEvent.click(screen.getByRole('heading', { level: 1 }))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    await userEvent.click(more)
    await userEvent.click(screen.getByRole('menuitem', { name: 'Print' }))
    expect(opened).toHaveBeenCalledWith('/job-card-print?id=JOB-7', '_blank')
  })
})

describe('JobCardDetail — notes', () => {
  const panel = () => screen.getByRole('heading', { name: 'Technician notes' }).parentElement!
  const line = { lineId: 'l1', description: 'Replace pads', descriptionAr: null, kind: 'labour', done: true, note: 'Discs still good', doneBy: '01USRAAAAAAAAAAAAAAAAAAAAA', doneByName: 'Omar Tech', doneAt: '2026-12-20T10:00:00Z' }

  it('lists written notes and work-line notes as one, newest first, by name', async () => {
    h.workLines.mockResolvedValue({ rows: [line] })
    h.notes.mockResolvedValue(notesOf(note('n2', 'Called him back', 'Sara Advisor', '2026-12-20T11:00:00Z'), note('n1', 'He hears a noise')))
    await show()
    await within(panel()).findByText('Called him back')
    await within(panel()).findByText('Discs still good')
    const items = within(panel()).getAllByRole('listitem').map((item) => item.textContent)
    expect(items).toHaveLength(3)
    expect(items[0]).toContain('Called him back')
    expect(items[1]).toMatch(/Omar Tech.*Replace pads.*Discs still good/)
    expect(items[2]).toContain('He hears a noise')
    expect(panel()).not.toHaveTextContent('01USR')
  })

  it('adds a note, shows it and empties the box', async () => {
    h.addNote.mockResolvedValue(notesOf(note('n1', 'Waiting for discs')))
    await show()
    const box = within(panel()).getByRole('textbox', { name: 'New note' })
    await userEvent.type(box, '  Waiting for discs ')
    await userEvent.click(within(panel()).getByRole('button', { name: 'Add note' }))
    expect(await within(panel()).findByText('Waiting for discs', { selector: 'p' })).toBeInTheDocument()
    expect(h.addNote).toHaveBeenCalledExactlyOnceWith(ID, 'Waiting for discs')
    expect(box).toHaveValue('')
  })

  it('sends nothing for an empty note', async () => {
    await show()
    await userEvent.click(within(panel()).getByRole('button', { name: 'Add note' }))
    expect(within(panel()).getByRole('alert')).toHaveTextContent('Write a note first.')
    expect(h.addNote).not.toHaveBeenCalled()
  })

  it('keeps the text when the save fails, and reads the notes again', async () => {
    h.addNote.mockRejectedValue(down())
    await show()
    await within(panel()).findByText('No notes yet')
    const box = within(panel()).getByRole('textbox', { name: 'New note' })
    await userEvent.type(box, 'Do not lose me')
    await userEvent.click(within(panel()).getByRole('button', { name: 'Add note' }))
    expect(await within(panel()).findByRole('alert')).toBeInTheDocument()
    expect(box).toHaveValue('Do not lose me')
    await waitFor(() => expect(h.notes).toHaveBeenCalledTimes(2))
  })

  it('shows the notes without the box to a role that may only read the card', async () => {
    h.notes.mockResolvedValue(notesOf(note('n1', 'Waiting for discs')))
    await show('qc')
    expect(await within(panel()).findByText('Waiting for discs')).toBeInTheDocument()
    expect(within(panel()).queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('says a failed read failed, and keeps the notes that did arrive', async () => {
    h.workLines.mockResolvedValue({ rows: [line] })
    h.notes.mockRejectedValue(down())
    await show()
    expect(await within(panel()).findByRole('alert', undefined, { timeout: 8000 })).toBeInTheDocument()
    expect(within(panel()).getByText('Discs still good')).toBeInTheDocument()
    expect(within(panel()).queryByText('No notes yet')).not.toBeInTheDocument()
  }, 15_000)

  it('offers the box on a phone too, and says when older notes are left out', async () => {
    setViewportWidth(390)
    h.notes.mockResolvedValue({ ...notesOf(note('n1', 'Newest')), total: 140 })
    await show()
    expect(await within(panel()).findByText('Showing the newest 1 of 140 notes.')).toBeInTheDocument()
    expect(within(panel()).getByRole('textbox', { name: 'New note' })).toBeInTheDocument()
  })
})
