const fs = require('node:fs')
const path = require('node:path')
let env = {}
for (const line of fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const u = env.DATABASE_ADMIN_URL || env.DATABASE_URL
if (!u) { console.log('NO_DB_ENV'); process.exit(0) }
const postgres = require('postgres')
const sql = postgres(u, { max: 1, connect_timeout: 5, onnotice() {} })
sql`select current_database() as db`
  .then((r) => { console.log('DB_OK', r[0].db); return sql.end() })
  .catch((e) => { console.log('DB_ERR', e.code || e.message); return sql.end() })
