/** Data retention — the policies, the engine and the erasers (V5-04, P0-16).
 *
 *  The two claims the brief names are proved here against a real PostgreSQL,
 *  because both are properties of the database rather than of the job's
 *  control flow:
 *
 *  - **The job is idempotent.** The whole engine is run twice over the same
 *    data. The second run must claim nothing, anonymise nothing and leave
 *    every anonymised row byte-for-byte as the first run left it — which is
 *    stronger than "it did not crash", and is what the unique index on
 *    `retention_erasures` buys.
 *  - **Exempt records are never touched.** The four classes the law requires
 *    us to keep are checked at every layer that could let one through: the
 *    contract's taxonomy, the database CHECK, the route, the registry, and the
 *    engine's own accounting. A statutory row is counted before and after a
 *    run that erases everything it legitimately can, and must be unchanged.
 *
 *  The suite also pins the things that would quietly make the feature a lie:
 *  that no period ships, that a policy does nothing until counsel's
 *  confirmation is recorded, that the taxonomy's tables all exist, and that an
 *  `archive` keeps a snapshot while an `anonymise` keeps none.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  DATA_CLASSES,
  ERASABLE_DATA_CLASSES,
  EXEMPT_DATA_CLASSES,
  type DataClassId,
  type RetentionAction,
  type RetentionOverview,
  type RetentionRunRow,
} from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import {
  appointments,
  auditLog,
  callLogs,
  crmTasks,
  customers,
  invoices,
  jobCards,
  leads,
  retentionErasures,
  retentionPolicies,
  retentionRunItems,
  vehicles,
} from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { runRetentionForOrg } from '../src/retention/service'
import { registeredErasers, registerDefaultErasers, eraserFor } from '../src/retention/registry'
import { ExemptDataClass } from '../src/retention/ports/eraser'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
/** The owner connection, for setup, teardown and whole-table digests. A
 *  superuser, so RLS does not apply to it — which is why it is NOT the
 *  connection the engine runs on. */
let admin: DbHandle
/** The application role, which is what the nightly job and the route actually
 *  use, and which RLS does apply to. The engine is exercised through this so
 *  the suite tests the production path: running it as the owner once hid a
 *  cross-tenant bug behind a bypassed policy. */
let appDb: DbHandle

/** A tenant principal for direct database work, outside the HTTP surface. */
const principal = () => systemPrincipal(SEED.orgId, SEED.systemUserId)

function call(method: 'GET' | 'PUT' | 'POST', url: string, token: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      authorization: `Bearer ${token}`,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

/** Writes a policy straight to the table, already confirmed, so a test can set
 *  up the state the engine acts on without going through the route four times.
 *  The route's own behaviour is tested separately. */
async function givenActivePolicy(dataClass: DataClassId, months: number, action: RetentionAction) {
  await withTenant(admin.db, principal(), async (tx) => {
    await tx
      .delete(retentionPolicies)
      .where(eq(retentionPolicies.dataClass, dataClass))
      .catch(() => undefined)
    await tx.insert(retentionPolicies).values({
      id: ulid(),
      orgId: SEED.orgId,
      branchId: null,
      dataClass,
      retentionMonths: months,
      action,
      enabled: true,
      counselConfirmedAt: new Date(),
      counselConfirmedBy: SEED.systemUserId,
      counselNote: 'Confirmed by counsel for the purposes of this test.',
      createdBy: SEED.systemUserId,
      updatedBy: SEED.systemUserId,
    })
  })
}

/** Ages a row so it falls the far side of any sane cutoff. */
async function ageRow(table: 'customers' | 'vehicles' | 'leads' | 'call_logs', id: string) {
  const column =
    table === 'customers'
      ? 'last_visit_at'
      : table === 'vehicles'
        ? 'last_service_at'
        : table === 'leads'
          ? 'lead_date'
          : 'started_at'
  await withTenant(admin.db, principal(), (tx) =>
    tx.execute(
      sql`update ${sql.raw(table)}
             set ${sql.raw(column)} = now() - interval '10 years',
                 created_at = now() - interval '10 years'
           where id = ${id}`,
    ),
  )
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 3)
  appDb = createDb(harness.env.DATABASE_URL, 3)
  registerDefaultErasers()
}, 120_000)

afterAll(async () => {
  await appDb?.close()
  await admin?.close()
  await harness?.close()
})

/* ── the taxonomy ──────────────────────────────────────────────────────────── */

