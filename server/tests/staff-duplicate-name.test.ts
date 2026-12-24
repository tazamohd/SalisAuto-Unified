/** A name the organization already uses is a warning, not a refusal (T5).
 *
 *  `POST /admin/staff` refused a duplicate email and said nothing about a
 *  duplicate name - two members of staff could end up with the same name,
 *  and the board could not tell them apart. Refusing would be worse: the
 *  administrator asked for an account, the account is one they want, and
 *  two people may genuinely be called the same thing.
 *
 *  So the answer carries a warning flag and the account is created. These
 *  tests pin both halves: the warning is there, and the account is there
 *  too - a warning that rolled the account back would be a refusal wearing
 *  a different hat.
 *
 *  The third case is the tenant boundary: another organization's staff are
 *  none of this caller's business, so the same name in another tenant is
 *  not a warning here. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { insertUser, startHarness, SEED, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()

  /* Somebody with the same name in another organization. */
  await withAuthPlane(h.handle.db, (tx) =>
    insertUser(tx, {
      id: ulid(),
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      name: 'Fixture Neighbour',
    }),
  )

  /* A customer portal login in this organization's own name. The `users`
   * table holds the portal logins as well as the staff accounts, so the
   * name check has to say which of them it compares against: a customer
   * who booked a repair is not a colleague whose name would be confused
   * on a board. */
  await withAuthPlane(h.handle.db, (tx) =>
    insertUser(tx, {
      id: ulid(),
      orgId: SEED.orgId,
      branchId: SEED.mainBranchId,
      role: 'customer',
      name: 'Fixture Portal Customer',
    }),
  )
}, 180_000)

afterAll(async () => {
  await h?.close()
})

async function createStaff(name: string, email: string) {
  const token = await h.token('owner')
  return h.app.inject({
    method: 'POST',
    url: '/api/v1/admin/staff',
    headers: { authorization: `Bearer ${token}` },
    payload: { name, email, role: 'advisor', mode: 'direct' },
  })
}

/** The account row itself, read with platform scope so the assertion is never
 *  the thing that row-level security blocks. */
async function accountOf(id: string): Promise<{ name: string; status: string } | null> {
  const rows = (await withAuthPlane(h.handle.db, (tx) =>
    tx.execute(sql`select name, status from users where id = ${id}`),
  )) as unknown as { name: string; status: string }[]
  return rows[0] ?? null
}

describe('POST /admin/staff - a name already in use', () => {
  it('warns, and still creates the account', async () => {
    /* The first account of that name: nothing to warn about. */
    const first = await createStaff('Fixture Duplicate', 'fixture-dup-1@fixture.test')
    expect(first.statusCode, first.body).toBe(201)
    expect((first.json() as { warnings: unknown[] }).warnings).toEqual([])

    /* The second one, spelled differently: the same name on a board. */
    const second = await createStaff('fixture duplicate', 'fixture-dup-2@fixture.test')
    expect(second.statusCode, second.body).toBe(201)
    const body = second.json() as {
      warnings: { code: string; name: string; message: string }[]
      user: { id: string; name: string }
      temporaryPassword: string
    }
    expect(body.warnings).toHaveLength(1)
    expect(body.warnings[0]?.code).toBe('duplicate_name')
    expect(body.warnings[0]?.name).toBe('fixture duplicate')
    expect(body.warnings[0]?.message).toBe('Another staff account in this organization already uses this name.')

    /* The account is real: the warning did not cost the administrator the
     *  account they asked for, and the password is still handed back once. */
    expect(body.temporaryPassword).toBeTypeOf('string')
    const account = await accountOf(body.user.id)
    expect(account?.name).toBe('fixture duplicate')
    expect(account?.status).toBe('active')
  })

  it('says nothing when the name is new', async () => {
    const response = await createStaff('Fixture Unused Name', 'fixture-unused@fixture.test')
    expect(response.statusCode, response.body).toBe(201)
    expect((response.json() as { warnings: unknown[] }).warnings).toEqual([])
  })

  it('does not warn about a name a customer portal login uses', async () => {
    /* The customer portal account carries this name. A new employee who
     * happens to share it is still a new employee: the warning is about
     * the staff board, and the customer is not on it. */
    const response = await createStaff('Fixture Portal Customer', 'fixture-portal@fixture.test')
    expect(response.statusCode, response.body).toBe(201)
    expect((response.json() as { warnings: unknown[] }).warnings).toEqual([])
  })

  it('does not warn about a name another organization uses', async () => {
    const response = await createStaff('Fixture Neighbour', 'fixture-neighbour@fixture.test')
    expect(response.statusCode, response.body).toBe(201)
    expect((response.json() as { warnings: unknown[] }).warnings).toEqual([])
  })
})
