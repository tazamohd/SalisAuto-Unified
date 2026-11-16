// One-shot: is there a usable Postgres on 5432 as well as the 55432 relay?
import { readFileSync } from 'node:fs'
import postgres from 'postgres'

const env = readFileSync(new URL('./.env', import.meta.url), 'utf8')
const value = (name) =>
  env
    .split(/\r?\n/)
    .find((line) => line.startsWith(`${name}=`))
    ?.slice(name.length + 1)
    .trim()

const targets = []
for (const name of ['DATABASE_URL', 'DATABASE_ADMIN_URL']) {
  const raw = value(name)
  if (!raw) continue
  targets.push([name + ' @5432', raw.replace(':55432/', ':5432/')])
  targets.push([name + ' @55432', raw])
}

for (const [label, url] of targets) {
  try {
    const sql = postgres(url, { connect_timeout: 5, max: 1 })
    const [row] = await sql`select current_database() as db, current_user as usr`
    const [tables] = await sql`select count(*)::int as n from information_schema.tables where table_schema = 'public'`
    console.log(label, '→ OK', row.db, 'as', row.usr, '| tables:', tables.n)
    await sql.end()
  } catch (err) {
    console.log(label, '→ FAIL:', err.message?.slice(0, 110))
  }
}
