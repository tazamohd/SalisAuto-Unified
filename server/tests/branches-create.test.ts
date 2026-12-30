/** Branch creation (CAP-PLATFORM) — `POST /branches` (`routes/branches.ts`).
 *
 *  **The defect this pins.** The generic collection router owned
 *  `POST /branches`, and it got the tenancy wrong: `tenantColumns` stamped
 *  `branch_id = principal.branchId`, so a branch created through it belonged
 *  to the branch the caller was standing in. Creation was also gated on
 *  `dashboard:c`, a grant no operating role holds, so the only account that
 *  could ever reach it was the `test` one — `inventory-enforcement.test.ts`
 *  pinned that as "creating a branch is refused even to the owner". A garage
 *  with two locations could not have a second one.
 *
 *  What is proved here, in order: a real role (the owner) adds a branch
 *  through the product; the new branch belongs to its own organization and to
 *  itself, never to the branch the caller was standing in; the body cannot
 *  choose the organization, the parent branch or the main flag; an
 *  organization has one main branch and no more; the first branch of a new
 *  organization is the organization's own (null `branch_id`) and is the main
 *  one; a branch-scoped role is refused even when the matrix grants it the
 *  letter; another tenant neither sees nor reaches it; the create is audited
 *  as `branch`; and the generic edit of the same row still works, because
 *  only the create moved.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { branches } from '../src/db/schema'
import { invalidatePermissionMatrix } from '../src/security/permission-matrix'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client } from './route-client'

let h: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  h = await startHarness()
  api = client(h)
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/** The branch row as the database holds it, read as the platform so the
 *  answer is the row and not what the caller's scope can see of it. */
async function storedBranch(id: string) {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    const [row] = await tx
      .select({
        id: branches.id,
        orgId: branches.orgId,
        branchId: branches.branchId,
        isMain: branches.isMain,
        name: branches.name,
      })
      .from(branches)
      .where(eq(branches.id, id))
    return row
  })
}

async function countBranches(orgId: string): Promise<number> {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    const [row] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(branches)
      .where(and(eq(branches.orgId, orgId), isNull(branches.deletedAt)))
    return Number(row?.n ?? 0)
  })
}

/** How many of the organization's branches claim to be the main one. One, at
 *  most — and one, once the organization has a branch at all. */
async function countMainBranches(orgId: string): Promise<number> {
  return h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    const [row] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(branches)
      .where(and(eq(branches.orgId, orgId), eq(branches.isMain, true), isNull(branches.deletedAt)))
    return Number(row?.n ?? 0)
  })
}

/** A tenant of its own, with no branch yet. */
async function createOrganization(name: string): Promise<string> {
  const id = ulid()
  await h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(
      sql`insert into organizations (id, name, slug) values (${id}, ${name}, ${'cap-' + id.toLowerCase()})`,
    )
  })
  return id
}

