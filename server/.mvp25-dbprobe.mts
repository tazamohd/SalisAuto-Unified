// MVP-25 scratch probe (untracked scratch, same convention as .mvp14-dbprobe.cjs):
// can we reach the configured database, and as which roles? Prints NO secret
// material — only user/host/port/db names and booleans.
import postgres from 'postgres'

function parse(url: string | undefined) {
  if (!url) return null
  try {
    const u = new URL(url)
    return {
      user: u.username,
      host: u.hostname,
      port: u.port || '5432',
      db: u.pathname.replace(/^\//, ''),
      ssl: u.searchParams.get('sslmode') ?? '',
    }
  } catch {
    return { error: 'unparseable' }
  }
}

for (const name of ['DATABASE_ADMIN_URL', 'DATABASE_URL', 'BACKUP_DATABASE_URL'] as const) {
  const info = parse(process.env[name])
  console.log(name, JSON.stringify(info))
  if (!info || 'error' in info) continue
  const sql = postgres(process.env[name]!, { max: 1 })
  try {
    const r = await sql`select current_user::text as u, current_setting('server_version') as v`
    const m = await sql`select count(*)::int as n from drizzle.__drizzle_migrations`
    console.log(`  OK user=${r[0].u} server=${r[0].v} migrations=${m[0].n}`)
  } catch (e) {
    console.log(`  FAIL ${(e as Error).message}`)
  } finally {
    await sql.end({ timeout: 3 }).catch(() => {})
  }
}
