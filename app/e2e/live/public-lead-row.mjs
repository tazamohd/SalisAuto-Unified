// Read-only probe of the live lane's database: the public leads whose message
// carries a marker. Run by e2e/live/book-demo.spec.ts through the real page →
// API → PostgreSQL path, because `public_leads` has no read API — the public
// route is write-only and the record is otherwise only on the audit trail.
//
// Prints one JSON line and nothing else, so the spec can parse it:
//   { count, rows: [{ id, orgId, source, status, hasEmail, hasPhone,
//                     messageMatches, createdAt }] }
// Redacted by construction: no name, address, phone or message text leaves
// this process — only whether each is present, and whether the message holds
// the marker the run itself wrote.
//
// Usage: node e2e/live/public-lead-row.mjs <marker>
// Env:   DATABASE_ADMIN_URL (the live lane's database; read-only here)
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(fileURLToPath(new URL('../../../server/package.json', import.meta.url)))
const postgres = require('postgres').default

const marker = process.argv[2]
const url = process.env.DATABASE_ADMIN_URL ?? process.env.LIVE_DB_ADMIN_URL
if (!marker) {
  console.error('usage: public-lead-row.mjs <marker>')
  process.exit(2)
}
if (!url) {
  console.error('DATABASE_ADMIN_URL is not set; the live lane needs its database to assert the saved lead')
  process.exit(2)
}

const sql = postgres(url, { max: 1, onnotice: () => {} })
try {
  const rows = await sql`
    select id, org_id, source, status,
           email is not null as has_email,
           phone is not null as has_phone,
           company is not null as has_company,
           position(${`Browser evidence marker ${marker}.`} in coalesce(message, '')) > 0 as message_matches,
           created_at
      from public_leads
     where message like ${`%${marker}%`}
       and deleted_at is null
     order by created_at`
  console.log(
    JSON.stringify({
      count: rows.length,
      rows: rows.map((row) => ({
        id: row.id,
        orgId: row.org_id,
        source: row.source,
        status: row.status,
        hasEmail: row.has_email,
        hasPhone: row.has_phone,
        hasCompany: row.has_company,
        messageMatches: row.message_matches,
        createdAt: new Date(row.created_at).toISOString(),
      })),
    }),
  )
} finally {
  await sql.end({ timeout: 5 })
}
