import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderScreen } from './helpers/render'

/** Quotes and QuoteNew against the board regions, with a live API.
 *
 *  `isLive` is forced on and every read the screens make is a mock, so these
 *  tests cover what the boards draw: the loss-reason bars from
 *  `GET /reports/declined-jobs`, the board's KPI labels (with "Time to decide"
 *  shown as not available, never a stand-in figure), the customer found by
 *  mobile with their vehicles, and the price list copied onto the quote. The
 *  WhatsApp, PDF/booking and suggestion regions must say "not available" and
 *  offer no control. */
const m = vi.hoisted(() => ({
  estimatesList: vi.fn(),
  estimatesCreate: vi.fn(),
  customersList: vi.fn(),
  vehiclesList: vi.fn(),
  cannedList: vi.fn(),
  report: vi.fn(),
  cannedLines: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      estimates: { ...actual.repository.estimates, list: m.estimatesList, create: m.estimatesCreate },
      customers: { ...actual.repository.customers, list: m.customersList },
      vehicles: { ...actual.repository.vehicles, list: m.vehiclesList },
      cannedJobs: { ...actual.repository.cannedJobs, list: m.cannedList },
    },
  }
})

vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, fetchDeclinedJobsReport: m.report }
})

vi.mock('@/screens/workshop/canned-job-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/canned-job-api')>()
  return { ...actual, fetchCannedJobLines: m.cannedLines }
})

const { Quotes } = await import('@/screens/finance/Quotes')
const { QuoteNew } = await import('@/screens/finance/QuoteNew')

const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } })
const inDays = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

function estimate(id: string, status: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    _id: `01${id.replace(/\W/g, '')}`,
    cust: `Customer ${id}`,
    veh: 'Honda Accord 2019',
    amount: '1,150 SAR',
    status,
    jobCardId: null,
    totalHalalas: 115000,
    validUntil: null,
    ...extra,
  }
}

beforeEach(() => {
  setViewportWidth(1280)
  for (const fn of Object.values(m)) fn.mockReset()
  m.estimatesList.mockResolvedValue(
    page([
      estimate('EST-26-00501', 'sent', { validUntil: inDays(3) }),
      estimate('EST-26-00502', 'sent', { validUntil: inDays(20) }),
      estimate('EST-26-00503', 'draft'),
      estimate('EST-26-00504', 'approved'),
    ]),
  )
  m.report.mockResolvedValue({
    lostRevenueHalalas: 0,
    recoveredRevenueHalalas: 0,
    openCount: 4,
    resolvedCount: 0,
    byReason: [
      { reason: 'cost', count: 3, valueHalalas: 90000 },
      { reason: 'timing', count: 1, valueHalalas: 10000 },
    ],
    byAdvisor: [],
  })
  m.customersList.mockResolvedValue(page([]))
  m.vehiclesList.mockResolvedValue(page([]))
  m.cannedList.mockResolvedValue(page([]))
})

