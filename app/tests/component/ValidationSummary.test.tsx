import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ValidationSummary } from '@/components/ui/ValidationSummary'
import { renderWithProviders } from '../helpers/render'

const ISSUES = [
  { fieldId: 'odo', message: 'Odometer is lower than the last recorded reading' },
  { fieldId: 'plate', message: 'Plate number is incomplete' },
]

function Fields() {
  return (
    <>
      <ValidationSummary issues={ISSUES} />
      <label htmlFor="plate">Plate</label>
      <input id="plate" />
      <label htmlFor="odo">Odometer</label>
      <input id="odo" />
    </>
  )
}

/** The error summary from the "Screen states" board, §4. */
describe('ValidationSummary', () => {
  it('takes focus when it appears, so the user lands on what to fix', () => {
    renderWithProviders(<Fields />)
    const summary = screen.getByRole('alert')
    expect(summary).toHaveAttribute('tabindex', '-1')
    expect(summary).toHaveFocus()
  })

  it('leaves focus alone when its host already moves it', () => {
    renderWithProviders(<ValidationSummary issues={ISSUES} focusOnMount={false} />)
    expect(screen.getByRole('alert')).not.toHaveFocus()
  })

  it('counts the refusals and links each to its field', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Fields />)
    expect(screen.getByRole('alert')).toHaveTextContent('There are 2 things to fix')
    const link = screen.getByRole('link', { name: 'Plate number is incomplete' })
    expect(link).toHaveAttribute('href', '#plate')
    await user.click(link)
    expect(screen.getByLabelText('Plate')).toHaveFocus()
  })

  it('counts a refusal it has no field to link to', () => {
    renderWithProviders(<ValidationSummary issues={ISSUES.slice(0, 1)} count={3} />)
    expect(screen.getByRole('alert')).toHaveTextContent('There are 3 things to fix')
    expect(screen.getAllByRole('link')).toHaveLength(1)
  })

  it('says the count the way Arabic does', () => {
    const { unmount } = renderWithProviders(<ValidationSummary issues={ISSUES} />, { language: 'ar' })
    expect(screen.getByRole('alert')).toHaveTextContent('يوجد خطآن')
    unmount()

    const five = Array.from({ length: 5 }, (_, index) => ({ fieldId: `f${index}`, message: `m${index}` }))
    renderWithProviders(<ValidationSummary issues={five} />, { language: 'ar' })
    expect(screen.getByRole('alert')).toHaveTextContent('يوجد 5 أخطاء')
  })
})
