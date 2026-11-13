/** `GET /system/status` — the one read behind the System Status screen.
 *
 *  Everything here is a fact the server can actually read: whether the
 *  database answers, the newest `system_health` sample (if anything has ever
 *  written one), the tenant's last retention run and last restore drill, and
 *  how the Integration Center's catalog is doing. Anything the server has no
 *  source for is absent rather than zero — `health` is null, not a healthy
 *  default, and the screen says plainly that nothing has recorded a sample.
 */
import { z } from 'zod'
import { isoDateTime } from '../primitives'

export const systemStatusHealth = z.object({
  sampledAt: isoDateTime,
  uptimePct: z.number().nullable(),
  queueDepth: z.number().int().nullable(),
  errorRatePct: z.number().nullable(),
  activeSessions: z.number().int().nullable(),
  notes: z.string().nullable(),
})
export type SystemStatusHealth = z.infer<typeof systemStatusHealth>

export const systemStatusRetentionRun = z.object({
  startedAt: isoDateTime,
  finishedAt: isoDateTime.nullable(),
  trigger: z.string(),
  status: z.string(),
  classesFailed: z.number().int().min(0),
})
export type SystemStatusRetentionRun = z.infer<typeof systemStatusRetentionRun>

export const systemStatusBackupDrill = z.object({
  drilledAt: isoDateTime,
  outcome: z.enum(['pass', 'fail']),
})
export type SystemStatusBackupDrill = z.infer<typeof systemStatusBackupDrill>

export const systemStatus = z.object({
  checkedAt: isoDateTime,
  database: z.object({ ready: z.boolean() }),
  health: systemStatusHealth.nullable(),
  retention: systemStatusRetentionRun.nullable(),
  backupDrill: systemStatusBackupDrill.nullable(),
  integrations: z.object({
    total: z.number().int().min(0),
    /** Last health check passed. */
    healthy: z.number().int().min(0),
    /** Last health check failed. */
    failing: z.number().int().min(0),
    /** No health check has run yet. */
    unchecked: z.number().int().min(0),
  }),
})
export type SystemStatus = z.infer<typeof systemStatus>
