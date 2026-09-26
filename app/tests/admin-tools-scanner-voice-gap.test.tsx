import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Tools (BLK-004, then BLK-013 wave 2 pack AC). It once rendered fabricated
 *  operational data — nine "system tools" with an invented status and
 *  last-used time — and then an honest gap. The feature map's Tools screen is
 *  the workshop's tool and equipment register, and that register already
 *  exists (the equipment Equipment Calibration keeps), so the screen now reads
 *  it. On the fixture build the register is empty, and the invented utilities
 *  must never come back.
 *
 *  Barcode Scanner and the voice surfaces (`VoiceCommandInterface`,
 *  `VoiceCommands`) are covered in `tests/component/barcode-scanner.test.tsx`
 *  and `tests/component/voice-screens.test.tsx`. */

const FABRICATED = ['Database Optimizer', 'Cache Manager', 'SMS Diagnostics']

describe('Tools', () => {
  it('shows the empty tool register rather than fabricated tool status', async () => {
    const { Tools } = await import('@/screens/admin/Tools')
    renderScreen(Tools, { role: 'owner' })
    expect(await screen.findByText('No tools found')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
