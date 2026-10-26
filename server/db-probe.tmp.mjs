// One-shot: does the server's configured database answer, and is it migrated?
// Reads server/.env for the real URLs; never prints the password.
import { readFileSync } from 'node:fs'
import postgres from 'postgres'

const env = readFileSync(new URL('./.env', import.meta.url), 'utf8')
const value = (name) =>
  env
    .split(/\r?\n/)
    .find((line) => line.startsWith(`${name}=`))
    ?.slice(name.length + 1)
    .trim()
const url = value('DATABASE_URL')
const admin = value('DATABASE_ADMIN_URL')

for (const [label, target] of [
  ['DATABASE_URL', url],
  ['DATABASE_ADMIN_URL', admin],
]) {
  if (!target) {
    console.log(label, 'not set')
    continue
  }
  try {
    const sql = postgres(target, { connect_timeout: 5, max: 1 })
    const [row] = await sql`select current_database() as db, current_user as usr`
    const [tables] = await sql`select count(*)::int as n from information_schema.tables where table_schema = 'public'`
    const [policies] = await sql`select count(*)::int as n from pg_policies where schemaname = 'public'`
    console.log(
      label,
      '→ OK',
      row.db,
      'as',
      row.usr,
      '| public tables:',
      tables.n,
      '| RLS policies:',
      policies.n,
    )
    await sql.end()
  } catch (err) {
    console.log(label, '→ FAIL:', err.message?.slice(0, 140))
  }
}
