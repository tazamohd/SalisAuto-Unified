/** OC-02: what is actually on disk, and what the API still gives back.
 *
 *  `field-crypto.test.ts` proves the primitive. This proves the thing the
 *  brief actually asks for, which is a property of the database rather than of
 *  a function: **after a write through the real route, no sealed column holds
 *  plaintext** — and the screens that showed the value still show it.
 *
 *  Both halves matter. Encryption that broke the roster would be reverted
 *  within a day; encryption that left the number in a second column nobody
 *  thought about would pass a unit test and protect nothing. So the assertions
 *  here are deliberately made against the raw column and against the audit
 *  table, not against anything the application layer hands back.
 *
 *  The sweep at the end is the one that would catch a *new* sealed column
 *  added to `SEALED_FIELDS` whose route forgot to seal: it reads the list
 *  rather than naming columns, so it grows on its own.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEALED_FIELDS } from '../src/security/encrypted-fields'
import { startHarness, SEED, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

/** A licence number and an iqama number distinctive enough that finding them
 *  anywhere in the database is unambiguous evidence rather than a coincidence. */
const LICENCE = '1098761234'
const IQAMA = '2401239876'

interface RawDriver {
  licence_number: string
  licence_number_bidx: string | null
  iqama_number: string | null
}

let open: Harness | undefined

/** A fresh app per test, closed after it. Left open, each app keeps its
 *  background workers and its pool, and the next test's reset drops the
 *  database underneath them. */
async function openHarness(): Promise<Harness> {
  open = await startHarness()
  return open
}

afterEach(async () => {
  await open?.close()
  open = undefined
})

async function rawDriver(harness: Harness, id: string): Promise<RawDriver> {
  const rows = await asPlatform(harness, (tx) =>
    tx.execute(sql`
      select licence_number, licence_number_bidx, iqama_number
      from drivers where id = ${id}
    `),
  )
  return (rows as unknown as RawDriver[])[0]!
}

/** The predicate `scripts/encrypt-backfill.ts --verify` runs, over every
 *  column on the sealed list. Kept identical on purpose: the script's promise
 *  and this assertion have to be the same promise, or one of them is theatre. */
async function plaintextRowsRemaining(harness: Harness): Promise<Record<string, number>> {
  const counts: Record<string, number> = {}
  for (const field of SEALED_FIELDS) {
    const rows = await asPlatform(harness, (tx) =>
      tx.execute(
        sql.raw(
          `select count(*)::int as n from ${field.table}
           where ${field.column} is not null
             and ${field.column} <> ''
             and ${field.column} not like 'fc.%'`,
        ),
      ),
    )
    counts[`${field.table}.${field.column}`] = Number((rows as unknown as { n: number }[])[0]?.n ?? 0)
  }
  return counts
}

async function createDriver(
  harness: Harness,
  token: string,
  overrides: Record<string, unknown> = {},
) {
  return requester(harness.app).post('/drivers', token, {
    name: 'OC-02 Driver',
    licenceNumber: LICENCE,
    licenceExpiresOn: '2030-01-31',
    iqamaNumber: IQAMA,
    iqamaExpiresOn: '2029-06-30',
    ...overrides,
  })
}

