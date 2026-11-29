import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { Receipts } from '@/screens/accounting/Accounting'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The cash receipts register (`D-Receipts`).
 *
 *  Receipts are read through the collection seam and filtered in the browser
 *  over three columns (the receipt number, the customer and the invoice), so
 *  the test gives the screen rows it owns and pins what it prints, what it
 *  says when there are none, and what it says when the read is refused.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  rejectList: null as unknown,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list() {
      if (h.rejectList) throw h.rejectList
      const rows = h.rows[key] ?? []
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW1', _version: 1 }
    },
    async update() {
      return {}
    },
    async delete() {},
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const RECEIPT = {
  _id: 'RCP-2026-0311',
  id: 'RCP-2026-0311',
  date: '2026-07-21',
  customer: 'Ahmed Al-Rashid',
  invoice: 'INV-2026-0142',
  method: 'Mada',
  amount: '1,840 SAR',
  status: 'cleared',
}

beforeEach(() => {
  h.rows = { receipts: [{ ...RECEIPT }] }
  h.rejectList = null
})

describe('Receipts register', () => {
  it('prints the receipts the server holds', async () => {
    renderWithProviders(<Receipts />, { role: 'owner' })

    expect(await screen.findByText('RCP-2026-0311')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.getByText('INV-2026-0142')).toBeInTheDocument()
    expect(screen.getByText('Mada')).toBeInTheDocument()
    // The amount is the row's own string, read through the shared formatter.
    expect(screen.getByText('1,840.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('Cleared')).toBeInTheDocument()
  })

  it('offers a role that may take money the button that raises a receipt', async () => {
    renderWithProviders(<Receipts />, { role: 'owner' })
    await screen.findByText('RCP-2026-0311')

    expect(screen.getByRole('button', { name: /New Receipt/ })).toBeInTheDocument()
  })

  it('says there are no receipts yet when the register is empty', async () => {
    h.rows = { receipts: [] }
    renderWithProviders(<Receipts />, { role: 'owner' })

    expect(await screen.findByText('No receipts yet')).toBeInTheDocument()
    expect(screen.queryByText('RCP-2026-0311')).not.toBeInTheDocument()
  })

  it('shows the load error when the receipts cannot be read', async () => {
    h.rejectList = new RepositoryError('network', 'The server could not be reached.')
    renderWithProviders(<Receipts />, { role: 'owner' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent('The server could not be reached.')
    expect(screen.queryByText('No receipts yet')).not.toBeInTheDocument()
  })

  it('hides the raise-a-receipt button from a role that may not take money', async () => {
    renderWithProviders(<Receipts />, { role: 'technician' })
    await screen.findByText('RCP-2026-0311')

    expect(screen.queryByRole('button', { name: /New Receipt/ })).not.toBeInTheDocument()
  })
})
