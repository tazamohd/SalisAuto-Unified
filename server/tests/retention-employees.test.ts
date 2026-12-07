/** The `employee_record` data class (live-platform audit, PR #316).
 *
 *  Employees were absent from the retention taxonomy: a terminated employee's
 *  national ID/Iqama, IBAN, GOSI number, phone and nationality sat under no
 *  retention clock at all. This file pins what the new class claims:
 *
 *  - the taxonomy lists it, erasable, naming the `employees` table and the
 *    sealed OC-02 fields it reaches;
 *  - the eraser clears every personal identifier — the sealed columns and the
 *    staff-login link included — and keeps the employment facts;
 *  - **a current employee is never touched, however old the row.** The class
 *    is confined to `status = 'terminated'`, the way `portal_login` is
 *    confined to portal accounts, and for the same reason: an age-based sweep
 *    over current staff would anonymise a long-serving colleague;
 *  - an OC-03 subject selection is refused, not guessed: an employee is not a
 *    `customers` data subject;
 *  - the ledger makes a second pass over the same rows a no-op.
 *
 *  The KSA labour-law retention period itself is deliberately NOT asserted
 *  anywhere: no period ships for any class, and the open questions live in
 *  `docs/gov-access/employee-records-retention.md`, not in code.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  ERASABLE_DATA_CLASSES,
  dataClassOf,
  type DataClassId,
  type RetentionAction,
} from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { employees, retentionErasures, retentionPolicies } from '../src/db/schema'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { runRetentionForOrg } from '../src/retention/service'
import { eraserFor, registerDefaultErasers } from '../src/retention/registry'
import { SubjectSelectionUnsupported } from '../src/retention/ports/eraser'
import { startHarness, SEED, type Harness } from './harness'

let harness: Harness
/** The owner connection, for setup and teardown; RLS does not apply to it. */
let admin: DbHandle
/** The application role — what the nightly job and the route actually use. */
let appDb: DbHandle

const principal = () => systemPrincipal(SEED.orgId, SEED.systemUserId)

/** A confirmed, enabled policy, written straight to the table the way
 *  `retention.test.ts` does — the route's own behaviour is tested there. */