describe('sealed identifier columns (OC-02)', () => {
  it('stores ciphertext, and the plaintext appears nowhere in the row', async () => {
    const harness = await openHarness()
    const token = await harness.token('owner')

    const created = await createDriver(harness, token)
    expect(created.statusCode).toBe(201)
    const id = created.json()._id as string

    const raw = await rawDriver(harness, id)
    /* The envelope, naming its key version. */
    expect(raw.licence_number.startsWith('fc.')).toBe(true)
    expect(raw.iqama_number?.startsWith('fc.')).toBe(true)
    /* The number itself, gone from both columns — including from the blind
     * index, which is a keyed hash and must not be a reversible encoding. */
    expect(raw.licence_number).not.toContain(LICENCE)
    expect(raw.iqama_number).not.toContain(IQAMA)
    expect(raw.licence_number_bidx).not.toContain(LICENCE)
    expect(raw.licence_number_bidx).toBeTruthy()
  })

  it('still shows the value to a role permitted to read it', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    const id = (await createDriver(harness, token)).json()._id as string

    /* Sealing moved where the plaintext lives; it did not change who may see
     * it. Both the detail route and the list route go through `present`, and
     * a regression in either is a blank field on a screen. */
    const detail = await api.get(`/drivers/${id}`, token)
    expect(detail.statusCode).toBe(200)
    expect(detail.json().licenceNumber).toBe(LICENCE)
    expect(detail.json().iqamaNumber).toBe(IQAMA)

    const list = await api.get('/drivers', token)
    const row = (list.json().rows as { _id: string; licenceNumber: string }[]).find(
      (candidate) => candidate._id === id,
    )
    expect(row?.licenceNumber).toBe(LICENCE)
  })

  it('finds a driver by the whole licence number, through the blind index', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    const id = (await createDriver(harness, token)).json()._id as string

    const hit = await api.get(`/drivers?q=${LICENCE}`, token)
    expect(hit.statusCode).toBe(200)
    expect((hit.json().rows as { _id: string }[]).map((r) => r._id)).toContain(id)

    /* Spacing and case are normalised for the index, so the same card found
     * however it is typed. */
    const spaced = await api.get(`/drivers?q=${encodeURIComponent('10 9876-1234')}`, token)
    expect((spaced.json().rows as { _id: string }[]).map((r) => r._id)).toContain(id)
  })

  it('no longer matches a fragment of the licence number — the documented cost', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    const id = (await createDriver(harness, token)).json()._id as string

    /* Pinned as a *decision*, not discovered as a bug. A blind index answers
     * equality only, and a scheme that answered "contains" over a government
     * identifier would leak most of its structure. Searching the roster by
     * name, vehicle label and plate is unaffected — asserted here so that this
     * test cannot be read as "search is broken". */
    const fragment = await api.get(`/drivers?q=${LICENCE.slice(0, 5)}`, token)
    expect((fragment.json().rows as { _id: string }[]).map((r) => r._id)).not.toContain(id)

    const byName = await api.get('/drivers?q=OC-02', token)
    expect((byName.json().rows as { _id: string }[]).map((r) => r._id)).toContain(id)
  })

  it('still refuses the same licence twice in one tenant', async () => {
    const harness = await openHarness()
    const token = await harness.token('owner')

    expect((await createDriver(harness, token)).statusCode).toBe(201)

    /* The uniqueness that `drizzle/0103` moved onto the blind index. This is
     * the assertion that would fail if the constraint had been left on the
     * sealed column, where randomised ciphertext means two identical licences
     * are two different strings and the index quietly stops constraining. */
    const duplicate = await createDriver(harness, token, { name: 'OC-02 Duplicate' })
    expect(duplicate.statusCode).toBe(409)
    /* The refusal names the control the user typed into, not the internal
     * column the constraint happens to sit on — `app.ts` derives the field
     * from the index name, which is why `drizzle/0103` names the index after
     * `licence_number` rather than after `licence_number_bidx`. */
    expect(duplicate.json().error.field).toBe('licenceNumber')
    /* And it does not echo the number back. */
    expect(JSON.stringify(duplicate.json())).not.toContain(LICENCE)

    const count = await asPlatform(harness, (tx) =>
      tx.execute(sql`select count(*)::int as n from drivers where org_id = ${SEED.orgId}`),
    )
    expect(Number((count as unknown as { n: number }[])[0]!.n)).toBe(1)
  })

  it('reseals on update, and moves the blind index with the value', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    const id = (await createDriver(harness, token)).json()._id as string
    const before = await rawDriver(harness, id)

    const replacement = '1055558888'
    const patched = await api.patch(`/drivers/${id}`, token, { licenceNumber: replacement })
    expect(patched.statusCode).toBe(200)
    expect(patched.json().licenceNumber).toBe(replacement)

    const after = await rawDriver(harness, id)
    expect(after.licence_number.startsWith('fc.')).toBe(true)
    expect(after.licence_number).not.toContain(replacement)
    /* The index has to move too. If it did not, the driver would still be
     * found by their *old* licence number and not by the one now on their
     * row — a drift that no amount of reading the column would reveal. */
    expect(after.licence_number_bidx).not.toBe(before.licence_number_bidx)
    const found = await api.get(`/drivers?q=${replacement}`, token)
    expect((found.json().rows as { _id: string }[]).map((r) => r._id)).toContain(id)
    const stale = await api.get(`/drivers?q=${LICENCE}`, token)
    expect((stale.json().rows as { _id: string }[]).map((r) => r._id)).not.toContain(id)
  })

  it('leaves the sealed columns alone when the patch does not mention them', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    const id = (await createDriver(harness, token)).json()._id as string
    const before = await rawDriver(harness, id)

    /* `update` is partial. A rename must not reseal (which would churn the
     * row for nothing) and must certainly not null the licence — the `in`
     * guard in the writer is what this pins down. */
    const renamed = await api.patch(`/drivers/${id}`, token, { name: 'OC-02 Renamed' })
    expect(renamed.statusCode).toBe(200)

    const after = await rawDriver(harness, id)
    expect(after.licence_number).toBe(before.licence_number)
    expect(after.licence_number_bidx).toBe(before.licence_number_bidx)
    expect(after.iqama_number).toBe(before.iqama_number)
    expect(renamed.json().licenceNumber).toBe(LICENCE)
  })

  it('keeps the plaintext out of the audit trail', async () => {
    const harness = await openHarness()
    const token = await harness.token('owner')

    await createDriver(harness, token)

    /* An audit row records that a driver was created and by whom. If it also
     * recorded the licence number, the whole exercise would have moved the
     * plaintext from one table to another. Searched as text across the whole
     * row so that a `before`/`after` JSON blob cannot hide it. */
    const rows = await asPlatform(harness, (tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where audit_log::text like ${`%${LICENCE}%`}`),
    )
    expect(Number((rows as unknown as { n: number }[])[0]!.n)).toBe(0)

    const iqamaRows = await asPlatform(harness, (tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where audit_log::text like ${`%${IQAMA}%`}`),
    )
    expect(Number((iqamaRows as unknown as { n: number }[])[0]!.n)).toBe(0)
  })

  it('seals the document reference number on its own route', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    const vehicleId = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into vehicles (id, org_id, branch_id, plate, make_model)
        values (${vehicleId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'OC02-1', 'OC-02 Fixture')
      `),
    )

    const reference = 'REG-OC02-778899'
    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'registration',
      referenceNumber: reference,
      expiresOn: '2031-03-31',
    })
    expect(created.statusCode).toBe(201)
    /* Readable over the API… */
    expect(created.json().referenceNumber).toBe(reference)

    /* …and sealed underneath it. */
    const raw = await asPlatform(harness, (tx) =>
      tx.execute(sql`select reference_number from vehicle_driver_documents where subject_id = ${vehicleId}`),
    )
    const stored = (raw as unknown as { reference_number: string }[])[0]!.reference_number
    expect(stored.startsWith('fc.')).toBe(true)
    expect(stored).not.toContain(reference)
  })

  it('leaves no plaintext in any column on the sealed list', async () => {
    const harness = await openHarness()
    const api = requester(harness.app)
    const token = await harness.token('owner')

    /* Write through every route that touches a sealed column, then run the
     * backfill's own verification query over the whole list. A column added to
     * `SEALED_FIELDS` later is covered by this without being named here —
     * which is the point: the next person to seal a column gets told if they
     * forget the seal at its write site. */
    await createDriver(harness, token)
    const vehicleId = ulid()
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into vehicles (id, org_id, branch_id, plate, make_model)
        values (${vehicleId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'OC02-2', 'OC-02 Fixture')
      `),
    )
    await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'insurance',
      referenceNumber: 'POL-OC02-5541',
      expiresOn: '2031-01-01',
    })

    expect(await plaintextRowsRemaining(harness)).toEqual(
      Object.fromEntries(SEALED_FIELDS.map((field) => [`${field.table}.${field.column}`, 0])),
    )
  })
})
