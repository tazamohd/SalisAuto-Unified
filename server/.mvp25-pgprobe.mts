// MVP-25 scratch probe 2: server bindir + pg_dump version alignment (no secrets).
import postgres from 'postgres'

const admin = process.env.DATABASE_ADMIN_URL!
const sql = postgres(admin, { max: 1 })
const r = await sql`select current_setting('server_version') as v, current_setting('data_directory') as data`
console.log('server_version', r[0].v, 'data', r[0].data)
await sql.end({ timeout: 3 })
