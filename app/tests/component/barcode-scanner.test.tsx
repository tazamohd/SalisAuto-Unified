import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Barcode Scanner. BLK-004 removed five invented scan entries (`SCN-301`
 *  ...), four fixed KPI strings ("Scans Today 47", ...) and a "Ready to Scan"
 *  panel nothing listened to, and left an honest gap: no scanner, nothing to
 *  match a code against, no scan history.
 *
 *  BLK-013 wave 2 (pack AC) wired the lookup: a scanned or typed code is
 *  resolved by `GET /scan/resolve` against recorded SKUs, plates, VINs, job
 *  cards and asset tags (covered in `workshop-ops.test.tsx`). There is still
 *  no scan log, and on a fixture build — no API — the screen names the
 *  endpoint instead of resolving anything. These pin that the fiction stays
 *  gone. */

describe('BarcodeScanner', () => {
  it('names its endpoint on a build with no API rather than resolving anything', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderWithProviders(<BarcodeScanner />, { role: 'owner' })
    expect(await screen.findByText('scan/resolve')).toBeInTheDocument()
  })

  it('no longer renders the invented scan log, KPIs or a scanner that does not exist', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    const { container } = renderWithProviders(<BarcodeScanner />, { role: 'owner' })
    await screen.findByText('scan/resolve')

    const body = container.textContent ?? ''
    for (const fiction of ['Oil Filter 5W-30', '6281023456789', 'Warehouse A', 'Check-Out', 'SCN-301']) {
      expect(body).not.toContain(fiction)
    }
    for (const fiction of ['Scans Today', 'Ready to Scan']) {
      expect(body).not.toContain(fiction)
    }
  })
})
