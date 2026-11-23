/** Audit H7 (Sprint 2, HR/KSA) — the KSA HR master fields on `employees`.
 *
 *  `drizzle/0174` added nationality, national ID / iqama, GOSI number, IBAN
 *  and phone (hire date already existed). This proves:
 *
 *  - the fields round-trip through create → get, with the national ID and the
 *    IBAN **sealed at rest** (OC-02) — the raw column holds `fc.…` ciphertext,
 *    never the digits;
 *  - the IBAN is nulled on the wire for `hr` (`Bank account details` field
 *    rule, which hides it even from the role that typed it in) and served to
 *    a role the rule does not name;
 *  - the contract refuses a malformed national ID, IBAN, GOSI number and
 *    phone, and still accepts a legacy-shaped body with none of the fields;
 *  - an update may clear a value with an explicit null, and an update that
 *    does not mention a sealed column leaves the stored ciphertext alone.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

/** A checksum-valid Saudi IBAN (the IBAN-registry example for SA). */
const IBAN = 'SA0380000000608010167519'

const MASTER = {
  name: 'Faisal Al-Harbi',
  salaryHalalas: 750_000,
  nationality: 'Saudi',
  nationalId: '1234567897',
  gosiNumber: '600123456',
  iban: IBAN,
  phone: '+966 55 210 4471',
  hireDate: '2026-01-15',
}

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function rawColumns(id: string) {
  const rows = (await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`,
    )
    return await tx.execute(
      sql`select national_id, iban, gosi_number, nationality, phone from employees where id = ${id}`,
    )
  })) as unknown as {
    national_id: string | null
    iban: string | null
    gosi_number: string | null
    nationality: string | null
    phone: string | null
  }[]
  return rows[0]!
}

describe('the KSA master fields round-trip', () => {
  it('creates, stores sealed identifiers, and serves them back opened', async () => {
    const hr = await harness.token('hr')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/employees',
      ...json(hr, MASTER),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as Record<string, unknown>
    expect(row.nationality).toBe('Saudi')
    expect(row.nationalId).toBe('1234567897')
    expect(row.gosiNumber).toBe('600123456')
    expect(row.phone).toBe('+966 55 210 4471')
    expect(row.hireDate).toBeTruthy()
    /* The `Bank account details` rule hides the IBAN even from hr — the role
     * enters it, finance reads it (USER_FLOWS.md, hr flow). */
    expect(row.iban).toBeNull()

    const id = row._id as string

    /* At rest: ciphertext, never the digits (OC-02). */
    const raw = await rawColumns(id)
    expect(raw.national_id).toMatch(/^fc\./)
    expect(raw.national_id).not.toContain('1234567897')
    expect(raw.iban).toMatch(/^fc\./)
    expect(raw.iban).not.toContain(IBAN)
    /* GOSI, nationality and phone are plain master data. */
    expect(raw.gosi_number).toBe('600123456')
    expect(raw.nationality).toBe('Saudi')
    expect(raw.phone).toBe('+966 55 210 4471')

    /* A role the bank-details rule does not name reads the IBAN opened. */
    const owner = await harness.token('owner')
    const fetched = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/employees/${id}`,
      ...json(owner),
    })
    expect(fetched.statusCode, fetched.body).toBe(200)
    const visible = fetched.json() as Record<string, unknown>
    expect(visible.iban).toBe(IBAN)
    expect(visible.nationalId).toBe('1234567897')

    /* And hr, reading the same row back, still gets no IBAN on the wire. */
    const forHr = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/employees/${id}`,
      ...json(hr),
    })
    expect(forHr.statusCode, forHr.body).toBe(200)
    expect((forHr.json() as Record<string, unknown>).iban).toBeNull()
  })

  it('an update that does not mention a sealed column leaves it alone; an explicit null clears it', async () => {
    const hr = await harness.token('hr')
    const owner = await harness.token('owner')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/employees',
      ...json(hr, { ...MASTER, name: 'Reem Al-Shahrani' }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id

    /* Patch an unrelated field: the ciphertext must survive. */
    const retitle = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/employees/${id}`,
      ...json(hr, { title: 'Senior Technician' }),
    })
    expect(retitle.statusCode, retitle.body).toBe(200)
    const after = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/employees/${id}`,
      ...json(owner),
    })
    expect((after.json() as Record<string, unknown>).nationalId).toBe('1234567897')
    expect((after.json() as Record<string, unknown>).iban).toBe(IBAN)

    /* An explicit null clears — stored null, not a sealed empty string. */
    const clear = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/employees/${id}`,
      ...json(hr, { nationalId: null, iban: null }),
    })
    expect(clear.statusCode, clear.body).toBe(200)
    const raw = await rawColumns(id)
    expect(raw.national_id).toBeNull()
    expect(raw.iban).toBeNull()
  })

  it('still accepts a legacy-shaped body with none of the new fields', async () => {
    const hr = await harness.token('hr')
    const created = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/employees',
      ...json(hr, { name: 'Legacy Row', salaryHalalas: 500_000 }),
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as Record<string, unknown>
    expect(row.nationality).toBe('')
    expect(row.nationalId).toBe('')
    expect(row.gosiNumber).toBe('')
    expect(row.phone).toBe('')
    expect(row.iban).toBeNull()
  })
})

describe('the contract refuses malformed identifiers', () => {
  const refusals: [string, Record<string, unknown>][] = [
    ['a 9-digit national ID', { nationalId: '123456789' }],
    ['a national ID that starts with 3', { nationalId: '3234567890' }],
    ['an IBAN with broken check digits', { iban: 'SA0480000000608010167519' }],
    ['a non-Saudi IBAN', { iban: 'DE89370400440532013000' }],
    ['a GOSI number with letters', { gosiNumber: 'GOSI-1234' }],
    ['a phone that is not one', { phone: 'call me' }],
  ]

  for (const [label, bad] of refusals) {
    it(`refuses ${label}`, async () => {
      const hr = await harness.token('hr')
      const res = await harness.app.inject({
        method: 'POST',
        url: '/api/v1/employees',
        ...json(hr, { name: 'Refused', salaryHalalas: 100_000, ...bad }),
      })
      expect(res.statusCode, res.body).toBe(400)
    })
  }
})
