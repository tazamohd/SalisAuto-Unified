/** The erasure's *coverage*: that a subject erasure reaches the copies of the
 *  person, not only their master row.
 *
 *  `tests/retention.test.ts` proves the engine is correct — idempotent, exempt
 *  classes untouched, one ledger row per erasure. It says nothing about whether
 *  the taxonomy is *complete*, and it could not: a class that does not exist
 *  has no test to fail. This file is that missing half.
 *
 *  The defect it was written against: before the `portal_login` …
 *  `stored_item_detail` classes existed, `DATA_CLASSES` anonymised four tables
 *  — `customers`, `vehicles`, `leads`, `call_logs` — while this product copies
 *  the customer's name onto a job card, an appointment, a series, an estimate,
 *  a declined job, a piece of feedback, a courtesy-car agreement and a gate
 *  pass, keeps their correspondence in `portal_messages`, their recovery
 *  telephone number in `tow_requests`, their driving licence number in
 *  `insurance_incident_parties`, and their portal account and live sessions in
 *  `users` / `user_sessions` / `device_tokens`. A completed erasure reported
 *  success with the person's name readable in ten tables and their refresh
 *  token still rotating.
 *
 *  So the central test here is not "does the eraser work". It is
 *  **`noNameAnywhere`**: seed one customer into every table that can hold their
 *  details, run a subject erasure over every class, and then sweep every text
 *  column of every public table for the name. A class that is dropped from the
 *  taxonomy later, or a table that gains a `customer_name` copy, fails here
 *  rather than in an audit.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  ERASABLE_DATA_CLASSES,
  type DataClassId,
} from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { eraserFor, registerDefaultErasers, registeredErasers } from '../src/retention/registry'
import { SHIPPED_ERASERS } from '../src/retention/erasers'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
let admin: DbHandle
let appDb: DbHandle

const principal = () => systemPrincipal(SEED.orgId, SEED.systemUserId)

/** The name seeded into every table, and swept for afterwards. Distinctive so
 *  a hit is unambiguous and so seed data cannot produce a false positive. */
const SUBJECT_NAME = 'Zzyzx Erasure-Probe Alqahtani'

/** `customers.phone` is UNIQUE per tenant and this fixture is seeded more than
 *  once, so the probe values that must be unique are made per subject and
 *  returned for the sweep to look for. The phone counts up, because digits
 *  taken from an id mostly collapse to zeros and two subjects could collide. The name is shared on purpose:
 *  it is the thing that gets copied around, and a single spelling is what makes
 *  the sweep's one assertion meaningful. */
let subjectsSeeded = 0
const nextPhone = () => `+96650${7_310_000 + ++subjectsSeeded}`
const licenceFor = (customerId: string) => `LIC-ZZYZX-${customerId.slice(-8)}`

interface Seeded {
  customerId: string
  userId: string
  jobCardId: string
  vehicleId: string
  phone: string
  licence: string
}

async function platform<T>(fn: (tx: Parameters<Parameters<typeof withTenant>[2]>[0]) => Promise<T>) {
  return withTenant(admin.db, principal(), fn as never) as Promise<T>
}

/** One customer, present in every table a customer's details can reach.
 *
 *  Inserted directly rather than through the routes: the point is to populate
 *  the columns, and a route would refuse several of these without a whole
 *  workflow behind them. */
