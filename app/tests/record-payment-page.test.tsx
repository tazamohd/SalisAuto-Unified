import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RepositoryError } from '@/data/repository'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { RecordPayment } from '@/screens/finance/RecordPayment'

/** The routed `RecordPayment` page (`/invoice-payment?id=`).
 *
 *  It is the dialog's form on a page, through the same `useRecordPayment`, so
 *  these tests pin the three things that must not drift between the two: the
 *  body sent to `POST /invoices/:id/payments` (halalas, never a page-side
 *  total), the balance shown afterwards (the server's, not the page's
 *  subtraction), and the refusal states of a link with no usable invoice. */

const spies = vi.hoisted(() => ({ recordPayment: vi.fn() }))
vi.mock('@/screens/finance/api', async () => {
  const actual = await vi.importActual<typeof import('@/screens/finance/api')>('@/screens/finance/api')
  return { ...actual, ...spies }
})
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

const entity = vi.hoisted(() => ({
  state: { data: undefined, isLoading: false, error: null } as {
    data: Record<string, unknown> | undefined
    isLoading: boolean
    error: Error | null
  },
}))
vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return { ...actual, useEntity: () => ({ ...entity.state, refetch: () => undefined }) }
})

const invoice = {
  _id: '01JX0000000000000000000001',
  id: 'INV-2026-0901',
  cust: 'Fleet Co',
  status: 'unpaid',
  due: '2026-12-31',
  totalHalalas: 134_000,
  paidHalalas: 0,
  balanceHalalas: 134_000,
}

async function page(route: string) {
  const { RecordPayment } = await import('@/screens/finance/RecordPayment')
  return renderScreen(RecordPayment, { role: 'owner', route })
}

beforeEach(() => {
  entity.state = { data: invoice, isLoading: false, error: null }
})
afterEach(() => vi.clearAllMocks())

describe('RecordPayment page', () => {
  it('asks for an invoice when the link names none', async () => {
    await page('/invoice-payment')
    expect(screen.getByText('Choose an invoice to record a payment against')).toBeInTheDocument()
    expect(spies.recordPayment).not.toHaveBeenCalled()
  })

  it('says the invoice is not found rather than showing a form', async () => {
    entity.state = { data: undefined, isLoading: false, error: null }
    await page('/invoice-payment?id=missing')
    expect(screen.getByText('Invoice not found')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Amount received/)).not.toBeInTheDocument()
  })

  it('shows the load error instead of a form, in words of its own rather than the server’s sentence', async () => {
    entity.state = {
      data: undefined,
      isLoading: false,
      error: new RepositoryError('forbidden', 'role cashier lacks invoices:v', { status: 403 }),
    }
    await page('/invoice-payment?id=x')
    expect(screen.getByText('Your role cannot change this. Ask the workshop owner.')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/lacks invoices/)
    expect(screen.queryByLabelText(/Amount received/)).not.toBeInTheDocument()
  })

  it('says the balance needs the live server, in plain words, when the row carries no server figures', async () => {
    entity.state = { data: { id: 'INV-2026-0902', cust: 'Fleet Co', status: 'unpaid', amount: '1,340.00 SAR' }, isLoading: false, error: null }
    await page('/invoice-payment?id=INV-2026-0902')
    expect(screen.getByText('Needs the live server')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/no API configured|VITE_API_URL/)
  })

  it('sends halalas against the invoice and shows the balance the server returned', async () => {
    // 999.99 remains - deliberately not the page's own 1,340 - 1,000.
    spies.recordPayment.mockResolvedValue({
      payment: { amountHalalas: 100_000 },
      invoice: { balanceHalalas: 99_999 },
    })
    const user = userEvent.setup()
    await page('/invoice-payment?id=INV-2026-0901')

    const amount = screen.getByLabelText(/Amount received/)
    await user.clear(amount)
    await user.type(amount, '1,000.00')
    await user.click(screen.getByRole('button', { name: /Record payment/ }))

    await waitFor(() => expect(spies.recordPayment).toHaveBeenCalledTimes(1))
    const [reference, input, key] = spies.recordPayment.mock.calls[0]
    expect(reference).toBe('01JX0000000000000000000001')
    expect(input).toMatchObject({ amountHalalas: 100_000, method: 'Mada' })
    expect(key.length).toBeGreaterThanOrEqual(8)
    expect(await screen.findByText('999.99 SAR')).toBeInTheDocument()
  })

  it('shows the board regions the payment API cannot back as not available, with no fixture reference', async () => {
    await page('/invoice-payment?id=INV-2026-0901')
    for (const region of ['Split payment', 'Customer credit', 'Tendered and change']) {
      expect(screen.getByRole('group', { name: new RegExp(`^${region} · Not available yet$`) })).toBeInTheDocument()
    }
    expect(screen.getByLabelText(/Reference/)).not.toHaveAttribute('placeholder', 'TXN-884201')
    expect(document.body.textContent).not.toMatch(/TXN-884201|VITE_API_URL/)
  })

  it('after the payment offers Print, and says Send receipt is not available', async () => {
    spies.recordPayment.mockResolvedValue({
      payment: { amountHalalas: 134_000 },
      invoice: { balanceHalalas: 0 },
    })
    const user = userEvent.setup()
    await page('/invoice-payment?id=INV-2026-0901')
    await user.click(screen.getByRole('button', { name: /Record payment/ }))

    const print = await screen.findByRole('link', { name: 'Print' })
    expect(print).toHaveAttribute('href', '/invoice-print?id=INV-2026-0901')
    expect(screen.getByRole('group', { name: /^Send receipt · Not available yet$/ })).toBeInTheDocument()
    expect(screen.getByText('This invoice is not linked to a job card.')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /^Split payment/ })).not.toBeInTheDocument()
  })

  it('refuses an amount above the server balance without calling the API', async () => {
    const user = userEvent.setup()
    await page('/invoice-payment?id=INV-2026-0901')
    const amount = screen.getByLabelText(/Amount received/)
    await user.clear(amount)
    await user.type(amount, '9,999.00')
    await user.click(screen.getByRole('button', { name: /Record payment/ }))
    expect(await screen.findByText('A payment cannot exceed the outstanding balance.')).toBeInTheDocument()
    expect(spies.recordPayment).not.toHaveBeenCalled()
  })
})
