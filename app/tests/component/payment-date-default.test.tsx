import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { RegisterPaymentModal } from '@/screens/finance/RegisterPaymentModal'
import { RecordPaymentModal, type PayableInvoice } from '@/screens/finance/RecordPaymentModal'
import { JournalEntryFormModal } from '@/screens/accounting/JournalEntryFormModal'
import { RefundManagement } from '@/screens/accounting/RefundManagement'
import { renderWithProviders } from '../helpers/render'

/** The date a payment, refund or journal entry form opens with.
 *
 *  These forms send their date, so the server's own default never applies
 *  to them: opened on UTC's day, a payment taken at 01:00 in Riyadh was dated
 *  the day before the invoice it paid. They open on the workshop's own day.
 *
 *  The clock is frozen and every date is derived from the frozen instant. */

const h = vi.hoisted(() => ({
  /** Answers the pending read of the organization's zone. */
  answerZone: (_zone: string | null) => undefined as void,
  recordPayment: vi.fn(),
  registerPayment: vi.fn(),
  refund: vi.fn(),
  createEntry: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rows: Record<string, unknown[]> = {
    partners: [{ _id: 'P1', kind: 'customer', name: 'Fleet Co', customerId: 'C1', active: true }],
  }
  const list = (all: unknown[]) => ({
    list: async () => ({ rows: all, page: { page: 1, pageSize: 25, total: all.length, totalPages: 1 } }),
  })
  return {
    ...actual,
    isLive: true,
    orgSettingsApi: {
      effective: () =>
        new Promise((resolve) => {
          h.answerZone = (timezone) => resolve({ settings: { timezone } })
        }),
    },
    repository: new Proxy({}, { get: (_target, key: string) => list(rows[key] ?? []) }),
    creditNotesApi: {
      list: async () => ({
        rows: [
          {
            _id: 'CN1',
            code: 'CN-1',
            invoiceId: 'I1',
            invoiceCode: 'INV-1',
            customerName: 'Fleet Co',
            status: 'issued',
            reasonCode: 'cancellation',
            reason: 'Supply cancelled',
            totalHalalas: 11_500,
            taxHalalas: 1_500,
            refundableHalalas: 11_500,
            refundedHalalas: 0,
            refundBalanceHalalas: 11_500,
            issuedAt: null,
            standing: {
              ceilingHalalas: null, issueWithinCeiling: true, refundWithinCeiling: true,
              canIssue: false, canCancel: false, canRefund: true,
            },
          },
        ],
        page: { page: 1, pageSize: 25, total: 1, totalPages: 1 },
        summary: { draftCount: 0, issuedCount: 1, cancelledCount: 0, refundOutstandingHalalas: 0, refundedHalalas: 0 },
      }),
      refund: h.refund,
    },
  } as unknown as typeof import('@/data/repository')
})
vi.mock('@/screens/accounting/ledger-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/accounting/ledger-api')>()
  return { ...actual, ledgerWritable: true, ledger: { ...actual.ledger, createEntry: h.createEntry } }
})
vi.mock('@/screens/finance/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/finance/api')>()),
  recordPayment: h.recordPayment,
  registerPayment: h.registerPayment,
}))

