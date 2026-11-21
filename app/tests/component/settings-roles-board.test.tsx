import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders, arabic } from '../helpers/render'
import { ROLES } from '@/data/rbac'

/** `SettingsRoles{,.Mobile}.dc.html` → the existing `RolesPermissions` screen.
 *
 *  The workshop board redraws this page with a right-hand rail of roles instead
 *  of the chip row the screen used to carry, and with three regions this
 *  product has no data for — editable matrix cells over a dirty buffer with
 *  «حفظ التغييرات», a per-role discount ceiling, and «+ دور جديد». The
 *  omissions are reasoned in the screen's own docblock; these cases pin them,
 *  so a later contributor who adds one has to decide deliberately rather than
 *  by accident. */

describe('RolesPermissions — the workshop board’s composition', () => {
  it('draws every role in the rail as a radio, with the advisor selected first', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner' })

    const rail = screen.getByRole('radiogroup', { name: 'Role' })
    const radios = within(rail).getAllByRole('radio')
    // The board draws seven rows; this product compiles fifteen roles, and the
    // rail is the real set rather than the board's sample of it.
    expect(radios).toHaveLength(ROLES.length)
    expect(radios).toHaveLength(15)

    const advisor = within(rail).getByRole('radio', { checked: true })
    expect(advisor).toHaveTextContent('Service Advisor')
    // Each row carries the role's other language under its own, which is what
    // the board draws and what makes the rail readable in either session.
    expect(advisor).toHaveTextContent('مستشار الخدمة')
  })

  it('moves the matrix to the role the rail selects', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner' })

    const rail = screen.getByRole('radiogroup', { name: 'Role' })
    await userEvent.setup().click(within(rail).getByRole('radio', { name: /Accountant/ }))

    expect(within(rail).getByRole('radio', { checked: true })).toHaveTextContent('Accountant')
    // The matrix's own subhead and the stats row read the selected role, so the
    // page's whole answer moves with the rail and not just its highlight.
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === 'P' && /^Accountant · \d+ of \d+ modules$/.test(el.textContent ?? ''),
      ),
    ).toBeInTheDocument()
    // The accountant's ceiling, from the compiled role table.
    expect(screen.getByText('25,000 SAR')).toBeInTheDocument()
  })

  it('reads the matrix instead of offering cells to toggle and a save', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner' })

    const matrix = screen.getByRole('table')
    // Grants are compiled from the contract and re-checked server-side on every
    // request; an editable cell here would change nothing.
    expect(within(matrix).queryAllByRole('button')).toHaveLength(0)
    expect(matrix.querySelectorAll('[aria-pressed]')).toHaveLength(0)
  })

  it('states no discount ceiling and offers no new role, because neither has an enforcement point', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner' })

    // The board's percentage radio row. Nothing in the contract, the server or
    // the app records a per-role discount authority, so the page says nothing
    // about discounts rather than saving a ceiling no write path consults.
    expect(screen.queryByText(/discount/i)).not.toBeInTheDocument()
    // The approval ceiling that *is* real is a SAR amount, read not written.
    expect(screen.getByText('Approval limit')).toBeInTheDocument()
    // The role set is compiled too, so a role created here would be one no
    // server check knows about.
    expect(screen.queryByRole('button', { name: /new role/i })).not.toBeInTheDocument()
  })

  it('leads with the Arabic name in an Arabic session', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner', language: 'ar' })

    const rail = screen.getByRole('radiogroup', { name: arabic('Role') })
    const advisor = within(rail).getByRole('radio', { checked: true })
    // Both names are present in either session; the current language leads.
    const lines = advisor.textContent ?? ''
    expect(lines.indexOf('مستشار الخدمة')).toBeLessThan(lines.indexOf('Service Advisor'))
  })

  it('places the page under Settings in the trail the board draws', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner' })

    const trail = screen
      .getAllByRole('navigation')
      .find((nav) => nav.querySelector('[aria-current="page"]'))
    expect(trail).toBeDefined()
    expect(within(trail!).getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/settings',
    )
    expect(trail!.querySelector('[aria-current="page"]')).toHaveTextContent('Roles & Permissions')
  })
})
