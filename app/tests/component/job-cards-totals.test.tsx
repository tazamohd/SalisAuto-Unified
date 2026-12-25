import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderWithProviders } from '../helpers/render'

/** FIX-009 · the job-card list's Total column.
 *
 *  A job's total is the server's (`GET /job-totals`): its live invoices net of
 *  credit, else its latest approved estimate, else none. The list asks for the
 *  page on screen, draws the column only for a role that may read invoices or
 *  estimates and only against the live API, and says why a job has no total
 *  instead of showing a zero. */
const { whole, collection, totals, api } = vi.hoisted(() => {
  const totals = vi.fn()
  return {
    whole: vi.fn(),
    collection: vi.fn(),
    totals,
    api: { current: { totals } as { totals: typeof totals } | null },
  }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useWholeCollection: whole, useCollection: collection }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    get jobTotalsApi() {
      return api.current
    },
  }
})

const { JobCards } = await import('@/screens/workshop/JobCards')

const rowId = (code: string) => `01${code.replace(/\W/g, '').padEnd(24, '0')}`
const job = (code: string) => ({
  id: code,
  _id: rowId(code),
  cust: `Customer ${code}`,
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  pr: 'medium',
  stage: 'repair',
})

const ROWS = ['JC-1', 'JC-2', 'JC-3', 'JC-4'].map(job)
const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }

const both = {
  invoicesVisible: true,
  estimatesVisible: true,
  totals: [
    { jobCardId: rowId('JC-1'), source: 'invoice', totalHalalas: 154_675, documentCount: 1 },
    { jobCardId: rowId('JC-2'), source: 'invoice', totalHalalas: 42_000, documentCount: 2 },
    { jobCardId: rowId('JC-3'), source: 'estimate', totalHalalas: 1_840, documentCount: 1 },
  ],
}

const rowFor = (code: string) => {
  const row = screen.getAllByRole('row').find((candidate) => candidate.textContent?.includes(code))
  if (!row) throw new Error(`no row for ${code}`)
  return within(row)
}

beforeEach(() => {
  vi.clearAllMocks()
  api.current = { totals }
  whole.mockReturnValue({ ...idle, data: ROWS })
  collection.mockReturnValue({ ...idle, data: [] })
  totals.mockResolvedValue(both)
})

describe('the Total column', () => {
  it('shows each job’s total from the server, with where it came from', async () => {
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    expect(screen.getByRole('columnheader', { name: /total/i })).toBeInTheDocument()

    await waitFor(() => expect(rowFor('JC-1').getByText('1,546.75 SAR')).toBeInTheDocument())
    expect(rowFor('JC-1').getByText('Invoiced')).toBeInTheDocument()
    expect(rowFor('JC-2').getByText('420.00 SAR')).toBeInTheDocument()
    expect(rowFor('JC-2').getByText('Several invoices')).toBeInTheDocument()
    expect(rowFor('JC-3').getByText('18.40 SAR')).toBeInTheDocument()
    expect(rowFor('JC-3').getByText('Approved estimate')).toBeInTheDocument()
  })

  it('says a job with no total is not quoted, never a zero', async () => {
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    await waitFor(() => expect(rowFor('JC-4').getByText('Not quoted')).toBeInTheDocument())
    expect(rowFor('JC-4').queryByText(/0\.00/)).not.toBeInTheDocument()
  })

  it('says "Not invoiced" to a caller the server shows invoices only', async () => {
    totals.mockResolvedValue({ invoicesVisible: true, estimatesVisible: false, totals: [] })
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    await waitFor(() => expect(rowFor('JC-4').getByText('Not invoiced')).toBeInTheDocument())
  })

  it('asks for the rows on screen by their row ids', async () => {
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    await waitFor(() => expect(totals).toHaveBeenCalled())
    expect(totals).toHaveBeenCalledWith(ROWS.map((row) => row._id))
  })

  it('says the total is unavailable when the read fails, rather than showing none', async () => {
    totals.mockRejectedValue(new Error('down'))
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    await waitFor(() => expect(rowFor('JC-1').getByText('Total unavailable')).toBeInTheDocument(), { timeout: 5000 })
    expect(rowFor('JC-1').queryByText('Not quoted')).not.toBeInTheDocument()
  })

  it('is not drawn for QC, which reads neither invoices nor estimates, and asks nothing', () => {
    renderWithProviders(<JobCards />, { role: 'qc', route: '/job-cards' })
    expect(screen.queryByRole('columnheader', { name: /total/i })).not.toBeInTheDocument()
    expect(totals).not.toHaveBeenCalled()
  })

  it('is not drawn for a technician, from whom estimate prices are hidden, and asks nothing', () => {
    renderWithProviders(<JobCards />, { role: 'technician', route: '/job-cards' })
    expect(screen.queryByRole('columnheader', { name: /total/i })).not.toBeInTheDocument()
    expect(totals).not.toHaveBeenCalled()
  })

  it('is not drawn without the live API: a fixture total would be a figure no document carries', () => {
    api.current = null
    renderWithProviders(<JobCards />, { role: 'owner', route: '/job-cards' })
    expect(screen.queryByRole('columnheader', { name: /total/i })).not.toBeInTheDocument()
  })
})

describe('freshness', () => {
  it('asks the server again when the list is opened again, so an approval or invoice made elsewhere shows at once', async () => {
    /* One cache that outlives the list, as in the app: the totals would
     * otherwise be served from it for the whole default staleTime. */
    const shared = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
    function Harness() {
      const [open, setOpen] = useState(true)
      return (
        <QueryClientProvider client={shared}>
          <button type="button" onClick={() => setOpen((value) => !value)}>toggle list</button>
          {open ? <JobCards /> : null}
        </QueryClientProvider>
      )
    }
    renderWithProviders(<Harness />, { role: 'owner', route: '/job-cards' })
    await waitFor(() => expect(rowFor('JC-3').getByText('18.40 SAR')).toBeInTheDocument())

    totals.mockResolvedValue({
      ...both,
      totals: both.totals.map((entry) =>
        entry.jobCardId === rowId('JC-3') ? { ...entry, source: 'invoice', totalHalalas: 2_116 } : entry,
      ),
    })
    fireEvent.click(screen.getByRole('button', { name: 'toggle list' }))
    fireEvent.click(screen.getByRole('button', { name: 'toggle list' }))

    await waitFor(() => expect(rowFor('JC-3').getByText('21.16 SAR')).toBeInTheDocument())
    expect(totals).toHaveBeenCalledTimes(2)
  })
})
