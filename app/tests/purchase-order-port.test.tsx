import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ProcurementApi } from '@/screens/network/Procurement'
import { PurchaseOrder, poTotals } from '@/screens/network/ProcurementPurchaseOrder'
import type { SupplierRow } from '@/data/repository'
import { PARTS } from '@/data/generated/tables'
import { parseSar } from '@/components/ui/Money'
import { setViewportWidth } from '@/test-setup'
import { repository, RepositoryError } from '@/data/repository'
import { renderWithProviders } from './helpers/render'

/** PurchaseOrder, ported onto `PurchaseOrder{,.Mobile}.dc.html`.
 *
 *  The order-building, raising, approving and receiving behaviour is
 *  `procurement-screens.test.tsx`'s; this file holds what the board added:
 *  the breadcrumb, title and stepper, the per-line quantity stepper and the
 *  totals it moves, the `?supplier=` preselect the Suppliers screen links
 *  with, the supplier's own contact under the picker, and the phone
 *  composition (stage bar, one scroller, the action bar). */

const LOW = PARTS.find((part) => part.stock <= part.reorder)!

const SUPPLIER: SupplierRow = {
  _id: 'sup-ulid-1',
  id: 'SUP-0001',
  code: 'SUP-0001',
  name: 'United Auto Parts Co.',
  nameAr: null,
  contact: 'Abdulrahman',
  contactPhone: '+966 11 000 0000',
  contactEmail: 'orders@united.example',
  status: 'active',
}

/** A supplier past the first page of the directory list. */
const FAR: SupplierRow = { ...SUPPLIER, _id: 'sup-ulid-far', id: 'SUP-0412', code: 'SUP-0412', name: 'Najd Spares Trading' }

function fakeApi(): ProcurementApi {
  const refuse = vi.fn(async () => {
    throw new Error('not used here')
  })
  return {
    listRequisitions: vi.fn(async () => []),
    createRequisition: refuse,
    updateRequisition: refuse,
    submitRequisition: refuse,
    approveRequisition: refuse,
    rejectRequisition: refuse,
    requisitionLines: vi.fn(async () => []),
    listSuppliers: vi.fn(async () => [SUPPLIER]),
    getSupplier: vi.fn(async (id: string) => {
      if (id === FAR.id || id === FAR._id) return FAR
      throw new RepositoryError('not_found', 'No such supplier.')
    }),
    createSupplier: refuse,
    listPurchaseOrders: vi.fn(async () => []),
    raisePurchaseOrder: refuse,
    approvePurchaseOrder: refuse,
    receivePurchaseOrder: refuse,
    purchaseOrderLines: vi.fn(async () => []),
  } as unknown as ProcurementApi
}

/** An expected date the order may carry.
 *
 *  Far enough ahead that the day the suite runs on cannot turn it into a date
 *  before the order — the form refuses those, and that refusal has a test of
 *  its own below. */
const EXPECTED_DATE = '2099-12-31'

const sar = (halalas: number) =>
  `${(halalas / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SAR`

beforeEach(() => {
  setViewportWidth(1280)
  vi.restoreAllMocks()
})

