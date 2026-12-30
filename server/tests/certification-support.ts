/** Set-up shared by the certificate and training-session suites. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { employees, rbacMatrix } from '../src/db/schema'
import type { Tx } from '../src/db/tenant'
import { invalidatePermissionMatrix } from '../src/security/permission-matrix'
import { SEED } from './harness'

type AsPlatform = <T>(fn: (tx: Tx) => Promise<T>) => Promise<T>

/** An organization that lets its branch managers record staff records: the
 *  one way a branch-scoped caller reaches these writes. */
export async function letManagersRecord(asPlatform: AsPlatform): Promise<void> {
  await asPlatform((tx) =>
    tx
      .insert(rbacMatrix)
      .values({ id: ulid(), orgId: SEED.orgId, module: 'hr', role: 'manager', actions: 'vced', updatedBy: SEED.techUserId })
      .onConflictDoNothing(),
  )
  invalidatePermissionMatrix(SEED.orgId)
}

export async function newEmployee(asPlatform: AsPlatform, branchId: string, name: string): Promise<string> {
  const id = ulid()
  await asPlatform((tx) =>
    tx.insert(employees).values({ id, orgId: SEED.orgId, branchId, employeeNumber: `T-${id.slice(-8)}`, name }),
  )
  return id
}

export async function moveEmployee(asPlatform: AsPlatform, id: string, branchId: string): Promise<void> {
  await asPlatform((tx) => tx.execute(sql`update employees set branch_id = ${branchId} where id = ${id}`))
}
