import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Appointments } from '@/screens/registry/Appointments'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from './helpers/render'

/** Appointments.Mobile.dc.html is a card list, not the nine-column table
 *  squeezed into a phone. DataTable owns the breakpoint; this screen-level
 *  regression proves the appointments actually supply their card content. */
describe('Appointments — designed 390px layout', () => {
  it('renders every appointment as a readable card instead of a table', async () => {
    setViewportWidth(390)
    renderWithProviders(<Appointments />, { route: '/appointments', role: 'owner' })

    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    for (const customer of [
      'Layla Al-Sulaiman',
      'Fatima Al-Zahrani',
      'Fahad Al-Qahtani',
      'Nasser Al-Dosari',
      'Huda Al-Mansour',
    ]) {
      expect(screen.getByText(customer)).toBeInTheDocument()
    }
    expect(screen.getAllByText('Service')).toHaveLength(7)
    expect(screen.getAllByText('Bay')).toHaveLength(7)
    expect(screen.getByRole('button', { name: /New Appointment/ })).toBeInTheDocument()
  })
})