describe('PurchaseOrder — the board on desktop', () => {
  it('draws the breadcrumb, the title and the parts-flow stepper', async () => {
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'procurement', route: '/purchase-order' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Purchase order' })).toBeInTheDocument()
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Inventory' })).toHaveAttribute('href', '/inventory')
    expect(screen.getByText('The order number is assigned by the server when the order is saved.')).toBeInTheDocument()
    // The stepper's first stage opens the requests list.
    expect(document.querySelector('a[href="/parts-network/requests"]')).not.toBeNull()
  })

  it('an empty order shows its empty state until a line is added', async () => {
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'procurement', route: '/purchase-order' })
    expect(await screen.findByText('No items on this order')).toBeInTheDocument()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('the stepper moves a line’s quantity, its amount and the total, and stops at one', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'procurement', route: '/purchase-order' })
    await user.click(await screen.findByRole('button', { name: `Order · ${LOW.name}` }))

    const row = within(screen.getByRole('table')).getAllByRole('row')[1]!
    const start = Math.max(LOW.reorder - LOW.stock, 1)
    const unit = Math.round(parseSar(LOW.price) * 100)
    expect(within(row).getByText(String(start))).toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: `Increase quantity · ${LOW.name}` }))
    expect(within(row).getByText(String(start + 1))).toBeInTheDocument()
    expect(within(row).getByText(sar((start + 1) * unit))).toBeInTheDocument()
    const total = poTotals([{ qty: start + 1, unitPriceHalalas: unit }]).totalHalalas
    expect(screen.getAllByText(sar(total)).length).toBeGreaterThan(0)

    const decrease = within(row).getByRole('button', { name: `Decrease quantity · ${LOW.name}` })
    for (let qty = start + 1; qty > 1; qty -= 1) await user.click(decrease)
    expect(within(row).getByText('1')).toBeInTheDocument()
    expect(decrease).toBeDisabled()
  })

  it('refuses an expected delivery date before the order date', async () => {
    const user = userEvent.setup()
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, {
      role: 'procurement',
      route: '/purchase-order?supplier=sup-ulid-1',
    })

    /* An order raised today cannot be expected to have arrived yesterday.
     * The rule is the contract's, so the form and the server refuse the same
     * dates. */
    const expected = await screen.findByLabelText(/^Expected Delivery/)
    await user.clear(expected)
    await user.type(expected, '2020-01-01')
    await user.click(screen.getByRole('button', { name: 'Raise Order' }))

    expect(
      await screen.findByText('The expected delivery date is before the order date.'),
    ).toBeInTheDocument()
  })

  it('preselects the supplier the Suppliers screen linked with, and shows its contact', async () => {
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, {
      role: 'procurement',
      route: '/purchase-order?supplier=sup-ulid-1',
    })
    await waitFor(() => expect(screen.getByLabelText(/^Supplier/)).toHaveValue('sup-ulid-1'))
    expect(await screen.findByText(/Abdulrahman/)).toBeInTheDocument()
    expect(screen.getByText('+966 11 000 0000')).toBeInTheDocument()
    expect(screen.getByText('orders@united.example')).toBeInTheDocument()
  })

  it('a linked supplier past the list’s first page is read by id and named on the order', async () => {
    const api = fakeApi()
    api.raisePurchaseOrder = vi.fn(async () => ({ code: 'PO-2026-0001', totalHalalas: 1000 }) as never)
    const user = userEvent.setup()
    renderWithProviders(<PurchaseOrder api={api} />, { role: 'procurement', route: '/purchase-order?supplier=sup-ulid-far' })
    expect(await screen.findByRole('option', { name: 'Najd Spares Trading' })).toBeInTheDocument()
    expect(api.getSupplier).toHaveBeenCalledWith('sup-ulid-far')
    expect(screen.getByLabelText(/^Supplier/)).toHaveValue('sup-ulid-far')

    await user.click(await screen.findByRole('button', { name: `Order · ${LOW.name}` }))
    await user.type(screen.getByLabelText(/Expected Delivery/), EXPECTED_DATE)
    await user.click(screen.getByRole('button', { name: /Raise Order/ }))
    await waitFor(() => expect(api.raisePurchaseOrder).toHaveBeenCalledTimes(1))
    expect(vi.mocked(api.raisePurchaseOrder).mock.calls[0]![0]).toMatchObject({
      supplierId: 'sup-ulid-far',
      supplierName: 'Najd Spares Trading',
    })
  })

  it('a linked supplier that cannot be read blocks the order instead of saving its id as the name', async () => {
    const api = fakeApi()
    const raise = vi.fn()
    api.raisePurchaseOrder = raise
    const user = userEvent.setup()
    renderWithProviders(<PurchaseOrder api={api} />, { role: 'procurement', route: '/purchase-order?supplier=sup-ulid-gone' })
    await waitFor(() => expect(api.getSupplier).toHaveBeenCalledWith('sup-ulid-gone'))

    await user.click(await screen.findByRole('button', { name: `Order · ${LOW.name}` }))
    await user.type(screen.getByLabelText(/Expected Delivery/), EXPECTED_DATE)
    await user.click(screen.getByRole('button', { name: /Raise Order/ }))
    expect((await screen.findAllByText('Choose a supplier from the directory.')).length).toBeGreaterThan(0)
    expect(raise).not.toHaveBeenCalled()
  })

  it('while the parts read is in flight it says so, and draws no form', async () => {
    vi.spyOn(repository.parts, 'list').mockReturnValue(new Promise<never>(() => {}))
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'procurement', route: '/purchase-order' })
    expect(await screen.findByText('Loading inventory...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Raise Order/ })).toBeNull()
  })

  it('a failed parts read offers a retry instead of an empty order', async () => {
    vi.spyOn(repository.parts, 'list').mockRejectedValue(new RepositoryError('network', 'Network error'))
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'procurement', route: '/purchase-order' })
    expect(await screen.findByText("Couldn't load inventory")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry|Try again/ })).toBeInTheDocument()
    expect(screen.queryByText('No items on this order')).toBeNull()
  })

  it('a role that may not raise orders sees the notice and the approvals panel, no form', async () => {
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'accountant', route: '/purchase-order' })
    expect(await screen.findByText('Your role can view purchase orders but not raise them.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Raise Order/ })).toBeNull()
    expect(await screen.findByRole('heading', { level: 2, name: 'Approval & Receiving' })).toBeInTheDocument()
  })
})

describe('PurchaseOrder — the phone board', () => {
  it('stage bar, one scroller and the action bar’s Raise Order and Save Draft', async () => {
    setViewportWidth(390)
    const user = userEvent.setup()
    renderWithProviders(<PurchaseOrder api={fakeApi()} />, { role: 'procurement', route: '/purchase-order' })
    const header = (await screen.findByRole('heading', { level: 1, name: /Purchase order/ })).closest('header')!
    expect(within(header).getByText('3 of 4')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3')
    expect(await screen.findByRole('button', { name: /Raise Order/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save Draft/ })).toBeInTheDocument()

    // The action bar gives Raise Order the remaining width: a full-width
    // secondary beside it would leave the primary none.
    expect(screen.getByRole('button', { name: /Save Draft/ })).not.toHaveClass('w-full')

    // An ordered part becomes a row with the phone's 44px stepper.
    await user.click(await screen.findByRole('button', { name: `Order · ${LOW.name}` }))
    const lines = screen.getByRole('list', { name: 'Order lines' })
    expect(within(lines).getByRole('button', { name: `Increase quantity · ${LOW.name}` })).toBeInTheDocument()
  })
})
