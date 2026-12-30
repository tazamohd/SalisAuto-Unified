import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { QC_ITEMS, QcChecklist, evaluateQc, type QcAnswers } from '@/components/ui/QcChecklist'
import { renderWithProviders } from '../helpers/render'

const allPass = (): QcAnswers =>
  Object.fromEntries(QC_ITEMS.map((i) => [i.key, { result: 'pass', reason: '' }])) as QcAnswers

describe('QC 6/6 rule', () => {
  it('has the six fixed items', () => {
    expect(QC_ITEMS.map((i) => i.key)).toEqual([
      'road_test',
      'no_warning_lights',
      'fluid_levels',
      'wheel_nut_torque',
      'no_leaks',
      'clean_no_new_damage',
    ])
  })

  it('allows release only at six passes', () => {
    expect(evaluateQc(allPass()).canRelease).toBe(true)
    const five = { ...allPass(), no_leaks: { result: 'fail' as const, reason: 'Oil seep' } }
    expect(evaluateQc(five)).toMatchObject({ passed: 5, canRelease: false, reasonsComplete: true })
    expect(evaluateQc({ ...allPass(), no_leaks: undefined }).canRelease).toBe(false)
  })

  it('flags a fail with no reason', () => {
    expect(evaluateQc({ road_test: { result: 'fail', reason: '  ' } }).reasonsComplete).toBe(false)
  })

  it('renders no release button below 6/6 and one at 6/6', () => {
    const onRelease = vi.fn()
    const { unmount } = renderWithProviders(<QcChecklist defaultValue={{ ...allPass(), road_test: undefined }} onRelease={onRelease} />)
    expect(screen.getByText('5/6')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Release for delivery' })).toBeNull()
    unmount()
    renderWithProviders(<QcChecklist defaultValue={allPass()} onRelease={onRelease} />)
    fireEvent.click(screen.getByRole('button', { name: 'Release for delivery' }))
    expect(onRelease).toHaveBeenCalledTimes(1)
  })

  it('asks for a reason when an item is failed and emits the result', () => {
    const onResult = vi.fn()
    renderWithProviders(<QcChecklist onResult={onResult} />)
    fireEvent.click(screen.getAllByLabelText('Fail')[0])
    expect(screen.getByText('A reason is required')).toBeTruthy()
    expect(onResult).toHaveBeenLastCalledWith(expect.objectContaining({ passed: 0, reasonsComplete: false, canRelease: false }))
  })
})