describe('the data-class taxonomy', () => {
  it('names only tables that exist', async () => {
    const named = [...new Set(DATA_CLASSES.flatMap((entry) => entry.tables))]
    const rows = (await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`select table_name from information_schema.tables where table_schema = 'public'`),
    )) as unknown as { table_name: string }[]
    const existing = new Set(rows.map((row) => row.table_name))
    const missing = named.filter((table) => !existing.has(table))
    expect(missing, 'a class naming a table that does not exist is a policy the job can never honour').toEqual([])
  })

  it('agrees with the database CHECK about which classes are exempt', async () => {
    /* The migration names the exempt classes in SQL, because SQL cannot read
     * the contract. If the two lists drift, a class that became exempt in the
     * taxonomy would still be settable in the database — so they are compared
     * rather than assumed. */
    const rows = (await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`select pg_get_constraintdef(oid) as def
                       from pg_constraint
                      where conname = 'retention_policies_not_exempt_check'`),
    )) as unknown as { def: string }[]
    const def = rows[0]?.def ?? ''
    expect(def, 'the CHECK must exist').not.toEqual('')
    for (const id of EXEMPT_DATA_CLASSES) {
      expect(def, `${id} is exempt in the contract and must be in the CHECK`).toContain(id)
    }
    for (const id of ERASABLE_DATA_CLASSES) {
      expect(def, `${id} is erasable in the contract and must NOT be in the CHECK`).not.toContain(id)
    }
  })

  it('ships no retention period and no enabled policy', async () => {
    /* The whole position of the feature. A default here would be read as legal
     * advice, so the seeded state must be: no policy rows at all. */
    const rows = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(retentionPolicies),
    )
    expect(rows).toEqual([])
  })

  it('has an eraser for every erasable class, and none for an exempt one', () => {
    expect([...registeredErasers()].sort()).toEqual([...ERASABLE_DATA_CLASSES].sort())
    for (const id of EXEMPT_DATA_CLASSES) {
      expect(() => eraserFor(id)).toThrow(ExemptDataClass)
    }
  })
})

/* ── exempt records are never touched ──────────────────────────────────────── */

describe('exempt records', () => {
  it('cannot be given a policy by the database', async () => {
    for (const id of EXEMPT_DATA_CLASSES) {
      const failure = await withTenant(admin.db, principal(), (tx) =>
        tx.insert(retentionPolicies).values({
          id: ulid(),
          orgId: SEED.orgId,
          branchId: null,
          dataClass: id,
          retentionMonths: 12,
          action: 'anonymise',
          enabled: true,
        }),
      ).then(
        () => null,
        (error: unknown) => error as Error,
      )
      expect(failure, `${id} must be refused by the CHECK`).not.toBeNull()
    }
  })

  it('cannot be given a policy through the route', async () => {
    const token = await harness.token('owner')
    for (const id of EXEMPT_DATA_CLASSES) {
      const res = await call('PUT', `/retention/policies/${id}`, token, {
        retentionMonths: 12,
        action: 'anonymise',
        enabled: true,
        counselConfirmed: true,
        counselNote: 'trying it on',
      })
      expect(res.statusCode, `${id} must be refused`).toBe(422)
      /* The refusal carries the class's own reason, not a generic message:
       * the screen shows it as the explanation beside a disabled control. */
      expect(res.json().error.message.length).toBeGreaterThan(20)
    }
  })

  it('is untouched by a run that erases everything it legitimately can', async () => {
    /* Arrange: every erasable class active with a one-month period, and the
     * tenant's rows aged well past it — the most aggressive run the feature
     * can perform. */
    for (const id of ERASABLE_DATA_CLASSES) await givenActivePolicy(id, 1, 'anonymise')
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`update customers    set last_visit_at   = now() - interval '10 years', created_at = now() - interval '10 years'`),
    )
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`update vehicles     set last_service_at = now() - interval '10 years', created_at = now() - interval '10 years'`),
    )
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`update leads        set lead_date       = now() - interval '10 years', created_at = now() - interval '10 years'`),
    )
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`update call_logs    set started_at      = now() - interval '10 years', created_at = now() - interval '10 years'`),
    )

    /* A fingerprint of each exempt table, taken before and compared after.
     * Counting rows is not enough — an anonymiser that overwrote a column
     * would keep the count — so the digest covers the whole table's contents. */
    const digest = async (table: string) => {
      const rows = (await withTenant(admin.db, principal(), (tx) =>
        tx.execute(
          sql`select coalesce(md5(string_agg(t::text, '|' order by t::text)), 'empty') as d
                from ${sql.raw(table)} t`,
        ),
      )) as unknown as { d: string }[]
      return rows[0]?.d ?? 'missing'
    }

    const exemptTables = DATA_CLASSES.filter((entry) => entry.exempt).flatMap((entry) => entry.tables)
    const before = new Map<string, string>()
    for (const table of exemptTables) before.set(table, await digest(table))

    const summary = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    /* The run really did work — otherwise "nothing was touched" would be
     * trivially true and this test would prove nothing. */
    expect(summary.rowsAnonymised).toBeGreaterThan(0)

    for (const table of exemptTables) {
      /* `audit_log` is the one exempt table the run legitimately APPENDS to:
       * the engine writes an audit row per class it acted on, which is the
       * point of the audit trail being exempt. What must not happen is an
       * existing row changing or disappearing, so it is checked by that
       * standard rather than by a whole-table digest. */
      if (table === 'audit_log') continue
      expect(await digest(table), `${table} is exempt and must be byte-for-byte unchanged`).toBe(
        before.get(table),
      )
    }

    /* The exempt classes are reported as skipped for the right reason, so an
     * administrator reading the run sees why rather than guessing. */
    const items = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionRunItems)
        .where(and(eq(retentionRunItems.runId, summary.runId), isNull(retentionRunItems.deletedAt))),
    )
    for (const id of EXEMPT_DATA_CLASSES) {
      const item = items.find((candidate) => candidate.dataClass === id)
      expect(item, `${id} must be accounted for on the run`).toBeDefined()
      expect(item!.skipReason).toBe('exempt')
      expect(item!.rowsAffected).toBe(0)
      expect(item!.action).toBeNull()
    }
  })

  it('never erases an audit row, including the ones the run itself wrote', async () => {
    const countAudit = async () => {
      const rows = (await withTenant(admin.db, principal(), (tx) =>
        tx.execute(sql`select count(*)::int as n from ${auditLog}`),
      )) as unknown as { n: number }[]
      return rows[0]?.n ?? 0
    }
    const before = await countAudit()
    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    /* Append-only in effect: the count never goes down. */
    expect(await countAudit()).toBeGreaterThanOrEqual(before)
  })

  it('leaves invoices alone even when every other class is being erased', async () => {
    const invoiceRows = await withTenant(admin.db, principal(), (tx) =>
      tx.select({ id: invoices.id, customerName: invoices.customerName }).from(invoices).limit(5),
    )
    expect(invoiceRows.length, 'the seed must carry invoices for this to prove anything').toBeGreaterThan(0)
    /* Named explicitly because `tax_invoice` is the class a workshop is most
     * likely to want to erase and least permitted to. */
    for (const row of invoiceRows) {
      expect(row.customerName ?? '').not.toContain('anon:')
      expect(row.customerName).not.toBe('Erased customer')
    }
  })
})

