/** 2030-XBS — stock per branch, and the cross-branch view of it (0137).
 *
 *  `parts.on_hand` is the organization's total; `part_branch_stock` splits it
 *  by branch. Proven here through the HTTP boundary, against real Postgres
 *  with RLS enforced:
 *
 *  - opening stock lands on the creating branch's shelf;
 *  - a transfer takes from the source shelf and adds to the destination's in
 *    the same transaction, and the total does not move;
 *  - a branch draws on its own shelf and on unallocated stock, never on
 *    another branch's shelf;
 *  - a branch-scoped account moves stock only on its own shelf;
 *  - a transferred part joins the organization catalog, so the receiving
 *    branch can issue it;
 *  - every branch sees every branch's quantities, and never a price or cost;
 *  - only the function writes the table.
 */
import { sql } from 'drizzle-orm'
import type { InjectOptions } from 'fastify'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withTenant, type Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

type Who = { role: 'owner' | 'parts' | 'supplier' | 'customer'; branchId?: string | null; orgId?: string }

const OWNER: Who = { role: 'owner' }
const MAIN_STORE: Who = { role: 'parts', branchId: SEED.mainBranchId }
const SECOND_STORE: Who = { role: 'parts', branchId: SEED.secondBranchId }

interface NetworkRow {
  partId: string
  sku: string
  totalOnHand: number
  reserved: number
  homeBranchId: string | null
  byBranch: Record<string, number>
  unallocated: number
}

interface Network {
  branches: { id: string; name: string }[]
  rows: NetworkRow[]
  total: number
  viewerBranchId: string | null
}

let keySeq = 0

async function call(who: Who, method: 'GET' | 'POST', url: string, payload?: unknown) {
  const token = await harness.token(who.role, {
    ...(who.branchId !== undefined ? { branchId: who.branchId } : {}),
    ...(who.orgId ? { orgId: who.orgId } : {}),
    sub: `01JXBS${who.role.toUpperCase().padEnd(20, 'X').slice(0, 20)}`,
  })
  const headers: Record<string, string> = { authorization: `Bearer ${token}` }
  if (payload !== undefined) headers['content-type'] = 'application/json'
  if (url.endsWith('/movement')) headers['idempotency-key'] = `xbs-${Date.now()}-${(keySeq += 1)}`
  const options: InjectOptions = { method, url, headers }
  if (payload !== undefined) options.payload = payload as InjectOptions['payload']
  return harness.app.inject(options)
}

