import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import {
  PARTS_STAGES,
  WORKSHOP_STAGES,
  WorkflowStepper,
  stepAriaLabel,
} from '@/components/ui/WorkflowStepper'
import { renderWithProviders } from '../helpers/render'

/** The stage rail from `Stepper.dc.html`. Every stage screen shows the same
 *  rail with its own position marked; in the design each screen carried its
 *  own copy of the list, which is how they drift apart. What is pinned here is
 *  what a user relies on: the order, which step is current, the exact
 *  bilingual announcement, and that each step goes to its screen. */

const JOB_ROUTES = [
  '/workshop-check-in',
  '/workshop-inspection',
  '/workshop-estimate',
  '/job-card-detail',
  '/workshop-qc',
  '/workshop-delivery',
]

function steps(container: HTMLElement) {
  return [...container.querySelectorAll('ol > li')].map((li) => li.firstElementChild as HTMLElement)
}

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
  it('renders the six stages in order, each a link to its own screen', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const items = container.querySelectorAll('ol > li')
    expect(items).toHaveLength(6)
    expect([...items].map((item) => railText(item).replace(/^\d/, '').trim())).toEqual([
      ...WORKSHOP_STAGES,
    ])
  })

  it('links each stage to its own screen, as anchors', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const links = steps(container)
    expect(links).toHaveLength(6)
    expect(links.every((link) => link.tagName === 'A')).toBe(true)
    expect(links.map((link) => link.getAttribute('href'))).toEqual(JOB_ROUTES)
  })

  it('announces each step in the board’s bilingual form, with its state', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    expect(steps(container).map((link) => link.getAttribute('aria-label'))).toEqual([
      'المرحلة 1 من 6: الاستلام · Step 1 of 6: Check-In — مكتملة · done',
      'المرحلة 2 من 6: الفحص · Step 2 of 6: Inspection — مكتملة · done',
      'المرحلة 3 من 6: عرض السعر · Step 3 of 6: Estimate — الحالية · current',
      'المرحلة 4 من 6: الإصلاح · Step 4 of 6: Repair',
      'المرحلة 5 من 6: فحص الجودة · Step 5 of 6: Quality Check',
      'المرحلة 6 من 6: التسليم · Step 6 of 6: Delivery',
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
    expect(current[0]).toHaveAccessibleName(/Step 5 of 6: Quality Check — الحالية · current$/)
  })

  it('ticks the stages behind, numbers the current one and those to come', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Estimate" />)
    const items = [...container.querySelectorAll('ol > li')]

    // Check-In and Inspection are behind: their numerals are replaced by a tick.
    expect(railText(items[0])).toBe('Check-In')
    expect(railText(items[1])).toBe('Inspection')
    // The current stage and everything after it keep their position number.
    expect(railText(items[2])).toBe('3Estimate')
    expect(railText(items[5])).toBe('6Delivery')

    const dots = steps(container).map((link) => link.firstElementChild as HTMLElement)
    // Done: a blue dot with a tick and no numeral.
    expect(dots[0].querySelector('svg')).not.toBeNull()
    expect(dots[0].textContent).toBe('')
    expect(dots[0].className).toContain('bg-salis-blue')
    // Current: orange with its number; future: chip with its number.
    expect(dots[2].textContent).toBe('3')
    expect(dots[2].className).toContain('bg-salis-orange')
    expect(dots[5].textContent).toBe('6')
    expect(dots[5].className).toContain('bg-chip')
  })

  it('walks the whole rail as the job progresses', () => {
    for (const [index, stage] of WORKSHOP_STAGES.entries()) {
      const { container, unmount } = renderWithProviders(<WorkflowStepper current={stage} />)
      const labels = steps(container).map((link) => link.getAttribute('aria-label') ?? '')
      // Everything before the current stage reads as complete, nothing after.
      expect(labels.filter((label) => label.endsWith('done'))).toHaveLength(index)
      expect(labels[index]).toMatch(/current$/)
      unmount()
    }
  })

  it('leads with Arabic and follows with English in an Arabic session', () => {
    const { container } = renderWithProviders(<WorkflowStepper current="Repair" />, { language: 'ar' })
    const repair = steps(container)[3]
    expect(repair.textContent).toBe('4الإصلاحRepair')
    expect(repair.querySelector('[lang="en"]')?.textContent).toBe('Repair')
  })

  it('marks nothing current for a stage outside the rail', () => {
    // A screen that passes an unknown stage should not silently light up the
    // first step as though the job had just started.
    const { container } = renderWithProviders(<WorkflowStepper current="Invoiced" />)
    expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(0)
    expect(steps(container)).toHaveLength(6)
  })

  it('draws the four-step parts flow, and takes caller destinations over the defaults', () => {
    const { container } = renderWithProviders(
      <WorkflowStepper flow="parts" current="Purchase order" hrefs={{ 'Receive & issue': '/goods-receipt' }} />
    )
    const links = steps(container)
    expect(links).toHaveLength(PARTS_STAGES.length)
    expect(screen.getByRole('navigation')).toHaveAccessibleName('مراحل طلب القطع · Parts stages')
    expect(links[2]).toHaveAttribute('aria-current', 'step')
    expect(links[2]).toHaveAccessibleName('المرحلة 3 من 4: أمر الشراء · Step 3 of 4: Purchase order — الحالية · current')
    expect(links[3]).toHaveAttribute('href', '/goods-receipt')
  })

  it('accepts a different set of stages, linking only where a destination is given', () => {
    const stages = ['Requested', 'Quoted', 'Ordered']
    const { container } = renderWithProviders(
      <WorkflowStepper current="Quoted" stages={stages} hrefs={{ Requested: '/leads' }} />
    )
    const items = steps(container)
    expect(items).toHaveLength(3)
    expect(screen.getByText('Ordered')).toBeInTheDocument()
    expect(items[0].tagName).toBe('A')
    expect(items[2].tagName).toBe('SPAN')
    expect(items[1]).toHaveAttribute('aria-current', 'step')
  })

  it('builds the announcement from its parts', () => {
    expect(stepAriaLabel(2, 4, 'عروض الموردين', 'Supplier quotes', 'future')).toBe(
      'المرحلة 2 من 4: عروض الموردين · Step 2 of 4: Supplier quotes'
    )
  })
})
