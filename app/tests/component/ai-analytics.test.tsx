import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** AI Analytics (BLK-013). Previously an honest GAP state naming a collection
 *  that does not exist; `conversations` is real and the totals come from
 *  `GET /ai/reports/usage-summary` (§A10).
 *
 *  The case that matters most is the third: the message total the screen shows
 *  must be the server's, not a sum of the rows it holds. The list caps
 *  `pageSize` at 200, so a screen adding up its own page would report part of
 *  the history as the whole of it. It is pinned by giving the mocked endpoint a
 *  total that disagrees with the visible row — if the screen ever starts summing
 *  locally, that case fails.
 *
 *  The last case guards the other half of the change: the figures this system
 *  does not measure must be named as unmeasured, never rendered as a zero that
 *  reads like one. */

const live = vi.hoisted(() => ({
  api: null as { usageSummary: () => Promise<unknown> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get aiReports() {
      return live.api
    },
  }
})

/** Rows are seeded through `seedFixtureRows`, the test-only arrange path, and
 *  the fixture repository stores them in the collection's **wire** shape, the
 *  one `present()` serves — `user` and `msgs`, not the `user_name` and
 *  `message_count` of the table. Seeding with the column names writes fields the
 *  screen never reads, and the row renders blank. */
function seed(patch: Record<string, unknown>): void {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).conversations, [patch])
}

const SUMMARY = {
  conversations: {
    total: 640,
    messages: 8120,
    dated: 600,
    undated: 40,
    firstDate: '2026-04-02',
    lastDate: '2026-09-18',
  },
  byMonth: [
    { month: '2026-04', conversations: 120, messages: 1500 },
    { month: '2026-09', conversations: 480, messages: 6200 },
  ],
  agents: {
    total: 7,
    tasks: 913,
    byStatus: [
      { status: 'active', agents: 5, tasks: 900 },
      { status: 'paused', agents: 2, tasks: 13 },
    ],
  },
  responseTimeTracked: false,
  satisfactionTracked: false,
  tokensAggregated: false,
}

beforeEach(() => {
  live.api = null
})

describe('AIAnalytics', () => {
  it('lists a real conversation from the collection', async () => {
    seed({ title: 'Brake noise on a Hilux', user: 'Layla Al-Otaibi', msgs: 9 })
    const { AIAnalytics } = await import('@/screens/ai/AIAnalytics')
    renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(await screen.findByText('Brake noise on a Hilux')).toBeInTheDocument()
    expect(screen.getByText('Layla Al-Otaibi')).toBeInTheDocument()
  })

  it('fixture build: explains the missing aggregate rather than summing the rows it holds', async () => {
    seed({ title: 'Oil change interval', user: 'Turki Al-Dosari', msgs: 4 })
    const { AIAnalytics } = await import('@/screens/ai/AIAnalytics')
    const { container } = renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(await screen.findByText('Oil change interval')).toBeInTheDocument()
    expect(screen.getByText('Usage totals are computed by the server')).toBeInTheDocument()
    expect(screen.getByText('ai/reports/usage-summary')).toBeInTheDocument()
    /* No KPI tile invented from the page. */
    expect(container.textContent).not.toContain('Agent Tasks')
  })

  it('live build: shows the server totals, not ones computed from the visible rows', async () => {
    /* One visible conversation with 9 messages, but the server reports 8,120
     * over every row. 8120 is what must render. */
    seed({ title: 'Gearbox whine', user: 'Hind Al-Rashid', msgs: 9 })
    live.api = { usageSummary: async () => SUMMARY }
    const { AIAnalytics } = await import('@/screens/ai/AIAnalytics')
    renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(await screen.findByText('8120')).toBeInTheDocument()
    expect(screen.getByText('640')).toBeInTheDocument()
    expect(screen.getByText('913')).toBeInTheDocument()
    expect(screen.queryByText('Usage totals are computed by the server')).not.toBeInTheDocument()
  })

  it('live build: shows the monthly split the server grouped, and says what the split omits', async () => {
    live.api = { usageSummary: async () => SUMMARY }
    const { AIAnalytics } = await import('@/screens/ai/AIAnalytics')
    renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(await screen.findByText('2026-04')).toBeInTheDocument()
    expect(screen.getByText('2026-09')).toBeInTheDocument()
    /* The 40 undated conversations are in the total but not in the months, and
     * the screen says so rather than letting the columns silently disagree. */
    expect(screen.getByText(/40\./)).toBeInTheDocument()
  })

  it('live build: names response time, satisfaction and tokens as unmeasured rather than zero', async () => {
    live.api = { usageSummary: async () => SUMMARY }
    const { AIAnalytics } = await import('@/screens/ai/AIAnalytics')
    const { container } = renderWithProviders(<AIAnalytics />, { role: 'owner' })

    expect(
      await screen.findByText(/Response time and satisfaction are not measured anywhere yet/),
    ).toBeInTheDocument()
    /* The fabricated KPIs the screen used to show, and the zeros that would
     * read as measurements in their place. */
    for (const gone of ['96.4%', '2.4M', 'Satisfaction', 'Response Time', '0 ms']) {
      expect(container.textContent).not.toContain(gone)
    }
  })
})
