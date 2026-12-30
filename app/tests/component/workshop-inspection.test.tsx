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
 *  is honestly read-only rather than accepting a click it cannot save. */
describe('WorkshopInspection (fixture build)', () => {
  it('renders the real seeded job, not a fabricated one', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    expect(await screen.findByRole('heading', { name: /Multi-point inspection/ })).toBeInTheDocument()
    expect((await screen.findAllByText(/A3F8B2C1/)).length).toBeGreaterThan(0)
    expect(screen.getByText(/Toyota Camry 2022/)).toBeInTheDocument()
  })

  it('lists every checklist item across all six systems', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await screen.findByRole('heading', { name: /Multi-point inspection/ })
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
    expect(screen.getByText('Brake Pads')).toBeInTheDocument()
    /* 21 points, not 22: the checklist asked about the coolant twice — once
     *  under Engine & Transmission and once under Fluids & Filters — and the
     *  duplicate line is gone, so the same point is asked and counted once. */
    expect(screen.getByText('0/21 checks recorded')).toBeInTheDocument()
  })

  it('is honestly read-only without a live API, not a click that silently does nothing', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await screen.findByRole('heading', { name: /Multi-point inspection/ })
    /* No card was opened from the floor board, so the stage notice says the
     * first card is shown for reference — that, rather than the role/API
     * sentence, is what explains why nothing here can be saved. */
    expect(await screen.findByText('No job card chosen')).toBeInTheDocument()
    expect(screen.getByText(/shows the first job card for reference/)).toBeInTheDocument()
    const [firstPass] = screen.getAllByRole('radio', { name: 'OK' })
    expect(firstPass).toBeDisabled()
  })
})
