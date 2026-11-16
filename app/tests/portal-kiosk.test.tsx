import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { KioskCheckIn } from '@/screens/portals/KioskCheckIn'
import { renderWithProviders } from './helpers/render'

/** The fixture kiosk is explicitly read-only (D1): identification can be typed,
 *  but neither lookup nor a successful, unsaved ticket is offered. */
describe('KioskCheckIn', () => {
  it('keeps fixture check-in read-only instead of issuing an unsaved ticket', async () => {
    const user = userEvent.setup()
    renderWithProviders(<KioskCheckIn />, { route: '/kiosk-check-in', role: 'owner' })

    expect(screen.getByRole('heading', { name: 'Self Check-In' })).toBeInTheDocument()
    expect(screen.getByText(/This build reads demo data/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Find My Vehicle/ })).toBeDisabled()

    await user.type(screen.getByLabelText('Phone Number'), '0501234567')
    const phone = screen.getByLabelText('Phone Number')
    expect(phone).toHaveValue('0501234567')
    expect(phone).toHaveAttribute('type', 'tel')
    expect(screen.getByLabelText('License Plate')).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: /Find My Vehicle/ })).toBeDisabled()
    expect(screen.queryByText('Check-In Complete')).toBeNull()
  })
})
