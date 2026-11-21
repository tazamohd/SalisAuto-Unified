// MVP-08 DB reachability probe: prints pass/fail facts only, never credentials.
import { loadDotEnvFile, loadEnv } from '../../../../server/src/env'
import postgres from '../../../../server/node_modules/postgres/src/index.js'

loadDotEnvFile()
const env = loadEnv()
for (const key of ['DATABASE_ADMIN_URL', 'DATABASE_URL']) {
  const url = key === 'DATABASE_ADMIN_URL' ? env.DATABASE_ADMIN_URL : env.DATABASE_URL
  if (!url) { console.log(`${key}: unset`); continue }
  const sql = postgres(url, { max: 1, connect_timeout: 5, onnotice: () => {} })
  try {
    await sql`select 1`
    const role = await sql`select current_user as name, rolsuper, rolbypassrls, rolcreaterole, rolinherit from pg_roles where rolname = current_user`
    console.log(`${key}: reachable; role=${JSON.stringify(role[0])}`)
  } catch (e) {
    console.log(`${key}: REFUSED — ${e.message.slice(0, 160)}`)
  } finally {
    await sql.end({ timeout: 5 })
  }
}
