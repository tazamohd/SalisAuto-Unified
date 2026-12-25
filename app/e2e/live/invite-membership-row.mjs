// Read-only probe of the live lane's database: the accounts an email address
// has — one row per organization the address belongs to. Run by
// e2e/live/invite-acceptance.spec.ts so the membership the page confirmed can
// be compared with the row the server wrote, in the same run.
//
// Prints one JSON line and nothing else:
//   { count, rows: [{ orgId, role, status, hasPassword }] }
// Redacted by construction: no name, no hash, no address leaves this process —
// only which organization, which role, which status, and whether a password
// exists.
//
// Usage: node e2e/live/invite-membership-row.mjs <email>
// Env:   DATABASE_ADMIN_URL (the live lane's database; read-only here)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(fileURLToPath(new URL('../../../server/package.json', import.meta.url)))
const postgres = require('postgres').default

const email = process.argv[2]
const url = process.env.DATABASE_ADMIN_URL ?? process.env.LIVE_DB_ADMIN_URL
if (!email) {
  console.error('usage: invite-membership-row.mjs <email>')
  process.exit(2)
}
if (!url) {
  console.error('DATABASE_ADMIN_URL is not set; the live lane needs its database to assert the membership')
  process.exit(2)
}

const sql = postgres(url, { max: 1, onnotice: () => {} })
try {
  const rows = await sql`
    select org_id, role, status, password_hash is not null as has_password
      from users
     where email = ${email.toLowerCase()}
       and deleted_at is null
     order by created_at`
  console.log(
    JSON.stringify({
      count: rows.length,
      rows: rows.map((row) => ({
        orgId: row.org_id,
        role: row.role,
        status: row.status,
        hasPassword: row.has_password,
      })),
    }),
  )
} finally {
  await sql.end({ timeout: 5 })
}
