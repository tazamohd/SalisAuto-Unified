// MVP-08 DB reachability probe: prints pass/fail facts only, never credentials.
import postgres from 'postgres'
import { loadDotEnvFile, loadEnv } from '../src/env'

loadDotEnvFile()
const env = loadEnv()
for (const key of ['DATABASE_ADMIN_URL', 'DATABASE_URL']) {
  const url = key === 'DATABASE_ADMIN_URL' ? env.DATABASE_ADMIN_URL : env.DATABASE_URL
  if (!url) { console.log(`${key}: unset`); continue }
  const target = new URL(url.replace(/^postgres(ql)?:\/\//, 'http://').replace(/^http:\/\/[^@]*@/, 'http://'))
  console.log(`${key}: host=${target.hostname} port=${target.port || '5432'} dbname=${target.pathname.replace('/', '')}`)
  for (const port of [Number(target.port || 5432), 5432]) {
    const sql = postgres(url, { max: 1, connect_timeout: 5, port, onnotice: () => {} })
    try {
      await sql`select 1`
      const role = await sql`select current_user as name, rolsuper, rolbypassrls, rolcreaterole, rolinherit from pg_roles where rolname = current_user`
      console.log(`${key} @${port}: reachable; role=${JSON.stringify(role[0])}`)
    } catch (e) {
      const err = e as { code?: string; name?: string; message?: string }
      console.log(`${key} @${port}: REFUSED — code=${err.code ?? '?'} name=${err.name ?? '?'} msg=${(err.message ?? '').slice(0, 100)}`)
    } finally {
      await sql.end({ timeout: 5 })
    }
    if (Number(target.port || 5432) === 5432) break
  }
}
