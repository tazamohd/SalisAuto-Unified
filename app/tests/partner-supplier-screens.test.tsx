/** The supplier partner portal on screen: SUPHome, SUPRequests, SUPOrders,
 *  SUPCatalog, SUPFinance and SUPDelivery over the demo client (no
 *  `VITE_API_URL` in the test build).
 *
 *  The demo store is one module-wide instance, as in the app, so every test
 *  that acts also takes its Undo — which is itself the behaviour under test:
 *  the line returns to its action in place.
 */
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import { supplierPartnerApi } from '@/data/repository/apis-supplier-partner'
import { SCREENS } from '@/screens/domains/partner-supplier'
import { SupplierPartnerShell } from '@/screens/partner/supplier/shell'
import { SupplierPartnerHome } from '@/screens/partner/supplier/SupplierPartnerHome'
import { SupplierPartnerRequests } from '@/screens/partner/supplier/SupplierPartnerRequests'
import { SupplierPartnerOrders } from '@/screens/partner/supplier/SupplierPartnerOrders'
import { SupplierPartnerCatalog } from '@/screens/partner/supplier/SupplierPartnerCatalog'
import { SupplierPartnerFinance } from '@/screens/partner/supplier/SupplierPartnerFinance'
import { SupplierPartnerDelivery } from '@/screens/partner/supplier/SupplierPartnerDelivery'

const undoFromToast = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
}

