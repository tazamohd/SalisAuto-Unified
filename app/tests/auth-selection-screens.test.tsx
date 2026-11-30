import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { RoleSelection } from '@/screens/auth/RoleSelection'
import { OrganizationSelection } from '@/screens/auth/OrganizationSelection'
import { ROLES, destinationFor, roleMeta } from '@/data/rbac'
import { arabic, renderWithProviders } from './helpers/render'

/** The two screens that used to be pickers.
 *
 *  `RoleSelection` shows the role the session carries and says who sets it —
 *  roles are assigned by an administrator, never chosen at sign-up, so there
 *  is nothing here a reader could pick and nothing a picker could honestly
 *  submit. `OrganizationSelection` has no organization directory to pick from
 *  in this deployment at all, so it says that and offers no Continue.
 *
 *  Both are proved as they are: the role shown comes from the session's own
 *  authorization model, and the destination after Continue is the same answer
 *  sign-in gives (`destinationFor`). Neither screen invents a list to fill. */

/** Where the reader landed, by path. */
function Landing() {
  const location = useLocation()
  return <h1>Landed at {location.pathname}</h1>
}

function mountRole(role: 'owner' | 'technician' | 'customer') {
  return renderWithProviders(
    <Routes>
      <Route path="/role-selection" element={<RoleSelection />} />
      <Route path="*" element={<Landing />} />
    </Routes>,
    { route: '/role-selection', role }
  )
}

describe('RoleSelection — the role the session holds', () => {
  it('shows the role the session carries and what it is for', () => {
    mountRole('technician')
    expect(screen.getByRole('heading', { level: 1, name: 'Your Role' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(roleMeta('technician').label)
    expect(screen.getByText('Execute jobs & update status')).toBeInTheDocument()
  })

  it('offers no role to choose, because a role is never chosen', () => {
    const { container } = mountRole('technician')
    /* No picker of any kind: no radio, no option, no list of roles. */
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('option')).toBeNull()
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(container.querySelectorAll('input, select')).toHaveLength(0)
    /* The only control the screen itself offers is the way out. */
    const main = container.querySelector('#main-content') as HTMLElement
    expect(within(main).getAllByRole('button')).toHaveLength(1)
    expect(within(main).getByRole('button', { name: 'Continue' })).toBeInTheDocument()
    /* And no other role is put in front of the reader as a choice. */
    const others = ROLES.filter((r) => r.id !== 'technician').map((r) => r.label)
    for (const label of others) {
      expect(document.body.textContent, label).not.toContain(label)
    }
  })

  it('says who sets the role', () => {
    mountRole('technician')
    expect(
      screen.getByText(
        'The person who registered the organization is its owner. Every other staff role is set by an administrator when the account is created, and can be changed in Users & Teams.'
      )
    ).toBeInTheDocument()
    expect(
      screen.getByText('A car owner who registers at a garage is a customer, and only a customer.')
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Access is decided by the role alone: only role-based access is active in this release.'
      )
    ).toBeInTheDocument()
  })

  it('continues to the destination the role belongs to', async () => {
    const user = userEvent.setup()
    mountRole('technician')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText(`Landed at ${destinationFor('technician')}`)).toBeInTheDocument()
    expect(destinationFor('technician')).toBe('/technician-portal')
  })

  it('continues to the dashboard for an owner', async () => {
    const user = userEvent.setup()
    mountRole('owner')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText(`Landed at ${destinationFor('owner')}`)).toBeInTheDocument()
    expect(destinationFor('owner')).toBe('/dashboard')
  })

  it('says the same in Arabic', () => {
    renderWithProviders(<RoleSelection />, {
      route: '/role-selection',
      role: 'technician',
      language: 'ar',
    })
    expect(screen.getByRole('heading', { level: 1, name: arabic('Your Role') })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(roleMeta('technician').ar)
    expect(
      screen.getByText(
        arabic(
          'The person who registered the organization is its owner. Every other staff role is set by an administrator when the account is created, and can be changed in Users & Teams.'
        )
      )
    ).toBeInTheDocument()
  })
})

describe('OrganizationSelection — no organization directory to pick from', () => {
  it('says so instead of showing an invented list', () => {
    const { container } = renderWithProviders(<OrganizationSelection />, {
      route: '/organization-selection',
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Organization Selection' })).toBeInTheDocument()
    expect(screen.getByTestId('state-empty')).toHaveTextContent(
      'Organization selection has no data source yet'
    )
    expect(screen.getByTestId('state-empty')).toHaveTextContent(
      'This deployment has no organization directory to select from. Nothing is shown here rather than invented organizations.'
    )
    /* No organization to choose: no picker, no invented rows. */
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByRole('option')).toBeNull()
    expect(container.querySelectorAll('input, select')).toHaveLength(0)
    expect(container.querySelectorAll('li')).toHaveLength(0)
  })

  it('keeps Continue disabled, because there is nothing to continue with', () => {
    renderWithProviders(<OrganizationSelection />, { route: '/organization-selection' })
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('says the same in Arabic', () => {
    renderWithProviders(<OrganizationSelection />, {
      route: '/organization-selection',
      language: 'ar',
    })
    expect(
      screen.getByRole('heading', { level: 1, name: arabic('Organization Selection') })
    ).toBeInTheDocument()
    expect(screen.getByTestId('state-empty')).toHaveTextContent(
      arabic('Organization selection has no data source yet')
    )
    expect(screen.getByRole('button', { name: arabic('Continue') })).toBeDisabled()
  })
})
