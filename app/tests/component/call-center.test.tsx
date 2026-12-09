import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type CallLogFollowUps, type CallLogRow } from '@/data/repository'
import { riyadhToday } from '@/lib/riyadhDate'
import { arabic, renderWithProviders } from '../helpers/render'
import { expectNoDeveloperText } from '../helpers/server-gap'

/** The Agent Console (BLK-013 pack R).
 *
 *  It was an honest gap state naming a `callLogs` collection that did not
 *  exist; the collection is real now, and the console writes it. These cases
 *  pin both halves of honesty:
 *
 *   - demo build (no API): the form is disabled with a plain note, the queue
 *     says it is read from the live API, and no call — real or invented — is
 *     shown or recorded;
 *   - live build: the queue is the server's, the form sends the facts of the
 *     call as ISO timestamps and nothing server-owned, and a role without
 *     `callcenter:c` is told so rather than failing on submit.
 *
 *  `isLive` and `callCenterApi` are module constants decided by VITE_API_URL,
 *  so they are swapped through getters on the mocked module, the way the
 *  support dashboard's test swaps `supportReports`. */

const live = vi.hoisted(() => ({
  isLive: false,
  api: null as { followUps: ReturnType<typeof vi.fn> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
    get callCenterApi() {
      return live.api
    },
  }
})

function followUpRow(patch: Partial<CallLogRow>): CallLogRow {
  return {
    _id: '01JCALLROW0000000000000001',
    _version: 3,
    id: 'CALL-2026-0007',
    code: 'CALL-2026-0007',
    direction: 'inbound',
    phone: '+966 55 210 4471',
    disposition: 'answered',
    status: 'follow_up_required',
    customerId: null,
    customerName: 'Faisal Al-Harbi',
    vehicleId: null,
    vehicleLabel: '',
    appointmentId: null,
    appointmentLabel: '',
    jobCardId: null,
    jobCode: '',
    agentId: '01JAGENT000000000000000001',
    agentName: 'Noura',
    startedAt: '2026-09-20T08:00:00.000Z',
    endedAt: null,
    durationSeconds: null,
    notes: 'Call back with the brake quote',
    followUpDue: '2020-01-01',
    resolvedAt: null,
    ...patch,
  }
}

function queue(rows: CallLogRow[], counts: Partial<CallLogFollowUps> = {}): CallLogFollowUps {
  return { on: '2026-09-26', overdue: 1, dueToday: 0, total: 1, truncated: false, rows, ...counts }
}

beforeEach(() => {
  live.isLive = false
  live.api = null
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CallCenter — demo build', () => {
  it('renders the console with the form disabled and nothing invented', async () => {
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    const { container } = renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(screen.getByRole('heading', { name: 'Call Center' })).toBeInTheDocument()
    expect(screen.getByText('Log a call')).toBeInTheDocument()
    expect(
      screen.getByText("Calls are recorded on the workshop's server, which this build is not connected to. This demo build records nothing."),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log call' })).toBeDisabled()
    expect(
      screen.getByText("The follow-up queue is read from the workshop's server, which this build is not connected to. This demo build has none to show."),
    ).toBeInTheDocument()
    expectNoDeveloperText()

    /* The old gap marker is gone, and so is every invented caller. */
    expect(container.textContent).not.toMatch(/no data source yet/i)
    expect(container.textContent).not.toContain('Ahmed Al-Rashid')
    expect(screen.queryByRole('button', { name: /^Answer call from / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Mark resolved/ })).not.toBeInTheDocument()
  })

  it('keeps the quick actions as real navigation', async () => {
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })
    for (const name of ['New customer', 'Book Appointment', 'New Job Card', 'View call logs']) {
      expect(screen.getByRole('button', { name })).toBeEnabled()
    }
  })
})