async function createPart(sku: string, openingStock: number, who: Who = OWNER, extra: Record<string, unknown> = {}) {
  const response = await call(who, 'POST', '/api/v1/inventory', {
    name: `Cross-branch ${sku}`,
    sku,
    priceHalalas: 4_000,
    costHalalas: 2_500,
    openingStock,
    ...extra,
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as { _id: string }
}

async function move(who: Who, partId: string, body: Record<string, unknown>) {
  return call(who, 'POST', `/api/v1/inventory/${partId}/movement`, body)
}

async function network(who: Who = OWNER, query = ''): Promise<Network> {
  const response = await call(who, 'GET', `/api/v1/inventory/branch-stock${query}`)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Network
}

async function rowFor(sku: string, who: Who = OWNER): Promise<NetworkRow> {
  const view = await network(who, `?q=${encodeURIComponent(sku)}`)
  const row = view.rows.find((candidate) => candidate.sku === sku)
  expect(row, `${sku} in the network view`).toBeDefined()
  return row!
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('opening stock and the split', () => {
  it('puts opening stock on the creating branch’s shelf', async () => {
    await createPart('XBS-OPEN-1', 10)
    const row = await rowFor('XBS-OPEN-1')
    expect(row).toMatchObject({
      totalOnHand: 10,
      homeBranchId: SEED.mainBranchId,
      byBranch: { [SEED.mainBranchId]: 10 },
      unallocated: 0,
    })
  })

  it('leaves stock created by an organization-wide account with no branch unallocated', async () => {
    await createPart('XBS-OPEN-2', 6, { role: 'owner', branchId: null })
    const row = await rowFor('XBS-OPEN-2')
    expect(row).toMatchObject({ totalOnHand: 6, homeBranchId: null, byBranch: {}, unallocated: 6 })
  })

  it('adds a receipt to the receiving branch’s shelf', async () => {
    const part = await createPart('XBS-IN-1', 2)
    const received = await move(MAIN_STORE, part._id, { type: 'in', qty: 5, ref: 'GRN-XBS' })
    expect(received.statusCode, received.body).toBe(200)
    expect((await rowFor('XBS-IN-1')).byBranch).toEqual({ [SEED.mainBranchId]: 7 })
  })
})

describe('a transfer moves stock between shelves', () => {
  it('takes from the source and adds to the destination, leaving the total alone', async () => {
    const part = await createPart('XBS-TRF-1', 10)
    const response = await move(OWNER, part._id, { type: 'transfer', qty: 4, toBranchId: SEED.secondBranchId })
    expect(response.statusCode, response.body).toBe(200)

    const row = await rowFor('XBS-TRF-1')
    expect(row).toMatchObject({
      totalOnHand: 10,
      byBranch: { [SEED.mainBranchId]: 6, [SEED.secondBranchId]: 4 },
      unallocated: 0,
    })

    const ledger = (await call(OWNER, 'GET', `/api/v1/inventory/${part._id}/movements`)).json() as {
      rows: { delta: number; stockBranchId: string | null }[]
    }
    // Both legs are written in one transaction, so they share created_at and
    // the ledger's (created_at, id) order between them depends on random ids.
    // Check that both legs are there, not which one is listed first.
    expect(
      ledger.rows
        .map((entry) => [entry.delta, entry.stockBranchId] as const)
        .sort(([a], [b]) => a - b),
    ).toEqual([
      [-4, SEED.mainBranchId],
      [4, SEED.secondBranchId],
    ])
  })

  it('moves the part into the organization catalog so the receiving branch can issue it', async () => {
    const part = await createPart('XBS-TRF-2', 5)
    // Homed at Riyadh: the Jeddah storekeeper cannot see it yet.
    expect((await call(SECOND_STORE, 'GET', `/api/v1/inventory/${part._id}`)).statusCode).toBe(404)

    // Adding a branch's own part to the catalog is not a branch's decision.
    const byBranch = await move(MAIN_STORE, part._id, { type: 'transfer', qty: 3, toBranchId: SEED.secondBranchId })
    expect(byBranch.statusCode, byBranch.body).toBe(422)
    expect(byBranch.json().error.message).toMatch(/organization-wide account/)
    expect((await rowFor('XBS-TRF-2')).homeBranchId).toBe(SEED.mainBranchId)

    expect((await move(OWNER, part._id, { type: 'transfer', qty: 3, toBranchId: SEED.secondBranchId })).statusCode).toBe(200)
    expect((await rowFor('XBS-TRF-2')).homeBranchId).toBeNull()

    const issued = await move(SECOND_STORE, part._id, { type: 'out', qty: 2, ref: 'JC-XBS' })
    expect(issued.statusCode, issued.body).toBe(200)
    expect((await rowFor('XBS-TRF-2')).byBranch).toEqual({
      [SEED.mainBranchId]: 2,
      [SEED.secondBranchId]: 1,
    })
  })

  it('refuses to take more than the source shelf holds, even when the organization has it', async () => {
    const part = await createPart('XBS-TRF-3', 6)
    expect((await move(OWNER, part._id, { type: 'transfer', qty: 2, toBranchId: SEED.secondBranchId })).statusCode).toBe(200)
    // Jeddah holds 2; Riyadh holds 4. Jeddah cannot send 3.
    const response = await move(SECOND_STORE, part._id, { type: 'transfer', qty: 3, toBranchId: SEED.mainBranchId })
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.message).toMatch(/Only 2 can be taken from here/)
    expect((await rowFor('XBS-TRF-3')).byBranch).toEqual({
      [SEED.mainBranchId]: 4,
      [SEED.secondBranchId]: 2,
    })
  })

  it('never transfers stock a backorderable part does not have', async () => {
    const part = await createPart('XBS-TRF-BO', 0, OWNER, { backorderable: true })
    const response = await move(OWNER, part._id, { type: 'transfer', qty: 5, toBranchId: SEED.secondBranchId })
    expect(response.statusCode, response.body).toBe(422)
    expect(await rowFor('XBS-TRF-BO')).toMatchObject({ totalOnHand: 0, byBranch: {}, unallocated: 0 })
  })

  it('sends only from the named source, not from unallocated stock behind it', async () => {
    const part = await createPart('XBS-TRF-SRC', 4, { role: 'owner', branchId: null })
    // Jeddah holds none; 4 are unallocated. Jeddah naming no source still sends from its own shelf.
    const response = await move(SECOND_STORE, part._id, { type: 'transfer', qty: 2, toBranchId: SEED.mainBranchId })
    expect(response.statusCode, response.body).toBe(422)
    expect((await rowFor('XBS-TRF-SRC')).unallocated).toBe(4)
  })

  it('lets an organization-wide account allocate unallocated stock to a branch', async () => {
    const part = await createPart('XBS-TRF-4', 8, { role: 'owner', branchId: null })
    const response = await move(OWNER, part._id, {
      type: 'transfer',
      qty: 5,
      fromBranchId: null,
      toBranchId: SEED.secondBranchId,
    })
    expect(response.statusCode, response.body).toBe(200)
    expect(await rowFor('XBS-TRF-4')).toMatchObject({
      totalOnHand: 8,
      byBranch: { [SEED.secondBranchId]: 5 },
      unallocated: 3,
    })
  })
})

describe('a branch-scoped account works its own shelf', () => {
  it('cannot send from another branch, or from unallocated stock', async () => {
    const part = await createPart('XBS-BOUND-1', 6, { role: 'owner', branchId: null })
    const fromElsewhere = await move(SECOND_STORE, part._id, {
      type: 'transfer',
      qty: 1,
      fromBranchId: SEED.mainBranchId,
      toBranchId: SEED.secondBranchId,
    })
    expect(fromElsewhere.statusCode, fromElsewhere.body).toBe(422)
    expect(fromElsewhere.json().error.field).toBe('fromBranchId')

    const fromPool = await move(SECOND_STORE, part._id, {
      type: 'transfer',
      qty: 1,
      fromBranchId: null,
      toBranchId: SEED.mainBranchId,
    })
    expect(fromPool.statusCode, fromPool.body).toBe(422)

    const onElsewhere = await move(SECOND_STORE, part._id, { type: 'in', qty: 1, branchId: SEED.mainBranchId })
    expect(onElsewhere.statusCode, onElsewhere.body).toBe(422)
    expect(onElsewhere.json().error.field).toBe('branchId')
    expect((await rowFor('XBS-BOUND-1')).totalOnHand).toBe(6)
  })

  it('issues from its own shelf and then from unallocated stock, never from another shelf', async () => {
    const part = await createPart('XBS-BOUND-2', 3, { role: 'owner', branchId: null })
    expect((await move(OWNER, part._id, { type: 'transfer', qty: 1, fromBranchId: null, toBranchId: SEED.mainBranchId })).statusCode).toBe(200)
    // Riyadh holds 1, 2 are unallocated. Jeddah may take the 2 unallocated…
    expect((await move(SECOND_STORE, part._id, { type: 'out', qty: 2 })).statusCode).toBe(200)
    // …but not the Riyadh unit.
    const refused = await move(SECOND_STORE, part._id, { type: 'out', qty: 1 })
    expect(refused.statusCode, refused.body).toBe(422)
    expect(await rowFor('XBS-BOUND-2')).toMatchObject({
      totalOnHand: 1,
      byBranch: { [SEED.mainBranchId]: 1 },
      unallocated: 0,
    })
  })
})

describe('an organization-wide account', () => {
  it('issues a part from its home branch’s shelf by default, wherever the session is', async () => {
    const part = await createPart('XBS-ORG-1', 5, { role: 'owner', branchId: SEED.secondBranchId })
    // The owner's session is at Riyadh; the part and its stock are at Jeddah.
    const issued = await move(OWNER, part._id, { type: 'out', qty: 2, ref: 'JC-ORG' })
    expect(issued.statusCode, issued.body).toBe(200)
    expect((await rowFor('XBS-ORG-1')).byBranch).toEqual({ [SEED.secondBranchId]: 3 })
  })

  it('books a movement on the branch it names', async () => {
    const part = await createPart('XBS-ORG-2', 1)
    const received = await move(OWNER, part._id, { type: 'in', qty: 4, branchId: SEED.secondBranchId })
    expect(received.statusCode, received.body).toBe(200)
    expect((await rowFor('XBS-ORG-2')).byBranch).toEqual({
      [SEED.mainBranchId]: 1,
      [SEED.secondBranchId]: 4,
    })
  })
})

describe('the cross-branch view', () => {
  it('shows a branch-scoped account every branch’s quantities, and no price or cost', async () => {
    await createPart('XBS-VIEW-1', 9)
    const view = await network(SECOND_STORE, '?q=XBS-VIEW-1')
    expect(view.viewerBranchId).toBe(SEED.secondBranchId)
    expect(view.branches.map((branch) => branch.id).sort()).toEqual([SEED.mainBranchId, SEED.secondBranchId].sort())
    // Homed at Riyadh, so `parts` hides it from Jeddah — the view does not.
    expect(view.rows).toHaveLength(1)
    expect(view.rows[0]).toMatchObject({ sku: 'XBS-VIEW-1', byBranch: { [SEED.mainBranchId]: 9 } })
    const serialized = JSON.stringify(view)
    expect(serialized).not.toMatch(/price|cost/i)
  })

  it('filters to parts low somewhere, matches the query literally, and pages', async () => {
    await createPart('XBS_LOW-1', 2, OWNER, { reorderLevel: 5 })
    await createPart('XBS_LOW-2', 50, OWNER, { reorderLevel: 5 })
    const low = await network(OWNER, '?q=XBS_LOW&low=true')
    expect(low.rows.map((row) => row.sku)).toEqual(['XBS_LOW-1'])
    // `_` is a literal underscore, not a wildcard.
    expect((await network(OWNER, '?q=XBSXLOW')).rows).toHaveLength(0)
    const paged = await network(OWNER, '?q=XBS_LOW&limit=1&offset=1')
    expect(paged.total).toBe(2)
    expect(paged.rows.map((row) => row.sku)).toEqual(['XBS_LOW-2'])
  })

  it('never shows another organization’s parts', async () => {
    await createPart('XBS-TENANT-1', 4, { role: 'owner', orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    expect((await network(OWNER, '?q=XBS-TENANT-1')).rows).toHaveLength(0)
    const theirs = await network({ role: 'owner', orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }, '?q=XBS-TENANT-1')
    expect(theirs.rows).toHaveLength(1)
    expect(theirs.branches.map((branch) => branch.id)).toEqual([SEED.otherBranchId])
  })

  it('is refused to suppliers and customers', async () => {
    expect((await call({ role: 'supplier' }, 'GET', '/api/v1/inventory/branch-stock')).statusCode).toBe(403)
    expect((await call({ role: 'customer' }, 'GET', '/api/v1/inventory/branch-stock')).statusCode).toBe(403)
  })

  it('returns nothing to the self and external scopes even at the SQL boundary', async () => {
    for (const scope of ['self', 'external'] as const) {
      const rows = await withTenant(
        harness.handle.db,
        {
          userId: '01JXBSSCOPEPROBE000000000A',
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          role: scope === 'self' ? 'customer' : 'supplier',
          scope,
        },
        (tx: Tx) => tx.execute(sql`select * from stock_network(null, false, 50, 0)`),
      )
      expect((rows as unknown as unknown[]).length, scope).toBe(0)
    }
  })
})

describe('the functions guard themselves', () => {
  async function sqlState(principal: Parameters<typeof withTenant>[1], statement: ReturnType<typeof sql>) {
    try {
      await withTenant(harness.handle.db, principal, (tx: Tx) => tx.execute(statement))
      return null
    } catch (error) {
      let current: unknown = error
      for (let depth = 0; current && depth < 5; depth += 1) {
        const candidate = current as { code?: string; cause?: unknown }
        if (typeof candidate.code === 'string') return candidate.code
        current = candidate.cause
      }
      return 'unknown'
    }
  }

  const storekeeper = {
    userId: '01JXBSGUARDPROBE00000000A',
    orgId: SEED.orgId,
    branchId: SEED.secondBranchId,
    role: 'parts' as const,
    scope: 'branch' as const,
  }

  it('refuses a direct call of the inner read, which takes its scope as an argument', async () => {
    expect(await sqlState(storekeeper, sql`select * from stock_network_rows('all', null, false, 50, 0)`)).toBe('42501')
  })

  it('refuses a branch-bound account taking stock off another branch’s shelf', async () => {
    const part = await createPart('XBS-GUARD-1', 3, { role: 'owner', branchId: null })
    expect((await move(OWNER, part._id, { type: 'transfer', qty: 3, fromBranchId: null, toBranchId: SEED.mainBranchId })).statusCode).toBe(200)
    expect(
      await sqlState(storekeeper, sql`select part_branch_stock_apply(${part._id}, ${SEED.mainBranchId}, -1)`),
    ).toBe('42501')
    expect((await rowFor('XBS-GUARD-1')).byBranch).toEqual({ [SEED.mainBranchId]: 3 })
  })
})

describe('only the function writes the split', () => {
  it('refuses direct writes from the application role', async () => {
    const owner = { userId: '01JXBSWRITEPROBE00000000A', orgId: SEED.orgId, branchId: null, role: 'owner' as const, scope: 'all' as const }
    for (const statement of [
      sql`update part_branch_stock set on_hand = on_hand + 100`,
      sql`delete from part_branch_stock`,
      sql`insert into part_branch_stock (org_id, part_id, branch_id, on_hand) values (${SEED.orgId}, 'x', ${SEED.mainBranchId}, 1)`,
    ]) {
      let code: string | null = null
      try {
        await withTenant(harness.handle.db, owner, (tx: Tx) => tx.execute(statement))
      } catch (error) {
        let current: unknown = error
        for (let depth = 0; current && depth < 5 && !code; depth += 1) {
          const candidate = current as { code?: string; cause?: unknown }
          if (typeof candidate.code === 'string') code = candidate.code
          current = candidate.cause
        }
      }
      expect(code).toBe('42501')
    }
  })
})
