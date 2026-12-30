import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { VehiclesList } from '@/screens/workshop/VehiclesList'
import { setViewportWidth } from '@/test-setup'
import { forEachLanguage, headingText, OWNER } from './_helpers/renderScreen'

/** Vehicle register at 390px: search above the list, one card per vehicle, no
 *  table, and the register's empty state when nothing matches. */
describe('VehiclesList on a phone', () => {
  it('puts search first and lists vehicles as cards, in both languages', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      VehiclesList,
      async ({ t, label }) => {
        expect((await screen.findAllByText(t('Plate'))).length, label).toBeGreaterThan(0)
        expect(headingText(), label).toBe(t('Vehicles'))
        expect(screen.queryByRole('table'), label).toBeNull()
        expect(screen.getByRole('searchbox'), label).toBeInTheDocument()
        expect(screen.getByRole('button', { name: new RegExp(t('Add New Vehicle')) }), label).toBeInTheDocument()
        expect(screen.getByText(t('Total Vehicles')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })

  it('keeps the empty state when the search matches nothing', async () => {
    setViewportWidth(390)
    await forEachLanguage(
      VehiclesList,
      async ({ t, label }) => {
        const search = await screen.findByRole('searchbox')
        fireEvent.change(search, { target: { value: 'no-such-vehicle-zzz' } })
        expect(await screen.findByText(t('No vehicles match the search')), label).toBeInTheDocument()
      },
      { role: OWNER },
    )
  })
})
