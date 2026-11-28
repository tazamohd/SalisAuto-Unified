import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { AccountsPayable } from '@/screens/accounting/AccountsPayable'
import { RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The supplier bills register (`F-153`).
 *
 *  The register reads the `supplierBills` collection and the server's own
 *  payables summary — the KPIs and the aging are computed in SQL over every
 *  open bill, so a page summed in the browser would report a page's worth of
 *  payables as the whole. This test drives the read path: the bills the
 *  server holds, the emptiness it reports, and the refusal it shows when the
 *  read fails.
 */

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  rejectList: null as unknown,
  summary: null as unknown,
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
    get isLive() {
      return true
    },
    get payablesApi() {
      return { summary: async () => h.summary }
    },
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

const AS_OF = '2031-06-30'

const SUMMARY = {
  asOf: AS_OF,
  openCount: 57,
  outstandingHalalas: 98_765_400,
  overdueHalalas: 12_300_000,
  dueNext7DaysHalalas: 4_500_000,
  buckets: [
    { bucket: 'current', count: 40, balanceHalalas: 80_000_000 },
    { bucket: 'd1_30', count: 10, balanceHalalas: 10_000_000 },
    { bucket: 'd31_60', count: 4, balanceHalalas: 5_000_000 },
    { bucket: 'd61_90', count: 2, balanceHalalas: 2_000_000 },
    { bucket: 'd90_plus', count: 1, balanceHalalas: 1_765_400 },
  ],
  authority: { ceilingHalalas: 2_500_000, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
}

const BILL = {
  _id: 'BILL-2031-0101',
  id: 'BILL-2031-0101',
  code: 'BILL-2031-0101',
  supplierId: 'SUP-1',
  supplier: 'Gulf Parts Trading',
  supplierVatNumber: '300000000000003',
  supplierBillNumber: 'GP-778',
  billDate: '2031-05-01',
  dueDate: '2031-06-10',
  purchaseOrderId: null,
  purchaseOrderCode: null,
  expenseAccountCode: '6000',
  netHalalas: 100_000,
  vatHalalas: 15_000,
  grossHalalas: 115_000,
  paidHalalas: 0,
  balanceHalalas: 115_000,
  accrualClearedHalalas: 0,
  net: '1,000 SAR',
  vat: '150 SAR',
  gross: '1,150 SAR',
  balance: '1,150 SAR',
  postedAt: null,
  voidedAt: null,
  voidReason: null,
  notes: null,
  status: 'posted',
}

beforeEach(() => {
  h.rows = { supplierBills: [{ ...BILL }] }
  h.rejectList = null
  h.summary = SUMMARY
})

describe('Accounts payable', () => {
  it('prints the bills the server holds', async () => {
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    expect(await screen.findByText('BILL-2031-0101')).toBeInTheDocument()
    expect(screen.getByText('Gulf Parts Trading')).toBeInTheDocument()
    expect(screen.getByText('GP-778')).toBeInTheDocument()
    // The bill's own balance, in halalas.
    expect(screen.getByText('1,150.00 SAR')).toBeInTheDocument()
  })

  it('takes the KPIs and the aging from the server summary', async () => {
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })
    await screen.findByText('BILL-2031-0101')

    expect(screen.getByText('Bills outstanding')).toBeInTheDocument()
    expect(screen.getByText('987,654.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('57')).toBeInTheDocument()
    // Due 2031-06-10 as of 2031-06-30: twenty days late.
    expect(screen.getAllByText('1–30 days overdue').length).toBeGreaterThan(0)
  })

  it('says there are no supplier bills yet when the register is empty', async () => {
    h.rows = { supplierBills: [] }
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    expect(await screen.findByText('No supplier bills yet')).toBeInTheDocument()
    expect(screen.queryByText('BILL-2031-0101')).not.toBeInTheDocument()
  })

  it('shows the load error when the bills cannot be read', async () => {
    h.rejectList = new RepositoryError('network', 'The server could not be reached.')
    renderWithProviders(<AccountsPayable />, { role: 'accountant' })

    const alert = await screen.findByTestId('state-error')
    expect(alert).toHaveTextContent('The server could not be reached.')
    expect(screen.queryByText('No supplier bills yet')).not.toBeInTheDocument()
  })
})
