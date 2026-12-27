// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { canScreen } from '@/data/rbac'
import { SCREENS } from '@/data/generated/screens'
import { RequireAccess } from '@/routes/RequireAccess'
import { renderWithProviders } from '../helpers/render'

/** RT5: wherever the operational shell would be drawn, a technician gets the
 *  portal chrome instead, and every screen they could open before still opens. */
const TECHNICIAN_SCREENS = [
  'Dashboard', 'Appointments', 'AppointmentCalendar', 'WorkshopCheckIn', 'WorkshopInspection',
  'WorkshopEstimate', 'JobCardDetail', 'WorkshopQC', 'WorkshopDelivery', 'JobCards', 'Quotes',
  'Service-Templates', 'TechnicianSchedule', 'Floor-Board', 'DeclinedJobs', 'Customers', 'Vehicles',
  'FleetManagement', 'FleetContract', 'Inventory', 'Technicians', 'TechnicianKB',
]

function open(name: string, role: 'technician' | 'manager') {
  return renderWithProviders(
    <Routes>
      <Route path="*" element={<RequireAccess screen={name}><p>screen body</p></RequireAccess>} />
    </Routes>,
    { route: '/x', role },
  )
}

describe('the technician on an operational screen', () => {
  for (const name of TECHNICIAN_SCREENS) {
    it(`${name} opens in the portal chrome`, async () => {
      expect(canScreen(name, 'technician')).toBe(true)
      open(name, 'technician')
      expect(await screen.findByText('screen body')).toBeInTheDocument()
      expect(screen.getAllByRole('navigation', { name: 'Technician Portal' }).length).toBeGreaterThan(0)
    })
  }

  it('leaves another role in the operational shell', async () => {
    open('JobCards', 'manager')
    expect(await screen.findByText('screen body')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Technician Portal' })).toBeNull()
  })

  it('still resolves every technician portal address', () => {
    const portal = SCREENS.filter((s) => s.route?.startsWith('/technician'))
    expect(portal.length).toBeGreaterThanOrEqual(5)
    for (const meta of portal) expect(canScreen(meta.name, 'technician'), meta.route).toBe(true)
  })
})