async function givenActivePolicy(dataClass: DataClassId, months: number, action: RetentionAction) {
  await withTenant(admin.db, principal(), async (tx) => {
    await tx.delete(retentionPolicies).where(eq(retentionPolicies.dataClass, dataClass))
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

/** One employee row, carrying every personal identifier the class claims to
 *  reach. The sealed columns (`national_id`, `iban`) hold OC-02 ciphertext at
 *  rest in production; what is asserted here is that the COLUMN is cleared,
 *  which erases whatever it held, so the fixture writes recognisable probe
 *  values directly. */
async function seedEmployee(input: {
  status: 'active' | 'on_leave' | 'terminated'
  withLogin?: boolean
}): Promise<{ employeeId: string; userId: string | null }> {
  const employeeId = ulid()
  let userId: string | null = null

  await withTenant(admin.db, principal(), async (tx) => {
    if (input.withLogin) {
      userId = ulid()
      await tx.execute(sql`
        insert into users (id, org_id, branch_id, email, name, role, status)
        values (${userId}, ${SEED.orgId}, ${SEED.mainBranchId},
                ${`emp.${employeeId.toLowerCase()}@salisauto.test`},
                'Employee Login Probe', 'technician', 'active')`)
    }
    await tx.execute(sql`
      insert into employees (id, org_id, branch_id, employee_number, name, name_ar, title,
                             hire_date, status, salary_halalas, nationality, national_id,
                             gosi_number, iban, phone, user_id)
      values (${employeeId}, ${SEED.orgId}, ${SEED.mainBranchId},
              ${`EMP-RET-${employeeId.slice(-6)}`}, 'Zzyzx Retention Probe',
              ${'موظف تجريبي للاحتفاظ'}, 'Senior Technician',
              '2019-03-01', ${input.status}, 850000, 'Saudi',
              ${`sealed-probe-nid-${employeeId.slice(-8)}`}, '600123456',
              ${`sealed-probe-iban-${employeeId.slice(-8)}`}, '+966500001122',
              ${userId})`)
  })
  return { employeeId, userId }
}

/** Ages the record so it falls the far side of any sane cutoff. The class
 *  counts from `updated_at` — the table carries no termination date.
 *
 *  `bump_version` (drizzle/0001) stamps `updated_at = now()` on every UPDATE,
 *  which is exactly why the clock is sound in production (a terminated row's
 *  last change is when the termination was recorded) and exactly why a test
 *  cannot backdate it through a plain UPDATE. So the trigger is stepped around
 *  with the owner's privileges, the same way `retention.test.ts` resets the
 *  append-only ledger — only possible here, against a disposable database. */
async function ageEmployee(employeeId: string) {
  await withTenant(admin.db, principal(), (tx) =>
    tx.execute(sql`alter table employees disable trigger employees_bump_version`),
  )
  await withTenant(admin.db, principal(), (tx) =>
    tx.execute(
      sql`update employees
             set updated_at = now() - interval '10 years',
                 created_at = now() - interval '10 years'
           where id = ${employeeId}`,
    ),
  )
  await withTenant(admin.db, principal(), (tx) =>
    tx.execute(sql`alter table employees enable trigger employees_bump_version`),
  )
}

async function employeeRow(employeeId: string) {
  const [row] = await withTenant(admin.db, principal(), (tx) =>
    tx.select().from(employees).where(eq(employees.id, employeeId)),
  )
  return row
}

async function resetPolicies() {
  await withTenant(admin.db, principal(), (tx) => tx.delete(retentionPolicies))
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

/* ── the taxonomy entry ───────────────────────────────────────────────────── */

describe('the employee_record data class', () => {
  it('is in the taxonomy, erasable, and says what it holds', () => {
    const entry = dataClassOf('employee_record')
    expect(entry, 'the class must exist').toBeDefined()
    expect(entry!.tables).toEqual(['employees'])
    /* Not exempt: the KSA labour-law period is an open counsel question, and
     * the hold is the one every class has — no policy acts until counsel
     * confirms it — rather than a guessed statutory exemption. */
    expect(entry!.exempt).toBe(false)
    expect(ERASABLE_DATA_CLASSES).toContain('employee_record')
    /* The description must name the sealed OC-02 fields in both languages, so
     * an administrator reading the screen knows what the class reaches. */
    expect(entry!.description.en).toContain('national ID/Iqama')
    expect(entry!.description.en).toContain('IBAN')
    expect(entry!.description.en).toContain('sealed')
    expect(entry!.description.ar).toContain('الآيبان')
    expect(entry!.description.ar.length).toBeGreaterThan(20)
    /* The conservative default: archive keeps the pre-erasure snapshot while
     * the labour-law question is open. */
    expect(entry!.suggestedAction).toBe('archive')
  })

  it('has a registered eraser', () => {
    const eraser = eraserFor('employee_record')
    expect(eraser.sourceTable).toBe('employees')
    expect(eraser.subjectColumn, 'an employee is not a customers data subject').toBeNull()
  })
})

/* ── what the eraser does ─────────────────────────────────────────────────── */

describe('the employee eraser', () => {
  it('anonymises a terminated employee, sealed fields and login link included', async () => {
    await resetPolicies()
    await givenActivePolicy('employee_record', 1, 'anonymise')
    const { employeeId, userId } = await seedEmployee({ status: 'terminated', withLogin: true })
    await ageEmployee(employeeId)

    const summary = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    const item = summary.items.find((candidate) => candidate.dataClass === 'employee_record')
    expect(item, 'the class must be accounted for on the run').toBeDefined()
    expect(item!.error).toBeNull()
    expect(item!.rowsAffected).toBeGreaterThan(0)

    const row = await employeeRow(employeeId)
    expect(row, 'the row must survive — anonymising is not deleting').toBeDefined()
    /* Gone: the person. */
    expect(row.name).toBe('Erased employee')
    expect(row.nameAr).toBeNull()
    expect(row.phone).toBeNull()
    expect(row.nationality).toBeNull()
    expect(row.gosiNumber).toBeNull()
    /* The two OC-02 sealed columns: nulling the column destroys the ciphertext
     * and with it the sealed national ID/Iqama and IBAN. */
    expect(row.nationalId).toBeNull()
    expect(row.iban).toBeNull()
    /* The staff-login link goes too: `users.name` is erased by no class (staff
     * accounts are outside `portal_login`), so keeping the link would leave
     * the anonymised employee one join away from their own name. */
    expect(row.userId).toBeNull()
    /* Kept: the employment facts the workshop's own records are built on. */
    expect(row.employeeNumber).toContain('EMP-RET-')
    expect(row.title).toBe('Senior Technician')
    expect(row.status).toBe('terminated')
    expect(row.salaryHalalas).toBe(850000)
    expect(row.hireDate).toBe('2019-03-01')
    /* And the login row itself is untouched — unlinking is not erasing an
     * account this class never claimed. */
    const [login] = (await withTenant(admin.db, principal(), (tx) =>
      tx.execute(sql`select name from users where id = ${userId}`),
    )) as unknown as { name: string }[]
    expect(login?.name).toBe('Employee Login Probe')
  })

  it('never touches a current employee, however old the row', async () => {
    await resetPolicies()
    await givenActivePolicy('employee_record', 1, 'anonymise')
    const seeded = [
      await seedEmployee({ status: 'active' }),
      await seedEmployee({ status: 'on_leave' }),
    ]
    for (const { employeeId } of seeded) await ageEmployee(employeeId)

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    for (const { employeeId } of seeded) {
      const row = await employeeRow(employeeId)
      expect(row.name, 'a current employee must survive the most aggressive run').toBe(
        'Zzyzx Retention Probe',
      )
      expect(row.nationalId).not.toBeNull()
      expect(row.iban).not.toBeNull()
      /* And no ledger row was written against them. */
      const ledger = await withTenant(admin.db, principal(), (tx) =>
        tx.select().from(retentionErasures).where(eq(retentionErasures.sourceId, employeeId)),
      )
      expect(ledger).toEqual([])
    }
  })

  it('archive keeps the row as stored — sealed ciphertext, never unsealed', async () => {
    await resetPolicies()
    await givenActivePolicy('employee_record', 1, 'archive')
    const { employeeId } = await seedEmployee({ status: 'terminated' })
    await ageEmployee(employeeId)

    await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })

    const [ledger] = await withTenant(admin.db, principal(), (tx) =>
      tx
        .select()
        .from(retentionErasures)
        .where(
          and(
            eq(retentionErasures.sourceId, employeeId),
            eq(retentionErasures.dataClass, 'employee_record'),
          ),
        ),
    )
    expect(ledger, 'the archived row must be in the ledger').toBeDefined()
    expect(ledger.action).toBe('archive')
    const snapshot = ledger.snapshot as Record<string, unknown>
    expect(snapshot.name).toBe('Zzyzx Retention Probe')
    /* The snapshot carries the columns as the table stored them — in
     * production that is OC-02 ciphertext, and nothing on the archive path
     * unseals it. */
    expect(snapshot.nationalId).toBe(`sealed-probe-nid-${employeeId.slice(-8)}`)
    expect(snapshot.iban).toBe(`sealed-probe-iban-${employeeId.slice(-8)}`)

    const live = await employeeRow(employeeId)
    expect(live.name).toBe('Erased employee')
    expect(live.nationalId).toBeNull()
    expect(live.iban).toBeNull()
  })

  it('is idempotent: a second run claims nothing and changes nothing', async () => {
    await resetPolicies()
    await givenActivePolicy('employee_record', 1, 'anonymise')
    const { employeeId } = await seedEmployee({ status: 'terminated' })
    await ageEmployee(employeeId)

    const first = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    const firstItem = first.items.find((candidate) => candidate.dataClass === 'employee_record')
    expect(firstItem!.rowsAffected, 'the first run must actually do something').toBeGreaterThan(0)
    const afterFirst = await employeeRow(employeeId)

    const second = await runRetentionForOrg({ db: appDb.db, principal: principal(), trigger: 'manual' })
    const secondItem = second.items.find((candidate) => candidate.dataClass === 'employee_record')
    expect(secondItem!.rowsAffected).toBe(0)
    expect(secondItem!.skipReason).toBe('nothing_due')
    expect(await employeeRow(employeeId)).toEqual(afterFirst)
  })

  it('refuses a subject selection rather than guessing', async () => {
    /* An OC-03 request names a `customers` row; an employee is not one, and
     * matching on a name instead would erase the wrong person's record. The
     * refusal is the schema fact the request reports as `not_linkable`. */
    const eraser = eraserFor('employee_record')
    const failure = await withTenant(appDb.db, principal(), (tx) =>
      eraser.plan(tx, { subjectIds: [ulid()] }),
    ).then(
      () => null,
      (error: unknown) => error,
    )
    expect(failure).toBeInstanceOf(SubjectSelectionUnsupported)
  })
})
