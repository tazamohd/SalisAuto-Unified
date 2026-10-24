/** The 0114 seed, and the reason it needs the scope raised.
 *
 *  `registration_form_definitions` carries FORCE ROW LEVEL SECURITY, which
 *  applies to the table owner too, and its only write policy is
 *  `p_platform ... WITH CHECK ((SELECT app_scope()) = 'platform')`. So a
 *  migration seeding it has to say it is the platform, the way 0029, 0034,
 *  0047, 0061 and 0074 do for their own seeds. 0114 shipped without that, and
 *  because those earlier migrations each reset the scope to '' when they are
 *  done — and drizzle applies every pending migration in one transaction — the
 *  scope was '' by the time 0114 ran. The INSERT therefore only ever succeeded
 *  on an admin role holding BYPASSRLS or SUPERUSER, which `scripts/migrate.ts`
 *  deliberately does not use: a least-privilege owner could not bootstrap a
 *  database at all.
 *
 *  What is pinned:
 *   - the four seeded form definitions are actually in the migrated database,
 *     so a seed that silently writes nothing is a failure here;
 *   - the mechanism, from both sides, exercised through the application role
 *     rather than the owner: without platform scope the same INSERT is refused
 *     by RLS, with it the row is accepted. Testing it as the application role
 *     is deliberate — that role has no BYPASSRLS in any environment, so this
 *     holds whatever privileges the local admin DSN happens to carry;
 *   - the raise and the matching reset are still in 0114, so a later edit
 *     cannot drop them and leave the bootstrap broken again for anyone whose
 *     migration role is not a superuser.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { startHarness, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/** `supplier` is an accepted `kind` the seed does not use, so writing it
 *  cannot collide with the partial unique index on the active rows. */
const UNSEEDED_KIND = 'supplier'
const SECTIONS = '[{"key":"k","title":"T","fields":[{"key":"f","label":"L","type":"text"}]}]'

/** drizzle wraps a failed statement in its own Error and keeps the server's
 *  message on `cause`, so that is where the policy name shows up. */
function reason(error: unknown): string {
  const cause = (error as { cause?: unknown })?.cause
  if (cause instanceof Error) return cause.message
  return error instanceof Error ? error.message : String(error)
}

async function insertAs(scope: string): Promise<void> {
  try {
    await h.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', ${scope}, true)`)
      await tx.execute(sql`
        insert into "registration_form_definitions" ("id", "kind", "version", "title", "sections", "is_active")
        values (${'01JTESTSEEDSCOPEPROBE0001'}, ${UNSEEDED_KIND}, 1, 'probe', ${SECTIONS}::jsonb, true)`)
      /* The probe row is never meant to survive; the throw rolls it back. */
      throw new Error('rollback')
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'rollback') return
    throw new Error(reason(error))
  }
}

describe('drizzle/0114 seeds the registration form definitions', () => {
  it('leaves all four industry forms in the migrated database', async () => {
    /* `p_read` admits the SELECT, but `r_self` and `r_external` are
     * RESTRICTIVE and compare `app_scope()` — with no scope set that is NULL,
     * the comparison is NULL, and the read returns nothing. A tenant scope is
     * what an ordinary caller has, so that is what this reads with. */
    const rows = (await h.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'all', true)`)
      return tx.execute(sql`
        select "kind", "version", "is_active"
          from "registration_form_definitions"
         order by "kind"`)
    })) as unknown as { kind: string; version: number; is_active: boolean }[]

    expect(rows.map((r) => r.kind)).toEqual(['fleet', 'garage', 'insurer', 'parts_store'])
    expect(rows.every((r) => r.is_active)).toBe(true)
    expect(rows.every((r) => r.version === 1)).toBe(true)
  })

  it('refuses the same write without platform scope, and accepts it with', async () => {
    await expect(insertAs('all')).rejects.toThrow(/row-level security policy/i)
    await expect(insertAs('platform')).resolves.toBeUndefined()
  })

  it('still raises the scope for the seed and resets it afterwards', () => {
    const migration = readFileSync(
      fileURLToPath(new URL('../drizzle/0114_business_registration.sql', import.meta.url)),
      'utf8',
    )
    const seedAt = migration.indexOf('INSERT INTO "registration_form_definitions"')
    expect(seedAt).toBeGreaterThan(-1)

    const before = migration.slice(0, seedAt)
    const after = migration.slice(seedAt)
    expect(before).toContain("SELECT set_config('app.scope', 'platform', true);")
    expect(after).toContain("SELECT set_config('app.scope', '', true);")
  })
})
