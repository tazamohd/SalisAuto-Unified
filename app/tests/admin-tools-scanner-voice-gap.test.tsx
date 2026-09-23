import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** System Tools, Barcode Scanner, Voice Command Interface and Voice
 *  Commands (BLK-004). All four rendered fabricated operational data with
 *  no collection or hardware/API integration behind any of it — tool
 *  status/lastUsed, a scan history with invented barcodes, a voice
 *  interaction transcript log, and command-group/sensitivity settings for
 *  a speech engine that does not exist in this deployment. None is a
 *  wiring gap: a real admin-tools console needs new, deliberately scoped
 *  endpoints; a real scanner needs a barcode field and a scanning input;
 *  real voice commands need a speech recognition provider integrated.
 *  Each is a product decision this codebase can't make on its own, so all
 *  four now show the same honest GAP state `Backup.tsx` already
 *  established. */

const FABRICATED = [
  'Database Optimizer', 'Cache Manager', 'SMS Diagnostics',
  'SCN-301', '6281023456789', 'Warehouse A',
  'Toyota Camry plate ABC 1234', '96%', 'Ahmed K.',
  'Wake Word Sensitivity', 'External Dependency',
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

describe('VoiceCommandInterface', () => {
  it('shows an honest gap rather than a fabricated interaction history', async () => {
    const { VoiceCommandInterface } = await import('@/screens/ai/VoiceCommandInterface')
    renderScreen(VoiceCommandInterface, { role: 'owner' })
    expect(screen.getByText('No data source connected yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})

describe('VoiceCommands', () => {
  it('shows an honest gap rather than settings for a nonexistent speech engine', async () => {
    const { VoiceCommands } = await import('@/screens/ai/VoiceCommands')
    renderScreen(VoiceCommands, { role: 'owner' })
    expect(screen.getByText('No data source connected yet')).toBeInTheDocument()
    for (const fake of FABRICATED) expect(screen.queryByText(fake)).not.toBeInTheDocument()
  })
})
