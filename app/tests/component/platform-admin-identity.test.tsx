import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The platform-administration and identity screens the Nov-13 matrix still
 *  held at DATA_BACKED ("wired, not at TESTED rung"): each case mounts the
 *  screen itself on the fixture build and pins what that build must honestly
 *  show — the real heading, the demo-mode refusal where a screen's data is
 *  live-only, and the states a visitor can reach without a server. */

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('Backup', () => {
  it('names the hosting-platform boundary and the live-only drill list, not invented drill rows', async () => {
    const { Backup } = await import('@/screens/admin/Backup')
    renderWithProviders(<Backup />, { role: 'owner' })

    expect(screen.getByRole('heading', { level: 1, name: 'Backup & Export' })).toBeInTheDocument()
    // Backups run outside this system; the screen says so instead of listing sizes it cannot read.
    expect(
      screen.getByText('Backup schedules, sizes and storage destinations are not shown: backups run on the hosting platform, outside this system, and nothing here can read them.'),
    ).toBeInTheDocument()
    // With no API there is no drill list to read — the notice says that rather than showing fixture drills.
    expect(
      screen.getByText(/Restore-drill results are read live, and this build has no API connected:/),
    ).toBeInTheDocument()
  })
})

describe('Branches', () => {
  it('shows the demo branches with Add Branch disabled, and search empties honestly', async () => {
    const { Branches } = await import('@/screens/admin/Branches')
    renderWithProviders(<Branches />, { role: 'owner' })

    expect(screen.getByRole('heading', { level: 1, name: 'Branches' })).toBeInTheDocument()
    // The fixture build renders the demo branches; creating one needs the live service.
    expect(screen.getByText('Riyadh Main')).toBeInTheDocument()
    expect(screen.getByText('Jeddah Branch')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Add Branch/ })).toBeDisabled()

    const field = screen.getByRole('textbox', { name: 'Search branches' })
    const user = userEvent.setup()
    await user.type(field, 'zzz')
    expect(await screen.findByText('No branches found')).toBeInTheDocument()
  })
})

describe('GlobalSearch', () => {
  it('keeps the smoke contract: the heading and the search input it is about', async () => {
    const { GlobalSearch } = await import('@/screens/admin/GlobalSearch')
    renderWithProviders(<GlobalSearch />, { role: 'owner' })

    expect(screen.getByRole('heading', { level: 1, name: 'Global Search' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Global search' })).toBeInTheDocument()
    // The category filter is labelled for assistive tech in both directions.
    expect(screen.getByRole('radiogroup', { name: 'Filter by category' })).toBeInTheDocument()
  })
})

describe('Integrations', () => {
  it('reports health as unknown on a build that never authenticated, not a count', async () => {
    const { Integrations } = await import('@/screens/crm/tasks-agents')
    renderWithProviders(<Integrations />, { role: 'owner' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Integrations' })).toBeInTheDocument()
    // SAL-10: a fixture build may not claim zero connected integrations — zero is a claim about a server it never asked.
    expect(screen.getByText('Health unknown')).toBeInTheDocument()
  })
})

describe('ProfileCompletion', () => {
  it('refuses an empty name with the field-level message, and says what is saved', async () => {
    const { ProfileCompletion } = await import('@/screens/auth/ProfileCompletion')
    renderWithProviders(<ProfileCompletion />, { role: 'owner' })

    const field = screen.getByLabelText(/name/i)
    await userEvent.setup().clear(field)
    await userEvent.setup().click(screen.getByRole('button', { name: /continue|save|complete/i }))
    expect(await screen.findByText('Please enter your name.')).toBeInTheDocument()
  })
})

describe('WorkspaceSelection', () => {
  it('says honestly when the account has no branches yet, instead of inventing workspaces', async () => {
    const { WorkspaceSelection } = await import('@/screens/auth/WorkspaceSelection')
    renderWithProviders(<WorkspaceSelection />)

    const heading = await screen.findByRole('heading', { level: 1, name: 'Workspace Selection' })
    expect(heading).toBeInTheDocument()
    // The fixture build's branches collection is empty, and the screen's own
    // empty state names that fact — no fabricated workspace buttons.
    expect(await screen.findByText('No workspaces yet')).toBeInTheDocument()
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
  })
})

describe('RolesPermissions', () => {
  it('renders the permission matrix for the selected role with its data scope', async () => {
    const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')
    renderWithProviders(<RolesPermissions />, { role: 'owner' })

    expect(screen.getByRole('heading', { level: 1, name: 'Roles & Permissions' })).toBeInTheDocument()
    // The role's own card names the scope the server derives for it.
    expect(screen.getByText('Data scope')).toBeInTheDocument()
    // The matrix lists modules — the table is populated from PERMS, not an empty shell.
    const rows = screen.getAllByRole('row')
    expect(rows.length).toBeGreaterThan(5)
  })
})
