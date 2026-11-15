/** `GET /system/status` — what the System Status screen reads.
 *
 *  One read, four sources, none invented: a `select 1` for database readiness,
 *  the newest `system_health` sample (the table has no writer in this build, so
 *  it is usually null — and null is what the screen is told), the tenant's
 *  newest retention run and restore drill, and the Integration Center's own
 *  per-entry health. `/health` and `/ready` stay the unauthenticated probes; this
 *  is the administrator's view and needs `settings:v`.
 *
 *  The restore drill is reduced to when and pass/fail. Its target, label and
 *  notes belong to the owner-only `/backup/drills` read, and this route is
 *  open to every role that can view settings.
 */
import type { FastifyInstance } from 'fastify'
import { desc, sql } from 'drizzle-orm'
import type { SystemStatus } from '@salis/contract'
import type { Database } from '../db/client'
import { backupDrillResults, retentionRuns, systemHealth } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { forbidden } from '../http/errors'
import { principalOf } from '../http/context'
import { listIntegrations } from '../integrations/center/service'
import { requirePermission } from '../security/permissions'

function requireStaff(principal: Principal): void {
  if (principal.scope === 'self' || principal.scope === 'external') {
    throw forbidden('System status is an administrator view.')
  }
}

const iso = (value: Date | string): string => new Date(value).toISOString()

export function registerSystemStatusRoutes(app: FastifyInstance, deps: { db: Database }): void {
  app.get('/system/status', async (request): Promise<SystemStatus> => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'settings', 'v')

    try {
      await deps.db.execute(sql`select 1`)
    } catch (error) {
      app.log.error({ err: error }, 'system status: database probe failed')
      /* A failed probe makes every remaining source unavailable. Returning the
       * contracted unhealthy snapshot keeps the board explicit; continuing into
       * withTenant would turn the intended `ready: false` answer into a 500. */
      return {
        checkedAt: new Date().toISOString(),
        database: { ready: false },
        health: null,
        retention: null,
        backupDrill: null,
        integrations: { total: 0, healthy: 0, failing: 0, unchecked: 0 },
      }
    }

    return withTenant(deps.db, principal, async (tx) => {
      const [sample] = await tx.select().from(systemHealth).orderBy(desc(systemHealth.ts)).limit(1)
      const [run] = await tx.select().from(retentionRuns).orderBy(desc(retentionRuns.startedAt)).limit(1)
      const [drill] = await tx
        .select()
        .from(backupDrillResults)
        .orderBy(desc(backupDrillResults.drilledAt), desc(backupDrillResults.createdAt))
        .limit(1)
      const catalog = await listIntegrations(tx, principal.orgId)

      let healthy = 0
      let failing = 0
      let unchecked = 0
      for (const row of catalog.integrations) {
        if (row.health === null) unchecked += 1
        else if (row.health.ok) healthy += 1
        else failing += 1
      }

      return {
        checkedAt: new Date().toISOString(),
        database: { ready: true },
        health: sample
          ? {
              sampledAt: iso(sample.ts),
              uptimePct: sample.uptimePct ?? null,
              queueDepth: sample.queueDepth ?? null,
              errorRatePct: sample.errorRatePct ?? null,
              activeSessions: sample.activeSessions ?? null,
              notes: sample.notes ?? null,
            }
          : null,
        retention: run
          ? {
              startedAt: iso(run.startedAt),
              finishedAt: run.finishedAt ? iso(run.finishedAt) : null,
              trigger: run.trigger,
              status: run.status,
              classesFailed: run.classesFailed,
            }
          : null,
        backupDrill: drill
          ? { drilledAt: iso(drill.drilledAt), outcome: drill.outcome === 'pass' ? 'pass' : 'fail' }
          : null,
        integrations: { total: catalog.integrations.length, healthy, failing, unchecked },
      }
    })
  })
}
