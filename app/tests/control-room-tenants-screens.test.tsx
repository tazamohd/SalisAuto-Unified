/** The Control Room's tenants group on screen: CRTenants, CRTenant, CRBilling
 *  and CRPartners over the demo client (no `VITE_API_URL` in the test build).
 *
 *  The demo store is one module-wide instance, as in the app, so every test
 *  that acts also takes its Undo — which is itself the behaviour under test:
 *  the line returns to its action in place.
 */
import { describe, expect, it } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { renderWithProviders } from './helpers/render'
import { CRTenants } from '@/screens/control-room/CRTenants'
import { CRTenant } from '@/screens/control-room/CRTenant'
import { CRBilling } from '@/screens/control-room/CRBilling'
import { CRPartners } from '@/screens/control-room/CRPartners'
import { controlRoomApi } from '@/data/repository/apis-control-room'

const tenantRoute = (id: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/control-room/tenants/:id" element={<CRTenant />} />
    </Routes>,
    { route: `/control-room/tenants/${id}` },
  )

const undoFromToast = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
}

describe('Control Room tenants group screens', () => {
  it('runs on the demo client in the test build', () => {
    expect(controlRoomApi.mode).toBe('demo')
  })

  it('lists the tenants, links each to its profile, and filters to trials', async () => {
    renderWithProviders(<CRTenants />, { route: '/control-room/tenants' })
    const wisam = await screen.findByRole('link', { name: 'Al-Wisam Cars Workshop' })
    expect(wisam.getAttribute('href')).toBe('/control-room/tenants/t-alwisam')

    fireEvent.click(screen.getByRole('button', { name: /^Trial/ }))
    expect(await screen.findByRole('link', { name: 'Al-Rayyan Workshop' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Al-Wisam Cars Workshop' })).toBeNull()
  })

  it('narrows to the top-bar search', async () => {
    renderWithProviders(<CRTenants />, { route: '/control-room/tenants?q=wisam' })
    expect(await screen.findByRole('link', { name: 'Al-Wisam Cars Workshop' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Al-Najm Workshop' })).toBeNull()
    expect(screen.getByText(/Results for «wisam»/)).toBeTruthy()
  })

  it('gives an at-risk tenant to customer success in place, and Undo brings the action back', async () => {
    renderWithProviders(<CRTenants />, { route: '/control-room/tenants' })
    await screen.findByRole('link', { name: 'Al-Sahm Workshop' })
    const before = screen.getAllByRole('button', { name: 'Assign to customer success' }).length
    fireEvent.click(screen.getAllByRole('button', { name: 'Assign to customer success' })[0])
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Assign to customer success' })).toHaveLength(before - 1))
    expect(screen.getAllByText('Assigned to Omar').length).toBeGreaterThan(0)
    await undoFromToast()
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Assign to customer success' })).toHaveLength(before))
  })

  it('opens a tenant on its tabs and approves the extra branch with Undo', async () => {
    tenantRoute('t-alwisam')
    expect(await screen.findByRole('heading', { level: 1, name: 'Al-Wisam Cars Workshop' })).toBeTruthy()
    expect(screen.getByText('1010998877')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: 'Subscription' }))
    const line = (await screen.findByText('Extra branch · Al-Narjis')).closest('div.border-t') as HTMLElement
    fireEvent.click(within(line).getByRole('button', { name: 'Approve' }))
    await waitFor(() => expect(within(line).getByRole('status').textContent).toContain('Signed off'))
    await undoFromToast()
    await waitFor(() => expect(within(line).getByRole('button', { name: 'Approve' })).toBeTruthy())
  })

  it('asks for a reason before pausing a tenant', async () => {
    tenantRoute('t-alwisam')
    fireEvent.click(await screen.findByRole('switch', { name: 'Pause the account' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pause the account' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Pause the account' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Write why the account is paused.')
  })

  it('says plainly when a tenant does not exist', async () => {
    tenantRoute('t-nope')
    expect(await screen.findByText('This tenant was not found')).toBeTruthy()
  })

  it('filters billing to what is overdue and sends a payment link with Undo', async () => {
    renderWithProviders(<CRBilling />, { route: '/control-room/billing' })
    await screen.findByText(/INV-SA-26-0410/)
    fireEvent.click(screen.getByRole('button', { name: /^Overdue/ }))
    await waitFor(() => expect(screen.queryByText(/INV-SA-26-0410/)).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Payment link' }))
    expect(await screen.findByText('Payment link sent')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Payment link' })).toBeNull()
    await undoFromToast()
    expect(await screen.findByRole('button', { name: 'Payment link' })).toBeTruthy()
  })

  it('shows the plans tab with the add-ons line', async () => {
    renderWithProviders(<CRBilling />, { route: '/control-room/billing' })
    fireEvent.click(await screen.findByRole('tab', { name: 'Plans' }))
    expect(await screen.findByText('Add-ons')).toBeTruthy()
    expect(screen.getByText(/Per branch/)).toBeTruthy()
  })

  it('creates a partner from the drawer after checking the draft, and Undo removes it', async () => {
    renderWithProviders(<CRPartners />, { route: '/control-room/partners' })
    await screen.findByText('Al-Masar Solutions Est.')
    fireEvent.click(screen.getByRole('button', { name: 'New partner' }))
    const dialog = await screen.findByRole('dialog', { name: 'New partner' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create and invite' }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe('Write the partner’s name.')

    const [name, , region] = within(dialog).getAllByRole('textbox')
    fireEvent.change(name, { target: { value: 'Al-Riyada Est.' } })
    fireEvent.change(region, { target: { value: 'Qassim' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create and invite' }))
    expect(await screen.findByText('Al-Riyada Est.')).toBeTruthy()
    await undoFromToast()
    await waitFor(() => expect(screen.queryByText('Al-Riyada Est.')).toBeNull())
  })
})
