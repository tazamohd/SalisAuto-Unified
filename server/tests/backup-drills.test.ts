/** `GET /backup/drills` / `POST /backup/drills` (BLK-013, pack AH1).
 *
 *  `docs/BACKUP_RESTORE.md` §4: "A drill with no recorded result did not
 *  happen." These pin that the empty state is reported as the release blocker
 *  it is, that a recorded drill is stamped with its real performer, that the
 *  ledger is append-only at the database, and that the read is the tenant's own
 *  owner's — nobody else's, the platform operator included.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import { withTenant, type Principal } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

const OWNER = '01JDRILLOWNER0000000000001'

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

const DRILL = {
  drilledAt: '2026-09-20T09:30:00+03:00',
  backupLabel: 'pg-full-2026-09-19',
  restoreTarget: 'staging-restore-01 (PostgreSQL 16)',
  durationSeconds: 1260,
  rowsVerified: 184_220,
  outcome: 'pass',
  notes: 'GET /ready returned ready; rbac-lab passed.',
}

interface DrillsBody {
  drills: { id: string; outcome: string; performedBy: string; performedByName: string | null; rowsVerified: number }[]
  latest: { id: string } | null
  lastPass: { id: string } | null
  releaseBlocker: boolean
  scheduleTracked: boolean
  sizeTracked: boolean
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('restore-drill results', () => {
  it('reports no drill as a release blocker, and names schedule and size as untracked', async () => {
    const res = await call('GET', '/backup/drills', await harness.token('owner', { sub: OWNER }))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as DrillsBody
    expect(body.drills).toEqual([])
    expect(body.latest).toBeNull()
    expect(body.releaseBlocker).toBe(true)
    expect(body.scheduleTracked).toBe(false)
    expect(body.sizeTracked).toBe(false)
  })

  it('a failed drill is recorded but does not clear the blocker', async () => {
    const owner = await harness.token('owner', { sub: OWNER })
    const res = await call('POST', '/backup/drills', owner, { ...DRILL, outcome: 'fail', notes: 'WAL gap at 03:12' })
    expect(res.statusCode, res.body).toBe(201)
    const body = (await call('GET', '/backup/drills', owner)).json() as DrillsBody
    expect(body.drills).toHaveLength(1)
    expect(body.releaseBlocker).toBe(true)
  })

  it('a passing drill clears it, stamped with the caller as performer rather than a typed name', async () => {
    const owner = await harness.token('owner', { sub: OWNER, name: 'Abdullah Al-Salis' })
    const res = await call('POST', '/backup/drills', owner, DRILL)
    expect(res.statusCode, res.body).toBe(201)
    const created = res.json() as { id: string; performedBy: string; performedByName: string; rowsVerified: number }
    expect(created.performedBy).toBe(OWNER)
    expect(created.performedByName).toBe('Abdullah Al-Salis')
    expect(created.rowsVerified).toBe(184_220)

    const body = (await call('GET', '/backup/drills', owner)).json() as DrillsBody
    expect(body.releaseBlocker).toBe(false)
    expect(body.lastPass?.id).toBe(created.id)
    expect(body.latest?.id).toBe(created.id)
  })

  it('refuses a performer supplied in the body, a bad outcome, negative figures and a future date', async () => {
    const owner = await harness.token('owner', { sub: OWNER })
    for (const bad of [
      { ...DRILL, performedBy: '01JSOMEONEELSE000000000001' },
      { ...DRILL, outcome: 'partial' },
      { ...DRILL, durationSeconds: -1 },
      { ...DRILL, rowsVerified: -5 },
      { ...DRILL, backupLabel: '' },
      { ...DRILL, drilledAt: '2099-01-01T00:00:00Z' },
      { ...DRILL, drilledAt: 'yesterday' },
    ]) {
      const res = await call('POST', '/backup/drills', owner, bad)
      expect(res.statusCode, JSON.stringify(bad)).toBe(400)
    }
  })

  it("is readable and recordable by the tenant's own owner only", async () => {
    const owner = await harness.token('owner')
    expect((await call('GET', '/backup/drills', owner)).statusCode).toBe(200)
    /* superadmin (the platform operator) and the all-access test account hold
     * the module but are not the business's owner. */
    const refused: RoleId[] = ['superadmin', 'test', 'manager', 'accountant', 'advisor', 'hr', 'technician', 'frontdesk', 'customer']
    for (const role of refused) {
      const bearer = await harness.token(role)
      expect((await call('GET', '/backup/drills', bearer)).statusCode, role).toBe(403)
      expect((await call('POST', '/backup/drills', bearer, DRILL)).statusCode, role).toBe(403)
    }
  })

  it('refuses the platform scope at the database, not only at the route', async () => {
    /* Straight through the app role with a platform context, bypassing the
     * route's owner check: r_not_platform must still return nothing and refuse
     * an insert, even though p_tenant alone would let platform see every org. */
    const platform: Principal = {
      userId: '01JDRILLPLATFORM0000000001',
      orgId: SEED.orgId,
      branchId: null,
      role: 'superadmin',
      scope: 'platform',
    }
    const seen = (await withTenant(harness.handle.db, platform, (tx) =>
      tx.execute(sql`select count(*)::int as n from backup_drill_results`),
    )) as unknown as { n: number }[]
    expect(seen[0]?.n).toBe(0)
    const ownerView = (await withTenant(
      harness.handle.db,
      { userId: OWNER, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' },
      (tx) => tx.execute(sql`select count(*)::int as n from backup_drill_results`),
    )) as unknown as { n: number }[]
    expect(ownerView[0]?.n, 'the owner still sees the recorded drills').toBeGreaterThan(0)
    const insert = await withTenant(harness.handle.db, platform, (tx) =>
      tx.execute(sql`insert into backup_drill_results
        (id, org_id, drilled_at, performed_by, backup_label, restore_target, duration_seconds, rows_verified, outcome)
        values ('01JDRILLPLATFORMROW0000001', ${SEED.orgId}, now(), ${platform.userId}, 'x', 'y', 1, 1, 'pass')`),
    ).then(
      () => null,
      (error: unknown) => error as { message?: string; cause?: { message?: string } },
    )
    expect(insert, 'the platform insert was refused').not.toBeNull()
    expect(`${insert?.message} ${insert?.cause?.message ?? ''}`).toMatch(/row-level security/)
  })

  it('never shows another tenant its drills', async () => {
    const stranger = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const body = (await call('GET', '/backup/drills', stranger)).json() as DrillsBody
    expect(body.drills).toEqual([])
    expect(body.releaseBlocker).toBe(true)
  })

  it('is append-only: UPDATE, DELETE and TRUNCATE are refused by the database', async () => {
    for (const statement of [
      sql`update backup_drill_results set outcome = 'pass'`,
      sql`delete from backup_drill_results`,
      sql`truncate backup_drill_results`,
    ]) {
      /* The driver error is wrapped by drizzle; the trigger's own message is
       * on the cause. */
      const failure = await withAuthPlane(admin.db, (tx) => tx.execute(statement)).then(
        () => null,
        (error: unknown) => error as { message?: string; cause?: { message?: string } },
      )
      expect(failure, 'the statement was refused').not.toBeNull()
      expect(`${failure?.message} ${failure?.cause?.message ?? ''}`).toMatch(/append-only/)
    }
    const rows = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select count(*)::int as n from backup_drill_results`),
    )) as unknown as { n: number }[]
    expect(rows[0]?.n).toBe(2)
  })

  it('writes an audit entry for each recorded drill', async () => {
    const rows = (await withAuthPlane(admin.db, (tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where entity = 'backup_drill_result' and action = 'create'`),
    )) as unknown as { n: number }[]
    expect(rows[0]?.n).toBe(2)
  })
})
