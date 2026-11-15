import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type Query } from '@/data/repository'
import { Invoices } from '@/screens/finance/Invoices'
import { JobCards } from '@/screens/workshop/JobCards'
import { renderWithProviders } from './helpers/render'

function pageOf<T>(rows: readonly T[], query?: Query) {
  const page = query?.page ?? 1
  const pageSize = query?.pageSize ?? 25
  const start = (page - 1) * pageSize
  return {
    rows: rows.slice(start, start + pageSize),
    page: { page, pageSize, total: rows.length, totalPages: Math.ceil(rows.length / pageSize) },
  }
}

beforeEach(() => {
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('operational lists beyond the first API page', () => {
  it('searches, counts and exports across 30 invoices', async () => {
    const all = Array.from({ length: 30 }, (_, index) => ({
      _id: `invoice-${index}`,
      id: `INV-${index}`,
      cust: index === 29 ? 'Last Page Customer' : `Customer ${index}`,
      due: '2026-12-01',
      amount: '100.00 SAR',
      status: index === 29 ? 'overdue' : 'paid',
      totalHalalas: 10_000,
      paidHalalas: index === 29 ? 0 : 10_000,
      balanceHalalas: index === 29 ? 10_000 : 0,
    }))
    const list = vi.spyOn(repository.invoices, 'list').mockImplementation(async (query) => pageOf(all, query) as never)
    const createUrl = vi.fn((_blob: Blob) => 'blob:invoices')
    vi.stubGlobal('URL', { ...URL, createObjectURL: createUrl, revokeObjectURL: vi.fn() })
    const user = userEvent.setup()
    renderWithProviders(<Invoices />, { role: 'accountant' })

    await waitFor(() => expect(screen.getByRole('group', { name: 'Paid' })).toHaveTextContent('29'))
    expect(list).toHaveBeenCalledOnce()
    expect(list).toHaveBeenCalledWith({ pageSize: 200, page: 1 })
    expect(screen.getByRole('group', { name: 'Overdue' })).toHaveTextContent('1')

    await user.click(screen.getByRole('button', { name: 'Export' }))
    await user.click(screen.getByRole('button', { name: 'Export CSV' }))
    await waitFor(() => expect(createUrl).toHaveBeenCalledOnce())
    const csv = await createUrl.mock.calls[0]![0].text()
    expect(csv).toContain('INV-29,Last Page Customer')

    await user.type(screen.getByPlaceholderText('Search invoices...'), 'INV-29')
    expect(screen.getByText('Last Page Customer')).toBeInTheDocument()
    expect(screen.queryByText('Customer 0')).not.toBeInTheDocument()
  })

  it('counts, exports and searches 225 job cards across two reads', async () => {
    const all = Array.from({ length: 225 }, (_, index) => ({
      _id: `job-${index}`,
      id: `JOB-${index}`,
      cust: index === 224 ? 'Last Page Customer' : `Customer ${index}`,
      veh: 'Toyota Camry',
      svc: 'general',
      pr: 'normal',
      st: 'pending',
      stage: 'checkin',
      _createdAt: '2026-11-14T08:00:00.000Z',
    }))
    const list = vi.spyOn(repository.jobs, 'list').mockImplementation(async (query) => pageOf(all, query) as never)
    const createUrl = vi.fn((_blob: Blob) => 'blob:jobs')
    vi.stubGlobal('URL', { ...URL, createObjectURL: createUrl, revokeObjectURL: vi.fn() })
    const user = userEvent.setup()
    renderWithProviders(<JobCards />, { role: 'owner' })

    expect(await screen.findByText('225 open cards')).toBeInTheDocument()
    expect(list).toHaveBeenCalledTimes(2)
    await user.click(screen.getByRole('button', { name: 'Export' }))
    await waitFor(() => expect(createUrl).toHaveBeenCalledOnce())
    const csv = await createUrl.mock.calls[0]![0].text()
    expect(csv.split('\r\n')).toHaveLength(226)
    expect(csv).toContain('JOB-224')
    expect(csv).toContain('Last Page Customer')

    await user.type(screen.getByPlaceholderText('Search job cards...'), 'JOB-224')
    expect(screen.getByText('Last Page Customer')).toBeInTheDocument()
    expect(screen.queryByText('Customer 0')).not.toBeInTheDocument()
  })
})
