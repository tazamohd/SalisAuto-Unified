import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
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
    policy: { accessModel: 'role_user', branchConfinement: 'staff' },
    configured: true,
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
    // `role_user` and `staff` are what the server said; `role`/`off` are the
    // defaults it would have been tempting to render while loading.
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /Role, edited per user/ })).toHaveAttribute(
        'aria-checked',
        'true',
      ),
    )
    expect(screen.getByRole('radio', { name: /Staff only/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /Assigned only/ })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText('Set by this organization')).toBeInTheDocument()
  })

  it('says when a tenant has never chosen', async () => {
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'role', branchConfinement: 'off' },
      configured: false,
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(await screen.findByText('Running the shipped defaults')).toBeInTheDocument()
  })

  it('changing the model calls the API with just that field', async () => {
    const user = userEvent.setup()
    live.setAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'assigned', branchConfinement: 'staff' },
      configured: true,
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    await user.click(await screen.findByRole('radio', { name: /Assigned only/ }))

    await waitFor(() => expect(live.setAccessPolicy).toHaveBeenCalledWith({ accessModel: 'assigned' }))
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /Assigned only/ })).toHaveAttribute('aria-checked', 'true'),
    )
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

  it('saves a grant with the letters that were picked', async () => {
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

  it('refuses to save without a person, and does not call the API', async () => {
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

  it('still renders when the server reports the strictest model', async () => {
    /* The screen-level half of this (that `canScreen` keeps the editor
     * reachable on an empty effective matrix) is pinned in
     * `tests/unit/rbac.test.ts`; this is the panel half — it reads the
     * server's policy and renders it, whatever that policy is. */
    live.getAccessPolicy.mockResolvedValue({
      policy: { accessModel: 'assigned', branchConfinement: 'all' },
      configured: true,
    })
    renderWithProviders(<AccessPolicyPanel />, { role: 'owner' })
    expect(await screen.findByText('Access policy')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Assigned only/ })).toHaveAttribute('aria-checked', 'true')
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
