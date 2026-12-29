/** System status rules: what the System Status screen is told when the
 *  database answers, and what it is told when it does not.
 *
 *  `readStatus` takes the caller's `tx` (opened by `withTenant()` in the
 *  route). Queries live in `system-status.repository.ts`. The staff-only check
 *  and the `settings:v` grant are made in the route before any of this runs;
 *  the "why" — four sources, none invented, and the drill reduced to when and
 *  pass/fail — is written at the top of `routes/system-status.ts`.
 */
import type { SystemStatus } from '@salis/contract'
import type { Database } from '../../db/client'
import type { Principal, Tx } from '../../db/tenant'
import { listIntegrations } from '../../integrations/center/service'
import { cardGatewayRecord } from '../payments/card-account.service'
import * as repo from './system-status.repository'

const iso = (value: Date | string): string => new Date(value).toISOString()

/** The readiness probe; throws when the database cannot answer. */
export function probeDatabase(db: Database): Promise<void> {
  return repo.pingDatabase(db)
}

/** The probe is the one source that can be read without the tenant
 *  transaction. When it fails, that transaction would fail too — and a 500
 *  tells the administrator "the status route is broken" where the honest
 *  answer is "the database is down and nothing below it is known". Every
 *  other source is reported as unread rather than guessed: an empty board
 *  that says null is a claim, and a healthy-looking default would be a
 *  lie the screen cannot check. */
export function unreadStatus(): SystemStatus {
  return {
    checkedAt: new Date().toISOString(),
    database: { ready: false },
    health: null,
    retention: null,
    backupDrill: null,
    integrations: { total: 0, healthy: 0, failing: 0, unchecked: 0 },
  }
}

/** Every source, read once the probe has answered. */
export async function readStatus(tx: Tx, principal: Principal): Promise<SystemStatus> {
  // system_health is platform-owned (draft 0156: platform_only). A tenant
  // scope reads zero rows under that policy, so only a platform principal
  // queries it; everyone else gets the same null the screen already handles.
  const sample = principal.scope === 'platform' ? await repo.latestHealthSample(tx) : undefined
  const run = await repo.latestRetentionRun(tx)
  const drill = await repo.latestRestoreDrill(tx)
  const catalog = await listIntegrations(tx, principal.orgId, await cardGatewayRecord(tx, principal.orgId))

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
}
