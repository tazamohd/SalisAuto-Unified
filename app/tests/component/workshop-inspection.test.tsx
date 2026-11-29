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
    expect(await screen.findByRole('heading', { name: /Vehicle Inspection/ })).toBeInTheDocument()
    expect((await screen.findAllByText(/A3F8B2C1/)).length).toBeGreaterThan(0)
    /* More than once since audit H9: the header's job line, and the same card
     * listed again in the no-card picker the bare screen now shows. */
    expect(screen.getAllByText(/Toyota Camry 2022/).length).toBeGreaterThan(0)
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
    expect(screen.getByText('Brake Pads')).toBeInTheDocument()
    /* 21, not 22: the template asked about coolant twice — under Engine &
     * Transmission and again under Fluids & Filters (live audit, M8). One
     * coolant check remains, under Engine & Transmission. */
    expect(screen.getByText('0/21 checks recorded')).toBeInTheDocument()
    expect(screen.getAllByText('Coolant')).toHaveLength(1)
  })

  it('is honestly read-only without a live API, not a click that silently does nothing', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await screen.findByRole('heading', { name: /Vehicle Inspection/ })
    /* No card was opened from the floor board, so the stage notice says the
     * first card is shown for reference — that, rather than the role/API
     * sentence, is what explains why nothing here can be saved. */
    expect(await screen.findByText('No job card chosen')).toBeInTheDocument()
    expect(screen.getByText(/shows the first job card for reference/)).toBeInTheDocument()
    const [firstPass] = screen.getAllByRole('radio', { name: /^Pass — / })
    expect(firstPass).toBeDisabled()
  })

  /* Live-audit L3: the checklist is 63 near-identical buttons; a screen
   * reader walking them hears only "Pass"/"Fail"/"N/A" unless each carries
   * its item. The radiogroup names the item too, but a group label is not
   * announced per button. */
  it('names every verdict button after its checklist item, not just the verdict', async () => {
    renderWithProviders(<WorkshopInspection />, { role: 'technician' })
    await screen.findByRole('heading', { name: /Vehicle Inspection/ })

    expect(screen.getByRole('radio', { name: 'Pass — Oil Level' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Fail — Brake Pads' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'N/A — Windshield' })).toBeInTheDocument()
    /* No verdict button anywhere is left with the bare verdict as its name. */
    for (const bare of ['Pass', 'Fail', 'N/A']) {
      expect(screen.queryByRole('radio', { name: bare })).not.toBeInTheDocument()
    }
  })
})
