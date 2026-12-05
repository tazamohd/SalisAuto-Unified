import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
import { expectEndpointKept, expectNoDeveloperText } from '../helpers/server-gap'

/** Customer Reviews & Ratings (BLK-013). Previously an honest GAP state;
 *  `feedback` is real, and the totals come from
 *  `GET /crm/reports/feedback-summary` (§A10).
 *
 *  The case that matters most is the third one: the average the screen shows
 *  must be the server's, not one computed from the rows it holds. The list caps
 *  `pageSize` at 200, so a screen that averaged its own rows would report one
 *  page's mean as the workshop's. It is pinned by giving the mocked endpoint an
 *  average that disagrees with the visible rows — if the screen ever starts
 *  summing locally, that case fails. */

const live = vi.hoisted(() => ({
  api: null as { feedbackSummary: () => Promise<unknown> } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get crmReports() {
      return live.api
    },
  }
})

/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(patch: Record<string, unknown>): void {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).feedback, [patch])
}

beforeEach(() => {
  live.api = null
})

describe('CustomerReviews', () => {
  it('lists a real review from the collection', async () => {
    seed({ rating: 5, comment: 'Spotless work', customer: 'Maha Al-Qahtani' })
    const { CustomerReviews } = await import('@/screens/crm/CustomerReviews')
    renderWithProviders(<CustomerReviews />, { role: 'owner' })

    expect(await screen.findByText('Maha Al-Qahtani')).toBeInTheDocument()
    expect(screen.getByText(/Spotless work/)).toBeInTheDocument()
  })

  it('fixture build: explains the missing aggregate rather than summing the rows it holds', async () => {
    seed({ rating: 4, comment: 'Good', customer: 'Faisal Al-Harbi' })
    const { CustomerReviews } = await import('@/screens/crm/CustomerReviews')
    const { container } = renderWithProviders(<CustomerReviews />, { role: 'owner' })

    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText('Review totals are computed by the server')).toBeInTheDocument()
    expect(expectEndpointKept('crm/reports/feedback-summary')).toHaveTextContent(
      "The review count and the average rating cover every review, so they are computed on the workshop's server, which this build is not connected to.",
    )
    expectNoDeveloperText()
    /* No KPI tile invented from the page. */
    expect(container.textContent).not.toContain('Average Rating')
  })

  it('live build: shows the server average, not one computed from the visible rows', async () => {
    /* One visible five-star row, but the server reports 3.2 over every row.
     * 3.2 is what must render — a screen averaging its own rows would say 5.0. */
    seed({ rating: 5, comment: 'Excellent', customer: 'Nouf Al-Subaie' })
    live.api = {
      feedbackSummary: async () => ({
        reviews: 412,
        withComment: 300,
        avgRatingTenths: 32,
        distribution: [
          { rating: 1, count: 10 },
          { rating: 2, count: 20 },
          { rating: 3, count: 30 },
          { rating: 4, count: 40 },
          { rating: 5, count: 312 },
        ],
        repliesTracked: false,
      }),
    }
    const { CustomerReviews } = await import('@/screens/crm/CustomerReviews')
    renderWithProviders(<CustomerReviews />, { role: 'owner' })

    expect(await screen.findByText('3.2')).toBeInTheDocument()
    expect(screen.getByText('412')).toBeInTheDocument()
    expect(screen.getByText('312')).toBeInTheDocument()
    expect(screen.queryByText('5.0')).not.toBeInTheDocument()
    expect(screen.queryByText('Review totals are computed by the server')).not.toBeInTheDocument()
  })

  it('live build: says replies are not recorded rather than showing a zero response rate', async () => {
    live.api = {
      feedbackSummary: async () => ({
        reviews: 0,
        withComment: 0,
        avgRatingTenths: null,
        distribution: [1, 2, 3, 4, 5].map((rating) => ({ rating, count: 0 })),
        repliesTracked: false,
      }),
    }
    const { CustomerReviews } = await import('@/screens/crm/CustomerReviews')
    const { container } = renderWithProviders(<CustomerReviews />, { role: 'owner' })

    expect(
      await screen.findByText(
        'Replies to reviews are not recorded anywhere yet, so no reply or response-rate figure is shown.',
      ),
    ).toBeInTheDocument()
    for (const gone of ['Awaiting Reply', 'Response Rate', '0%']) {
      expect(container.textContent).not.toContain(gone)
    }
  })

  it('live build: an unreviewed workshop shows an em dash, not an average of zero', async () => {
    live.api = {
      feedbackSummary: async () => ({
        reviews: 0,
        withComment: 0,
        avgRatingTenths: null,
        distribution: [1, 2, 3, 4, 5].map((rating) => ({ rating, count: 0 })),
        repliesTracked: false,
      }),
    }
    const { CustomerReviews } = await import('@/screens/crm/CustomerReviews')
    const { container } = renderWithProviders(<CustomerReviews />, { role: 'owner' })

    expect(await screen.findByText('—')).toBeInTheDocument()
    expect(container.textContent).not.toContain('0.0')
  })
})
