import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TriStateControl, type InspectionResult } from '@/components/ui/TriStateControl'
import { renderWithProviders } from '../helpers/render'

/** The inspection result control is a radio group the floor uses with a
 *  keyboard, a glove and a screen reader, so its keys are pinned here. */

function Harness({ initial = null, onChange }: { initial?: InspectionResult | null; onChange?: (v: InspectionResult) => void }) {
  const [value, setValue] = useState<InspectionResult | null>(initial)
  return (
    <TriStateControl
      label="Front brake pads"
      value={value}
      onChange={(next) => {
        setValue(next)
        onChange?.(next)
      }}
    />
  )
}

const radio = (name: RegExp) => screen.getByRole('radio', { name })

describe('TriStateControl', () => {
  it('is one named radio group of three, none checked to start', () => {
    renderWithProviders(<Harness />)
    expect(screen.getByRole('radiogroup', { name: 'Front brake pads' })).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    for (const r of radios) expect(r).toHaveAttribute('aria-checked', 'false')
    // One tab stop: the first option until something is chosen.
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1])
  })

  it('moves and selects with the arrow keys, wrapping at both ends (LTR)', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderWithProviders(<Harness onChange={onChange} />)

    await user.tab()
    expect(radio(/OK/)).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(radio(/Monitor/)).toHaveFocus()
    expect(radio(/Monitor/)).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowDown}')
    expect(radio(/Needs repair/)).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowRight}')
    expect(radio(/OK/)).toHaveFocus()
    expect(radio(/OK/)).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowLeft}')
    expect(radio(/Needs repair/)).toHaveFocus()
    await user.keyboard('{Home}')
    expect(radio(/OK/)).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{End}')
    expect(radio(/Needs repair/)).toHaveAttribute('aria-checked', 'true')

    expect(onChange.mock.calls.map(([v]) => v)).toEqual(['monitor', 'repair', 'ok', 'repair', 'ok', 'repair'])
    // Only the checked option is in the tab order.
    expect(screen.getAllByRole('radio').map((r) => r.tabIndex)).toEqual([-1, -1, 0])
  })

  it('follows the screen in RTL: ArrowLeft is the next option', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Harness initial="ok" />, { language: 'ar' })
    const ok = radio(/سليم/)
    expect(ok).toHaveAttribute('aria-checked', 'true')
    ok.focus()
    await user.keyboard('{ArrowLeft}')
    expect(radio(/مراقبة/)).toHaveFocus()
    expect(radio(/مراقبة/)).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowRight}')
    expect(radio(/سليم/)).toHaveAttribute('aria-checked', 'true')
  })

  it('labels each option in both languages and never by colour alone', () => {
    renderWithProviders(<Harness initial="repair" />, { language: 'ar' })
    const repair = radio(/يحتاج إصلاح/)
    expect(repair).toHaveTextContent('Needs repair')
    expect(repair.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    // On orange the text is on-orange, never white (master §13).
    expect(repair.className).toContain('text-on-orange')
    expect(repair.className).not.toContain('text-white')
  })

  it('offers 64px targets in the tablet size', () => {
    renderWithProviders(<TriStateControl label="Tyres" value={null} onChange={() => undefined} size="lg" />)
    for (const r of screen.getAllByRole('radio')) expect(r.className).toContain('min-h-16')
  })
})

describe('TriStateControl — the inspection board’s icon row', () => {
  it('names each icon in words', () => {
    renderWithProviders(<TriStateControl iconOnly label="Oil level" value="monitor" onChange={() => {}} />)
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['OK', 'Monitor', 'Needs repair'])
    expect(radio(/Monitor/)).toBeChecked()
  })

  it('takes no second answer while one is being saved, and keeps the focus', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderWithProviders(<TriStateControl iconOnly pending label="Oil level" value="ok" onChange={onChange} />)
    radio(/OK/).focus()
    await user.keyboard('{ArrowRight}')
    await user.click(radio(/Needs repair/))
    expect(onChange).not.toHaveBeenCalled()
    expect(radio(/OK/)).toBeEnabled()
  })
})
