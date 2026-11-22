import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { BarcodeScanner } from '@/screens/parts/BarcodeScanner'

/** Barcode Scanner. Once five invented scan entries (`SCN-301` ...) under four
 *  fixed KPIs (BLK-004), then an honest GAP state; now a real lookup (MB3): a
 *  scanned or typed code is matched against `parts.sku`.
 *
 *  jsdom is not a native platform, so these also pin the browser behaviour:
 *  no scan button, and the field as the fallback. */

describe('BarcodeScanner', () => {
  it('finds a part by its part number, however it was typed', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderWithProviders(<BarcodeScanner />, { role: 'owner' })

    const field = await screen.findByLabelText('Barcode or part number')
    await userEvent.type(field, ' of-ty-118 {Enter}')

    const match = await screen.findByTestId('part-match')
    expect(match).toHaveTextContent('OF-TY-118')
    expect(match).toHaveTextContent('Oil Filter (Toyota)')
  })

  it('says when no part carries the code, instead of guessing', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderWithProviders(<BarcodeScanner />, { role: 'owner' })

    await userEvent.type(await screen.findByLabelText('Barcode or part number'), '6281023456789{Enter}')
    expect(await screen.findByText('No part carries this code')).toBeInTheDocument()
    expect(screen.queryByTestId('part-match')).not.toBeInTheDocument()
  })

  it('offers no scan button off a device', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderWithProviders(<BarcodeScanner />, { role: 'owner' })
    await screen.findByLabelText('Barcode or part number')
    expect(screen.queryByRole('button', { name: 'Scan part barcode' })).not.toBeInTheDocument()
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
