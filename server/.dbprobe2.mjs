import fs from "node:fs"
import postgres from "postgres"
const env = Object.fromEntries(fs.readFileSync(".env","utf8").split(/\r?\n/).filter(l=>/^[A-Z0-9_]+=/.test(l)).map(l=>{const i=l.indexOf("=");return [l.slice(0,i), l.slice(i+1)]}))
const sql = postgres(env.DATABASE_ADMIN_URL, { max: 1, onnotice: () => {} })
const r = await sql.unsafe("select datname, pg_size_pretty(pg_database_size(datname)) size from pg_database where datname like 'salis%'")
console.log(r.map(x => x.datname + " " + x.size).join(" | "))
const a = await sql.unsafe("select datname, count(*) c from pg_stat_activity where datname is not null group by 1 order by 2 desc")
console.log(a.map(x => x.datname + "=" + x.c).join(" | "))
await sql.end()
