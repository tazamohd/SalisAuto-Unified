/** Release gate RB-11 (no data-loss path), asserted against the migrated
 *  database rather than the migration text.
 *
 *  `project-control/release-gates.mjs` decides the static half of RB-11 by
 *  replaying the migration chain's foreign-key declarations. This reads the
 *  live catalogue instead: after every migration has run, no foreign key in
 *  the public schema may delete a child row because its parent went
 *  (`confdeltype = 'c'`). `drizzle/0183` replaced the last six; a new key
 *  that cascades fails here with its name, before the gate scan sees it.
 *
 *  The second case pins the behaviour that replaced the cascade on the one key
 *  whose old comment argued for it, `user_login_devices.user_id`: a hard
 *  delete of a user who still owns a sign-in device is refused, and succeeds
 *  once the devices are removed on purpose.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { createDb, type DbHandle } from '../src/db/client'
import { resetDatabase, SEED } from './harness'

let admin: DbHandle

beforeAll(async () => {
  const env = await resetDatabase()
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 1)
}, 120_000)

afterAll(async () => {
  if (admin) await admin.close()
})

const rowsOf = (res: unknown): Record<string, unknown>[] =>
  Array.isArray(res) ? res : ((res as { rows?: Record<string, unknown>[] }).rows ?? [])

describe('RB-11: no foreign key cascades a delete', () => {
  it('has no ON DELETE CASCADE key in the public schema', async () => {
    const res = await admin.db.execute(sql`
      select c.conrelid::regclass::text as tbl, c.conname as name
        from pg_constraint c
        join pg_namespace n on n.oid = c.connamespace
       where c.contype = 'f' and c.confdeltype = 'c' and n.nspname = 'public'
       order by 1, 2`)
    expect(rowsOf(res).map((row) => `${row.tbl}.${row.name}`)).toEqual([])
  })

  it('refuses to hard-delete a user who still owns a sign-in device', async () => {
    const userId = '01RB11USER000000000000000A'
    const deviceId = '01RB11DEVICE00000000000000'
    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`
        insert into users (id, org_id, email, name, role)
        values (${userId}, ${SEED.orgId}, 'rb11@example.sa', 'RB-11 fixture', 'advisor')`)
      await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`)
      await tx.execute(sql`
        insert into user_login_devices (id, org_id, user_id, fingerprint, label)
        values (${deviceId}, ${SEED.orgId}, ${userId}, ${'a'.repeat(64)}, 'Firefox')`)
    })

    const refused = await admin.db
      .transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(sql`delete from users where id = ${userId}`)
      })
      .then(
        () => null,
        (e: Error & { cause?: Error }) => e,
      )
    expect(refused).not.toBeNull()
    /* The key that refuses the delete is `user_login_devices_user_fk` since
     *  `drizzle/0189`, which converted this reference from the single-column
     *  `user_login_devices_user_id_users_id_fk` to the composite
     *  `(org_id, user_id)`. Both are `ON DELETE RESTRICT` — the conversion
     *  added the tenant column and changed nothing about the delete, which is
     *  what RB-11 is asserting here. The old name is kept in the alternation
     *  so the test still reads correctly against a database migrated to a
     *  revision before `0189`. */
    expect(refused?.cause?.message ?? refused?.message ?? '').toMatch(
      /user_login_devices_user_fk|user_login_devices_user_id_users_id_fk/,
    )

    await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`)
      await tx.execute(sql`delete from user_login_devices where user_id = ${userId}`)
      await tx.execute(sql`delete from users where id = ${userId}`)
    })
    const left = await admin.db.execute(sql`select id from users where id = ${userId}`)
    expect(rowsOf(left)).toHaveLength(0)
  })
})
