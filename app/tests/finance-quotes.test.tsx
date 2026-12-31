import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderScreen } from './helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { Quotes } from '@/screens/finance/Quotes'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { QuoteNew } from '@/screens/finance/QuoteNew'

/** `Quotes` and `QuoteNew` (finance/) — quotes are estimates with no job card.
 *
 *  The list is `GET /estimates` filtered to rows without a `jobCardId`, so an
 *  estimate raised on a job card stays on that card and never shows here. A
 *  new quote is `POST /estimates` with no `jobCardId`; the totals beside the
 *  lines are a provisional preview, the saved figures the server's.
 */
const { list, create } = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    repository: {
      ...actual.repository,
      estimates: { ...actual.repository.estimates, list, create },
    },
  }
})


const page = (rows: unknown[]) => ({ rows, page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 } })

function estimate(id: string, status: string, extra: Record<string, unknown> = {}) {
  return { id, _id: `01${id.replace(/\W/g, '')}`, cust: `Customer ${id}`, veh: 'Honda Accord 2019', amount: '1,150 SAR', status, jobCardId: null, totalHalalas: 115000, ...extra }
}

beforeEach(() => {
  setViewportWidth(1280)
  list.mockReset()
  create.mockReset()
  list.mockResolvedValue(
    page([
      estimate('EST-26-00412', 'sent'),
      estimate('EST-26-00413', 'approved'),
      estimate('EST-26-00414', 'rejected'),
      estimate('EST-26-00415', 'draft', { jobCardId: '01JOBCARD0000000000000000A' }),
    ]),
  )
})

describe('Quotes', () => {
  it('lists the estimates with no job card, each linked to its estimate', async () => {
    const user = userEvent.setup()
    renderScreen(Quotes, { role: 'advisor' })

    const link = await screen.findByRole('link', { name: 'EST-26-00412' })
    expect(link).toHaveAttribute('href', `/estimate-detail?id=01EST2600412`)
    await user.click(screen.getByRole('radio', { name: /^All/ }))
    expect(screen.getByText('EST-26-00413')).toBeInTheDocument()
    // On a job card: an estimate, not a quote.
    expect(screen.queryByText('EST-26-00415')).toBeNull()
  })

  it('opens on the open quotes, as the board does, and names a declined quote Lost', async () => {
    const user = userEvent.setup()
    renderScreen(Quotes, { role: 'advisor' })

    expect(await screen.findByRole('radio', { name: /^Open/ })).toHaveAttribute('aria-checked', 'true')
    expect(await screen.findByText('EST-26-00412')).toBeInTheDocument()
    expect(screen.queryByText('EST-26-00413')).toBeNull()
    expect(screen.queryByText('EST-26-00414')).toBeNull()

    await user.click(screen.getByRole('radio', { name: /^Lost/ }))
    expect(await screen.findByText('EST-26-00414')).toBeInTheDocument()
    expect(screen.queryByText('EST-26-00412')).toBeNull()
    expect(screen.getAllByText('Lost').length).toBeGreaterThan(0)
    expect(screen.queryByText('rejected')).toBeNull()
  })

  it('works the win rate out of the decided quotes only', async () => {
    renderScreen(Quotes, { role: 'advisor' })

    const tile = await screen.findByRole('group', { name: 'Win rate' })
    // One accepted, one declined; the sent quote is still open.
    await waitFor(() => expect(tile).toHaveTextContent('50%'))
  })

  it('offers a new quote only to a role that can create estimates', async () => {
    const { unmount } = renderScreen(Quotes, { role: 'advisor' })
    expect(await screen.findByRole('button', { name: /New quote/ })).toBeInTheDocument()
    unmount()

    renderScreen(Quotes, { role: 'frontdesk' })
    await screen.findByText('EST-26-00412')
    expect(screen.queryByRole('button', { name: /New quote/ })).toBeNull()
  })
})

describe('QuoteNew', () => {
  it('names every missing field before sending anything', async () => {
    const user = userEvent.setup()
    renderScreen(QuoteNew, { role: 'advisor' })

    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    expect(await screen.findAllByText('Enter the customer name.')).not.toHaveLength(0)
    expect(screen.getAllByText(/Describe the work or part/).length).toBeGreaterThan(0)
    expect(create).not.toHaveBeenCalled()
  })

  it('refuses a unit price typed with a decimal comma', async () => {
    const user = userEvent.setup()
    renderScreen(QuoteNew, { role: 'advisor' })
    await user.type(screen.getByLabelText(/Customer name/), 'Faisal Al-Qahtani')
    await user.type(screen.getByLabelText(/^Vehicle/), 'Honda Accord 2019')
    await user.type(screen.getByLabelText(/Description/), 'Oil change')
    await user.type(screen.getByLabelText(/Unit price/), '1234,50')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    expect((await screen.findAllByText(/Enter the unit price, e\.g\. 250\.00\./)).length).toBeGreaterThan(0)
    expect(create).not.toHaveBeenCalled()
  })

  it('saves a quote with no job card, in halalas, and shows VAT on its own line', async () => {
    create.mockResolvedValue({ id: 'EST-26-00420', _id: '01EST2600420' })
    const user = userEvent.setup()
    renderScreen(QuoteNew, { role: 'advisor' })

    await user.type(screen.getByLabelText(/Customer name/), 'Faisal Al-Qahtani')
    await user.type(screen.getByLabelText(/^Vehicle/), 'Honda Accord 2019')
    await user.type(screen.getByLabelText(/Description/), 'Oil change')
    await user.type(screen.getByLabelText(/Unit price/), '250')

    // 250.00 + 15% = 287.50, a provisional preview.
    expect(screen.getByText('VAT 15%')).toBeInTheDocument()
    expect(screen.getByText('37.50 SAR')).toBeInTheDocument()
    expect(screen.getByText('287.50 SAR')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    const input = create.mock.calls[0]![0] as Record<string, unknown>
    expect(input).toEqual({
      customerName: 'Faisal Al-Qahtani',
      vehicleLabel: 'Honda Accord 2019',
      lines: [{ description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 25000 }],
    })
    expect(input).not.toHaveProperty('jobCardId')
  })

  it('says a refused save in the reader’s words, never the server’s sentence', async () => {
    const { RepositoryError } = await import('@/data/repository')
    create.mockRejectedValue(new RepositoryError('forbidden', 'raw server sentence'))
    const user = userEvent.setup()
    renderScreen(QuoteNew, { role: 'advisor' })

    await user.type(screen.getByLabelText(/Customer name/), 'Faisal Al-Qahtani')
    await user.type(screen.getByLabelText(/^Vehicle/), 'Honda Accord 2019')
    await user.type(screen.getByLabelText(/Description/), 'Oil change')
    await user.type(screen.getByLabelText(/Unit price/), '250')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect((await screen.findAllByText('Your role cannot change this. Ask the workshop owner.')).length).toBeGreaterThan(0)
    expect(screen.queryByText('raw server sentence')).toBeNull()
  })
})

describe('Quotes and QuoteNew without the live server', () => {
  it('shows the loss reasons as not available rather than inventing bars', async () => {
    renderScreen(Quotes, { role: 'advisor' })

    const region = await screen.findByRole('group', { name: /Why quotes are lost/ })
    expect(region).toHaveTextContent('Not available yet')
    expect(region).not.toHaveTextContent('%')
  })

  it('says saving needs the live server, never the build variable', () => {
    renderScreen(QuoteNew, { role: 'advisor' })

    expect(screen.getByRole('note')).toHaveTextContent('Saving needs the live server.')
    expect(document.body.textContent).not.toMatch(/VITE_API_URL/)
  })
})
