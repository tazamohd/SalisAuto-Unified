import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The access-policy panel on Roles & Permissions.
 *
 *  What is worth pinning here is not the layout but the honesty: that the
 *  panel shows the *server's* policy rather than the shipped defaults, that a
 *  click actually calls `PATCH /admin/access-policy`, that a refusal is
 *  reported in the server's own words rather than swallowed, and that on a
 *  build with no API it says so instead of offering switches that save
 *  nothing.
 *
 *  Since 2026-11-07 only role-based access is active: the server names the
 *  models a tenant may choose, and the panel renders the rest disabled and
 *  hides the grant editor while no active model would honour a grant.
 */

const live = vi.hoisted(() => ({
  isLive: true,
  getAccessPolicy: vi.fn(),
  setAccessPolicy: vi.fn(),
  listUserAccessGrants: vi.fn(),
  listStaff: vi.fn(),
  putUserAccessGrant: vi.fn(),
  deleteUserAccessGrant: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
  }
})

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/admin/api')>()
  return {
    ...mod,
    getAccessPolicy: (...args: unknown[]) => live.getAccessPolicy(...args),
    setAccessPolicy: (...args: unknown[]) => live.setAccessPolicy(...args),
    listUserAccessGrants: (...args: unknown[]) => live.listUserAccessGrants(...args),
    listStaff: (...args: unknown[]) => live.listStaff(...args),
    putUserAccessGrant: (...args: unknown[]) => live.putUserAccessGrant(...args),
    deleteUserAccessGrant: (...args: unknown[]) => live.deleteUserAccessGrant(...args),
  }
})

const { AccessPolicyPanel } = await import('@/screens/admin/AccessPolicyPanel')

const STAFF = [
  { id: '01JUSER1', name: 'Noura Al-Qahtani', role: 'advisor', email: 'n@x.sa', baseRole: 'advisor', orgId: 'o', branchId: 'b', status: 'active' },
]

beforeEach(() => {
  live.isLive = true
  live.getAccessPolicy.mockResolvedValue({
    policy: { accessModel: 'role', branchConfinement: 'staff' },
    configured: true,
    activeAccessModels: ['role'],
  })
  live.listUserAccessGrants.mockResolvedValue([])
  live.listStaff.mockResolvedValue(STAFF)
  live.setAccessPolicy.mockReset()
  live.putUserAccessGrant.mockReset()
  live.deleteUserAccessGrant.mockReset()
})

