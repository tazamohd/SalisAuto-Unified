import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** System Tools (BLK-004). Rendered fabricated operational data — tool
 *  status/lastUsed — with no collection or API integration behind any of
 *  it. Not a wiring gap: a real admin-tools console needs new, deliberately
 *  scoped endpoints, a product decision this codebase can't make on its
 *  own, so it now shows the same honest GAP state `Backup.tsx` already
 *  established.
 *
 *  Barcode Scanner and the voice surfaces (`VoiceCommandInterface`,
 *  `VoiceCommands`) landed their own honest GAP states independently on
 *  `main` while this branch was open — see `tests/component/barcode-scanner.test.tsx`
 *  and `tests/component/voice-screens.test.tsx`, which cover them. */

const FABRICATED = [
  'Database Optimizer', 'Cache Manager', 'SMS Diagnostics',
]

describe('Tools', () => {
  it('shows an honest gap rather than fabricated tool status', async () => {
    const { Tools } = await import('@/screens/admin/Tools')
    renderScreen(Tools, { role: 'owner' })
    expect(screen.getByText('No data source connected yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
