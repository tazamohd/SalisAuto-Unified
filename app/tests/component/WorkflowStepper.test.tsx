import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WORKSHOP_STAGES, WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { renderWithProviders } from '../helpers/render'

/** The six workshop stages. Every stage screen shows the same rail with its own
 *  position marked; in the design each screen carried its own copy of the list,
 *  which is how they drift apart. */

/** A row's two readings.
 *
 *  Each `li` is [numeral, label column, connector], and the label column
 *  stacks the current language's reading over the other one. Read structurally
 *  rather than off `textContent`, which is now both readings run together:
 *  `tPair` gives a chrome label its Arabic second line in an English session
 *  too, so that the interface is the same in both languages. Before that it
 *  returned one line in English and these assertions could use the whole cell.
 */
function readings(item: Element): { primary: string; secondary: string } {
  const column = [...item.querySelectorAll(':scope > span')][1]
  const [primary, secondary] = [...(column?.children ?? [])]
  return {
    primary: primary?.textContent?.trim() ?? '',
    secondary: secondary?.textContent?.trim() ?? '',
  }
}

describe('WorkflowStepper', () => {
  it('renders the six stages in order, as an ordered list', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const items = container.querySelectorAll('ol > li')
    expect(items).toHaveLength(6)
    expect([...items].map((item) => readings(item).primary)).toEqual([...WORKSHOP_STAGES])
  })

  it('gives every stage both readings, in an English session too', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    // The product requires the same interface in both languages, so the rail
    // is two lines either way round: the English label over its Arabic
    // reading here, the Arabic over the English in an Arabic session.
    for (const item of container.querySelectorAll('ol > li')) {
      const { primary, secondary } = readings(item)
      expect(WORKSHOP_STAGES).toContain(primary)
      expect(secondary).not.toBe('')
      expect(secondary).not.toBe(primary)
    }
  })

  it('marks the current stage for assistive tech, and only that one', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Quality Check" />)
    const current = container.querySelectorAll('[aria-current="step"]')
    expect(current).toHaveLength(1)
    expect(current[0].textContent).toContain('Quality Check')
  })

  it('numbers the stages still to come and ticks the ones already done', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const items = [...container.querySelectorAll('ol > li')]

    // Check-In and Inspection are behind: their numerals are replaced by a
    // tick, so the row leads with no digit at all.
    expect(items[0].textContent).not.toMatch(/^\d/)
    expect(readings(items[0]).primary).toBe('Check-In')
    expect(items[1].textContent).not.toMatch(/^\d/)
    expect(readings(items[1]).primary).toBe('Inspection')
    // The current stage and everything after it keep their position number.
    expect(items[2].textContent).toMatch(/^3/)
    expect(readings(items[2]).primary).toBe('Estimate')
    expect(items[5].textContent).toMatch(/^6/)
    expect(readings(items[5]).primary).toBe('Delivery')
  })

  it('walks the whole rail as the job progresses', () => {
    for (const [index, stage] of WORKSHOP_STAGES.entries()) {
      const { container, unmount } = renderWithProviders(<WorkflowStepper current={stage} />)
      const items = [...container.querySelectorAll('ol > li')]
      const done = items.filter((item) => !/^\d/.test(item.textContent ?? ''))
      // Everything before the current stage reads as complete, nothing after.
      expect(done).toHaveLength(index)
      expect(container.querySelector('[aria-current="step"]')?.textContent).toContain(stage)
      unmount()
    }
  })

  it('marks nothing current for a stage outside the rail', () => {
    // A screen that passes an unknown stage should not silently light up the
    // first step as though the job had just started.
    const { container } = renderWithProviders(<WorkflowStepper current="Invoiced" />)
    expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(0)
    expect(container.querySelectorAll('ol > li')).toHaveLength(6)
  })

  it('accepts a different set of stages for a different flow', () => {
    const stages = ['Requested', 'Quoted', 'Ordered']
    const { container } = renderWithProviders(
      <WorkflowStepper current="Quoted" stages={stages} />
    )
    expect(container.querySelectorAll('ol > li')).toHaveLength(3)
    expect(screen.getByText('Ordered')).toBeInTheDocument()
    expect(container.querySelector('[aria-current="step"]')?.textContent).toContain('Quoted')
  })
})
