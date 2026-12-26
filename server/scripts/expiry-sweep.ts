/** Sweeps every tenant on the platform for expiring documents (MM-02).
 *
 *      npm run expiry:sweep
 *
 * Run it from cron, once a day. The in-process scheduler
 * (`jobs/document-expiry.ts`) keeps the tenants that have opened the expiry
 * screen up to date between runs; this script is what reaches the ones that
 * have not, because the job discovers a tenant by the settings row that the
 * tenant's own first read writes — a tenant whose staff never open the
 * dashboard has no such row, and no row means no sweep.
 *
 * **Finding which tenants have documents is the one cross-tenant read, and it
 * reads nothing but org ids.** It runs here, in an operations script on the
 * admin connection under the platform scope (as `migrate.ts` and `seed.ts`
 * do), never on the request path — `tests/isolation.test.ts` fences platform
 * scope out of `src/`. Each tenant's documents are then read, and its alerts
 * written, under that tenant's own context, exactly as the in-process
 * scheduler does.
 *
 * The alerts carry a unique index, so running this twice raises nothing the
 * second time: the second run reports the thresholds it skipped.
 */
import { sql } from 'drizzle-orm'
import { createDb } from '../src/db/client'
import { loadDotEnvFile, loadEnv } from '../src/env'
import { sweepExpiry } from '../src/expiry/engine'
import { loadIntegrationConfig } from '../src/integrations/config'
import { tenantDay } from '../src/jobs/document-expiry'
import { createNotifier } from '../src/notifications/events'
import { pushTransportFor } from '../src/notifications/push'

loadDotEnvFile()
const env = loadEnv()
const config = loadIntegrationConfig()

/* Only the admin role may take the platform scope here; falling back to the
 * application DSN would quietly run the runtime role cross-tenant. */
if (!env.DATABASE_ADMIN_URL) {
  console.error('DATABASE_ADMIN_URL is required: only the admin connection lists the tenants to sweep.')
  process.exit(1)
}

const admin = createDb(env.DATABASE_ADMIN_URL, 1)
const app = createDb(env.DATABASE_URL, 2)
try {
  /* The tenants worth sweeping: the ones that hold a paper or a driver, and
   * are still open for business. A suspended tenant's documents are still
   * read — they do not stop expiring while the account sleeps — but the
   * alerts it would receive are noise, so only active tenants are swept. */
  const orgs = await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    const rows = (await tx.execute(sql`
      select o.id as org_id
        from organizations o
       where o.deleted_at is null
         and o.status = 'active'
         and (
           exists (
             select 1 from vehicle_documents d
              where d.org_id = o.id and d.deleted_at is null
           )
           or exists (
             select 1 from drivers dr
              where dr.org_id = o.id and dr.deleted_at is null
           )
           or exists (
             select 1 from employee_certificates c
              where c.org_id = o.id and c.deleted_at is null and c.status = 'active'
           )
         )
       order by o.id
    `)) as unknown as { org_id: string }[]
    return rows.map((r) => r.org_id)
  })

  const notifier = createNotifier({ db: app.db, push: pushTransportFor(config) })
  let raised = 0
  let broken = 0

  for (const orgId of orgs) {
    /* One tenant failing (a malformed document, a broken row) must not stop
     * every other workshop's alerts from being raised. */
    try {
      const today = await tenantDay(app.db, orgId)
      const result = await sweepExpiry({ db: app.db, notifier }, { orgId, today })
      raised += result.raised
      console.log(
        JSON.stringify({ orgId, items: result.items, raised: result.raised, skipped: result.skipped }),
      )
    } catch (err) {
      broken += 1
      console.error(JSON.stringify({ orgId, error: err instanceof Error ? err.message : String(err) }))
    }
  }

  console.log(`swept ${orgs.length} organization(s); ${raised} alert(s) raised; ${broken} org(s) failed`)
  if (broken > 0) process.exitCode = 1
} finally {
  await admin.close()
  await app.close()
}