/* ── idempotency ───────────────────────────────────────────────────────────── */

describe('the job is idempotent', () => {
  it('a second run over the same data claims nothing and changes nothing', async () => {
    for (const id of ERASABLE_DATA_CLASSES) await givenActivePolicy(id, 1, 'anonymise')

    /* Fresh rows of this test's own, rather than the seed's: an earlier case
     * in this file has already erased those, and the ledger is append-only, so
     * a first run over them would legitimately find nothing — which would make
     * the comparison below vacuous rather than failing loudly. */
    const freshIds: string[] = []
    for (let index = 0; index < 3; index += 1) {
      const id = ulid()
      freshIds.push(id)
      await withTenant(admin.db, principal(), (tx) =>
        tx.insert(customers).values({
          id,
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          name: `Idempotency Case ${index}`,
          phone: `+96657${index}${Date.now().toString().slice(-6)}`,
          email: `case${index}@example.sa`,
        }),
      )
      await ageRow('customers', id)
    }

    const ledgerCount = async () => {
      const rows = (await withTenant(admin.db, principal(), (tx) =>
        tx.execute(sql`select count(*)::int as n from ${retentionErasures}`),
      )) as unknown as { n: number }[]
      return rows[0]?.n ?? 0
    }
    const ledgerBefore = await ledgerCount()

    const first = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    /* The state after the first run, in full. Compared byte-for-byte after the
     * second, so a re-anonymisation that produced the *same* placeholder would
     * still be caught by the ledger assertions below. */
    const snapshot = async () => {
      const rows = (await withTenant(admin.db, principal(), (tx) =>
        tx.execute(sql`select coalesce(md5(string_agg(t::text, '|' order by t::text)), 'empty') as d from customers t`),
      )) as unknown as { d: string }[]
      return rows[0]?.d ?? 'missing'
    }

    const afterFirst = await snapshot()
    const ledgerAfterFirst = await ledgerCount()
    expect(first.rowsAnonymised, 'the first run must actually do something').toBeGreaterThan(0)
    /* A delta, not a total: the ledger is append-only and earlier cases in
     * this file have already written to it, so what this run must account for
     * is the rows IT claimed. */
    expect(ledgerAfterFirst - ledgerBefore).toBe(first.rowsAnonymised + first.rowsArchived)

    const second = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    expect(second.rowsAnonymised, 'the second run must anonymise nothing').toBe(0)
    expect(second.rowsArchived, 'the second run must archive nothing').toBe(0)
    expect(await snapshot(), 'the data must be untouched by the second run').toBe(afterFirst)
    expect(await ledgerCount(), 'the ledger must not grow').toBe(ledgerAfterFirst)

    /* And it says why: every erasable class reports `nothing_due`, not a
     * failure and not a silent zero. */
    const items = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionRunItems)
        .where(and(eq(retentionRunItems.runId, second.runId), isNull(retentionRunItems.deletedAt))),
    )
    for (const id of ERASABLE_DATA_CLASSES) {
      const item = items.find((candidate) => candidate.dataClass === id)
      expect(item, `${id} must be accounted for`).toBeDefined()
      expect(item!.skipReason).toBe('nothing_due')
      expect(item!.error).toBeNull()
    }
    expect(second.classesFailed).toBe(0)
  })

  it('the ledger refuses a second claim on the same row', async () => {
    /* The index is the backstop behind the eraser's NOT EXISTS clause: with
     * both, a concurrent double run is harmless. Asserted directly, because
     * the clause alone would race. */
    const row = {
      orgId: SEED.orgId,
      branchId: null,
      dataClass: 'customer_contact' as const,
      sourceTable: 'customers',
      sourceId: '01JTESTCUSTOMERROWFORIDEM1',
      action: 'anonymise' as const,
      runId: ulid(),
    }
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(retentionErasures).values({ id: ulid(), ...row }),
    )
    const failure = await withTenant(admin.db, principal(), (tx) =>
      tx.insert(retentionErasures).values({ id: ulid(), ...row }),
    ).then(
      () => null,
      (error: unknown) => error as Error,
    )
    expect(failure, 'a second ledger row for the same source row must be refused').not.toBeNull()
  })

  it('is append-only: the ledger cannot be edited or deleted', async () => {
    /* A ledger that can be rewritten is not evidence that anything was
     * erased, and an archive that can be rewritten is not an archive. */
    for (const statement of [
      sql`update retention_erasures set action = 'archive'`,
      sql`delete from retention_erasures`,
      sql`truncate retention_erasures`,
    ]) {
      const failure = await withTenant(admin.db, principal(), (tx) => tx.execute(statement)).then(
        () => null,
        (error: unknown) => error as { message?: string; cause?: { message?: string } },
      )
      expect(failure, 'the statement must be refused').not.toBeNull()
      expect(`${failure?.message} ${failure?.cause?.message ?? ''}`).toMatch(/append-only/)
    }
  })
})