describe('AccessPolicyPanel', () => {
  it('shows the policy the server reports, not the shipped defaults', async () => {
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    // `staff` is what the server said; `off` is the default it would have
    // been tempting to render while loading.
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /Staff only/ })).toHaveAttribute('aria-checked', 'true'),
    )
    expect(screen.getByRole('radio', { name: /^Role only/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /Assigned only/ })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText('Set by this organization')).toBeInTheDocument()
  })

  it('says when a tenant has never chosen', async () => {
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'role', branchConfinement: 'off' },
      configured: false,
      activeAccessModels: ['role'],
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(await screen.findByText('Running the shipped defaults')).toBeInTheDocument()
  })

  it('renders the models the server does not offer as disabled, and says so', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    const assigned = await screen.findByRole('radio', { name: /Assigned only/ })
    const perUser = screen.getByRole('radio', { name: /Role, edited per user/ })
    expect(assigned).toBeDisabled()
    expect(perUser).toBeDisabled()
    expect(screen.getAllByText('Not active')).toHaveLength(2)
    expect(
      screen.getAllByText('Not available in this release. Only role-based access is active.'),
    ).toHaveLength(2)
    // The active model is still a live control.
    expect(screen.getByRole('radio', { name: /^Role only/ })).toBeEnabled()

    await user.click(assigned)
    expect(live.setAccessPolicy).not.toHaveBeenCalled()
  })

  it('changing the confinement calls the API with just that field', async () => {
    const user = userEvent.setup()
    live.setAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'role', branchConfinement: 'all' },
      configured: true,
      activeAccessModels: ['role'],
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    await user.click(await screen.findByRole('radio', { name: /^Everyone/ }))

    await waitFor(() => expect(live.setAccessPolicy).toHaveBeenCalledWith({ branchConfinement: 'all' }))
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Everyone/ })).toHaveAttribute('aria-checked', 'true'),
    )
  })

  it('hides the grant editor while no active model reads grants', async () => {
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(
      await screen.findByText(
        'New grants cannot be added while only role-based access is active. Existing grants stay listed and can be withdrawn.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save grant' })).toBeNull()
    expect(screen.queryByLabelText('Person')).toBeNull()
    expect(
      screen.getByText('Stored only. Grants are not read while only role-based access is active.'),
    ).toBeInTheDocument()
  })

  it('reports a refusal in the server’s own words', async () => {
    const user = userEvent.setup()
    const { RepositoryError } = await import('@/data/repository')
    live.setAccessPolicy.mockRejectedValue(
      new RepositoryError('forbidden', 'The manager role may not edit admin.', { status: 403 }),
    )
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    await user.click(await screen.findByRole('radio', { name: /The owner is held to their branch too/ }))
    expect(await screen.findByText('The manager role may not edit admin.')).toBeInTheDocument()
  })

  it('lists a grant and withdraws it', async () => {
    const user = userEvent.setup()
    live.listUserAccessGrants.mockResolvedValueOnce([
      {
        id: 'g1',
        userId: '01JUSER1',
        module: 'customers',
        actions: '',
        reason: 'under investigation',
        updatedAt: '2026-10-16T00:00:00Z',
        userName: 'Noura Al-Qahtani',
        userRole: 'advisor',
      },
    ])
    live.deleteUserAccessGrant.mockResolvedValue(undefined)
    live.listUserAccessGrants.mockResolvedValue([])

    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(await screen.findByText('Noura Al-Qahtani')).toBeInTheDocument()
    // An empty grant is a denial, and the row says so rather than showing a
    // blank where the actions go.
    expect(screen.getByText('denied')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Withdraw customers/ }))
    await waitFor(() => expect(live.deleteUserAccessGrant).toHaveBeenCalledWith('g1'))
  })

  it('saves a grant with the letters that were picked, once a grant-bearing model is active', async () => {
    /* The editor exists for the day `role_user` or `assigned` is switched on
     * in the contract; the panel follows what the server names, so this is
     * the one place the test pretends it already has. */
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'role_user', branchConfinement: 'off' },
      configured: true,
      activeAccessModels: ['role', 'role_user'],
    })
    const user = userEvent.setup()
    live.putUserAccessGrant.mockResolvedValue({ id: 'g2' })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })

    await user.selectOptions(await screen.findByLabelText('Person'), '01JUSER1')
    await user.selectOptions(screen.getByLabelText('Module'), 'customers')
    await user.click(screen.getByRole('button', { name: 'View' }))
    await user.click(screen.getByRole('button', { name: 'Save grant' }))

    await waitFor(() =>
      expect(live.putUserAccessGrant).toHaveBeenCalledWith(
        expect.objectContaining({ userId: '01JUSER1', module: 'customers', actions: 'v' }),
      ),
    )
  })

  it('does not offer a module the organization may not override', async () => {
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'role_user', branchConfinement: 'off' },
      configured: true,
      activeAccessModels: ['role', 'role_user'],
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    const options = within(await screen.findByLabelText('Module'))
    expect(options.getByRole('option', { name: 'signonbehalf' })).toBeInTheDocument()
    expect(options.queryByRole('option', { name: 'impersonation' })).toBeNull()
  })

  it('refuses to save without a person, and does not call the API', async () => {
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'role_user', branchConfinement: 'off' },
      configured: true,
      activeAccessModels: ['role', 'role_user'],
    })
    const user = userEvent.setup()
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    await user.click(await screen.findByRole('button', { name: 'Save grant' }))
    expect(await screen.findByText('Pick a person first')).toBeInTheDocument()
    expect(live.putUserAccessGrant).not.toHaveBeenCalled()
  })

  it('on a build with no API, says so instead of offering switches', async () => {
    live.isLive = false
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(await screen.findByText('Needs the API')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(live.getAccessPolicy).not.toHaveBeenCalled()
  })

  it('still renders when the server reports the strictest model as active', async () => {
    /* The screen-level half of this (that `canScreen` keeps the editor
     * reachable on an empty effective matrix) is pinned in
     * `tests/unit/rbac.test.ts`; this is the panel half — it reads the
     * server's policy and renders it, whatever that policy is. */
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'assigned', branchConfinement: 'all' },
      configured: true,
      activeAccessModels: ['role', 'role_user', 'assigned'],
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(await screen.findByText('Access policy')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Assigned only/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /Assigned only/ })).toBeEnabled()
    expect(screen.queryByText('Not active')).toBeNull()
  })

  it('renders nothing for a role the matrix keeps out of admin', () => {
    renderWithProviders(<AccessPolicyPanel />, { role: 'technician' })
    // The panel itself renders nothing; the toast provider's live regions are
    // the harness, not the component.
    expect(screen.queryByText('Access policy')).toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(live.getAccessPolicy).not.toHaveBeenCalled()
  })
})
