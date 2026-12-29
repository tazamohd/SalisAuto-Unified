import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { InvoiceDetail } from '@/screens/finance/InvoiceDetail'
import { DeliveryBilling } from '@/screens/workshop/DeliveryBilling'
import { RepositoryError, type InvoiceRow } from '@/data/repository'
import type { RoleId } from '@/data/types'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** ZATCA-3: an invoice ZATCA rejected shows the reasons, and can be cancelled
 *  and billed again without leaving the app. */

const h = vi.hoisted(() => ({ invoice: {} as Record<string, unknown>, cancel: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => {
    const rows = () => (key === 'invoices' ? [h.invoice] : [])
    return {
      async list() {
        return { rows: rows(), page: { page: 1, pageSize: 25, total: rows().length, totalPages: 1 } }
      },
      async get() {
        const row = rows()[0]
        if (!row) throw new actual.RepositoryError('not_found', 'No record.')
        return row
      },
    }
  }
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  } as unknown as typeof import('@/data/repository')
})

vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  cancelRejectedInvoice: h.cancel,
}))

const REASON = 'BR-KSA-17: buyer address incomplete'
const REJECTED = {
  _id: 'ROW-1',
  id: 'INV-REJ',
  cust: 'Test Company',
  due: '',
  status: 'rejected',
  zatcaStatus: 'rejected',
  zatcaProfile: 'standard',
  zatcaErrors: [REASON],
  jobCardId: 'JOB-1',
  subtotalHalalas: 20_000,
  taxHalalas: 3_000,
  totalHalalas: 23_000,
  paidHalalas: 0,
  balanceHalalas: 23_000,
}
const CANCEL = 'Cancel the rejected invoice'
const AGAIN = 'Create a corrected invoice'

beforeEach(() => {
  h.invoice = { ...REJECTED }
  h.cancel.mockReset().mockImplementation(async () => {
    h.invoice = { ...REJECTED, status: 'cancelled' }
    return { id: 'INV-REJ', status: 'cancelled' }
  })
})

const open = (role: RoleId = 'accountant', language: 'en' | 'ar' = 'en') =>
  renderWithProviders(<InvoiceDetail />, { role, language, route: '/invoice-detail?id=ROW-1' })

describe('a rejected invoice’s page', () => {
  it('shows the reasons, cancels with one, and offers to bill the job again', async () => {
    open()
    expect(await screen.findByText(REASON)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Credit note' })).toBeNull()
    expect(screen.queryByRole('link', { name: AGAIN })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: CANCEL }))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: 'Cancel invoice' })
    fireEvent.change(within(dialog).getByLabelText('Reason for cancelling'), { target: { value: '   ' } })
    expect(confirm).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Reason for cancelling'), { target: { value: ' Wrong address ' } })
    fireEvent.click(confirm)

    await waitFor(() => expect(h.cancel).toHaveBeenCalledWith('ROW-1', 'Wrong address'))
    expect(await screen.findByRole('link', { name: AGAIN })).toHaveAttribute('href', '/invoice-create?job=JOB-1')
    expect(screen.getByText(REASON)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: CANCEL })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the reason typed when the server refuses', async () => {
    h.cancel.mockRejectedValue(new RepositoryError('conflict', 'changed', { status: 409 }))
    open()
    fireEvent.click(await screen.findByRole('button', { name: CANCEL }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Reason for cancelling'), { target: { value: 'Wrong address' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel invoice' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This was changed somewhere else.')
    expect(within(dialog).getByLabelText('Reason for cancelling')).toHaveValue('Wrong address')
  })

  it('offers no cancel without invoices:e', async () => {
    open('advisor')
    expect(await screen.findByText(REASON)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: CANCEL })).toBeNull()
  })

  it.each([
    ['draft', null],
    ['unpaid', 'cleared'],
    ['pending_clearance', 'pending_clearance'],
    ['unpaid', 'rejected'],
  ])('offers no cancel on an invoice that is %s with ZATCA status %s', async (status, zatcaStatus) => {
    h.invoice = { ...REJECTED, status, zatcaStatus, zatcaErrors: zatcaStatus === 'rejected' ? [REASON] : [] }
    open('owner')
    await screen.findByText('Customer invoice')
    expect(screen.queryByRole('button', { name: CANCEL })).toBeNull()
    expect(screen.queryAllByText(REASON)).toHaveLength(zatcaStatus === 'rejected' ? 1 : 0)
  })

  it('reads in Arabic on a phone', async () => {
    setViewportWidth(390)
    open('accountant', 'ar')
    expect(await screen.findByRole('region', { name: arabic('ZATCA rejected this invoice') })).toHaveTextContent(REASON)
    fireEvent.click(screen.getByRole('button', { name: arabic(CANCEL) }))
    expect(await screen.findByLabelText(arabic('Reason for cancelling'))).toBeInTheDocument()
  })
})

describe('the delivery desk', () => {
  it.each(['en', 'ar'] as const)('links a rejected invoice to its page (%s, phone)', (language) => {
    setViewportWidth(390)
    renderWithProviders(<DeliveryBilling invoices={[REJECTED as unknown as InvoiceRow]} estimates={[]} />, { role: 'owner', language })
    expect(screen.getAllByRole('link', { name: 'INV-REJ' })[0]).toHaveAttribute('href', '/invoice-detail?id=ROW-1')
  })
})