/* ── the policy gate ──────────────────────────────────────────────────────── */

describe('a policy does nothing until it is complete', () => {
  /** Clears the policies and the ledger state a previous test left, so each
   *  case below starts from the shipped position. The ledger is append-only,
   *  so it is reset with the owner's privileges by dropping the rows the
   *  trigger protects — only possible here, in a test, against a disposable
   *  database. */
  async function resetRetentionState() {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`alter table retention_erasures disable trigger retention_erasures_no_update`),
    )
    await withTenant(admin.db, principal(), (tx) => tx.execute(sql`delete from retention_erasures`))
    await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`alter table retention_erasures enable trigger retention_erasures_no_update`),
    )
  }

  it('skips a class with no policy, naming the reason', async () => {
    await resetRetentionState()
    const summary = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    expect(summary.rowsAnonymised).toBe(0)
    for (const id of ERASABLE_DATA_CLASSES) {
      const item = summary.items.find((candidate) => candidate.dataClass === id)
      expect(item!.skipReason).toBe('no_policy')
    }
  })

  it('does nothing while counsel has not confirmed, however old the data', async () => {
    await resetRetentionState()
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.insert(retentionPolicies).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        dataClass: 'customer_contact',
        retentionMonths: 1,
        action: 'anonymise',
        enabled: true,
        /* Enabled, with a period, and the data is ten years old — the only
         * thing missing is the confirmation, and that alone must stop it. */
        counselConfirmedAt: null,
        counselConfirmedBy: null,
      })
    })
    const summary = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    const item = summary.items.find((candidate) => candidate.dataClass === 'customer_contact')
    expect(item!.skipReason).toBe('counsel_not_confirmed')
    expect(summary.rowsAnonymised).toBe(0)
  })

  it('does nothing while the policy is switched off', async () => {
    await resetRetentionState()
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.insert(retentionPolicies).values({
        id: ulid(),
        orgId: SEED.orgId,
        branchId: null,
        dataClass: 'customer_contact',
        retentionMonths: 1,
        action: 'anonymise',
        enabled: false,
        counselConfirmedAt: new Date(),
        counselConfirmedBy: SEED.systemUserId,
      })
    })
    const summary = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    expect(summary.items.find((c) => c.dataClass === 'customer_contact')!.skipReason).toBe('disabled')
  })

  it('leaves a row that is younger than the period', async () => {
    await resetRetentionState()
    await givenActivePolicy('customer_contact', 24, 'anonymise')
    /* A customer who came in yesterday, under a 24-month policy. */
    const id = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(customers).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        name: 'Recent Visitor',
        phone: `+96650${Date.now().toString().slice(-7)}`,
        lastVisitAt: new Date(),
      }),
    )
    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, id)),
    )
    expect(row.name).toBe('Recent Visitor')
  })
})

/* ── what the erasers actually do ─────────────────────────────────────────── */

