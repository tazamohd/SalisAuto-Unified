import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Barcode Scanner (BLK-004). Previously five invented scan entries
 *  (`SCN-301` ...) with 13-digit barcodes, warehouse locations and Check-In/
 *  Check-Out actions, under four fixed KPI strings ("Scans Today 47", ...),
 *  plus a "Ready to Scan" panel inviting the user to point a camera at a
 *  barcode nothing was listening for.
 *
 *  Nothing backs any of it: no scanner or camera integration exists, `parts`
 *  carries `sku` rather than a barcode to match against, and no collection
 *  records scan history. The screen now shows the honest GAP state.
 *
 *  The first case asserts the gap text is present so the second case's
 *  absence checks cannot pass vacuously against a screen rendering nothing. */

describe('BarcodeScanner', () => {
  it('shows the honest gap naming the missing collection', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderWithProviders(<BarcodeScanner />, { role: 'owner' })

    expect(await screen.findByText('Barcode scanning has no data source yet')).toBeInTheDocument()
    expect(screen.getByText('partScans')).toBeInTheDocument()
  })

  it('no longer renders the invented scan log, KPIs or a scanner that does not exist', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    const { container } = renderWithProviders(<BarcodeScanner />, { role: 'owner' })

    const body = container.textContent ?? ''
    /* The fabricated rows: part, barcode and location. */
    for (const fiction of ['Oil Filter 5W-30', '6281023456789', 'Warehouse A', 'Check-Out']) {
      expect(body).not.toContain(fiction)
    }
    /* The fixed KPI values, and the camera prompt for hardware that is absent. */
    for (const fiction of ['47', '18', '22', 'Ready to Scan']) {
      expect(body).not.toContain(fiction)
    }
  })
})
