import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { StatusChip, STATUS_TONE, TONE_CLASSES, statusTone } from '@/components/ui/StatusChip'
import { INVOICE_STATUS } from '@/screens/finance/Invoices'
import { ST_BADGE } from '@/data/generated/badges'
import { renderWithProviders } from '../helpers/render'

/** The four status tones of the Workshop Flow design (MASTER §2): neutral,
 *  in progress, finished and attention, told apart by lightness and text. */

describe('StatusChip', () => {
  it('paints each tone with its token pair, one line, as a pill', () => {
    renderWithProviders(
      <>
        <StatusChip tone="neutral">Checked in</StatusChip>
        <StatusChip tone="progress">In repair</StatusChip>
        <StatusChip tone="done">Ready</StatusChip>
        <StatusChip tone="attention">Awaiting parts</StatusChip>
      </>
    )
    expect(screen.getByText('Checked in').className).toContain('bg-chip text-body')
    expect(screen.getByText('In repair').className).toContain('bg-blue-tint text-blue-ink')
    expect(screen.getByText('Ready').className).toContain('bg-salis-blue text-white')
    expect(screen.getByText('Awaiting parts').className).toContain('bg-orange-tint text-orange-ink')
    for (const label of ['Checked in', 'In repair', 'Ready', 'Awaiting parts']) {
      const cls = screen.getByText(label).className
      expect(cls).toContain('whitespace-nowrap')
      expect(cls).toContain('rounded-full')
      expect(cls).toContain('h-6')
    }
  })

  it('defaults to neutral and hides a decorative icon from assistive tech', () => {
    renderWithProviders(
      <StatusChip icon={<svg data-testid="dot" />}>Walk-in</StatusChip>
    )
    const chip = screen.getByText('Walk-in')
    expect(chip.className).toContain(TONE_CLASSES.neutral)
    expect(screen.getByTestId('dot').parentElement).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('STATUS_TONE', () => {
  it('tones every job and invoice status the screens render', () => {
    // JobCards renders the design's job statuses through ST_BADGE; Invoices
    // renders INVOICE_STATUS. Neither may fall through to the neutral default
    // by accident.
    for (const status of [...Object.keys(ST_BADGE), ...Object.keys(INVOICE_STATUS)]) {
      expect(STATUS_TONE[status], `no tone for "${status}"`).toBeDefined()
    }
  })

  it('matches the design table for the meanings it names', () => {
    expect(statusTone('pending')).toBe('neutral')
    expect(statusTone('in_progress')).toBe('progress')
    expect(statusTone('qc')).toBe('progress')
    expect(statusTone('confirmed')).toBe('progress')
    expect(statusTone('completed')).toBe('done')
    expect(statusTone('paid')).toBe('done')
    expect(statusTone('awaiting')).toBe('attention')
    expect(statusTone('awaiting_parts')).toBe('attention')
    expect(statusTone('overdue')).toBe('attention')
  })

  it('reads an unknown or missing status as neutral', () => {
    expect(statusTone('not_a_status')).toBe('neutral')
    expect(statusTone(undefined)).toBe('neutral')
    expect(statusTone('')).toBe('neutral')
  })
})
