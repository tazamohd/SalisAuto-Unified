import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { Timeline, type TimelineStep } from '@/components/ui/Timeline'
import { renderWithProviders } from '../helpers/render'

/** The progress rail's sub-labels. A reached step used to read "In progress"
 *  whether or not it was the step the work is at, so every finished stage of
 *  a job said "In progress", and a delivered job still had one in progress. */

const STEPS: TimelineStep[] = [
  { icon: 'ClipboardCheck', label: 'Check-in', done: true },
  { icon: 'Search', label: 'Inspection', done: true },
  { icon: 'Wrench', label: 'Repair', done: true },
  { icon: 'Truck', label: 'Delivery', done: false },
]

function labels() {
  return within(screen.getByRole('list'))
    .getAllByRole('listitem')
    .map((item) => item.querySelectorAll('p')[1]?.textContent)
}

describe('Timeline', () => {
  it('marks earlier steps Done, the last reached step In progress and the rest Pending', () => {
    renderWithProviders(<Timeline steps={STEPS} />)
    expect(labels()).toEqual(['Done', 'Done', 'In progress', 'Pending'])
    const current = screen.getAllByRole('listitem').filter((item) => item.getAttribute('aria-current') === 'step')
    expect(current).toHaveLength(1)
    expect(current[0]).toHaveTextContent('Repair')
  })

  it('has no step in progress once the work is finished', () => {
    renderWithProviders(<Timeline steps={STEPS.map((step) => ({ ...step, done: true }))} finished />)
    expect(labels()).toEqual(['Done', 'Done', 'Done', 'Done'])
    expect(document.querySelector('[aria-current="step"]')).toBeNull()
  })

  it('shows a step\'s own time instead of a status word', () => {
    renderWithProviders(<Timeline steps={[{ ...STEPS[0], time: '09:30' }, STEPS[3]]} />)
    expect(labels()).toEqual(['09:30', 'Pending'])
  })

  it('translates the status words in Arabic', () => {
    renderWithProviders(<Timeline steps={STEPS} />, { language: 'ar' })
    expect(labels()).not.toContain('Done')
    expect(labels()).not.toContain('In progress')
    expect(labels()).not.toContain('Pending')
  })
})
