import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WORKSHOP_STAGES, WorkflowStepper } from '@/components/ui/WorkflowStepper'
import { renderWithProviders } from '../helpers/render'

/** The six workshop stages. Every stage screen shows the same rail with its own
 *  position marked; in the design each screen carried its own copy of the list,
 *  which is how they drift apart. */

/** What one step reads as, with the dual label's sub-label taken out.
 *
 *  Every stage now carries both languages — the session's leading and the other
 *  beneath it — so a step's raw `textContent` is "EstimateΩ…" with the Arabic
 *  run on. The sub-label is the one span that is both `aria-hidden` and carries
 *  its own `lang`, which is exactly what is dropped here; the disc is
 *  `aria-hidden` too but has no `lang`, so its numeral or tick is kept. That
 *  leaves the numeral-versus-tick distinction these tests are about. */
function railText(item: Element): string {
  const copy = item.cloneNode(true) as Element
  for (const sub of copy.querySelectorAll('span[aria-hidden="true"][lang]')) sub.remove()
  return copy.textContent ?? ''
}

describe('WorkflowStepper', () => {
  it('renders the six stages in order, as an ordered list', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const items = container.querySelectorAll('ol > li')
    expect(items).toHaveLength(6)
    expect([...items].map((item) => railText(item).replace(/^\d/, '').trim())).toEqual([
      ...WORKSHOP_STAGES,
    ])
  })

  it('carries every stage in both languages, the other one hidden from readers', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const first = container.querySelectorAll('ol > li')[0]
    const sub = first.querySelector('span[aria-hidden="true"][lang]')
    // An English session leads with English and puts the Arabic beneath it.
    expect(railText(first)).toContain('Check-In')
    expect(sub).not.toBeNull()
    expect(sub?.getAttribute('lang')).toBe('ar')
    expect(sub?.textContent?.trim()).not.toBe('')
    expect(sub?.textContent).not.toBe('Check-In')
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

    // Check-In and Inspection are behind: their numerals are replaced by a tick.
    expect(railText(items[0])).toBe('Check-In')
    expect(railText(items[1])).toBe('Inspection')
    // The current stage and everything after it keep their position number.
    expect(railText(items[2])).toBe('3Estimate')
    expect(railText(items[5])).toBe('6Delivery')
  })

  it('walks the whole rail as the job progresses', () => {
    for (const [index, stage] of WORKSHOP_STAGES.entries()) {
      const { container, unmount } = renderWithProviders(<WorkflowStepper current={stage} />)
      const items = [...container.querySelectorAll('ol > li')]
      const done = items.filter((item) => !/^\d/.test(railText(item)))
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
