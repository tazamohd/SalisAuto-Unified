import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { EstimateRow, InvoiceRow } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** Workshop flow phase 6: the money at the delivery desk, and the manager's
 *  close.
 *
 *  The invoice is raised from the card's approved estimate and issued through
 *  the existing finance routes; issuing moves the card on by itself (D-217),
 *  so the panel never asks for a stage move. The close is the same transition
 *  the automatic close runs, offered only to `jobcards:a`, and a refusal from
 *  the gate is shown as the server worded it.
 */
const { invoiceFromEstimate, issueInvoice, transitionJob } = vi.hoisted(() => ({
  invoiceFromEstimate: vi.fn(),
  issueInvoice: vi.fn(),
  transitionJob: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})
vi.mock('@/screens/finance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/finance/api')>()
  return { ...actual, invoiceFromEstimate, issueInvoice }
})
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return { ...actual, transitionJob }
})

const { DeliveryBilling } = await import('@/screens/workshop/DeliveryBilling')
const { CloseJobCardButton } = await import('@/screens/workshop/CloseJobCard')
const { RepositoryError } = await import('@/data/repository')

const APPROVED = {
  _id: '01JEST0000000000000000000A',
  id: 'EST-0300',
  cust: 'Hind',
  veh: 'Lexus ES',
  amount: '460 SAR',
  status: 'approved',
  jobCardId: '01JOB00000000000000000000D',
} as unknown as EstimateRow

const ISSUED = {
  _id: '01JINV0000000000000000000A',
  id: 'INV-2026-0300',
  cust: 'Hind',
  amount: '460 SAR',
  due: '2026-10-30',
  status: 'unpaid',
  totalHalalas: 46000,
  paidHalalas: 0,
  balanceHalalas: 46000,
  jobCardId: '01JOB00000000000000000000D',
  estimateId: APPROVED._id,
} as unknown as InvoiceRow

const JOB = { id: 'JC-9', _id: '01JOB00000000000000000000D', stage: 'invoiced' } as never

beforeEach(() => {
  vi.clearAllMocks()
})

describe('DeliveryBilling', () => {
  it('raises the invoice from the approved estimate, then issues it', async () => {
    invoiceFromEstimate.mockResolvedValue({ _id: ISSUED._id, id: ISSUED.id, status: 'draft' })
    issueInvoice.mockResolvedValue({ _id: ISSUED._id, status: 'unpaid' })
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[APPROVED]} />, { role: 'owner' })

    expect(screen.getByText(/EST-0300/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))

    /* No due date in the request: the desk's field starts empty and the
     *  organization answers with its own payment term (D-002,
     *  `finance.defaultPaymentTermsDays`). The desk used to send today's date,
     *  which quietly decided the due date of every invoice the workshop
     *  raised (1.5.4); a date it was given is a date it carries. */
    expect(invoiceFromEstimate).toHaveBeenCalledWith(
      APPROVED._id,
      {},
      expect.stringMatching(/^inv-/),
    )
    expect(issueInvoice).toHaveBeenCalledWith(ISSUED._id)
    expect(invoiceFromEstimate.mock.invocationCallOrder[0]!).toBeLessThan(issueInvoice.mock.invocationCallOrder[0]!)
    expect(await screen.findByText('Invoice issued')).toBeInTheDocument()
  })

  it('issues nothing when the server refuses to raise it, and says why', async () => {
    invoiceFromEstimate.mockRejectedValue(
      new RepositoryError('conflict', 'EST-0300 was approved at 46000 halalas but its lines now come to 50000.'),
    )
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[APPROVED]} />, { role: 'owner' })

    await userEvent.click(screen.getByRole('button', { name: /Raise invoice/ }))
    expect(await screen.findByText(/its lines now come to 50000/)).toBeInTheDocument()
    expect(issueInvoice).not.toHaveBeenCalled()
  })

  it('offers a payment on an issued invoice with a balance, and nothing to raise again', async () => {
    renderWithProviders(<DeliveryBilling invoices={[ISSUED]} estimates={[APPROVED]} />, { role: 'owner' })

    expect(screen.queryByRole('button', { name: /Raise invoice/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Record payment/ }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('says the card is settled once every invoice is paid', () => {
    const paid = { ...ISSUED, status: 'paid', paidHalalas: 46000, balanceHalalas: 0 } as unknown as InvoiceRow
    renderWithProviders(<DeliveryBilling invoices={[paid]} estimates={[APPROVED]} />, { role: 'owner' })
    expect(screen.getByText('Every invoice on this job card is settled.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Record payment/ })).not.toBeInTheDocument()
  })

  it('does not offer to raise the invoice to a role without invoice rights', () => {
    renderWithProviders(<DeliveryBilling invoices={[]} estimates={[APPROVED]} />, { role: 'technician' })
    expect(screen.queryByRole('button', { name: /Raise invoice/ })).not.toBeInTheDocument()
    expect(screen.getByText(/needs create and edit on invoices/)).toBeInTheDocument()
  })
})

describe('CloseJobCardButton', () => {
  it('closes the card through the transition for a role with approve', async () => {
    transitionJob.mockResolvedValue({})
    renderWithProviders(<CloseJobCardButton job={JOB} />, { role: 'manager' })

    await userEvent.click(screen.getByRole('button', { name: /Close job card/ }))
    expect(transitionJob).toHaveBeenCalledWith('01JOB00000000000000000000D', 'closed', 'closed by hand')
    expect(await screen.findByText('Job card closed')).toBeInTheDocument()
  })

  it('shows the gate’s refusal as the server worded it', async () => {
    transitionJob.mockRejectedValue(
      new RepositoryError('rule_violated', 'The job card closes once its invoice is paid in full.', { field: 'paidAndSignedOff' }),
    )
    renderWithProviders(<CloseJobCardButton job={JOB} />, { role: 'manager' })

    await userEvent.click(screen.getByRole('button', { name: /Close job card/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The job card closes once its invoice is paid in full.')
  })

  it('is offered to an advisor, and not to the QC inspector who holds approve to pass QC', () => {
    const advisor = renderWithProviders(<CloseJobCardButton job={JOB} />, { role: 'advisor' })
    expect(screen.getByRole('button', { name: /Close job card/ })).toBeInTheDocument()
    advisor.unmount()
    renderWithProviders(<CloseJobCardButton job={JOB} />, { role: 'qc' })
    expect(screen.queryByRole('button', { name: /Close job card/ })).not.toBeInTheDocument()
  })

  it('is not offered to a role without approve on job cards', () => {
    renderWithProviders(<CloseJobCardButton job={JOB} />, { role: 'technician' })
    expect(screen.queryByRole('button', { name: /Close job card/ })).not.toBeInTheDocument()
  })
})
