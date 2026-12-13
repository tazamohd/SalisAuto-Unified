import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Support Chat Dashboard (BLK-013). Previously an honest `GapCard` naming a
 *  collection that does not exist; `supportTickets` is real and the queue totals
 *  come from `GET /support/reports/queue-summary` (§A10).
 *
 *  The case that matters most is the third: the backlog the screen shows must be
 *  the server's, not a count of the rows it holds. The list caps `pageSize` at
 *  200, so a dashboard counting its own page would report a page's worth of
 *  backlog as the backlog. It is pinned by giving the mocked endpoint a total
 *  that disagrees with the visible rows.
 *
 *  The last two guard the other half: the figures this system does not measure
 *  must be named as unmeasured rather than shown as zero, and a thread must
 *  render as a count and never as a transcript. */

const live = vi.hoisted(() => ({
  api: null as { queueSummary: () => Promise<unknown> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get supportReports() {
      return live.api
    },
  }
})

/** The fixture repository stores rows in the collection's **wire** shape — the
 *  one `present()` serves: `assignee` and `messages`, not the table's
 *  `assigned_to` and `thread`. Rows are seeded through `seedFixtureRows`, the
 *  test-only arrange path, because the fixture collection refuses writes. */
function seed(patch: Record<string, unknown>): void {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).supportTickets,
    [patch],
  )
}

const SUMMARY = {
  tickets: 318,
  unassigned: 44,
  withThread: 260,
  messages: 1902,
  byStatus: [
    { status: 'open', tickets: 120 },
    { status: 'closed', tickets: 198 },
  ],
  byPriority: [
    { priority: 'high', tickets: 18 },
    { priority: 'low', tickets: 300 },
  ],
  assignees: [
    { id: '01JSUPPORTAGENTAAAAAAAAAA1', name: 'Nawaf Al-Harthi', tickets: 200 },
    /* Held by an id that matches no user this tenant can see. */
    { id: '01JSUPPORTGHOSTAAAAAAAAAA9', name: null, tickets: 74 },
  ],
  firstResponseTracked: false,
  resolutionTimeTracked: false,
  satisfactionTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('SupportChatDashboard', () => {
  it('lists a real ticket from the collection', async () => {
    seed({ subject: 'Invoice PDF will not open', status: 'open', priority: 'high', messages: 2 })
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(await screen.findByText('Invoice PDF will not open')).toBeInTheDocument()
  })

  it('fixture build: explains the missing aggregate rather than counting the rows it holds', async () => {
    seed({ subject: 'Scanner pairing fails', status: 'open', priority: 'low', messages: 0 })
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    const { container } = renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(await screen.findByText('Scanner pairing fails')).toBeInTheDocument()
    expect(screen.getByText('Queue totals are computed by the server')).toBeInTheDocument()
    expect(screen.getByText('support/reports/queue-summary')).toBeInTheDocument()
    /* No KPI tile invented from the page. */
    expect(container.textContent).not.toContain('Recorded Messages')
  })

  it('live build: shows the server backlog, not one counted from the visible rows', async () => {
    /* One visible ticket, but the server reports 318 over the whole queue. */
    seed({ subject: 'Portal login loop', status: 'open', priority: 'high', messages: 1 })
    live.api = { queueSummary: async () => SUMMARY }
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(await screen.findByText('318')).toBeInTheDocument()
    expect(screen.getByText('44')).toBeInTheDocument()
    expect(screen.getByText('1902')).toBeInTheDocument()
    expect(screen.queryByText('Queue totals are computed by the server')).not.toBeInTheDocument()
  })

  it('live build: shows the split the server grouped, for the values the rows actually hold', async () => {
    live.api = { queueSummary: async () => SUMMARY }
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    /* Statuses and priorities come from the rows — the columns are varchar, not
     * enums — so the screen renders whatever the server grouped. */
    expect(await screen.findByText('198')).toBeInTheDocument()
    expect(screen.getByText('300')).toBeInTheDocument()
  })

  it('live build: names first response, resolution time and satisfaction as unmeasured', async () => {
    live.api = { queueSummary: async () => SUMMARY }
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    const { container } = renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(
      await screen.findByText(/First-response time, resolution time and satisfaction are recorded nowhere/),
    ).toBeInTheDocument()
    /* The figures a support dashboard usually leads with, and the zeros that
     * would read as measurements in their place. */
    for (const gone of ['First Response', 'Resolution Time', 'Satisfaction', '0h', '0%']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('renders a thread as a count of recorded entries, never as a transcript', async () => {
    seed({ subject: 'Card payment declined', status: 'open', priority: 'high', messages: 7 })
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(await screen.findByText('Card payment declined')).toBeInTheDocument()
    /* The count is what the wire carries: nothing validates a thread entry's
     * shape, so there is no transcript to render. */
    expect(screen.getByText('7')).toBeInTheDocument()
  })

  it('names the person holding a ticket, rather than printing their id', async () => {
    /* The row stores an id; the name comes from the summary's server-side join.
     * Before that join the column rendered a raw ULID, which identifies nobody
     * to the person reading it. */
    seed({
      subject: 'Invoice PDF will not open',
      status: 'open',
      priority: 'high',
      assignee: '01JSUPPORTAGENTAAAAAAAAAA1',
      messages: 2,
    })
    live.api = { queueSummary: async () => SUMMARY }
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    const { container } = renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(await screen.findByText('Nawaf Al-Harthi')).toBeInTheDocument()
    expect(container.textContent).not.toContain('01JSUPPORTAGENTAAAAAAAAAA1')
  })

  it('keeps showing an id that matches no user, rather than hiding the problem', async () => {
    /* The third state, and the one worth being careful about: somebody holds
     * this ticket and the platform cannot say who. The id stays — it is the
     * only true thing known about that holder — but it is never passed off as
     * a name, and it must not read as unassigned either. */
    seed({
      subject: 'Scanner will not pair',
      status: 'open',
      priority: 'high',
      assignee: '01JSUPPORTGHOSTAAAAAAAAAA9',
      messages: 1,
    })
    live.api = { queueSummary: async () => SUMMARY }
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    /* Scoped to this ticket's own row: the fixture collection keeps the rows
     * seeded by earlier cases in this file, so a document-wide assertion would
     * be reading another ticket's assignee. */
    const row = (await screen.findByText('Scanner will not pair')).closest('tr')!
    expect(row).toHaveTextContent('01JSUPPORTGHOSTAAAAAAAAAA9')
    expect(row).not.toHaveTextContent('Nawaf Al-Harthi')
    expect(row).not.toHaveTextContent('Unassigned')
  })

  it('shows an unheld ticket as unassigned rather than as a blank cell', async () => {
    /* `present()` serves an unheld ticket's assignee as `''`, not null — the
     * trap a `?? '—'` would fall into, leaving the cell empty. */
    seed({ subject: 'Tyre SKU missing', status: 'open', priority: 'low', assignee: '', messages: 0 })
    const { SupportChatDashboard } = await import('@/screens/support/SupportChatDashboard')
    renderWithProviders(<SupportChatDashboard />, { role: 'callcenter' })

    expect(await screen.findByText('Tyre SKU missing')).toBeInTheDocument()
    expect(screen.getAllByText('Unassigned').length).toBeGreaterThan(0)
  })
})