describe('CallCenter — live build', () => {
  it("renders the server's follow-up queue with its overdue badge and counts", async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([followUpRow({})], { overdue: 4, dueToday: 2 })) }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    expect(screen.getByText('Call back with the brake quote')).toBeInTheDocument()
    /* The KPI is the endpoint's count over every follow-up, not the one row. */
    expect(screen.getByText('2 / 4')).toBeInTheDocument()
    /* Asked for the workshop's calendar date (Asia/Riyadh) — a device clock
     * west of Riyadh used to make it ask for yesterday, hiding a follow-up
     * due today. */
    expect(live.api.followUps).toHaveBeenCalledWith(riyadhToday())
  })

  it('submits the facts of the call as ISO timestamps and nothing server-owned', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    /* The fixture repository refuses every write (D1), so the spy answers for
     * the server. What is pinned is what the form sends, not what is stored. */
    const create = vi.spyOn(repository.callLogs, 'create').mockResolvedValue(followUpRow({}))
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.click(screen.getByRole('button', { name: 'Outbound' }))
    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.selectOptions(screen.getByLabelText('Disposition'), 'voicemail')
    await user.selectOptions(screen.getByLabelText('Outcome'), 'follow_up_required')
    await user.type(screen.getByLabelText('Follow-up due'), '2031-02-03')
    await user.type(screen.getByLabelText('Notes'), 'Left a message')
    await user.click(screen.getByRole('button', { name: 'Log call' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    const [input] = create.mock.calls[0]!
    expect(input).toMatchObject({
      direction: 'outbound',
      phone: '0551234567',
      disposition: 'voicemail',
      status: 'follow_up_required',
      followUpDue: '2031-02-03',
      notes: 'Left a message',
    })
    expect((input as { startedAt: string }).startedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    for (const serverOwned of ['agentId', 'agentName', 'code', 'durationSeconds', 'resolvedAt', 'customerName']) {
      expect(input, serverOwned).not.toHaveProperty(serverOwned)
    }
    expect(await screen.findByText('Call logged')).toBeInTheDocument()
  })

  /* ── audit: "call not linked to the customer it matched" ── */

  const CUSTOMER = {
    _id: '01JCUSTMATCH00000000000001',
    _version: 1,
    id: 'CUST-0101',
    name: 'Huda Al-Qahtani',
    phone: '0551112222',
  }
  const paged = <TRow,>(rows: TRow[]) => ({
    rows,
    page: { page: 1, pageSize: 5, total: rows.length, totalPages: 1 },
  })

  it('auto-links the sole customer matching the number, and the saved call carries customerId', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    vi.spyOn(repository.customers, 'list').mockResolvedValue(paged([CUSTOMER]) as never)
    const create = vi.spyOn(repository.callLogs, 'create').mockResolvedValue(followUpRow({}))
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.type(screen.getByLabelText('Phone'), '0551112222')
    /* Linked without a click: the chip and its Unlink affordance, no Link
     * button left to press. */
    expect(await screen.findByRole('button', { name: 'Unlink' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Link customer/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Log call' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]![0]).toMatchObject({ customerId: CUSTOMER._id })
  })

  it('unlinking the sole match sticks, and the call is saved without a customer', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    vi.spyOn(repository.customers, 'list').mockResolvedValue(paged([CUSTOMER]) as never)
    const create = vi.spyOn(repository.callLogs, 'create').mockResolvedValue(followUpRow({}))
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.type(screen.getByLabelText('Phone'), '0551112222')
    await user.click(await screen.findByRole('button', { name: 'Unlink' }))
    /* The rejected match does not re-link itself on the next render. */
    expect(screen.queryByRole('button', { name: 'Unlink' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Log call' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]![0]).not.toHaveProperty('customerId')
  })

  /* ── Vercel review (PR #316): the containment search must not pick the caller ── */

  it('a short prefix the sole match merely contains stays a suggestion, never a link', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    /* The server's `q` search matches by containment, so six typed digits
     * return the customer whose number contains them — that is a suggestion
     * to show, not a caller to link. */
    vi.spyOn(repository.customers, 'list').mockImplementation(async (query) => {
      const q = (query as { q?: string } | undefined)?.q ?? ''
      return paged(CUSTOMER.phone.includes(q) ? [CUSTOMER] : []) as never
    })
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.type(screen.getByLabelText('Phone'), '055111')
    expect(await screen.findByRole('button', { name: 'Link customer: Huda Al-Qahtani' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Unlink' })).not.toBeInTheDocument()
  })

  it('an auto-set link comes off when the completed number matches nobody, and the call saves unlinked', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    vi.spyOn(repository.customers, 'list').mockImplementation(async (query) => {
      const q = (query as { q?: string } | undefined)?.q ?? ''
      return paged(CUSTOMER.phone.includes(q) ? [CUSTOMER] : []) as never
    })
    const create = vi.spyOn(repository.callLogs, 'create').mockResolvedValue(followUpRow({}))
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    /* The full matching number links itself… */
    await user.type(screen.getByLabelText('Phone'), '0551112222')
    expect(await screen.findByRole('button', { name: 'Unlink' })).toBeInTheDocument()
    /* …and keeps following the number: once the agent types on and the final
     * number is nobody's, the stale auto-link is gone — the saved call used to
     * carry the earlier customerId anyway. */
    await user.type(screen.getByLabelText('Phone'), '99')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Unlink' })).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Log call' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]![0]).toMatchObject({ phone: '055111222299' })
    expect(create.mock.calls[0]![0]).not.toHaveProperty('customerId')
  })

  it('two customers sharing the number stay a manual choice', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    vi.spyOn(repository.customers, 'list').mockResolvedValue(
      paged([CUSTOMER, { ...CUSTOMER, _id: '01JCUSTMATCH00000000000002', id: 'CUST-0102', name: 'Faisal Al-Qahtani' }]) as never,
    )
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.type(screen.getByLabelText('Phone'), '0551112222')
    expect(await screen.findByRole('button', { name: 'Link customer: Huda Al-Qahtani' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Link customer: Faisal Al-Qahtani' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Unlink' })).not.toBeInTheDocument()
  })

  it('shows a server field refusal inline, next to the field', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const { RepositoryError } = await import('@/data/repository')
    vi.spyOn(repository.callLogs, 'create').mockRejectedValue(
      new RepositoryError('rule_violated', 'A call cannot end before it started.', { field: 'endedAt', status: 422 }),
    )
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.type(screen.getByLabelText('Phone'), '0551234567')
    await user.click(screen.getByRole('button', { name: 'Log call' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('A call cannot end before it started.')
  })

  it('a refused log reads in Arabic, never in the server’s English (M1 sweep)', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([], { overdue: 0, total: 0 })) }
    const { RepositoryError } = await import('@/data/repository')
    const english = 'Call logging is closed for this organization.'
    vi.spyOn(repository.callLogs, 'create').mockRejectedValue(
      new RepositoryError('rule_violated', english, {
        status: 422,
        messages: { en: english, ar: 'تسجيل المكالمات مغلق لهذه المنشأة.' },
      }),
    )
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter', language: 'ar' })

    await user.type(screen.getByLabelText(arabic('Phone')), '0551234567')
    await user.click(screen.getByRole('button', { name: arabic('Log call') }))
    /* The toast shows the server's Arabic half — the raw English `message`
     * never reaches an Arabic session (refusalText, lib/refusal-text.ts). */
    expect(await screen.findByText('تسجيل المكالمات مغلق لهذه المنشأة.')).toBeInTheDocument()
    expect(screen.queryByText(english)).toBeNull()
    expect(screen.getByText(arabic('Could not log the call'))).toBeInTheDocument()
  })

  it('resolves a follow-up through the collection update, claiming its version', async () => {
    live.isLive = true
    const row = followUpRow({})
    live.api = { followUps: vi.fn().mockResolvedValue(queue([row])) }
    const update = vi.spyOn(repository.callLogs, 'update').mockResolvedValue({ ...row, status: 'resolved' })
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    await user.click(await screen.findByRole('button', { name: `Mark resolved: ${row.code}` }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(row._id, { status: 'resolved' }, expect.objectContaining({ version: 3 })),
    )
    /* The queue is re-read, not patched in place. */
    await waitFor(() => expect(live.api!.followUps.mock.calls.length).toBeGreaterThan(1))
  })

  it('an owner views the console read-only, and is told why', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockResolvedValue(queue([followUpRow({})])) }
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'owner' })

    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('Your role can view call logs but cannot record calls.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log call' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Mark resolved/ })).not.toBeInTheDocument()
  })

  it('a failed queue read is an error state with a retry, never an invented queue', async () => {
    live.isLive = true
    live.api = { followUps: vi.fn().mockRejectedValue(new Error('boom')) }
    const user = userEvent.setup()
    const { CallCenter } = await import('@/screens/call-center/CallCenter')
    renderWithProviders(<CallCenter />, { role: 'callcenter' })

    expect(await screen.findByText('Could not load the follow-up queue')).toBeInTheDocument()
    live.api.followUps.mockResolvedValue(queue([], { overdue: 0, total: 0 }))
    const card = screen.getByText('Could not load the follow-up queue').closest('div')!.parentElement!
    await user.click(within(card).getByRole('button', { name: /retry|try again/i }))
    expect(await screen.findByText('No follow-ups due today')).toBeInTheDocument()
  })
})