describe('POST /branches — a real role can add a branch', () => {
  it('the owner creates a branch: 201, and it belongs to their own organization', async () => {
    const res = await api('owner').post('/api/v1/branches', undefined, {
      name: 'Jubail Branch',
      nameAr: 'فرع الجبيل',
      city: 'Jubail',
      address: 'King Fahd Road',
      phone: '+966 13 000 0000',
    })
    expect(res.status, res.text).toBe(201)
    const body = res.body as { _id: string; name: string; nameAr: string; city: string; isMain: boolean }
    expect(body.name).toBe('Jubail Branch')
    expect(body.nameAr).toBe('فرع الجبيل')
    expect(body.city).toBe('Jubail')
    /* A branch added to an organization that already has a main branch is an
     * ordinary branch, never a second main one. */
    expect(body.isMain).toBe(false)

    const stored = await storedBranch(body._id)
    expect(stored?.orgId).toBe(SEED.orgId)
    /* Its own id — not the branch the caller was standing in. This is the
     * column the generic router stamped from the token. */
    expect(stored?.branchId).toBe(body._id)
    expect(stored?.branchId).not.toBe(SEED.mainBranchId)
  })

  it('the new branch joins the organization’s directory, and no other tenant’s', async () => {
    const created = await api('owner').post('/api/v1/branches', undefined, { name: 'Dammam Branch', city: 'Dammam' })
    expect(created.status, created.text).toBe(201)
    const id = (created.body as { _id: string })._id

    const mine = await api('parts').get('/api/v1/branches')
    expect(mine.status, mine.text).toBe(200)
    const rows = (mine.body as { rows: { _id: string }[] }).rows
    expect(rows.map((row) => row._id)).toContain(id)

    const neighbour = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
    const theirs = await api('owner', neighbour).get('/api/v1/branches')
    expect(theirs.status, theirs.text).toBe(200)
    expect((theirs.body as { rows: { _id: string }[] }).rows.map((row) => row._id)).not.toContain(id)
    /* Another tenant's id is 404, never 403 — a 403 would confirm it exists. */
    const detail = await api('owner', neighbour).get('/api/v1/branches/:id', { id })
    expect(detail.status, detail.text).toBe(404)
  })

  it('the same branch can still be edited through the generic router', async () => {
    const created = await api('owner').post('/api/v1/branches', undefined, { name: 'Editable Branch' })
    expect(created.status, created.text).toBe(201)
    const id = (created.body as { _id: string })._id
    const patched = await api('owner').patch('/api/v1/branches/:id', { id }, { address: 'Exit 18, Ring Road' })
    expect(patched.status, patched.text).toBe(200)
    expect((patched.body as { address: string }).address).toBe('Exit 18, Ring Road')
  })

  it('the body cannot choose the organization, the parent branch, or the main flag', async () => {
    const before = await countBranches(SEED.orgId)
    const attempts: Array<[string, unknown]> = [
      ['orgId', SEED.otherOrgId],
      ['branchId', SEED.mainBranchId],
      ['isMain', true],
    ]
    for (const [key, value] of attempts) {
      const res = await api('owner').post('/api/v1/branches', undefined, { name: 'Rogue Branch', [key]: value })
      expect(res.status, `${key}: ${res.text}`).toBe(400)
      expect((res.body as { error: { field?: string } }).error.field, key).toBe(key)
    }
    /* And nothing was created by any of the three. */
    expect(await countBranches(SEED.orgId)).toBe(before)
  })

  it('only a role with administration create may add a branch', async () => {
    const roles: RoleId[] = [
      'manager',
      'advisor',
      'technician',
      'qc',
      'parts',
      'accountant',
      'hr',
      'frontdesk',
      'callcenter',
      'procurement',
      'customer',
      'supplier',
    ]
    for (const role of roles) {
      const res = await api(role).post('/api/v1/branches', undefined, { name: `Rogue ${role}` })
      expect(res.status, `${role}: ${res.text}`).toBe(403)
    }
    /* An anonymous caller is not authenticated at all. */
    const anon = await h.app.inject({
      method: 'POST',
      url: '/api/v1/branches',
      payload: { name: 'Rogue Anonymous' },
    })
    expect(anon.statusCode, anon.body).toBe(401)
  })

  it('a branch-scoped role is refused even when the matrix grants it the letter', async () => {
    /* Give the manager `admin:c` the way the matrix editor would, so the
     * refusal that follows is the scope rule and not the missing grant. */
    const cellId = ulid()
    await h.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(
        sql`insert into rbac_matrix (id, org_id, module, role, actions, updated_by)
            values (${cellId}, ${SEED.orgId}, 'admin', 'manager', 'c', ${SEED.systemUserId})`,
      )
    })
    invalidatePermissionMatrix(SEED.orgId)
    try {
      const res = await api('manager').post('/api/v1/branches', undefined, { name: 'Manager Branch' })
      expect(res.status, res.text).toBe(403)
      expect((res.body as { error: { message: string } }).error.message).toMatch(/branch-scoped role/)
    } finally {
      await h.handle.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`delete from rbac_matrix where id = ${cellId}`)
      })
      invalidatePermissionMatrix(SEED.orgId)
    }
  })

  it('the organization keeps exactly one main branch', async () => {
    const created = await api('owner').post('/api/v1/branches', undefined, { name: 'Tabuk Branch' })
    expect(created.status, created.text).toBe(201)
    const stored = await storedBranch((created.body as { _id: string })._id)
    expect(stored?.isMain).toBe(false)
    /* The seeded main branch is still the main one. */
    expect((await storedBranch(SEED.mainBranchId))?.isMain).toBe(true)
    const mains = await countMainBranches(SEED.orgId)
    expect(mains).toBe(1)
  })

  it('an organization’s first branch is the organization’s own, and is the main one', async () => {
    const orgId = await createOrganization('First Branch Workshop')
    const first = await api('owner', { orgId, branchId: null }).post('/api/v1/branches', undefined, {
      name: 'Only Branch',
    })
    expect(first.status, first.text).toBe(201)
    const firstId = (first.body as { _id: string })._id
    const firstStored = await storedBranch(firstId)
    expect(firstStored?.branchId).toBeNull()
    expect(firstStored?.isMain).toBe(true)

    /* The second branch belongs to itself and is not the main one. */
    const second = await api('owner', { orgId, branchId: null }).post('/api/v1/branches', undefined, {
      name: 'Second Branch',
    })
    expect(second.status, second.text).toBe(201)
    const secondId = (second.body as { _id: string })._id
    const secondStored = await storedBranch(secondId)
    expect(secondStored?.branchId).toBe(secondId)
    expect(secondStored?.isMain).toBe(false)
  })

  it('the body is validated, and the refusal names the field', async () => {
    const noName = await api('owner').post('/api/v1/branches', undefined, { city: 'Riyadh' })
    expect(noName.status, noName.text).toBe(400)
    expect((noName.body as { error: { field?: string } }).error.field).toBe('name')

    const halfPin = await api('owner').post('/api/v1/branches', undefined, { name: 'Half Pin', latMicro: 24713600 })
    expect(halfPin.status, halfPin.text).toBe(400)
    expect((halfPin.body as { error: { field?: string } }).error.field).toBe('lngMicro')
  })

  it('the create is audited as a branch', async () => {
    const created = await api('owner').post('/api/v1/branches', undefined, { name: 'Audited Branch' })
    expect(created.status, created.text).toBe(201)
    const id = (created.body as { _id: string })._id
    const rows = await auditFor(api('owner'), id, 'create')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.entity).toBe('branch')
    expect(rows[0]!.action).toBe('create')
  })
})