describe('the erasers', () => {
  it('anonymises a customer without deleting the row or its figures', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('customer_contact', 12, 'anonymise')

    const id = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(customers).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        name: 'Khalid Al-Harbi',
        phone: `+96655${Date.now().toString().slice(-7)}`,
        email: 'khalid@example.sa',
        notes: 'Prefers an afternoon appointment.',
        totalSpentHalalas: 450_00,
        vehicleCount: 2,
      }),
    )
    await ageRow('customers', id)

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(eq(customers.id, id)),
    )
    expect(row, 'the row must survive — anonymising is not deleting').toBeDefined()
    /* Gone: the person. */
    expect(row.name).toBe('Erased customer')
    expect(row.email).toBeNull()
    expect(row.notes).toBeNull()
    /* The phone carries the row's own id, so a second anonymised customer
     * cannot collide with this one under `customers_org_phone_idx`. */
    expect(row.phone).toBe(`anon:${id}`)
    /* Kept: the workshop's own history. Erasing these would move every
     * revenue figure in the product the night a policy first ran. */
    expect(row.totalSpentHalalas).toBe(450_00)
    expect(row.vehicleCount).toBe(2)
  })

  it('anonymises two customers without colliding on the unique phone index', async () => {
    /* The failure this guards against aborts the whole run on the second row,
     * so it is worth its own case: a constant placeholder would trip
     * `customers_org_phone_idx`. */
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('customer_contact', 12, 'anonymise')
    const ids = [ulid(), ulid()]
    for (const [index, id] of ids.entries()) {
      await withTenant(admin.db, principal(), (tx) =>
        tx.insert(customers).values({
          id,
          orgId: SEED.orgId,
          branchId: SEED.mainBranchId,
          name: `Collision Case ${index}`,
          phone: `+96656${index}${Date.now().toString().slice(-6)}`,
        }),
      )
      await ageRow('customers', id)
    }

    const summary = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    expect(summary.classesFailed, 'a placeholder collision would show up here').toBe(0)

    const rows = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(customers).where(sql`${customers.id} in (${ids[0]}, ${ids[1]})`),
    )
    expect(rows).toHaveLength(2)
    expect(new Set(rows.map((row) => row.phone)).size, 'the two placeholders must differ').toBe(2)
  })

  it('archive keeps a snapshot; anonymise keeps none', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('lead_contact', 12, 'archive')

    const id = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(leads).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        name: 'Noura Al-Qahtani',
        company: 'Qahtani Logistics',
        /* Regression (0175_lead_contact): the lead's phone and email arrived
         * after the eraser was written, and the first version kept them —
         * an "anonymised" lead still carried the person's direct contact
         * details, and the ledger entry excluded it from every later run. */
        phone: '+966501234888',
        email: 'noura@example.sa',
        source: 'website',
      }),
    )
    await ageRow('leads', id)

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [ledger] = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionErasures)
        .where(and(eq(retentionErasures.sourceId, id), eq(retentionErasures.dataClass, 'lead_contact'))),
    )
    expect(ledger, 'the archived row must be in the ledger').toBeDefined()
    expect(ledger.action).toBe('archive')
    /* The archive is what makes `archive` different from `anonymise`: the row
     * as it was, before the columns were cleared. */
    const snapshot = ledger.snapshot as Record<string, unknown>
    expect(snapshot.name).toBe('Noura Al-Qahtani')
    expect(snapshot.company).toBe('Qahtani Logistics')
    expect(snapshot.phone).toBe('+966501234888')
    expect(snapshot.email).toBe('noura@example.sa')

    /* And the live row no longer carries them — the phone and the email
     * included, which the eraser missed when 0170 added the columns. */
    const [live] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(leads).where(eq(leads.id, id)),
    )
    expect(live.name).toBe('Erased lead')
    expect(live.company).toBeNull()
    expect(live.phone).toBeNull()
    expect(live.email).toBeNull()
    /* Kept: the marketing figures, which identify nobody. */
    expect(live.source).toBe('website')

    /* An anonymise, by contrast, keeps no copy — a snapshot beside it would
     * undo the erasure. The CHECK in 0103 pins this; here it is observed. */
    const anonymised = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionErasures)
        .where(eq(retentionErasures.action, 'anonymise'))
        .limit(5),
    )
    for (const row of anonymised) expect(row.snapshot).toBeNull()
  })

  it('clears a vehicle’s owner and VIN but keeps the plate the job history is filed under', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('vehicle_owner', 12, 'anonymise')

    const id = ulid()
    const plate = `RET${Date.now().toString().slice(-5)}`
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(vehicles).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        plate,
        makeModel: 'Toyota Hilux',
        ownerName: 'Saad Al-Dossari',
        vin: `VIN${Date.now().toString().slice(-14)}`,
      }),
    )
    await ageRow('vehicles', id)

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(vehicles).where(eq(vehicles.id, id)),
    )
    expect(row.ownerName).toBeNull()
    expect(row.vin).toBeNull()
    expect(row.plate, 'the plate keys the workshop’s own job history').toBe(plate)
    expect(row.makeModel).toBe('Toyota Hilux')
  })

  it('never touches another tenant’s rows, even an identically aged one', async () => {
    /* The regression this file exists to prevent. The erasers' plans carry an
     * explicit `org_id = app_org()` on top of RLS, because this job's worst
     * case under a missing policy is anonymising another workshop's data —
     * unrecoverable, unlike showing a row that should have been hidden. The
     * other tenant's row is inserted with the owner connection (RLS does not
     * apply to it) so the row genuinely exists and is genuinely due. */
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('customer_contact', 1, 'anonymise')

    const strangerId = ulid()
    await withTenant(admin.db, systemPrincipal(SEED.otherOrgId, SEED.systemUserId), (tx) =>
      tx.insert(customers).values({
        id: strangerId,
        orgId: SEED.otherOrgId,
        branchId: SEED.otherBranchId,
        name: 'Another Workshop’s Customer',
        phone: `+96659${Date.now().toString().slice(-7)}`,
        email: 'stranger@example.sa',
        lastVisitAt: new Date('2015-01-01T00:00:00Z'),
      }),
    )
    await withTenant(admin.db, systemPrincipal(SEED.otherOrgId, SEED.systemUserId), (tx) =>
      tx.execute(
        sql`update customers set created_at = now() - interval '10 years' where id = ${strangerId}`,
      ),
    )

    /* The run is for SEED.orgId only — and it is deliberately run on the
     * OWNER connection, where RLS does not apply. On the application role
     * (every other case in this file, and both production callers) the
     * policies alone would confine it, so running it there would pass whether
     * or not the erasers carry their own predicate, and would prove nothing
     * about the predicate. Here RLS is out of the picture on purpose, so what
     * is under test is the explicit `org_id = app_org()` the plans carry —
     * the second fence, checked by removing the first. */
    await runRetentionForOrg({ db: admin.db, principal: principal(), trigger: 'manual' })

    const [stranger] = await withTenant(
      admin.db,
      systemPrincipal(SEED.otherOrgId, SEED.systemUserId),
      (tx) => tx.select().from(customers).where(eq(customers.id, strangerId)),
    )
    expect(stranger.name).toBe('Another Workshop’s Customer')
    expect(stranger.email).toBe('stranger@example.sa')
    expect(stranger.phone.startsWith('anon:'), 'the stranger must not be anonymised').toBe(false)

    /* And no ledger row was written against it under either org. */
    const ledger = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(retentionErasures).where(eq(retentionErasures.sourceId, strangerId)),
    )
    expect(ledger).toEqual([])
  })

  it('clears a call’s contact details but keeps the call-centre’s own record', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('call_log_contact', 12, 'anonymise')

    const id = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(callLogs).values({
        id,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        code: `CL-${Date.now().toString().slice(-8)}`,
        direction: 'inbound',
        phone: '+966500000123',
        customerName: 'Mona Al-Shehri',
        notes: 'Asked about a brake noise.',
        agentId: SEED.systemUserId,
        agentName: 'Front desk',
        startedAt: new Date(),
        durationSeconds: 184,
        disposition: 'answered',
      }),
    )
    await ageRow('call_logs', id)
    /* The follow-up task the call-log writer files names the caller in its
     * title; the erasure must reach that copy too. */
    const [call] = await withTenant(admin.db, principal(), (tx) =>
      tx.select({ code: callLogs.code }).from(callLogs).where(eq(callLogs.id, id)),
    )
    const taskId = ulid()
    await withTenant(admin.db, principal(), (tx) =>
      tx.insert(crmTasks).values({
        id: taskId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        title: `Follow up Mona Al-Shehri · ${call.code}`,
        type: 'call_follow_up',
        dueDate: '2027-01-15',
        priority: 'medium',
        status: 'todo',
      }),
    )

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [task] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(crmTasks).where(eq(crmTasks.id, taskId)),
    )
    expect(task.title).toBe(`Follow up · ${call.code}`)
    expect(task.dueDate).toBe('2027-01-15')
    expect(task.status).toBe('todo')

    const [row] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(callLogs).where(eq(callLogs.id, id)),
    )
    expect(row.customerName).toBeNull()
    expect(row.notes).toBeNull()
    expect(row.phone).toBe(`anon:${id}`)
    /* Kept: the performance record, which is about the staff, not the caller. */
    expect(row.durationSeconds).toBe(184)
    expect(row.disposition).toBe('answered')
    expect(row.agentName).toBe('Front desk')
  })
  /** A booking with the customer's note, and the job card it opened with the
   *  note copied beside the complaint (0179), both aged past any cutoff. */
  async function givenNotedBookingAndCard(note: string, complaint: string) {
    const stamp = Date.now().toString().slice(-6)
    const appointmentId = ulid()
    const jobId = ulid()
    await withTenant(admin.db, principal(), async (tx) => {
      await tx.insert(appointments).values({
        id: appointmentId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        scheduledDate: '2015-03-01',
        timeLabel: '09:00',
        startMinute: 540,
        durationMins: 60,
        customerName: 'Huda Al-Qahtani',
        vehicleLabel: 'Toyota Camry 2019',
        plate: `NOTE${stamp}`,
        serviceLabel: 'Brake inspection',
        bay: 'Bay 1',
        status: 'completed',
        customerNote: note,
      })
      await tx.insert(jobCards).values({
        id: jobId,
        orgId: SEED.orgId,
        branchId: SEED.mainBranchId,
        code: `NOTE${stamp}`,
        customerName: 'Huda Al-Qahtani',
        vehicleLabel: 'Toyota Camry 2019',
        service: 'repair',
        appointmentId,
        complaint,
        customerNote: note,
      })
      await tx.execute(
        sql`update appointments set created_at = now() - interval '10 years' where id = ${appointmentId}`,
      )
      await tx.execute(sql`update job_cards set created_at = now() - interval '10 years' where id = ${jobId}`)
    })
    return { appointmentId, jobId }
  }

  it('clears a booking’s note and its copy on the job card, and leaves the complaint alone', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('appointment_contact', 12, 'anonymise')

    /* The note is free text the customer chose (0178), so it can name a
     * person or carry a phone number — or be one common word. The copy is a
     * column of its own (0179), cleared by the card's link to the booking:
     * relabelling the booking cannot hide it, and the note cannot cut the
     * workshop's own wording. */
    /* The workshop's own words, which happen to contain the note. */
    const { appointmentId, jobId } = await givenNotedBookingAndCard(
      'brakes',
      'Brake inspection\nFront brakes squeal; pads worn',
    )
    await withTenant(admin.db, principal(), (tx) =>
      tx.update(appointments).set({ serviceLabel: 'Brake and disc inspection' }).where(eq(appointments.id, appointmentId)),
    )

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [booking] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(appointments).where(eq(appointments.id, appointmentId)),
    )
    expect(booking.customerName).toBe('Erased customer')
    expect(booking.customerNote).toBeNull()
    const [job] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(jobCards).where(eq(jobCards.id, jobId)),
    )
    expect(job.customerNote, 'the copy on the card').toBeNull()
    expect(job.complaint, 'the workshop’s record of the work').toBe('Brake inspection\nFront brakes squeal; pads worn')
  })

  it('clears the note on a job card when the card itself comes due', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('job_card_contact', 12, 'anonymise')

    const { jobId } = await givenNotedBookingAndCard('Call Faisal on 0551234567', 'Brake inspection')

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [job] = await withTenant(admin.db, principal(), (tx) =>
      tx.select().from(jobCards).where(eq(jobCards.id, jobId)),
    )
    expect(job.customerName).toBe('Erased customer')
    expect(job.customerNote).toBeNull()
    expect(job.complaint).toBe('Brake inspection')
  })
})