describe('Supplier partner portal screens', () => {
  it('runs on the demo client in the test build', () => {
    expect(supplierPartnerApi.mode).toBe('demo')
  })

  it('registers exactly the six screens, each in the supplier shell', () => {
    expect(Object.keys(SCREENS).sort()).toEqual(
      [
        'Supplier-Partner-Catalog',
        'Supplier-Partner-Delivery',
        'Supplier-Partner-Finance',
        'Supplier-Partner-Home',
        'Supplier-Partner-Orders',
        'Supplier-Partner-Requests',
      ].sort(),
    )
    for (const entry of Object.values(SCREENS)) {
      expect((entry as { shell?: unknown }).shell).toBeUndefined()
    }
  })

  it('links the shell navigation to the six routes', async () => {
    renderWithProviders(
      <SupplierPartnerShell>
        <p>content</p>
      </SupplierPartnerShell>,
      { route: '/supplier-partner' },
    )
    const hrefOf = (name: string) => screen.getAllByRole('link', { name })[0].getAttribute('href')
    expect(hrefOf('Supplier home')).toBe('/supplier-partner')
    expect(hrefOf('Part requests')).toBe('/supplier-partner/requests')
    expect(hrefOf('Orders and delivery')).toBe('/supplier-partner/orders')
    expect(hrefOf('Driver app')).toBe('/supplier-partner/delivery')
    expect(hrefOf('Catalogue and prices')).toBe('/supplier-partner/catalog')
    expect(hrefOf('Invoices and returns')).toBe('/supplier-partner/finance')
  })

  describe('home', () => {
    it('shows the day, prices a request in place with Undo, and filters by card', async () => {
      renderWithProviders(<SupplierPartnerHome />, { route: '/supplier-partner' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Supplier dashboard' })).toBeTruthy()
      expect(await screen.findByText('Al-Wisam Workshop · Camry rear brake pads 2022')).toBeTruthy()
      expect(screen.getByText('186,400.00')).toBeTruthy()

      const before = screen.getAllByRole('button', { name: 'Price it' }).length
      fireEvent.click(screen.getAllByRole('button', { name: 'Price it' })[0])
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Price it' })).toHaveLength(before - 1))
      expect(screen.getAllByText(/Price sent 310\.00 · OEM/).length).toBeGreaterThan(0)
      await undoFromToast()
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Price it' })).toHaveLength(before))

      fireEvent.click(screen.getByRole('button', { name: /^Orders to confirm/ }))
      expect(await screen.findByText('PO-26-0331 · Al-Fahd Workshop')).toBeTruthy()
      expect(screen.queryByText('Al-Wisam Workshop · Camry rear brake pads 2022')).toBeNull()

      fireEvent.click(screen.getByRole('button', { name: /^Receivables/ }))
      expect(await screen.findByText('Nothing here for now.')).toBeTruthy()
    })

    it('offers the distributor order from the suggestion, and Undo brings it back', async () => {
      renderWithProviders(<SupplierPartnerHome />, { route: '/supplier-partner' })
      fireEvent.click(await screen.findByRole('button', { name: 'Order from the distributor' }))
      expect((await screen.findAllByText('Purchase order sent to the distributor')).length).toBeGreaterThan(0)
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Order from the distributor' })).toBeNull())
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Order from the distributor' })).toBeTruthy()
    })
  })

  describe('requests', () => {
    it('lists the requests, filters to the urgent ones and switches an auto-reply rule', async () => {
      renderWithProviders(<SupplierPartnerRequests />, { route: '/supplier-partner/requests' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Part requests' })).toBeTruthy()
      await screen.findByText('Al-Fahd Workshop · Accent oxygen sensor')

      fireEvent.click(screen.getByRole('button', { name: /^Urgent/ }))
      await waitFor(() => expect(screen.queryByText('Al-Fahd Workshop · Accent oxygen sensor')).toBeNull())
      expect(screen.getByText('Al-Wisam Workshop · Camry rear brake pads 2022')).toBeTruthy()

      const rule = screen.getByRole('switch', { name: 'Decline automatically when unavailable' })
      expect(rule.getAttribute('aria-checked')).toBe('false')
      fireEvent.click(rule)
      await waitFor(() =>
        expect(screen.getByRole('switch', { name: 'Decline automatically when unavailable' }).getAttribute('aria-checked')).toBe('true'),
      )
      await undoFromToast()
      await waitFor(() =>
        expect(screen.getByRole('switch', { name: 'Decline automatically when unavailable' }).getAttribute('aria-checked')).toBe('false'),
      )
    })

    it('checks the manual quote before sending it, then answers the request', async () => {
      renderWithProviders(<SupplierPartnerRequests />, { route: '/supplier-partner/requests' })
      fireEvent.click(await screen.findByRole('button', { name: 'Quote manually' }))
      const dialog = await screen.findByRole('dialog', { name: 'Pricing · Camry rear brake pads 2022' })

      const [oem] = within(dialog).getAllByRole('textbox')
      fireEvent.change(oem, { target: { value: 'abc' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the price' }))
      expect((await within(dialog).findByRole('alert')).textContent).toBe('Write both prices as amounts, e.g. 310.00.')

      fireEvent.change(oem, { target: { value: '320.00' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Send the price' }))
      expect((await screen.findAllByText('Price sent to the workshop')).length).toBeGreaterThan(0)
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getAllByText(/Sent 320\.00 OEM · 190\.00 commercial/).length).toBeGreaterThan(0)
      await undoFromToast()
      await waitFor(() => expect(screen.queryByText(/Sent 320\.00 OEM/)).toBeNull())
    })
  })

  describe('orders', () => {
    it('confirms an order on the first view and shows the others on their tabs', async () => {
      renderWithProviders(<SupplierPartnerOrders />, { route: '/supplier-partner/orders' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Orders and delivery' })).toBeTruthy()
      await screen.findByText('PO-26-0331 · Al-Fahd Workshop')

      const before = screen.getAllByRole('button', { name: 'Confirm the order' }).length
      fireEvent.click(screen.getAllByRole('button', { name: 'Confirm the order' })[0])
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Confirm the order' })).toHaveLength(before - 1))
      await undoFromToast()
      await waitFor(() => expect(screen.getAllByRole('button', { name: 'Confirm the order' })).toHaveLength(before))

      fireEvent.click(screen.getByRole('tab', { name: 'To prepare and deliver' }))
      expect(await screen.findByText('PO-26-0321 · Al-Wisam Workshop')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Track the driver' })).toBeTruthy()
      expect(screen.getByText('Yaser · Mansour')).toBeTruthy()

      fireEvent.click(screen.getByRole('tab', { name: 'Delivered orders' }))
      expect(await screen.findByText('PO-26-0310 · Al-Nukhba Centre')).toBeTruthy()
    })
  })

  describe('catalog', () => {
    it('filters to what is out, offers the alert, and reads the Excel file', async () => {
      renderWithProviders(<SupplierPartnerCatalog />, { route: '/supplier-partner/catalog' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Catalogue and prices' })).toBeTruthy()
      expect(await screen.findByText('4,820')).toBeTruthy()
      expect(screen.getByText('General price')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: /^Out of stock/ }))
      await waitFor(() => expect(screen.queryByText('Camry air filter')).toBeNull())
      fireEvent.click(screen.getByRole('button', { name: 'Alert when back in stock' }))
      expect((await screen.findAllByText(/Workshops will be alerted/)).length).toBeGreaterThan(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Alert when back in stock' })).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Upload Excel file' }))
      expect(await screen.findByText('File read · 212 prices changed · review them before saving')).toBeTruthy()
    })
  })

  describe('finance', () => {
    it('reminds a late workshop and accepts a return with a credit note', async () => {
      renderWithProviders(<SupplierPartnerFinance />, { route: '/supplier-partner/finance' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Invoices and returns' })).toBeTruthy()
      await screen.findByText('Al-Fahd Workshop')
      expect(screen.getByText('42,600.00')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Send a reminder' }))
      expect((await screen.findAllByText(/Reminder sent/)).length).toBeGreaterThan(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Send a reminder' })).toBeTruthy()

      fireEvent.click(screen.getByRole('tab', { name: 'Returns' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Accept and issue a credit note' }))
      expect((await screen.findAllByText(/Accepted · credit note issued/)).length).toBeGreaterThan(0)
      await undoFromToast()
      expect(await screen.findByRole('button', { name: 'Accept and issue a credit note' })).toBeTruthy()

      fireEvent.click(screen.getByRole('tab', { name: 'Payments' }))
      expect(await screen.findByText('Al-Wisam Workshop payment')).toBeTruthy()
    })
  })

  describe('delivery', () => {
    it('refuses to deliver without the photo, then delivers the stop and moves on', async () => {
      renderWithProviders(<SupplierPartnerDelivery />, { route: '/supplier-partner/delivery' })
      expect(await screen.findByRole('heading', { level: 1, name: 'Driver app' })).toBeTruthy()
      expect(await screen.findByText('3 deliveries left')).toBeTruthy()

      fireEvent.click(screen.getByRole('button', { name: 'Delivered' }))
      expect((await screen.findAllByText('Take the delivery photo first')).length).toBeGreaterThan(0)

      fireEvent.click(screen.getByRole('button', { name: 'Take a photo of the part at delivery' }))
      expect(screen.getByRole('img', { name: 'Delivery photo' })).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Delivered' }))
      expect((await screen.findAllByText('Delivered PO-26-0336 · the workshop was notified')).length).toBeGreaterThan(0)
      expect(await screen.findByText('2 deliveries left')).toBeTruthy()
      /* The next stop is now the current one: its detail is in the proof panel
       * and in the round list. */
      expect(screen.getAllByText(/PO-26-0331 · Oil filter × 12/)).toHaveLength(2)

      await undoFromToast()
      expect(await screen.findByText('3 deliveries left')).toBeTruthy()
    })

    it('rejects a receiving code that is not four digits', async () => {
      renderWithProviders(<SupplierPartnerDelivery />, { route: '/supplier-partner/delivery' })
      await screen.findByText('3 deliveries left')
      fireEvent.click(screen.getByRole('button', { name: 'Take a photo of the part at delivery' }))
      fireEvent.change(screen.getByLabelText('Receiving code from the workshop'), { target: { value: '12' } })
      fireEvent.click(screen.getByRole('button', { name: 'Delivered' }))
      expect((await screen.findAllByText('That did not go through. Nothing was changed.')).length).toBeGreaterThan(0)
      expect(screen.getByText('3 deliveries left')).toBeTruthy()
    })
  })
})
