/** Roles & Permissions — the editable permission matrix.
 *
 *  The screen used to carry a «not available» note where the editor should
 *  have been ("Permissions are fixed in the shipped matrix"), while the server
 *  has carried a cell editor since BLK-013 pack Q. This file is the client's
 *  half of that editor, and what it pins is:
 *
 *  - the rows come from the server (`GET /admin/rbac-matrix`), not from a
 *    local copy of the shipped table;
 *  - the gate is **static**: `admin:v/c/e/d` from the shipped `PERMS`,
 *    never the tenant's effective matrix, so a role that could edit the
 *    matrix by being granted the letter still cannot;
 *  - a save that would take the owner's edit grant on Administration away is
 *    refused on the screen, before the server is asked, and says why.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

const m = vi.hoisted(() => ({
  getMatrix: vi.fn(),
  createCell: vi.fn(),
  updateCell: vi.fn(),
  deleteCell: vi.fn(),
  listStaff: vi.fn(),
  getAccessPolicy: vi.fn(),
  listGrants: vi.fn(),
  getAllowlist: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/admin/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/admin/api')>()
  return {
    ...actual,
    getRbacMatrix: m.getMatrix,
    createRbacCell: m.createCell,
    updateRbacCell: m.updateCell,
    deleteRbacCell: m.deleteCell,
    listStaff: m.listStaff,
    getAccessPolicy: m.getAccessPolicy,
    listUserAccessGrants: m.listGrants,
    getAdminIpAllowlist: m.getAllowlist,
  }
})

const { RolesPermissions } = await import('@/screens/admin/RolesPermissions')

/** The effective matrix the server would answer with: the shipped table for
 *  the roles this file touches, so the owner keeps its administration grant. */
const OWNER_ADMIN = 'vcedax'

beforeEach(() => {
  m.getMatrix.mockReset()
  m.createCell.mockReset()
  m.updateCell.mockReset()
  m.deleteCell.mockReset()
  m.listStaff.mockReset()
  m.getMatrix.mockResolvedValue({ admin: { owner: OWNER_ADMIN, advisor: '' } })
  m.updateCell.mockResolvedValue({})
  m.createCell.mockResolvedValue({})
  m.listStaff.mockResolvedValue([])
  m.getAccessPolicy.mockResolvedValue({
    policy: { accessModel: 'role', branchConfinement: 'off' },
    configured: false,
    activeAccessModels: ['role'],
  })
  m.listGrants.mockResolvedValue([])
  m.getAllowlist.mockResolvedValue({
    enabled: false,
    rules: [],
    currentIp: null,
    currentIpAllowed: false,
    enforcedRoles: [],
  })
})

describe('RolesPermissions — the permission matrix', () => {
  it('reads the matrix from the server rather than the shipped table', async () => {
    /* The advisor's Administration grant is empty in the shipped table; the
     * server says `v`. The row must show what the server answered. */
    m.getMatrix.mockResolvedValue({ admin: { owner: OWNER_ADMIN, advisor: 'v' } })
    renderScreen(RolesPermissions, { role: 'owner' })
    await waitFor(() => expect(m.getMatrix).toHaveBeenCalled())
    const cell = await screen.findByRole('button', { name: /View: Allowed — Administration/ })
    expect(cell).toBeInTheDocument()
  })

  it('keeps the gate static: a role that may read may not edit', async () => {
    /* The manager holds `admin:v` in the shipped table and no `admin:e`, so
     * the matrix is a picture for them — the editor's authority is static,
     * exactly as the server's is. */
    renderScreen(RolesPermissions, { role: 'manager' })
    await waitFor(() => expect(m.getMatrix).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: /View: Allowed — Administration/ })).toBeNull()
    expect(screen.getAllByRole('img', { name: 'Not allowed' }).length).toBeGreaterThan(0)
  })

  it('saves a changed cell through the server editor', async () => {
    renderScreen(RolesPermissions, { role: 'owner' })
    await waitFor(() => expect(m.getMatrix).toHaveBeenCalled())

    const cell = await screen.findByRole('button', { name: /Create: Not allowed — Administration/ })
    fireEvent.click(cell)
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/ }))

    await waitFor(() => expect(m.updateCell).toHaveBeenCalled())
    expect(m.updateCell).toHaveBeenCalledWith('admin', 'advisor', 'c')
  })

  it('creates the cell when the organization has no override for it yet', async () => {
    /* The server answers 404 for a PATCH on a cell it does not hold and 409
     * for a POST on one it does, and the matrix it returns does not say which
     * rows exist — so the screen asks the server and follows the answer. */
    const { RepositoryError } = await import('@/data/repository')
    m.updateCell.mockRejectedValue(new RepositoryError('not_found', 'no such cell', { status: 404 }))
    renderScreen(RolesPermissions, { role: 'owner' })
    await waitFor(() => expect(m.getMatrix).toHaveBeenCalled())

    fireEvent.click(await screen.findByRole('button', { name: /Create: Not allowed — Administration/ }))
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/ }))

    await waitFor(() => expect(m.createCell).toHaveBeenCalledWith({ module: 'admin', role: 'advisor', actions: 'c' }))
  })

  it('refuses a save that would take the owner\u2019s edit grant away', async () => {
    renderScreen(RolesPermissions, { role: 'owner' })
    await waitFor(() => expect(m.getMatrix).toHaveBeenCalled())

    /* The owner role, then its Administration row. */
    fireEvent.click(screen.getByRole('radio', { name: /Owner/ }))
    const editCell = await screen.findByRole('button', { name: /Edit: Allowed — Administration/ })
    fireEvent.click(editCell)
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/ }))

    expect(
      await screen.findByText(
        /The owner keeps its edit grant on Administration. Removing it would lock the owner out of this screen./,
      ),
    ).toBeInTheDocument()
    /* And nothing was written: the refusal happens before the server is
     * asked, not after it answers. */
    expect(m.updateCell).not.toHaveBeenCalled()
    expect(m.createCell).not.toHaveBeenCalled()
  })

  it('shows Support Impersonation read-only, and says why', async () => {
    /* The server refuses a write to it, and one refused cell stops the rest
     * of a save, so the screen must not offer the click. */
    m.getMatrix.mockResolvedValue({
      admin: { owner: OWNER_ADMIN, advisor: '' },
      impersonation: { superadmin: 'vce' },
    })
    renderScreen(RolesPermissions, { role: 'owner' })

    const row = (await screen.findByRole('rowheader', { name: /^Support Impersonation/ })).closest('tr')!
    expect(within(row).queryAllByRole('button')).toHaveLength(0)
    expect(within(row).getAllByRole('img', { name: 'Not allowed' })).toHaveLength(6)
    expect(within(row).getByText('Read-only — this permission is set by the platform.')).toBeInTheDocument()

    /* The modules around it are still editable. */
    const receiving = screen.getByRole('rowheader', { name: 'Goods Receiving' }).closest('tr')!
    expect(within(receiving).getAllByRole('button').length).toBeGreaterThanOrEqual(6)
  })

  it('does not offer Support Impersonation in the new-grant form', async () => {
    renderScreen(RolesPermissions, { role: 'owner' })
    const options = within(await screen.findByRole('combobox', { name: 'Module' }))
    expect(options.getByRole('option', { name: 'Goods Receiving' })).toBeInTheDocument()
    expect(options.queryByRole('option', { name: 'Support Impersonation' })).toBeNull()
  })
})
