/** Drains every organization's due ZATCA submissions, by hand. The API does
 *  the same by itself, shortly after start and every five minutes
 *  (`src/jobs/zatca-drain.ts`), so no cron entry is needed: this is for an
 *  operator who has just fixed the cause of a backlog and will not wait, or
 *  whose API is down.
 *
 *      npm run zatca:drain
 *
 *  Finding which organizations have due rows is the one cross-tenant read,
 *  and it reads nothing but org ids: it runs here, in an operations script on
 *  the admin connection under the platform scope (as `migrate.ts` and
 *  `seed.ts` do), never on the request path. Each org's rows are then submitted by
 *  `ZatcaService.drain` on the application connection under that org's own
 *  tenant context, exactly as the in-process scheduler does. */
import { sql } from 'drizzle-orm'
import { createDb } from '../src/db/client'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { loadIntegrationConfig } from '../src/integrations/config'
import { ZatcaService } from '../src/zatca/service'

loadDotEnvFile()
const env = loadEnv()
const config = loadIntegrationConfig()
if (!config.zatcaConfigured) {
  console.error(
    config.ZATCA_MODE === 'off'
      ? 'ZATCA_MODE is off; nothing to drain.'
      : `ZATCA is not configured (missing: ${config.zatcaMissing.join(', ')}).`,
  )
  process.exit(config.ZATCA_MODE === 'off' ? 0 : 1)
}

/* Only the admin role may take the platform scope here; falling back to the
 * application DSN would quietly run the runtime role cross-tenant. */
if (!env.DATABASE_ADMIN_URL) {
  console.error('DATABASE_ADMIN_URL is required: only the admin connection lists due orgs across tenants.')
  process.exit(1)
}
const admin = createDb(env.DATABASE_ADMIN_URL, 1)
const app = createDb(env.DATABASE_URL, 2)
try {
  const orgs = await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    const rows = (await tx.execute(
      sql`select distinct org_id from zatca_submissions where status = 'pending' and next_attempt_at <= now()`,
    )) as unknown as { org_id: string }[]
    return rows.map((r) => r.org_id)
  })
  const zatca = new ZatcaService(config, app.db, null)
  let failures = 0
  let broken = 0
  for (const orgId of orgs) {
    /* One org failing (a KEK that no longer opens its key, a bad row) must
     * not stop every org after it from meeting its 24-hour deadline. */
    try {
      const results = await zatca.drain(orgId)
      for (const r of results) {
        if (r.outcome === 'retry') failures += 1
        console.log(JSON.stringify({ orgId, submission: r.submissionId, outcome: r.outcome, status: r.status }))
      }
    } catch (err) {
      broken += 1
      console.error(JSON.stringify({ orgId, error: err instanceof Error ? err.message : String(err) }))
    }
  }
  zatca.close()
  console.log(`drained ${orgs.length} organization(s); ${failures} submission(s) left for retry; ${broken} org(s) failed`)
  if (broken > 0) process.exitCode = 1
} finally {
  await admin.close()
  await app.close()
}
