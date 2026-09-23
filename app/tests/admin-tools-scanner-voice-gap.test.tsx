import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** System Tools and Barcode Scanner (BLK-004). Both rendered fabricated
 *  operational data with no collection or hardware/API integration behind
 *  any of it — tool status/lastUsed, a scan history with invented
 *  barcodes. Neither is a wiring gap: a real admin-tools console needs
 *  new, deliberately scoped endpoints; a real scanner needs a barcode
 *  field and a scanning input. Each is a product decision this codebase
 *  can't make on its own, so both now show the same honest GAP state
 *  `Backup.tsx` already established.
 *
 *  The voice surfaces (`VoiceCommandInterface`, `VoiceCommands`) landed
 *  their own honest GAP state independently on `main` while this branch
 *  was open — see `tests/component/voice-screens.test.tsx`, which covers
 *  them. */

const FABRICATED = [
  'Database Optimizer', 'Cache Manager', 'SMS Diagnostics',
  'SCN-301', '6281023456789', 'Warehouse A',
]

describe('Tools', () => {
  it('shows an honest gap rather than fabricated tool status', async () => {
    const { Tools } = await import('@/screens/admin/Tools')
    renderScreen(Tools, { role: 'owner' })
    expect(screen.getByText('No data source connected yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})

describe('BarcodeScanner', () => {
  it('shows an honest gap rather than a fabricated scan history', async () => {
    const { BarcodeScanner } = await import('@/screens/parts/BarcodeScanner')
    renderScreen(BarcodeScanner, { role: 'owner' })
    expect(screen.getByText('No data source connected yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
