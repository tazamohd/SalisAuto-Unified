import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkshopInspection } from '@/screens/workshop/WorkshopInspection'
import { renderWithProviders } from '../helpers/render'

/** Every heading and checklist item now carries both languages — the session's
 *  leading, the other beneath or beside it — so these match the English within
 *  the pair rather than the whole of a heading's text. What each assertion is
 *  about is unchanged: the real job, all six systems, every item. */

/** Digital Vehicle Health Check (Sprint 2, P0).
 *
 *  `WorkshopInspection.tsx` used to hold every verdict in local React state
 *  only — nothing persisted, and reloading the tab lost the whole checklist.
 *  This runs against the real fixture repository (`isLive` is false, same as
 *  `workshop-declined-jobs.test.tsx`): the proof here is that the screen reads
 *  the real seeded job rather than an invented one, offers every checklist
 *  item on all six systems, and — because there is no live API in this build —
 *  is honestly read-only rather than accepting a click it cannot save.
 *
 *  The names moved with the design port, and the intent did not. The heading is
 *  the board's own title; the row control is the board's three readings, so the
 *  first of them is named for the first button rather than for a pass/fail
 *  pair; and the recorded count now sits in the board's result panel, where it
 *  is assembled from several spans — so it is read off that panel's text
 *  instead of matched as one string. */
describe('WorkshopInspection (fixture build)', () => {
  it('renders the real seeded job, not a fabricated one', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    expect(await screen.findByRole('heading', { name: /Vehicle Inspection/ })).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Multi-point inspection' })
    ).toBeInTheDocument()
    expect(await screen.findByText(/A3F8B2C1/)).toBeInTheDocument()
    expect(screen.getByText(/Toyota Camry 2022/)).toBeInTheDocument()
  })

  it('lists every checklist item across all six systems', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await screen.findByRole('heading', { name: /Vehicle Inspection/ })
    for (const system of [
      'Engine & Transmission',
      'Brakes & Suspension',
      'Tires & Wheels',
      'Electrical & Lighting',
      'Fluids & Filters',
      'Body & Interior',
    ]) {
      expect(screen.getByText(new RegExp(system))).toBeInTheDocument()
    }
    expect(screen.getByText('Engine & Transmission')).toBeInTheDocument()
    expect(screen.getByText('Brakes & Suspension')).toBeInTheDocument()
    expect(screen.getByText('Tires & Wheels')).toBeInTheDocument()
    expect(screen.getByText('Electrical & Lighting')).toBeInTheDocument()
    expect(screen.getByText('Fluids & Filters')).toBeInTheDocument()
    expect(screen.getByText('Body & Interior')).toBeInTheDocument()
    expect(screen.getByText('Brake Pads')).toBeInTheDocument()

    // Nothing is recorded in this build, over the twenty-two points the six
    // systems carry between them.
    const recorded = screen.getByText(/checks recorded/)
    expect(recorded.textContent?.replace(/\s+/g, ' ')).toContain('0/22')
  })

  it('is honestly read-only without a live API, not a click that silently does nothing', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician', route: '/x?id=A3F8B2C1' })
    await screen.findByRole('heading', { name: /Vehicle Inspection/ })
    await screen.findByRole('heading', { name: 'Multi-point inspection' })
    expect(
      await screen.findByText(/your role does not hold edit on job cards, or no API is configured/)
    ).toBeInTheDocument()
    const [firstVerdict] = screen.getAllByRole('radio', { name: 'OK' })
    expect(firstVerdict).toBeDisabled()
  })
})