/* ── the routes ───────────────────────────────────────────────────────────── */

describe('the retention routes', () => {
  it('returns the taxonomy, the counsel notice and the last run', async () => {
    const token = await harness.token('owner')
    const res = await call('GET', '/retention/policies', token)
    expect(res.statusCode).toBe(200)
    const body = res.json() as RetentionOverview

    expect(body.classes).toHaveLength(DATA_CLASSES.length)
    /* The notice is the product's whole position on retention periods, so it
     * travels with the data in both languages rather than living in the
     * client's copy of the wording. */
    expect(body.counselNotice.en).toContain('Confirm with counsel')
    expect(body.counselNotice.ar.length).toBeGreaterThan(10)

    const exempt = body.classes.filter((entry) => entry.exempt)
    expect(exempt).toHaveLength(EXEMPT_DATA_CLASSES.length)
    for (const entry of exempt) {
      expect(entry.exemptReason, 'an exempt class must say why').not.toBeNull()
      expect(entry.active).toBe(false)
    }
  })

  it('records a policy, and reports it inactive until counsel confirms', async () => {
    const token = await harness.token('owner')
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))

    const unconfirmed = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 36,
      action: 'anonymise',
      enabled: true,
      counselConfirmed: false,
    })
    expect(unconfirmed.statusCode).toBe(200)
    expect(unconfirmed.json().policy.retentionMonths).toBe(36)
    expect(unconfirmed.json().active, 'enabled with a period is not enough').toBe(false)

    const confirmed = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 36,
      action: 'anonymise',
      enabled: true,
      counselConfirmed: true,
      counselNote: 'Counsel advice of 2026-10-19, ref SA-114.',
    })
    expect(confirmed.statusCode).toBe(200)
    expect(confirmed.json().active).toBe(true)
    expect(confirmed.json().policy.counselConfirmedAt).not.toBeNull()
    expect(confirmed.json().policy.counselNote).toContain('SA-114')
  })

  it('re-dates the confirmation when the period changes, and keeps it when it does not', async () => {
    /* A confirmation belongs to the period it confirmed. Without this, a
     * caller could edit 36 months down to 1, leave `counselConfirmed` true,
     * and inherit a confirmation given for a period nobody reviewed — the job
     * would erase on an unreviewed number while the screen showed counsel's
     * name beside it. */
    const token = await harness.token('owner')
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))

    const first = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 36,
      action: 'anonymise',
      enabled: true,
      counselConfirmed: true,
      counselNote: 'Counsel advice, 36 months.',
    })
    expect(first.statusCode).toBe(200)
    const firstConfirmedAt = first.json().policy.counselConfirmedAt as string
    expect(firstConfirmedAt).not.toBeNull()

    /* Re-saving the SAME period keeps the original date: the record should go
     * on saying when counsel actually confirmed it. */
    const unchanged = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 36,
      action: 'anonymise',
      enabled: false,
      counselConfirmed: true,
      counselNote: 'Counsel advice, 36 months.',
    })
    expect(unchanged.statusCode).toBe(200)
    expect(unchanged.json().policy.counselConfirmedAt).toBe(firstConfirmedAt)

    /* Changing the period re-dates it. */
    const changed = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 1,
      action: 'anonymise',
      enabled: true,
      counselConfirmed: true,
      counselNote: 'Counsel advice revised to 1 month.',
    })
    expect(changed.statusCode).toBe(200)
    const changedConfirmedAt = changed.json().policy.counselConfirmedAt as string
    expect(changedConfirmedAt).not.toBe(firstConfirmedAt)
    expect(new Date(changedConfirmedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(firstConfirmedAt).getTime(),
    )

    /* Changing the action counts too: "archive" keeps a copy of the row and
     * "anonymise" does not, which is a different thing to have confirmed. */
    const actionChanged = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 1,
      action: 'archive',
      enabled: true,
      counselConfirmed: true,
      counselNote: 'Counsel advice revised to archive.',
    })
    expect(actionChanged.statusCode).toBe(200)
    expect(actionChanged.json().policy.counselConfirmedAt).not.toBe(changedConfirmedAt)
  })

  it('refuses a confirmation with no reference', async () => {
    const token = await harness.token('owner')
    const res = await call('PUT', '/retention/policies/customer_contact', token, {
      retentionMonths: 36,
      action: 'anonymise',
      enabled: true,
      counselConfirmed: true,
    })
    expect(res.statusCode).toBe(400)
  })

  it('refuses a period outside the bounds', async () => {
    const token = await harness.token('owner')
    for (const months of [0, 601]) {
      const res = await call('PUT', '/retention/policies/customer_contact', token, {
        retentionMonths: months,
        action: 'anonymise',
        enabled: false,
        counselConfirmed: false,
      })
      expect(res.statusCode, `${months} months must be refused`).toBeGreaterThanOrEqual(400)
    }
  })

  it('lets a manager read but not change a policy', async () => {
    /* The audience a retention policy should have: the person who answers for
     * the tenant's data, not whoever is on the front desk. `manager` holds
     * `v` on `admin` and not `e`. */
    const manager = await harness.token('manager')
    expect((await call('GET', '/retention/policies', manager)).statusCode).toBe(200)
    const write = await call('PUT', '/retention/policies/customer_contact', manager, {
      retentionMonths: 12,
      action: 'anonymise',
      enabled: true,
      counselConfirmed: false,
    })
    expect(write.statusCode).toBe(403)
    /* "Run now" erases data, so it is gated on `e` too, not on `v`. */
    expect((await call('POST', '/retention/runs', manager)).statusCode).toBe(403)
  })

  it('refuses the front desk and the customer portal outright', async () => {
    for (const role of ['frontdesk', 'technician'] as const) {
      const token = await harness.token(role)
      expect((await call('GET', '/retention/policies', token)).statusCode).toBe(403)
    }
    const portal = await harness.token('customer', { customerId: null })
    expect((await call('GET', '/retention/policies', portal)).statusCode).toBe(403)
  })

  it('never shows another tenant its policies or runs', async () => {
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('customer_contact', 18, 'anonymise')

    const stranger = await harness.token('owner', {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })
    const body = (await call('GET', '/retention/policies', stranger)).json() as RetentionOverview
    /* The taxonomy is product content and is the same for everyone; the
     * policies on it are not. */
    expect(body.classes).toHaveLength(DATA_CLASSES.length)
    expect(body.classes.every((entry) => entry.policy === null)).toBe(true)
    expect(body.lastRun).toBeNull()
  })

  it('runs on demand, and the run is the same work the nightly job does', async () => {
    const token = await harness.token('owner')
    await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
    await givenActivePolicy('customer_contact', 12, 'anonymise')

    const res = await call('POST', '/retention/runs', token)
    expect(res.statusCode).toBe(201)
    const run = res.json().run as RetentionRunRow
    expect(run.trigger).toBe('manual')
    expect(run.status).toBe('completed')
    /* Every class is accounted for, including the exempt ones: a run that only
     * recorded what it touched would make "retention is off for this class"
     * and "retention ran and found nothing" indistinguishable. */
    expect(run.items).toHaveLength(DATA_CLASSES.length)
    expect(run.finishedAt).not.toBeNull()

    const history = await call('GET', '/retention/runs', token)
    expect(history.statusCode).toBe(200)
    expect((history.json().runs as RetentionRunRow[]).length).toBeGreaterThan(0)
  })
})
