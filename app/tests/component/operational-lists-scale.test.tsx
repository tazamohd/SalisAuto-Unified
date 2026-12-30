import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Invoices } from '@/screens/finance/Invoices'
import { JobCards } from '@/screens/workshop/JobCards'
import { repository, type Query } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The operational registers at the scale the audit named (W5, D-11/D-21):
 *  the invoice register past 25 rows and the job-card register past 200 —
 *  the API's default page and its page-size ceiling.
 *
 *  Both screens read the whole collection (`useWholeCollection`, pages until
 *  one comes back short), so their totals, their searches and their exports
 *  are the register's rather than page 1's. A regression to a single-page
 *  read cannot see row 26 (invoices) or row 201 (job cards) and fails here.
 *
 *  The server in front of each collection behaves like the real one: default
 *  page of 25, `pageSize` respected up to the ceiling, `createdAt` ascending
 *  unless told otherwise. */
type Row = Record<string, unknown> & { _id: string; createdAt: string }

function serverFor(all: readonly Row[], seen: Query[]) {
  return async (query: Query = {}) => {
    seen.push(query)
    let rows = all.slice()
    for (const [field, value] of Object.entries(query.filter ?? {})) {
      rows = rows.filter((row) => String(row[field]) === String(value))
    }
    const [, dir = 'asc'] = (query.sort ?? 'createdAt:asc').split(':')
    rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt) * (dir === 'desc' ? -1 : 1))
    const pageSize = query.pageSize ?? 25
    const page = query.page ?? 1
    return {
      rows: rows.slice((page - 1) * pageSize, page * pageSize) as never[],
      page: {
        page,
        pageSize,
        total: rows.length,
        totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        totalIsLowerBound: false,
      },
    }
  }
}

const at = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString()
const pad = (n: number) => String(n).padStart(3, '0')

/** Every pager summary on screen, as one string each — «Showing 1–25 of 31». */
function pagerSummaries(): string[] {
  return screen
    .queryAllByTestId('data-table-summary')
    .map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim())
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the invoice register past 25 invoices', () => {
  const invoices: Row[] = Array.from({ length: 31 }, (_, i) => ({
    _id: `INVROW${pad(i + 1)}`,
    id: `INV-2026-${pad(i + 1)}`,
    cust: `Customer ${pad(i + 1)}`,
    due: at(i),
    status: 'unpaid',
    createdAt: at(i),
  }))

  it('counts, finds and reaches invoice 31 — past the API default page', async () => {
    const queries: Query[] = []
    vi.spyOn(repository.invoices, 'list').mockImplementation(serverFor(invoices, queries))

    renderWithProviders(<Invoices />, { role: 'accountant' })

    /* The register's own pager total is the whole set: 31, not the 25 on
     * screen. The summary line is the pager's own node, because the register
     * draws more than one paged table. */
    await waitFor(() => expect(pagerSummaries().some((text) => /of 31/.test(text))).toBe(true))

    /* Invoice 31 is on page 2 of the API; a page-1 read cannot name it. */
    await userEvent.click(screen.getByPlaceholderText(/search/i))
    await userEvent.keyboard('INV-2026-031')
    await waitFor(() => expect(screen.getByText('INV-2026-031')).toBeInTheDocument())
    expect(screen.queryByText('INV-2026-001')).toBeNull()

    /* And the screen read past page 1 to know the register: the whole-set
     * hook asked for the ceiling page size, then the short page. */
    const sizes = queries.map((q) => q.pageSize ?? 25)
    expect(sizes).toContain(200)
  })
})

describe('the job-card register past 200 job cards', () => {
  const jobs: Row[] = Array.from({ length: 215 }, (_, i) => ({
    _id: `JOBROW${pad(i + 1)}`,
    id: `JC-${pad(i + 1)}`,
    cust: `Job Customer ${pad(i + 1)}`,
    veh: `Vehicle ${pad(i + 1)}`,
    svc: 'repair',
    status: 'in_progress',
    createdAt: at(i),
  }))

  it('counts the whole rail and finds card 215 — past the page-size ceiling', async () => {
    const queries: Query[] = []
    vi.spyOn(repository.jobs, 'list').mockImplementation(serverFor(jobs, queries))

    renderWithProviders(<JobCards />, { role: 'advisor' })

    /* The register's pager total is the whole set: 215, not 200. */
    await waitFor(() => expect(screen.getAllByText('215').length).toBeGreaterThan(0))

    /* Card 215 is past the API's 200-row ceiling — only a second page read
     * reaches it. */
    await userEvent.click(screen.getByRole('searchbox', { name: 'Search job cards' }))
    await userEvent.keyboard('JC-215')
    await waitFor(() => expect(screen.getByText('JC-215')).toBeInTheDocument())
    expect(screen.queryByText('JC-001')).toBeNull()

    const pages = queries.map((q) => q.page ?? 1)
    expect(pages).toContain(2)
  })
})
