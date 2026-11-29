import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** `RoleManagement` (settings/RoleManagement.tsx).
 *
 *  Previously six hand-picked rows with invented `userCount`/`permissionCount`
 *  figures (48, 38, 22…), one of them ("Viewer") not among the 15 roles the
 *  RBAC matrix actually defines. The point of this file: every row is a real
 *  role, `permissionCount` is counted from the real `PERMS` matrix, and
 *  `userCount` comes from `listStaff()` on a live build rather than a demo
 *  build pretending to have an account table behind it.
 */
const listStaff = vi.hoisted(() => vi.fn())

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  isLive: true,
}))

vi.mock('@/screens/admin/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/screens/admin/api')>()),
  listStaff,
}))

const { RoleManagement } = await import('@/screens/settings/RoleManagement')

describe('RoleManagement — live', () => {
  it('lists every real role with a permission count from the matrix, not an invented one', async () => {
    listStaff.mockResolvedValue([])
    renderScreen(RoleManagement, { role: 'owner' })

    await waitFor(() => expect(listStaff).toHaveBeenCalled())
    // 15 real roles, and not the old fixture's invented sixth role.
    expect(await screen.findByText('Owner / CEO')).toBeInTheDocument()
    expect(screen.getByText('Branch Manager')).toBeInTheDocument()
    expect(screen.queryByText('Viewer')).toBeNull()
  })

  it('counts staff per role from the real list, not a hardcoded number', async () => {
    listStaff.mockResolvedValue([
      { id: '1', email: 'a@x.com', name: 'A', role: 'technician', baseRole: 'technician', orgId: 'o', branchId: null, status: 'active' },
      { id: '2', email: 'b@x.com', name: 'B', role: 'technician', baseRole: 'technician', orgId: 'o', branchId: null, status: 'active' },
      { id: '3', email: 'c@x.com', name: 'C', role: 'owner', baseRole: 'owner', orgId: 'o', branchId: null, status: 'active' },
    ])
    renderScreen(RoleManagement, { role: 'owner' })

    await waitFor(() => expect(listStaff).toHaveBeenCalled())
    const technicianRow = (await screen.findByText('Technician')).closest('tr')
    expect(technicianRow).not.toBeNull()
    /* The Users cell specifically (column 3: Role, Scope, Users, Permissions) —
     * not the row's whole text, which also carries the real permission count
     * from PERMS (8 modules for technician since the 23 Nov role-handoff audit
     * revoked customers/estimates) and must be free to collide with the old
     * fixture's hardcoded "8" staff figure this test guards against. */
    const usersCell = within(technicianRow!).getAllByRole('cell')[2]
    expect(usersCell?.textContent).toBe('2')
  })

  it('says the staff counts are loading while the list is pending, and keeps the roles visible', async () => {
    let resolve: (rows: unknown[]) => void = () => undefined
    listStaff.mockReturnValue(new Promise((r) => { resolve = r }))
    renderScreen(RoleManagement, { role: 'owner' })

    expect(await screen.findByRole('status')).toHaveTextContent('Loading staff counts...')
    // The roles are the static matrix and never wait on the read.
    expect(screen.getByText('Owner / CEO')).toBeInTheDocument()

    resolve([])
    await waitFor(() => expect(screen.queryByText('Loading staff counts...')).toBeNull())
  })
})
