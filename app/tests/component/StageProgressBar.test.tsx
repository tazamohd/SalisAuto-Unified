import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { StageProgressBar } from '@/components/ui/StageProgressBar'
import { renderWithProviders } from '../helpers/render'

/** The phone's stand-in for the stage rail: one fact, "step n of 6". */
describe('StageProgressBar', () => {
  it('is a progressbar that says where the job is, in words', () => {
    renderWithProviders(<StageProgressBar current={3} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuenow', '3')
    expect(bar).toHaveAttribute('aria-valuemax', '6')
    expect(bar).toHaveAttribute('aria-valuetext', '3 of 6')
  })

  it('translates the label in Arabic', () => {
    renderWithProviders(<StageProgressBar current={2} />, { language: 'ar' })
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '2 من 6')
  })

  it('colours done blue, current orange and the rest chip', () => {
    const { container } = renderWithProviders(<StageProgressBar current={3} />)
    const states = [...container.querySelectorAll('[data-state]')].map((segment) => segment.getAttribute('data-state'))
    expect(states).toEqual(['done', 'done', 'current', 'future', 'future', 'future'])
    expect(container.querySelector('[data-state="current"]')?.className).toContain('bg-salis-orange')
  })

  it('draws four segments for the parts flow', () => {
    const { container } = renderWithProviders(<StageProgressBar current={4} total={4} />)
    expect(container.querySelectorAll('[data-state]')).toHaveLength(4)
  })

  it('claims no position it was not given', () => {
    const { container } = renderWithProviders(<StageProgressBar current={0} />)
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow')
    expect(container.querySelectorAll('[data-state="future"]')).toHaveLength(6)
  })
})