describe('Quotes — board regions', () => {
  it('uses the board KPI labels and shows "Time to decide" as not available', async () => {
    renderScreen(Quotes, { role: 'advisor' })

    const expiring = await screen.findByRole('group', { name: 'Expiring this week' })
    // Only the sent quote lapsing in three days; the 20-day one and the
    // draft with no validity are not expiring this week.
    await waitFor(() => expect(expiring).toHaveTextContent('1'))
    const decide = screen.getByRole('group', { name: 'Time to decide' })
    expect(decide).toHaveTextContent('Not available yet')
    expect(screen.queryByRole('group', { name: 'Awaiting the customer' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Open value' })).toBeNull()
  })

  it('draws "Why quotes are lost" from the server’s decline reasons', async () => {
    renderScreen(Quotes, { role: 'advisor' })

    const heading = await screen.findByRole('heading', { name: /Why quotes are lost/ })
    const panel = heading.closest('div') as HTMLElement
    await waitFor(() => expect(panel).toHaveTextContent('75%'))
    expect(panel).toHaveTextContent('25%')
    expect(panel).toHaveTextContent('Cost')
    expect(m.report).toHaveBeenCalledTimes(1)
  })

  it('puts the WhatsApp follow-up on each open row as not available, with no control', async () => {
    const user = userEvent.setup()
    renderScreen(Quotes, { role: 'advisor' })

    await screen.findByText('EST-26-00501')
    // Every quote, so the approved row is on screen to show it has no follow-up.
    await user.click(screen.getByRole('radio', { name: /^All/ }))
    const slots = await screen.findAllByRole('group', { name: 'Follow up on WhatsApp' })
    // Three open quotes (two sent, one draft); the approved one has no follow-up.
    expect(slots).toHaveLength(3)
    for (const slot of slots) {
      expect(slot).toHaveTextContent('Not available yet')
      expect(within(slot).queryByRole('button')).toBeNull()
    }
    const approvedRow = screen.getByText('EST-26-00504').closest('tr') as HTMLElement
    expect(within(approvedRow).queryByRole('group', { name: 'Follow up on WhatsApp' })).toBeNull()
  })

  it('orders the side column as the board does: suggestion, then why quotes are lost', async () => {
    renderScreen(Quotes, { role: 'advisor' })

    const suggestion = await screen.findByRole('group', { name: /Suggestion only/ })
    expect(suggestion).toHaveTextContent('Not available yet')
    const lost = await screen.findByRole('heading', { name: /Why quotes are lost/ })
    expect(suggestion.compareDocumentPosition(lost) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('names the channel, work and note the estimate record does not carry', async () => {
    renderScreen(Quotes, { role: 'advisor' })

    const note = await screen.findByRole('group', { name: /Channel, work and note/ })
    expect(note).toHaveTextContent('Not available yet')
  })

  it('shows a refused read in the reader’s words, never the server’s raw message', async () => {
    const { RepositoryError } = await import('@/data/repository/types')
    m.estimatesList.mockRejectedValue(new RepositoryError('forbidden', 'raw server sentence'))
    renderScreen(Quotes, { role: 'advisor' })

    expect(await screen.findByText('Your role cannot change this. Ask the workshop owner.')).toBeInTheDocument()
    expect(screen.queryByText('raw server sentence')).toBeNull()
  })
})

describe('QuoteNew — board regions', () => {
  it('finds the customer by mobile, offers their vehicles, and saves both ids', async () => {
    m.customersList.mockResolvedValue(
      page([{ _id: '01CUSTOMER000000000000000A', name: 'Majed Al-Shehri', phone: '+966 55 903 2214' }]),
    )
    m.vehiclesList.mockResolvedValue(
      page([{ _id: '01VEHICLE0000000000000000A', make: 'Honda Accord 2019', plate: 'ABC 1234', customerId: '01CUSTOMER000000000000000A' }]),
    )
    m.estimatesCreate.mockResolvedValue({ id: 'EST-26-00600', _id: '01EST2600600' })
    const user = userEvent.setup()
    renderScreen(QuoteNew, { role: 'advisor' })

    const mobile = screen.getByLabelText(/^Mobile/)
    expect(mobile).toHaveAttribute('dir', 'ltr')
    await user.type(mobile, '559032214')
    const matches = await screen.findByRole('group', { name: 'Customers with this number' })
    await user.click(within(matches).getByRole('button', { name: /Majed Al-Shehri/ }))
    expect(screen.getByLabelText(/Customer name/)).toHaveValue('Majed Al-Shehri')

    const cars = await screen.findByRole('group', { name: 'Customer’s vehicles' })
    const car = within(cars).getByRole('button', { name: 'Honda Accord 2019 · ABC 1234' })
    await user.click(car)
    expect(car).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText(/^Vehicle/)).toHaveValue('Honda Accord 2019 · ABC 1234')

    await user.type(screen.getByLabelText(/Description/), 'Oil change')
    await user.type(screen.getByLabelText(/Unit price/), '250')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))

    await waitFor(() => expect(m.estimatesCreate).toHaveBeenCalledTimes(1))
    const input = m.estimatesCreate.mock.calls[0]![0] as Record<string, unknown>
    expect(input).toMatchObject({
      customerName: 'Majed Al-Shehri',
      customerId: '01CUSTOMER000000000000000A',
      vehicleId: '01VEHICLE0000000000000000A',
      vehicleLabel: 'Honda Accord 2019 · ABC 1234',
    })
    expect(input).not.toHaveProperty('jobCardId')
    expect(input).not.toHaveProperty('phone')
  })

  it('copies a price-list package onto the quote in exact halalas, and removes it again', async () => {
    m.cannedList.mockResolvedValue(
      page([{ _id: '01CANNED00000000000000000A', name: 'ATF change', nameAr: null, priceHalalas: 74500, active: true }]),
    )
    m.cannedLines.mockResolvedValue({
      rows: [
        { id: 'l1', description: 'ATF fluid', kind: 'part', qty: 4, unitPriceHalalas: 13000, partSku: 'ATF-4', sort: 0 },
        { id: 'l2', description: 'ATF labour', kind: 'labour', qty: 1, unitPriceHalalas: 22505, sort: 1 },
      ],
    })
    m.estimatesCreate.mockResolvedValue({ id: 'EST-26-00601', _id: '01EST2600601' })
    const user = userEvent.setup()
    renderScreen(QuoteNew, { role: 'advisor' })

    const pkg = await screen.findByRole('button', { name: /ATF change/ })
    await user.click(pkg)
    await waitFor(() => expect(pkg).toHaveAttribute('aria-pressed', 'true'))
    expect(m.cannedLines).toHaveBeenCalledWith('01CANNED00000000000000000A')
    // The blank starter line gives way to the package's two lines.
    expect(screen.getAllByLabelText(/Description/)).toHaveLength(2)

    await user.type(screen.getByLabelText(/Customer name/), 'Walk-in')
    await user.type(screen.getByLabelText(/^Vehicle/), 'Toyota Camry')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    await waitFor(() => expect(m.estimatesCreate).toHaveBeenCalledTimes(1))
    const input = m.estimatesCreate.mock.calls[0]![0] as { lines: unknown[] }
    expect(input.lines).toEqual([
      { description: 'ATF fluid', kind: 'part', qty: 4, unitPriceHalalas: 13000, partSku: 'ATF-4' },
      { description: 'ATF labour', kind: 'labour', qty: 1, unitPriceHalalas: 22505 },
    ])

    await user.click(pkg)
    expect(pkg).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getAllByLabelText(/Description/)).toHaveLength(1)
  })

  it('shows send, PDF/booking, parts tier and the suggestion as not available, with no controls', async () => {
    renderScreen(QuoteNew, { role: 'advisor' })

    for (const name of [/Send via WhatsApp/, /PDF and booking/, /Parts tier/, /Suggestion only/]) {
      const region = await screen.findByRole('group', { name })
      expect(region).toHaveTextContent('Not available yet')
      expect(within(region).queryByRole('button')).toBeNull()
    }
  })
})
