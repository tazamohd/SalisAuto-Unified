import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReviewItem, ReviewList, ReviewSummary } from '@contract'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import type { ReviewsApi } from '@/data/repository/apis-reviews'
import { renderWithProviders } from '../helpers/render'
import { expectEndpointKept, expectNoDeveloperText } from '../helpers/server-gap'

/** Reviews (BOARD-029). The totals come from `GET /crm/reports/feedback-summary`
 *  (§A10): the average on screen must be the server's, not one computed from
 *  the page of rows it holds, so the mocked endpoint disagrees with the rows. */

const live = vi.hoisted(() => ({
  summary: null as { feedbackSummary: () => Promise<unknown> } | null,
  reviews: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get crmReports() {
      return live.summary
    },
  }
})
vi.mock('@/data/repository/apis-reviews', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository/apis-reviews')>()),
  get reviewsApi() {
    return live.reviews
  },
}))

/* The fixture collections refuse writes, so tests arrange rows through the
 * test-only `seedFixtureRows` side door instead. */
function seed(patch: Record<string, unknown>): void {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).feedback, [patch])
}

const summaryOf = (patch: Partial<ReviewSummary> = {}): ReviewSummary => ({
  reviews: 0,
  withComment: 0,
  avgRatingTenths: null,
  distribution: [1, 2, 3, 4, 5].map((rating) => ({ rating, count: 0 })),
  ratedCustomersPct: null,
  topic: null,
  ...patch,
})
const withSummary = (patch: Partial<ReviewSummary>) => {
  live.summary = { feedbackSummary: async () => summaryOf(patch) }
}

const reviewOf = (patch: Partial<ReviewItem> = {}): ReviewItem => ({
  id: 'r1',
  rating: 5,
  comment: 'Clean work',
  customerName: 'Mohammed Hassan',
  phone: '+966501234567',
  jobCardId: 'j1',
  jobCode: 'JC-26-04176',
  vehicle: 'Lexus ES',
  createdAt: new Date().toISOString(),
  reply: null,
  suggestedReply: 'Thank you, Mohammed!',
  call: null,
  ...patch,
})
const low = reviewOf({ id: 'r2', rating: 2, customerName: 'Hind Al-Qarni', comment: 'I waited an hour', suggestedReply: 'We are sorry, Hind.' })

function withReviews(rows: ReviewItem[], patch: Partial<ReviewList> = {}) {
  const api = {
    list: vi.fn(async ({ page }: { page: number }): Promise<ReviewList> => ({
      rows,
      page: { page, pageSize: 25, total: rows.length },
      all: rows.length,
      latestLow: rows.find((row) => row.rating <= 3) ?? null,
      ...patch,
    })),
    callers: vi.fn(async () => ({ rows: [{ id: 'u1', name: 'Sara', role: 'manager' }] })),
    assignCall: vi.fn(async () => ({ assignedTo: 'Sara', dueDate: new Date().toISOString().slice(0, 10), done: false })),
    reply: vi.fn(async (_id: string, body: string) => ({ body, authorName: 'Test Owner', createdAt: null })),
  } satisfies ReviewsApi
  live.reviews = api
  return api
}

async function open(role: 'owner' | 'superadmin' = 'owner') {
  const { CustomerReviews } = await import('@/screens/crm/CustomerReviews')
  return renderWithProviders(<CustomerReviews />, { role })
}
const rowOf = async (name: string) => (await screen.findByText(name, { selector: 'li *' })).closest('li')!

beforeEach(() => {
  live.summary = null
  live.reviews = null
})

