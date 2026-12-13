/** `npm run db:identity-collisions` — the rows drizzle/0179 flagged.
 *
 *  0179 made phones, plates and SKUs unique per tenant on their key. Records
 *  that already shared a key were not merged or deleted: the later ones got
 *  `duplicate_of_id` pointing at the oldest, and the unique index skips them.
 *  This prints each one beside the record it duplicates, per organization, so
 *  a person can decide which to keep, move its job cards, invoices or stock to
 *  the other, and then clear `duplicate_of_id` (or soft-delete the row).
 *
 *  Read-only. Connects with DATABASE_ADMIN_URL (else DATABASE_URL) under the
 *  platform scope, because the point is every tenant at once. Phone numbers
 *  are printed with all but the last three digits masked; plates and SKUs are
 *  not personal data and print in full.
 *
 *  Usage:  npm run db:identity-collisions [-- --json]
 *  Exit:   0 always — a flagged row is a task for a person, not a failure. */
import postgres from 'postgres'
import { loadDotEnvFile, loadEnv } from '../src/env'

interface Collision {
  entity: 'customer' | 'vehicle' | 'part'
  org: string
  id: string
  value: string
  keeperId: string
  keeperValue: string
  key: string
}

const mask = (phone: string): string => phone.replace(/\d(?=\d{3})/g, '•')

async function main(): Promise<void> {
  loadDotEnvFile()
  const env = loadEnv()
  const sql = postgres(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, { max: 1, onnotice: () => {} })
  try {
    const rows = await sql.begin(async (tx) => {
      await tx`select set_config('app.scope', 'platform', true)`
      return tx<Collision[]>`
        select 'customer' as entity, o.name as org, d.id, d.phone as value, k.id as "keeperId", k.phone as "keeperValue", d.phone_key as key
          from customers d join customers k on k.org_id = d.org_id and k.id = d.duplicate_of_id
          join organizations o on o.id = d.org_id
         where d.duplicate_of_id is not null
        union all
        select 'vehicle', o.name, d.id, d.plate, k.id, k.plate, d.plate_key
          from vehicles d join vehicles k on k.org_id = d.org_id and k.id = d.duplicate_of_id
          join organizations o on o.id = d.org_id
         where d.duplicate_of_id is not null
        union all
        select 'part', o.name, d.id, d.sku, k.id, k.sku, d.sku_key
          from parts d join parts k on k.org_id = d.org_id and k.id = d.duplicate_of_id
          join organizations o on o.id = d.org_id
         where d.duplicate_of_id is not null
         order by 2, 1, 7`
    })
    const shown = rows.map((row) =>
      row.entity === 'customer'
        ? { ...row, value: mask(row.value), keeperValue: mask(row.keeperValue), key: mask(row.key) }
        : row,
    )
    if (process.argv.includes('--json')) {
      console.log(JSON.stringify(shown, null, 2))
      return
    }
    if (shown.length === 0) {
      console.log('db:identity-collisions — no flagged records: every phone, plate and SKU is unique on its key.')
      return
    }
    console.log(`db:identity-collisions — ${shown.length} flagged record(s). Each duplicates the record on its right.`)
    let org = ''
    for (const row of shown) {
      if (row.org !== org) {
        org = row.org
        console.log(`\n${org}`)
      }
      console.log(`  ${row.entity.padEnd(8)} ${row.id}  "${row.value}"  →  ${row.keeperId}  "${row.keeperValue}"  (key ${row.key})`)
    }
    console.log('\nResolve each by merging it into the record of reference (or correcting its value), then set duplicate_of_id to NULL or soft-delete it.')
  } finally {
    await sql.end({ timeout: 5 })
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
