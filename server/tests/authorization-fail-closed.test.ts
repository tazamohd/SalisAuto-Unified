/** Authorization stores fail closed: an unreadable policy is not an empty one. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Database } from '../src/db/client'
import type { Principal } from '../src/db/tenant'
import { isAllowlistSubject } from '../src/security/admin-ip-allowlist'
import {
  clearPermissionMatrixCacheForTests,
  loadPermissionMatrix,
} from '../src/security/permission-matrix'
import {
  clearAccessCachesForTests,
  loadAccessPolicy,
  loadUserGrants,
} from '../src/security/user-access'

const principal: Principal = {
  userId: '01JFAILCLOSEDUSER000000001',
  orgId: '01JFAILCLOSEDORG0000000001',
  branchId: null,
  role: 'owner',
  scope: 'all',
}

function unavailable() {
  const error = new Error('authorization store unavailable')
  const transaction = vi.fn().mockRejectedValue(error)
  return { db: { transaction } as unknown as Database, error, transaction }
}

/** A minimal tenant transaction whose SELECT result is backed by mutable rows.
 *  Two instances can therefore observe one policy change without sharing any
 *  module-level authorization state. */
function readableStore<T extends object>(rows: T[]) {
  const transaction = vi.fn(async (work: (tx: unknown) => Promise<unknown>) => {
    const tx = {
      execute: vi.fn().mockResolvedValue([]),
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => {
            const query = Promise.resolve(rows) as Promise<T[]> & { limit: (count: number) => Promise<T[]> }
            query.limit = async (count) => rows.slice(0, count)
            return query
          }),
        })),
      })),
    }
    return work(tx)
  })
  return { db: { transaction } as unknown as Database, transaction }
}

beforeEach(() => {
  clearPermissionMatrixCacheForTests()
  clearAccessCachesForTests()
})

describe('authorization policy reads', () => {
  it('propagates a permission-matrix database failure instead of using static grants', async () => {
    const { db, error, transaction } = unavailable()
    await expect(loadPermissionMatrix(db, principal)).rejects.toBe(error)
    expect(transaction).toHaveBeenCalledOnce()
  })

  it('propagates an access-policy failure instead of disabling confinement', async () => {
    const { db, error } = unavailable()
    await expect(loadAccessPolicy(db, principal)).rejects.toBe(error)
  })

  it('propagates a grant-read failure instead of treating the user as ungranted', async () => {
    const { db, error } = unavailable()
    await expect(loadUserGrants(db, principal)).rejects.toBe(error)
  })

  it('keeps the administrator allowlist subject check fail-closed too', async () => {
    const { db, error } = unavailable()
    await expect(isAllowlistSubject(db, principal)).rejects.toBe(error)
  })
})

describe('authorization across independent API instances', () => {
  it('reloads a revoked role grant everywhere and never serves a warm value after a failed refetch', async () => {
    const rows = [{ module: 'invoices', role: 'owner', actions: 'v' }]
    const instanceA = readableStore(rows)
    const instanceB = readableStore(rows)

    expect((await loadPermissionMatrix(instanceA.db, principal)).invoices?.owner).toBe('v')
    expect((await loadPermissionMatrix(instanceB.db, principal)).invoices?.owner).toBe('v')

    rows[0]!.actions = ''
    expect((await loadPermissionMatrix(instanceA.db, principal)).invoices?.owner).toBe('')
    expect((await loadPermissionMatrix(instanceB.db, principal)).invoices?.owner).toBe('')

    const error = new Error('policy refetch failed')
    instanceB.transaction.mockRejectedValueOnce(error)
    await expect(loadPermissionMatrix(instanceB.db, principal)).rejects.toBe(error)
  })

  it('reloads user-specific revocations without relying on local invalidation', async () => {
    const rows = [{ module: 'jobcards', actions: 've' }]
    const instanceA = readableStore(rows)
    const instanceB = readableStore(rows)

    expect(await loadUserGrants(instanceA.db, principal)).toEqual({ jobcards: 've' })
    expect(await loadUserGrants(instanceB.db, principal)).toEqual({ jobcards: 've' })
    rows[0]!.actions = ''
    expect(await loadUserGrants(instanceA.db, principal)).toEqual({ jobcards: '' })
    expect(await loadUserGrants(instanceB.db, principal)).toEqual({ jobcards: '' })
  })

  it('reloads branch confinement on every request', async () => {
    const rows = [{ accessModel: 'role', branchConfinement: 'staff' }]
    const instanceA = readableStore(rows)
    const instanceB = readableStore(rows)

    expect((await loadAccessPolicy(instanceA.db, principal)).branchConfinement).toBe('staff')
    expect((await loadAccessPolicy(instanceB.db, principal)).branchConfinement).toBe('staff')
    rows[0]!.branchConfinement = 'off'
    expect((await loadAccessPolicy(instanceA.db, principal)).branchConfinement).toBe('off')
    expect((await loadAccessPolicy(instanceB.db, principal)).branchConfinement).toBe('off')
  })
})