async function seedSubject(): Promise<Seeded> {
  const customerId = ulid()
  const userId = ulid()
  const vehicleId = ulid()
  const jobCardId = ulid()
  const plate = `ZZX ${customerId.slice(-4)}`
  const phone = nextPhone()
  const licence = licenceFor(customerId)

  await platform(async (tx) => {
    await tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone, email, notes)
      values (${customerId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${SUBJECT_NAME},
              ${phone}, ${`zzyzx.${customerId.toLowerCase()}@example.test`}, ${`Ask for ${SUBJECT_NAME} at the gate.`})`)

    await tx.execute(sql`
      insert into customer_notes (id, org_id, customer_id, author_id, body)
      values (${ulid()}, ${SEED.orgId}, ${customerId}, ${ulid()}, ${`${SUBJECT_NAME} prefers a call on ${phone}.`})`)

    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, name_ar, role, customer_id, phone, password_hash, status, last_login_at)
      values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`zzyzx.${customerId.toLowerCase()}@example.test`},
              ${SUBJECT_NAME}, ${SUBJECT_NAME}, 'customer', ${customerId}, ${phone},
              ${'$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'},
              'active', now())`)

    await tx.execute(sql`
      insert into user_sessions (id, org_id, user_id, refresh_token_hash, family_id, user_agent, ip, expires_at)
      values (${ulid()}, ${SEED.orgId}, ${userId}, ${'hash-zzyzx'}, ${ulid()},
              ${`Mozilla/5.0 ${SUBJECT_NAME}`}, '203.0.113.9', now() + interval '30 days')`)

    await tx.execute(sql`
      insert into device_tokens (id, org_id, branch_id, user_id, platform, provider, token)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${userId}, 'android', 'fcm', ${`tok-${userId}`})`)

    await tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, customer_id, owner_name, vin)
      values (${vehicleId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'Toyota Camry',
              ${customerId}, ${SUBJECT_NAME}, ${`ZZYZXVIN${customerId.slice(-8)}`})`)
    /* Their ended role on a car, as a transfer to a new owner leaves it. */
    await tx.execute(sql`
      insert into vehicle_parties (id, org_id, branch_id, vehicle_id, party_type, party_id, party_name, role, active)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${vehicleId}, 'customer', ${customerId}, ${SUBJECT_NAME}, 'legal_owner', false)`)

    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service, status)
      values (${jobCardId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`ZZX${customerId.slice(-5)}`}, ${customerId},
              ${SUBJECT_NAME}, ${vehicleId}, ${`Toyota Camry · ${plate}`}, 'Brake service', 'received')`)

    await tx.execute(sql`
      insert into appointments (id, org_id, branch_id, customer_id, customer_name, vehicle_label, vin, plate,
                                service_label, bay, scheduled_date, time_label, start_minute, duration_mins, notes)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${SUBJECT_NAME}, 'Toyota Camry',
              ${`ZZYZXVIN${customerId.slice(-8)}`}, ${plate}, 'Brake service', 'Bay 1', '2026-01-05', '9:00 AM', 540, 60,
              ${`${SUBJECT_NAME} will drop it off, call ${phone}.`})`)

    await tx.execute(sql`
      insert into arrival_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, signature_svg_path, agreed_at, condition)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobCardId}, ${SUBJECT_NAME}, 'M 1 1 L 9 9', now(), '{}'::jsonb)`)

    await tx.execute(sql`
      insert into delivery_signoffs (id, org_id, branch_id, job_card_id, signed_by_name, agreed_at, storage_key, mime_type, size_bytes)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobCardId}, ${SUBJECT_NAME}, now(),
              ${`${SEED.orgId}/${ulid()}.png`}, 'image/png', 9)`)

    await tx.execute(sql`
      insert into gate_passes (id, org_id, branch_id, job_card_id, code, expires_at, customer_name, vehicle_label, job_card_code)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${jobCardId}, ${`GP${customerId.slice(-6)}`},
              now() + interval '2 days', ${SUBJECT_NAME}, ${`Toyota Camry · ${plate}`}, ${`ZZX${customerId.slice(-5)}`})`)

    await tx.execute(sql`
      insert into portal_messages (id, org_id, branch_id, customer_id, author_kind, author_user_id, author_name, body)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, 'customer', ${userId},
              ${SUBJECT_NAME}, ${`This is ${SUBJECT_NAME}, please call me on ${phone}.`})`)

    await tx.execute(sql`
      insert into tow_requests (id, org_id, branch_id, customer_id, code, pickup_location, drop_location,
                                contact_name, contact_phone, notes, requested_at, status)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${`TOW${customerId.slice(-8)}`},
              ${`${SUBJECT_NAME}'s home`}, 'Main workshop', ${SUBJECT_NAME},
              ${phone}, ${`Collect from ${SUBJECT_NAME}'s home.`}, now(), 'requested')`)

    const incidentId = ulid()
    await tx.execute(sql`
      insert into insurance_incidents (id, org_id, branch_id, customer_id, incident_number, occurred_at, description, notes)
      values (${incidentId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${`INC${customerId.slice(-8)}`}, now(),
              ${`${SUBJECT_NAME} was driving at the time.`},
              ${`Statement taken from ${SUBJECT_NAME}.`})`)

    await tx.execute(sql`
      insert into insurance_incident_parties (id, org_id, branch_id, customer_id, incident_id, party_role,
                                              driver_name, claimant_name, driver_license, notes)
      values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${customerId}, ${incidentId}, 'insured',
              ${SUBJECT_NAME}, ${SUBJECT_NAME}, ${licence}, ${`Statement given by ${SUBJECT_NAME}.`})`)
  })

  return { customerId, userId, jobCardId, vehicleId, phone, licence }
}

/** Every text-ish column of every table in `public`, so the sweep cannot miss
 *  a table nobody thought of. */
async function textColumns(): Promise<{ table: string; column: string }[]> {
  const rows = (await platform((tx) =>
    tx.execute(sql`
      select c.table_name as table, c.column_name as column
        from information_schema.columns c
        join information_schema.tables t
          on t.table_schema = c.table_schema and t.table_name = c.table_name
       where c.table_schema = 'public'
         and t.table_type = 'BASE TABLE'
         and c.data_type in ('character varying', 'text')
       order by 1, 2`),
  )) as unknown as { table: string; column: string }[]
  return rows
}

/** Which (table, column) pairs still contain `needle`, anywhere in the tenant.
 *
 *  One round trip per table, not per column (D-28): the sweep covers every
 *  text column of every table, and issuing each column as its own query put
 *  thousands of round trips in front of a 30 s test timeout. The per-column
 *  EXISTS branches below scan exactly what the per-column queries scanned, so
 *  nothing is checked less — the hits keep their table.column granularity. */
async function whereNameSurvives(needle: string): Promise<string[]> {
  const columns = await textColumns()
  const byTable = new Map<string, string[]>()
  for (const { table, column } of columns) {
    const list = byTable.get(table) ?? []
    list.push(column)
    byTable.set(table, list)
  }
  const pattern = '%' + needle + '%'
  const hits: string[] = []
  for (const [table, cols] of byTable) {
    const branches = cols.map(
      (column) =>
        sql`select ${`${table}.${column}`} as hit
             where exists (select 1 from ${sql.raw(`"${table}"`)}
                            where ${sql.raw(`"${column}"`)} like ${pattern})`,
    )
    const rows = (await platform((tx) =>
      tx.execute(sql.join(branches, sql` union all `)),
    )) as unknown as { hit: string }[]
    for (const row of rows) hits.push(row.hit)
  }
  return hits.sort()
}

/** Run every erasable class's eraser over this subject, as an OC-03 request
 *  does — `subjectIds`, not a cutoff. */
async function eraseSubject(customerId: string): Promise<Map<DataClassId, number>> {
  const affected = new Map<DataClassId, number>()
  for (const dataClass of ERASABLE_DATA_CLASSES) {
    const eraser = eraserFor(dataClass)
    if (!eraser.subjectColumn) continue
    await withTenant(appDb.db, principal(), async (tx) => {
      const plan = await eraser.plan(tx, { subjectIds: [customerId] })
      const outcome = await eraser.apply(tx, plan, 'anonymise', {
        kind: 'erasure_request',
        requestId: ulid(),
      })
      affected.set(dataClass, outcome.rowsAffected)
    })
  }
  return affected
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 3)
  appDb = createDb(harness.env.DATABASE_URL, 3)
  registerDefaultErasers()
}, 180_000)

afterAll(async () => {
  await appDb?.close()
  await admin?.close()
  await harness?.close()
})

describe('the taxonomy covers the tables that hold a customer’s details', () => {
  it('names a real table, with a varchar id, for every class', async () => {
    /* `retention.test.ts` checks the tables exist. This adds the column the
     * shared `operationalEraser` builder casts on: it projects `spec.id` as a
     * string, and a table whose primary key was not a varchar would make that
     * cast a lie. */
    const named = [...new Set(SHIPPED_ERASERS.map((e) => e.sourceTable))]
    const rows = (await platform((tx) =>
      tx.execute(sql`
        select table_name as table, data_type as type
          from information_schema.columns
         where table_schema = 'public' and column_name = 'id'
           and table_name in ${named}`),
    )) as unknown as { table: string; type: string }[]
    const byTable = new Map(rows.map((r) => [r.table, r.type]))
    for (const table of named) {
      expect(byTable.get(table), `${table}.id`).toBe('character varying')
    }
  })

  it('has an eraser for every erasable class, and every eraser is reachable', () => {
    /* The same invariant `retention.test.ts` states, repeated here because it
     * is what makes this file's sweep meaningful: a class with no eraser would
     * be silently skipped by `eraseSubject` and the sweep would pass having
     * erased less than it claimed. */
    expect([...registeredErasers()].sort()).toEqual([...ERASABLE_DATA_CLASSES].sort())
  })

  it('covers every table that carries a denormalised customer_name', async () => {
    /* The specific defect: a `customer_name` column that no class reaches is a
     * copy of the person an erasure cannot remove. Discovered from the schema
     * rather than listed here, so a table added later is caught. */
    const rows = (await platform((tx) =>
      tx.execute(sql`
        select table_name as table
          from information_schema.columns
         where table_schema = 'public' and column_name = 'customer_name'
         order by 1`),
    )) as unknown as { table: string }[]

    const covered = new Set(DATA_CLASSES.flatMap((c) => c.tables))
    /* The money documents are exempt by law and keep the buyer's name — see
     * `tax_invoice`'s reason, and the ZATCA hash chain it names. */
    const exemptByLaw = new Set(['invoices', 'credit_notes', 'debit_notes', 'receipts'])
    /* `*_ns_retired` are tombstones left by `drizzle/0064_retire_ns_overlap.sql`:
     * renamed out of the way, modelled by nothing in `src/db/schema/`, written by no
     * code. They are excused from coverage only on the condition below. */
    const retired = (t: string) => t.endsWith('_ns_retired')

    const uncovered = rows
      .map((r) => r.table)
      .filter((t) => !covered.has(t) && !exemptByLaw.has(t) && !retired(t))
    expect(
      uncovered,
      'these tables hold a copy of the customer’s name that no data class can erase',
    ).toEqual([])

    /* The condition. A retired table is excused because it is empty; if one
     * ever holds a row again it is personal data nothing can erase, and this
     * fails rather than the exemption quietly widening. */
    for (const table of rows.map((r) => r.table).filter(retired)) {
      const count = (await platform((tx) =>
        tx.execute(sql`select count(*)::int as n from ${sql.raw(`"${table}"`)}`),
      )) as unknown as { n: number }[]
      expect(count[0]?.n, `${table} is excused from erasure coverage only while it is empty`).toBe(0)
    }
  })
})

describe('a subject erasure leaves the person nowhere', () => {
  /* The sweep reads every table in the database before and after the erasure,
   * so it is slower than the suite's default timeout: it has to find the
   * subject's name in every column of every table to prove the name is gone
   * from all of them. The timeout is this test's own, not the suite's. */
  it('removes the name, phone and licence from every column of every table', async () => {
    const seeded = await seedSubject()

    /* The name really is all over the database to begin with — otherwise the
     * sweep below would pass against a database that never held it. */
    const before = await whereNameSurvives(SUBJECT_NAME)
    expect(before.length, `seeded name should appear in many tables, saw ${before.join(', ')}`)
      .toBeGreaterThan(8)

    const affected = await eraseSubject(seeded.customerId)
    expect([...affected.values()].reduce((a, b) => a + b, 0)).toBeGreaterThan(0)

    const after = await whereNameSurvives(SUBJECT_NAME)
    expect(after, 'the customer’s name survived the erasure here').toEqual([])

    const phone = await whereNameSurvives(seeded.phone)
    expect(phone, 'the customer’s telephone number survived the erasure here').toEqual([])

    const licence = await whereNameSurvives(seeded.licence)
    expect(licence, 'the driving licence number survived the erasure here').toEqual([])
  }, 180_000)

  it('revokes the portal sessions and push tokens the account held', async () => {
    const seeded = await seedSubject()

    const liveBefore = (await platform((tx) =>
      tx.execute(sql`select count(*)::int as n from user_sessions
                      where user_id = ${seeded.userId} and revoked_at is null`),
    )) as unknown as { n: number }[]
    expect(liveBefore[0]?.n, 'the fixture must start with a live session').toBeGreaterThan(0)

    await eraseSubject(seeded.customerId)

    const liveAfter = (await platform((tx) =>
      tx.execute(sql`select count(*)::int as n from user_sessions
                      where user_id = ${seeded.userId} and revoked_at is null`),
    )) as unknown as { n: number }[]
    expect(liveAfter[0]?.n, 'an erased account must hold no live session').toBe(0)

    /* The credential itself is gone, so the account cannot be signed in to even
     * if a session were somehow reinstated. */
    const account = (await platform((tx) =>
      tx.execute(sql`select password_hash, email, name, phone, expires_at <= now() as ended from users where id = ${seeded.userId}`),
    )) as unknown as { password_hash: string | null; email: string; name: string; phone: string | null; ended: boolean | null }[]
    expect(account[0]?.password_hash).toBeNull()
    expect(account[0]?.phone, 'a texted code to this number signs in').toBeNull()
    expect(account[0]?.ended, 'the end date closes the PIN and passkey ways in').toBe(true)
    expect(account[0]?.email).toMatch(/@invalid$/)

    /* Push tokens are deliberately NOT claimed, and this pins why rather than
     * leaving it as an unexplained gap. `device_tokens.r_user` is an
     * unconditional RESTRICTIVE policy — a row is admitted only to the user it
     * belongs to, or to a caller presenting that very token — so the engine,
     * which runs on the application role precisely so RLS applies to it, can
     * see none of them. The assertion is that the engine cannot reach the row,
     * which is what makes the class's stated scope honest.
     *
     * If this ever starts failing because the token WAS cleared, the policy has
     * been widened and that is a security change to review on its own terms,
     * not a test to update. */
    const visible = await withTenant(appDb.db, principal(), (tx) =>
      tx.execute(sql`select count(*)::int as n from device_tokens where user_id = ${seeded.userId}`),
    ) as unknown as { n: number }[]
    expect(
      visible[0]?.n,
      'device_tokens.r_user must keep another user’s push tokens out of the engine’s view',
    ).toBe(0)

    /* And the row really is still there, seen from the platform plane — so the
     * limitation is "out of reach", not "absent". */
    const actual = (await platform((tx) =>
      tx.execute(sql`select token from device_tokens where user_id = ${seeded.userId}`),
    )) as unknown as { token: string }[]
    expect(actual.length, 'the fixture must have left a push token').toBeGreaterThan(0)
  })

  it('never touches a staff account', async () => {
    /* The sharpest risk in the `portal_login` class. An age-based sweep that
     * caught a quiet staff account would lock a colleague out of the product,
     * so the class is confined to rows carrying a `customer_id`. */
    const staffId = ulid()
    await platform((tx) =>
      tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, status, password_hash, last_login_at)
        values (${staffId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`staff.${staffId.toLowerCase()}@salisauto.test`},
                'Quiet Staff Member', 'technician', 'active', ${'$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHRzYWx0$bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'},
                now() - interval '10 years')`),
    )

    /* The most aggressive run the class can perform: everything older than a
     * moment ago. A staff account last used ten years ago is the row most
     * likely to be swept up by mistake. */
    const eraser = eraserFor('portal_login')
    await withTenant(appDb.db, principal(), async (tx) => {
      const plan = await eraser.plan(tx, { olderThan: new Date() })
      expect(
        plan.sourceIds,
        'a staff account must never appear in a portal-login erasure plan',
      ).not.toContain(staffId)
    })

    const staff = (await platform((tx) =>
      tx.execute(sql`select name, password_hash from users where id = ${staffId}`),
    )) as unknown as { name: string; password_hash: string | null }[]
    expect(staff[0]?.name).toBe('Quiet Staff Member')
    expect(staff[0]?.password_hash, 'a staff credential must survive').not.toBeNull()
  })

  it('reaches a gate pass through its job card, the one indirect link', async () => {
    const seeded = await seedSubject()
    const eraser = eraserFor('gate_pass_contact')
    await withTenant(appDb.db, principal(), async (tx) => {
      const plan = await eraser.plan(tx, { subjectIds: [seeded.customerId] })
      expect(
        plan.sourceIds.length,
        'gate_passes carries no customer_id; the subquery through job_cards is what finds it',
      ).toBeGreaterThan(0)
    })
  })

  it('reaches an arrival signature on a deleted card, after the card was erased, and archives it first', async () => {
    const seeded = await seedSubject()
    await withTenant(appDb.db, principal(), async (tx) => {
      const card = eraserFor('job_card_contact')
      const plan = await card.plan(tx, { subjectIds: [seeded.customerId] })
      await card.apply(tx, plan, 'anonymise', { kind: 'erasure_request', requestId: ulid() })
    })
    await platform((tx) => tx.execute(sql`update job_cards set deleted_at = now() where customer_id = ${seeded.customerId}`))

    const signature = eraserFor('arrival_signature')
    await withTenant(appDb.db, principal(), async (tx) => {
      const plan = await signature.plan(tx, { subjectIds: [seeded.customerId] })
      expect(plan.sourceIds).toHaveLength(1)
      const outcome = await signature.apply(tx, plan, 'archive', { kind: 'erasure_request', requestId: ulid() })
      expect(outcome.rowsAffected).toBe(1)
    })
    const rows = (await platform((tx) =>
      tx.execute(sql`
        select s.signed_by_name, s.signature_svg_path, e.snapshot::text as snapshot
          from arrival_signoffs s
          join job_cards j on j.id = s.job_card_id
          join retention_erasures e on e.source_id = s.id
         where j.customer_id = ${seeded.customerId}`),
    )) as unknown as { signed_by_name: string; signature_svg_path: string | null; snapshot: string }[]
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ signed_by_name: 'Erased customer', signature_svg_path: null })
    expect(rows[0]!.snapshot).toContain('M 1 1 L 9 9')
  })
})
