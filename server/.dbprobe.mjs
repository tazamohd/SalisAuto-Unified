import postgres from 'postgres'
import fs from 'node:fs'
const env = Object.fromEntries(fs.readFileSync('.env','utf8').split(/\r?\n/).filter(l=>/^[A-Z0-9_]+=/.test(l)).map(l=>{const i=l.indexOf('=');return [l.slice(0,i), l.slice(i+1)]}))
const strip = (u) => u ? u.replace(/:\/\/([^:]+):[^@]*@/, '://$1:<redacted>@') : '(unset)'
for (const n of ['DATABASE_URL','DATABASE_ADMIN_URL']) {
  const u = env[n]
  if (!u) { console.log(n, '(unset)'); continue }
  const sql = postgres(u, { max: 1, connect_timeout: 8, onnotice: () => {} })
  try {
    const r = await sql`select current_database() db, current_user usr, (select rolbypassrls from pg_roles where rolname = current_user) bypass, (select rolsuper from pg_roles where rolname = current_user) sup, (select count(*) from pg_tables where schemaname='public') tables`
    console.log(n, strip(u), JSON.stringify(r[0]))
  } catch (e) { console.log(n, strip(u), 'ERR', e.message) } finally { await sql.end({ timeout: 1 }) }
}

