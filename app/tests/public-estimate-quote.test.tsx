import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** The customer approval page prices a partial selection on the server.
 *
 *  It used to sum the ticked lines and scale the VAT in the browser, which is
 *  wrong under a discount and is the money the shop then holds them to. Every
 *  line ticked shows the estimate's own totals; a partial selection asks
 *  `POST /public/estimates/:token/quote` and shows exactly what it answers.
 */
const { quote } = vi.hoisted(() => ({ quote: vi.fn() }))

const estimate = {
  estimate: {
    id: '01EST0000000000000000000A1',
    code: 'EST-0042',
    version: 3,
    status: 'sent',
    subtotalHalalas: 60000,
    taxHalalas: 9000,
    discountHalalas: 0,
    totalHalalas: 69000,
    notes: null,
    validUntil: null,
  },
  customer: { name: 'Abdullah Al-Shammari', phone: null },
  vehicle: { label: 'Toyota Camry 2022', plate: null },
  advisor: { name: 'Reem' },
  lines: [
    { id: '01LINE00000000000000000001', description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 42000, lineTotalHalalas: 42000, sort: 0 },
    { id: '01LINE00000000000000000002', description: 'Wiper blades', kind: 'part', qty: 1, unitPriceHalalas: 18000, lineTotalHalalas: 18000, sort: 1 },
  ],
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    publicEstimateApi: {
      load: async () => estimate,
      requestOtp: vi.fn(),
      verifyOtp: vi.fn(),
      sign: vi.fn(),
      quote,
    },
  }
})

const { EstimateApproval } = await import('@/screens/public/EstimateApproval')

describe('EstimateApproval totals', () => {
  it('shows the estimate’s own totals when every line is ticked, with no quote request', async () => {
    renderWithProviders(<EstimateApproval />, { route: '/estimate-approval?token=tok' })
    const summary = await screen.findByRole('region', { name: 'Price breakdown' })
    // The estimate's own subtotal and VAT, as the server sent them.
    expect(within(summary).getByText(/600\.00/)).toBeInTheDocument()
    expect(within(summary).getByText(/90\.00/)).toBeInTheDocument()
    const total = screen.getByRole('region', { name: 'Total for the selected work' })
    expect(within(total).getByText(/690\.00/)).toBeInTheDocument()
    expect(quote).not.toHaveBeenCalled()
  })

  it('asks the server for the total of a partial selection and shows its answer', async () => {
    quote.mockResolvedValue({ subtotalHalalas: 42000, taxHalalas: 6300, totalHalalas: 48300 })
    renderWithProviders(<EstimateApproval />, { route: '/estimate-approval?token=tok' })

    const [, wipers] = await screen.findAllByRole('button', { name: 'Exclude line' })
    await userEvent.click(wipers!)

    expect(quote).toHaveBeenCalledWith('tok', ['01LINE00000000000000000001'])
    const total = screen.getByRole('region', { name: 'Total for the selected work' })
    expect(await within(total).findByText(/483\.00/)).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Price breakdown' })
    expect(within(summary).getByText(/420\.00/)).toBeInTheDocument()
    expect(within(summary).getByText(/63\.00/)).toBeInTheDocument()
    // What the customer defers is the estimate total less the server's figure.
    expect(within(summary).getByText(/207\.00/)).toBeInTheDocument()
  })
})

describe('EstimateApproval decision', () => {
  it('refuses to send until a decision, a signature and a verified code are all there', async () => {
    renderWithProviders(<EstimateApproval />, { route: '/estimate-approval?token=tok' })

    const send = await screen.findByRole('button', { name: 'Send decision' })
    expect(send).toBeDisabled()
    expect(screen.getByText('Choose approve or decline')).toBeInTheDocument()

    // Approving names the server's total on the send action, and the next
    // thing owed is the signature.
    await userEvent.click(screen.getByRole('radio', { name: /^Approve/ }))
    const approve = screen.getByRole('button', { name: /^Approve · 690\.00 SAR/ })
    expect(approve).toBeDisabled()
    expect(screen.getByText('Sign above to send your decision')).toBeInTheDocument()

    // Declining asks for a reason code first.
    await userEvent.click(screen.getByRole('radio', { name: /^Decline for now/ }))
    expect(screen.getByRole('button', { name: 'Send my decline' })).toBeDisabled()
    expect(screen.getByText('Pick a reason to continue')).toBeInTheDocument()
  })
})