const dayIn = (timeZone: string, at: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(at)
/* 22:00 UTC on the last day of a month: already the 1st in Riyadh. */
const NIGHT = new Date('2027-03-31T22:00:00Z')
/* 02:00 UTC on the 1st: still the last day of the month before in New York. */
const EVENING = new Date('2027-06-01T02:00:00Z')

const INVOICE = {
  _id: 'I1', id: 'INV-1', status: 'unpaid', totalHalalas: 11_500, paidHalalas: 0, balanceHalalas: 11_500,
} as unknown as PayableInvoice

/** Opens a form at an instant and gives its date field, submit and sent date. */
const FORMS = [
  {
    name: 'Register Payment',
    async open() {
      renderWithProviders(<RegisterPaymentModal open onClose={() => undefined} />, { role: 'accountant' })
      await screen.findByRole('option', { name: 'Fleet Co' })
      fireEvent.change(screen.getByLabelText(/Customer/), { target: { value: 'P1' } })
      fireEvent.change(screen.getByRole('textbox', { name: /Amount received/ }), { target: { value: '50' } })
    },
    required: /Amount received/,
    label: /Received on/,
    submit: /Register payment/,
    write: h.registerPayment,
    sent: () => (h.registerPayment.mock.calls.at(-1)![0] as { paymentDate: string }).paymentDate,
  },
  {
    name: 'Record payment',
    async open() {
      renderWithProviders(<RecordPaymentModal invoice={INVOICE} open onClose={() => undefined} />, { role: 'owner' })
    },
    required: /Amount/,
    label: /Received on/,
    submit: /Record payment/,
    write: h.recordPayment,
    sent: () => (h.recordPayment.mock.calls.at(-1)![1] as { paidOn: string }).paidOn,
  },
  {
    name: 'Pay a refund',
    async open() {
      renderWithProviders(<RefundManagement />, { role: 'accountant' })
      fireEvent.click(await screen.findByRole('button', { name: 'Refund CN-1' }))
    },
    required: /Amount/,
    label: /Paid on/,
    submit: /Pay refund/,
    write: h.refund,
    sent: () => (h.refund.mock.calls.at(-1)![1] as { paidOn: string }).paidOn,
  },
  {
    name: 'Post Journal Entry',
    async open() {
      renderWithProviders(<JournalEntryFormModal open onClose={() => undefined} />, { role: 'accountant' })
      const box = within(await screen.findByRole('dialog'))
      fireEvent.change(box.getByLabelText('What this entry is for'), { target: { value: 'Accrued rent' } })
      fireEvent.change(box.getAllByLabelText(/^Account/)[0]!, { target: { value: '5100' } })
      fireEvent.change(box.getAllByLabelText(/^Account/)[1]!, { target: { value: '2100' } })
      fireEvent.change(box.getAllByLabelText(/^Debit/)[0]!, { target: { value: '50' } })
      fireEvent.change(box.getAllByLabelText(/^Credit/)[1]!, { target: { value: '50' } })
    },
    required: 'What this entry is for',
    label: 'Entry date',
    submit: /Post Entry/,
    write: h.createEntry,
    sent: () => (h.createEntry.mock.calls.at(-1)![0] as { entryDate: string }).entryDate,
  },
]

const freeze = (instant: Date) => vi.useFakeTimers({ toFake: ['Date'], now: instant })
const answerZone = (zone: string | null) => act(async () => h.answerZone(zone))

beforeEach(() => {
  for (const write of [h.recordPayment, h.registerPayment, h.refund, h.createEntry]) write.mockResolvedValue({})
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe.each(FORMS)('$name', ({ open, required, label, submit, write, sent }) => {
  const dialog = () => screen.findByRole('dialog')
  const field = async () => within(await dialog()).getByLabelText(label) as HTMLInputElement
  const send = async (times = 1) => {
    fireEvent.click(within(await dialog()).getByRole('button', { name: submit }))
    await waitFor(() => expect(write).toHaveBeenCalledTimes(times))
  }

  it("opens on Riyadh's day after midnight there, and sends it", async () => {
    freeze(NIGHT)
    await open()
    await answerZone(null)
    expect((await field()).value).toBe(dayIn('Asia/Riyadh', NIGHT))
    await send()
    expect(sent()).toBe(dayIn('Asia/Riyadh', NIGHT))
  })

  it("moves to the workshop's own day when its zone is read after the form opened", async () => {
    freeze(EVENING)
    await open()
    await field()
    await answerZone('America/New_York')
    await waitFor(async () => expect((await field()).value).toBe(dayIn('America/New_York', EVENING)))
    await send()
    expect(sent()).toBe(dayIn('America/New_York', EVENING))
  })

  it('keeps a date the user chose', async () => {
    freeze(EVENING)
    await open()
    const chosen = dayIn('UTC', new Date(EVENING.getTime() - 10 * 86_400_000))
    fireEvent.change(await field(), { target: { value: chosen } })
    await answerZone('America/New_York')
    await send()
    expect(sent()).toBe(chosen)
  })

  it('still moves after a submit the form refused, which sent nothing', async () => {
    freeze(EVENING)
    await open()
    const input = within(await dialog()).getByRole('textbox', { name: required }) as HTMLInputElement
    const value = input.value
    fireEvent.change(input, { target: { value: '' } })
    const button = within(await dialog()).getByRole('button', { name: submit })
    fireEvent.click(button)
    await act(async () => undefined)
    expect(write).not.toHaveBeenCalled()

    await answerZone('America/New_York')
    fireEvent.change(input, { target: { value } })
    await waitFor(async () => expect((await field()).value).toBe(dayIn('America/New_York', EVENING)))
    await send()
    expect(sent()).toBe(dayIn('America/New_York', EVENING))
  })

  it.each([
    ['the same evening', 0],
    ['past midnight', 86_400_000],
  ])('sends the same request when a failed attempt is retried after the zone arrives, %s', async (_when, wait) => {
    freeze(EVENING)
    write.mockRejectedValueOnce(new Error('The server could not be reached.'))
    await open()
    await send()
    vi.setSystemTime(new Date(EVENING.getTime() + wait))
    await answerZone('America/New_York')
    await waitFor(async () =>
      expect(within(await dialog()).getByRole('button', { name: submit })).toBeEnabled(),
    )
    await send(2)
    expect(write.mock.calls[1]).toEqual(write.mock.calls[0])
  })
})

it('dates a journal entry by the day its form opened, not the day the screen did', async () => {
  function Screen() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <JournalEntryFormModal open={open} onClose={() => setOpen(false)} />
      </>
    )
  }
  freeze(NIGHT)
  renderWithProviders(<Screen />, { role: 'accountant' })
  const later = new Date(NIGHT.getTime() + 86_400_000)
  vi.setSystemTime(later)
  fireEvent.click(screen.getByRole('button', { name: 'Open' }))
  const dialog = within(await screen.findByRole('dialog'))
  expect((dialog.getByLabelText('Entry date') as HTMLInputElement).value).toBe(dayIn('Asia/Riyadh', later))
})