describe('CustomerReviews, demo build', () => {
  it('lists the rows it holds and explains the missing totals rather than adding them up', async () => {
    seed({ rating: 4, comment: 'Spotless work', customer: 'Faisal Al-Harbi' })
    await open()
    expect(await screen.findByText('Faisal Al-Harbi')).toBeInTheDocument()
    expect(screen.getByText(/Spotless work/)).toBeInTheDocument()
    expect(expectEndpointKept('crm/reports/feedback-summary')).toHaveTextContent(
      "The review count and the average rating cover every review, so they are computed on the workshop's server, which this build is not connected to.",
    )
    expectNoDeveloperText()
    expect(screen.queryByText('Overall rating')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send reply' })).not.toBeInTheDocument()
  })
})

describe('CustomerReviews, the figures', () => {
  it('shows the server average, the share who rated and the subject that keeps coming up', async () => {
    withReviews([reviewOf()])
    withSummary({
      reviews: 412,
      avgRatingTenths: 32,
      distribution: [10, 20, 30, 40, 312].map((count, i) => ({ rating: i + 1, count })),
      ratedCustomersPct: 72,
      topic: { topic: 'waiting', mentions: 7, of: 10 },
    })
    await open()
    expect(await screen.findByText('3.2')).toBeInTheDocument()
    expect(screen.queryByText('5.0')).not.toBeInTheDocument()
    expect(screen.getByText('412')).toBeInTheDocument()
    expect(screen.getByText('312')).toBeInTheDocument()
    expect(screen.getByText('72%')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Suggestion only' })).toHaveTextContent(
      '“Waiting time” came up in 7 of the last 10 written reviews below 5 stars.',
    )
  })

  it('shows a dash, no share and no suggestion when there is nothing to count', async () => {
    withReviews([])
    withSummary({})
    await open()
    const overall = await screen.findByRole('region', { name: /Overall rating/ })
    expect(overall).toHaveTextContent('—')
    expect(overall).not.toHaveTextContent('%')
    expect(overall).not.toHaveTextContent('0.0')
    expect(screen.queryByText('Suggestion only')).not.toBeInTheDocument()
    expect(await screen.findByText('No reviews yet')).toBeInTheDocument()
  })
})

describe('CustomerReviews, answering', () => {
  it('opens on what needs a reply, saves the suggestion and keeps the review on screen as answered', async () => {
    const api = withReviews([reviewOf()])
    const { container } = await open()
    const row = await rowOf('Mohammed Hassan')
    expect(api.list).toHaveBeenCalledWith({ filter: 'needs-reply', page: 1 })
    expect(row).toHaveTextContent('JC-26-04176 · Lexus ES')
    expect(within(row).getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/966501234567?text=Thank%20you%2C%20Mohammed!',
    )
    await userEvent.click(within(row).getByRole('button', { name: 'Send reply' }))
    expect(api.reply).toHaveBeenCalledWith('r1', 'Thank you, Mohammed!')
    expect(await within(row).findByRole('status')).toHaveTextContent('Replied')
    expect(within(row).queryByRole('button', { name: 'Send reply' })).not.toBeInTheDocument()
    expect(container.textContent).not.toMatch(/delivered/i)
  })

  it('sends what staff wrote instead, and nothing empty', async () => {
    const api = withReviews([reviewOf()])
    await open()
    const row = await rowOf('Mohammed Hassan')
    await userEvent.click(within(row).getByRole('button', { name: 'Edit' }))
    const box = within(row).getByRole('textbox', { name: 'Your reply' })
    expect(box, 'what the server accepts').toHaveAttribute('maxlength', '2000')
    await userEvent.clear(box)
    expect(within(row).getByRole('button', { name: 'Send reply' })).toBeDisabled()
    await userEvent.type(box, 'See you soon')
    expect(within(row).getByRole('link', { name: 'Open in WhatsApp' })).toHaveAttribute('href', expect.stringMatching(/See%20you%20soon$/))
    await userEvent.click(within(row).getByRole('button', { name: 'Send reply' }))
    expect(api.reply).toHaveBeenCalledWith('r1', 'See you soon')
  })

  it('offers no reply without a customer, no WhatsApp without a number, and no action to a reader', async () => {
    withReviews([reviewOf({ suggestedReply: null, phone: null }), low])
    await open('superadmin')
    const row = await rowOf('Hind Al-Qarni')
    expect(within(row).queryByRole('button')).not.toBeInTheDocument()
    expect(within(await rowOf('Mohammed Hassan')).queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Assign call' })).not.toBeInTheDocument()
  })

  it('switches the filter, and says when nothing is waiting', async () => {
    const api = withReviews([], { all: 3 })
    await open()
    expect(await screen.findByText('No reviews are waiting for a reply')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'All (3)' }))
    await waitFor(() => expect(api.list).toHaveBeenCalledWith({ filter: 'all', page: 1 }))
  })
})

describe('CustomerReviews, the call to an unhappy customer', () => {
  it('gives it to the person picked and then says who has it', async () => {
    const api = withReviews([low])
    await open()
    const card = await screen.findByRole('region', { name: /Latest low rating/ })
    expect(card).toHaveTextContent('Hind Al-Qarni')
    await userEvent.click(within(card).getByRole('button', { name: 'Assign call' }))
    const assign = within(card).getByRole('button', { name: 'Assign' })
    expect(assign).toBeDisabled()
    await within(card).findByRole('option', { name: 'Sara' })
    await userEvent.selectOptions(within(card).getByLabelText('Who will call the customer?'), 'u1')
    await userEvent.click(assign)
    expect(api.callers).toHaveBeenCalledWith('r2')
    expect(api.assignCall).toHaveBeenCalledWith('r2', 'u1')
    expect(await within(card).findByRole('status')).toHaveTextContent('Call assigned to Sara')
    expect(within(card).queryByRole('button', { name: 'Assign call' })).not.toBeInTheDocument()
  })

  it('offers it on an older low review in the list too, once each', async () => {
    withReviews([reviewOf(), { ...low, id: 'r3', customerName: 'Older Low' }], { latestLow: low })
    await open()
    expect(within(await rowOf('Older Low')).getByRole('button', { name: 'Assign call' })).toBeInTheDocument()
    expect(within(await rowOf('Mohammed Hassan')).queryByRole('button', { name: 'Assign call' })).not.toBeInTheDocument()
  })
})
