/** `GET /system/status` (Workshop Flow · System Status screen).
 *
 *  The board must report what the database holds and nothing it does not: an
 *  empty tenant gets nulls, not a healthy default; a recorded retention run,
 *  restore drill and health sample come back as recorded; the restore drill is
 *  reduced to when and pass/fail; and the route needs `settings:v` on a staff
 *  principal.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { RoleId, SystemStatus } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let admin: DbHandle

function status(bearer: string | null) {
  return harness.app.inject({
    method: 'GET',
    url: '/api/v1/system/status',
    ...(bearer ? { headers: { authorization: `Bearer ${bearer}` } } : {}),
  })
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('GET /system/status', () => {
  it('reports readiness and names every empty source as null rather than healthy', async () => {
    const res = await status(await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as SystemStatus
    expect(body.database.ready).toBe(true)
    expect(body.health).toBeNull()
    expect(body.retention).toBeNull()
    expect(body.backupDrill).toBeNull()
    expect(body.integrations.total).toBeGreaterThan(0)
    expect(body.integrations.healthy + body.integrations.failing + body.integrations.unchecked).toBe(
      body.integrations.total,
    )
    expect(Number.isNaN(Date.parse(body.checkedAt))).toBe(false)
  })

  it('returns the newest health sample, retention run and restore drill, the drill without its notes or target', async () => {
    await withAuthPlane(admin.db, async (tx) => {
      await tx.execute(sql`insert into system_health (id, ts, uptime_pct, queue_depth, error_rate_pct, active_sessions, notes)
        values ('01JSYSHEALTHOLD00000000001', '2026-01-01T00:00:00Z', 90, 9, 9, 9, 'old'),
               ('01JSYSHEALTHNEW00000000001', '2026-10-01T00:00:00Z', 99.9, 3, 0.2, 12, 'steady')`)
      await tx.execute(sql`insert into retention_runs (id, org_id, trigger, status, started_at, finished_at, classes_failed)
        values ('01JSYSRETOLD000000000001', ${SEED.orgId}, 'schedule', 'completed', '2026-09-01T01:00:00Z', '2026-09-01T01:01:00Z', 0),
               ('01JSYSRETNEW000000000001', ${SEED.orgId}, 'manual', 'completed', '2026-10-02T01:00:00Z', '2026-10-02T01:01:00Z', 2)`)
      await tx.execute(sql`insert into backup_drill_results
        (id, org_id, drilled_at, performed_by, backup_label, restore_target, duration_seconds, rows_verified, outcome, notes)
        values ('01JSYSDRILL00000000000001', ${SEED.orgId}, '2026-09-20T09:30:00Z', '01JSYSDRILLER00000000001', 'pg-full', 'staging-restore-01', 1200, 10, 'fail', 'secret-note')`)
    })

    const res = await status(await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as SystemStatus
    // system_health is platform-owned; a tenant owner never sees the sample (see the platform test below).
    expect(body.health).toBeNull()
    expect(body.retention).toMatchObject({ trigger: 'manual', status: 'completed', classesFailed: 2 })
    expect(body.retention?.startedAt).toBe('2026-10-02T01:00:00.000Z')
    expect(body.backupDrill).toEqual({ drilledAt: '2026-09-20T09:30:00.000Z', outcome: 'fail' })
    expect(res.body).not.toContain('secret-note')
    expect(res.body).not.toContain('staging-restore-01')
  })

  it('shows the newest system_health sample only to a platform principal, never to a tenant owner', async () => {
    const platform = (await status(await harness.token('superadmin'))).json() as SystemStatus
    expect(platform.health).toMatchObject({ uptimePct: 99.9, queueDepth: 3, errorRatePct: 0.2, activeSessions: 12, notes: 'steady' })
    expect(platform.health?.sampledAt).toBe('2026-10-01T00:00:00.000Z')

    const tenant = (await status(await harness.token('owner'))).json() as SystemStatus
    expect(tenant.health).toBeNull()
  })

  it("never shows another tenant's retention run or restore drill", async () => {
    const stranger = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const body = (await status(stranger)).json() as SystemStatus
    expect(body.retention).toBeNull()
    expect(body.backupDrill).toBeNull()
  })

  it('is open to a role holding settings:v and refused to the rest', async () => {
    expect((await status(await harness.token('manager'))).statusCode).toBe(200)
    const refused: RoleId[] = ['advisor', 'technician', 'accountant', 'hr', 'frontdesk', 'customer']
    for (const role of refused) {
      expect((await status(await harness.token(role))).statusCode, role).toBe(403)
    }
    expect((await status(null)).statusCode).toBe(401)
  })

  it('answers with the board, not an error, when the database is down', async () => {
    /* The probe is `deps.db.execute(sql`select 1`)`; everything else on the
     * request path runs through transactions. A handle whose `execute` throws
     * only for the probe isolates the one failure this route owns: before the
     * fix it fell into `withTenant` and the board came back a 500, telling the
     * administrator the route was broken rather than that the database was. */
    const isProbe = (query: unknown): boolean => {
      const chunks = (query as { queryChunks?: { value?: string | string[] }[] } | null)?.queryChunks
      const first = chunks?.[0]?.value
      const text = Array.isArray(first) ? first.join('') : first
      return typeof text === 'string' && /^select\s+1;?\s*$/i.test(text)
    }
    const real = harness.handle.db
    const outage = new Proxy(real, {
      get(target, prop, receiver) {
        if (prop !== 'execute') return Reflect.get(target, prop, receiver)
        return async (query: unknown, ...rest: unknown[]) => {
          if (isProbe(query)) throw new Error('simulated outage: database unreachable')
          return (target.execute as (q: unknown, ...r: unknown[]) => unknown)(query, ...rest)
        }
      },
    })
    const app = await buildApp({ db: outage, env: harness.env })
    try {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/system/status',
        headers: { authorization: `Bearer ${await harness.token('owner')}` },
      })
      expect(res.statusCode, res.body).toBe(200)
      const body = res.json() as SystemStatus
      expect(body.database.ready).toBe(false)
      /* Every other source is unknown, not healthy: the route says null
       * rather than a default it could not read. */
      expect(body.health).toBeNull()
      expect(body.retention).toBeNull()
      expect(body.backupDrill).toBeNull()
      expect(body.integrations).toEqual({ total: 0, healthy: 0, failing: 0, unchecked: 0 })
      expect(Number.isNaN(Date.parse(body.checkedAt))).toBe(false)
    } finally {
      await app.close()
    }
  })
})
