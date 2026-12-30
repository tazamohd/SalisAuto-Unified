import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { OrdersPanel } from '@/screens/network/purchase-order/orders'
import type { ProcurementApi } from '@/screens/network/Procurement'
import { RepositoryError, type PurchaseOrderRow } from '@/data/repository'
import { todayIso } from '@/lib/formatDate'
import { arabic, renderWithProviders } from './helpers/render'

/** The send step on the purchase-order board (F-022).
 *
 *  The server refuses to send an order that is not approved, and the board
 *  offers the action only where it makes sense: an approved order, and a
 *  caller who holds the right that sends it (`procurement:e` — the
 *  procurement officer's right, not the approver's). The call always goes to
 *  the server; the board never decides that an order was sent. */

function po(over: Partial<PurchaseOrderRow> = {}): PurchaseOrderRow {
  return {
    _id: 'po-ulid-1',
    _version: 1,
    id: 'PO-2026-0090',
    code: 'PO-2026-0090',
    supplierId: 'sup-ulid-1',
    supplierName: 'United Auto Parts Co.',
    requisitionId: null,
    status: 'approved',
    amount: '5,554.50 SAR',
    subtotalHalalas: 483_000,
    taxHalalas: 72_450,
    totalHalalas: 555_450,
    orderedAt: null,
    expectedAt: null,
    submittedBy: 'user-someone',
    approvedBy: 'user-someother',
    ...over,
  }
}

function fakeApi(orders: PurchaseOrderRow[]) {
  const sendPurchaseOrder = vi.fn(async (id: string) => po({ id, status: 'sent' }))
  const setExpectedDate = vi.fn(async (id: string) => po({ id }))
  const api = {
    setExpectedDate,
    listPurchaseOrders: vi.fn(async () => orders),
    purchaseOrderLines: vi.fn(async () => []),
    sendPurchaseOrder,
  } as unknown as ProcurementApi
  return { api, sendPurchaseOrder, setExpectedDate }
}

describe('the purchase-order board — sending an order to the supplier', () => {
  it('offers the send on an approved order and calls the server when it is confirmed', async () => {
    const user = userEvent.setup()
    const { api, sendPurchaseOrder } = fakeApi([po()])
    renderWithProviders(<OrdersPanel api={api} />, { role: 'procurement' })

    const button = await screen.findByRole('button', { name: 'Send to supplier' })
    await user.click(button)

    // The action asks first — sending publishes the order to the supplier.
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveAccessibleName('Send this order to the supplier?')
    await user.click(within(dialog).getByRole('button', { name: 'Send the order' }))

    await waitFor(() => expect(sendPurchaseOrder).toHaveBeenCalledWith('PO-2026-0090'))
  })

  it('does not send when the confirmation is dismissed', async () => {
    const user = userEvent.setup()
    const { api, sendPurchaseOrder } = fakeApi([po()])
    renderWithProviders(<OrdersPanel api={api} />, { role: 'procurement' })

    await user.click(await screen.findByRole('button', { name: 'Send to supplier' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sendPurchaseOrder).not.toHaveBeenCalled()
  })

  it('offers no send on a draft order — it is not approved yet', async () => {
    const { api } = fakeApi([po({ status: 'draft', approvedBy: null })])
    renderWithProviders(<OrdersPanel api={api} />, { role: 'procurement' })

    expect(await screen.findByText('PO-2026-0090')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send to supplier' })).not.toBeInTheDocument()
  })

  it('offers no send to a role that may not edit procurement orders', async () => {
    const { api } = fakeApi([po()])
    renderWithProviders(<OrdersPanel api={api} />, { role: 'parts' })

    expect(await screen.findByText('PO-2026-0090')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send to supplier' })).not.toBeInTheDocument()
  })

  it("says the server's refusal of a passed delivery date in the reader's language", async () => {
    const user = userEvent.setup()
    const { api, sendPurchaseOrder } = fakeApi([po()])
    const SENTENCE = 'The expected delivery date has passed, so this order cannot be sent to the supplier. Choose today or a later date, then send the order.'
    sendPurchaseOrder.mockRejectedValueOnce(
      new RepositoryError('rule_violated', SENTENCE, { field: 'expectedDate', status: 422 }),
    )
    renderWithProviders(<OrdersPanel api={api} />, { role: 'procurement', language: 'ar' })

    await user.click(await screen.findByRole('button', { name: arabic('Send to supplier') }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: arabic('Send the order') }))

    expect(
      await screen.findByText(
        'انقضى تاريخ التسليم المتوقع، لذا لا يمكن إرسال هذا الطلب إلى المورد. اختر تاريخ اليوم أو تاريخًا لاحقًا، ثم أرسل الطلب.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(SENTENCE)).toBeNull()
  })
})

/** A day counted from today in Riyadh, as `YYYY-MM-DD`. */
function riyadhDay(offsetDays: number): string {
  const day = new Date(`${todayIso()}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + offsetDays)
  return day.toISOString().slice(0, 10)
}

describe('the purchase-order board — moving the expected date of an approved order', () => {
  async function openDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole('button', { name: 'Change expected date' }))
    return screen.findByRole('dialog')
  }

  it('saves the new date and nothing else', async () => {
    const user = userEvent.setup()
    const { api, setExpectedDate } = fakeApi([po({ expectedAt: `${riyadhDay(-1)}T00:00:00.000Z` })])
    renderWithProviders(<OrdersPanel api={api} />, { role: 'procurement' })

    const dialog = await openDialog(user)
    const field = within(dialog).getByLabelText(/Expected Delivery/)
    expect(field).toHaveValue(riyadhDay(-1))
    fireEvent.change(field, { target: { value: riyadhDay(3) } })
    await user.click(within(dialog).getByRole('button', { name: 'Save date' }))

    await waitFor(() => expect(setExpectedDate).toHaveBeenCalledWith('PO-2026-0090', riyadhDay(3)))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('refuses a date that has passed without asking the server', async () => {
    const user = userEvent.setup()
    const { api, setExpectedDate } = fakeApi([po()])
    renderWithProviders(<OrdersPanel api={api} />, { role: 'procurement' })

    const dialog = await openDialog(user)
    fireEvent.change(within(dialog).getByLabelText(/Expected Delivery/), { target: { value: riyadhDay(-1) } })
    await user.click(within(dialog).getByRole('button', { name: 'Save date' }))

    expect(await within(dialog).findAllByText(/has passed/)).not.toHaveLength(0)
    expect(setExpectedDate).not.toHaveBeenCalled()
  })

  it.each([
    ['a sent order', 'sent', 'procurement'],
    ['a draft order', 'draft', 'procurement'],
    ['a role that may not edit procurement orders', 'approved', 'parts'],
  ] as const)('offers no date change for %s', async (_what, status, role) => {
    const { api } = fakeApi([po({ status })])
    renderWithProviders(<OrdersPanel api={api} />, { role })

    expect(await screen.findByText('PO-2026-0090')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Change expected date' })).not.toBeInTheDocument()
  })
})
