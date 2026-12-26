/** Staff certificates (0208): HR records them, staff read their own, a
 *  completed course issues one, and the expiry sweep reminds about them.
 *
 *  Every date is worked out from today, never written as a calendar date.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { rules, type EmployeeCertificateRow, type RoleId } from '@salis/contract'
import { createDb, type DbHandle } from '../src/db/client'
import { documents, employeeCertificates, employees, expiryAlerts, orgSettings } from '../src/db/schema'
import { orgDay } from '../src/db/org-timezone'
import { withTenant, type Principal, type Tx } from '../src/db/tenant'
import { sweepExpiry } from '../src/expiry/engine'
import { runExpirySweepTick } from '../src/jobs/document-expiry'
import { createNotifier } from '../src/notifications/events'
import { createMockPushTransport } from '../src/notifications/push'
import { letManagersRecord, moveEmployee, newEmployee } from './certification-support'
import { SEED, startHarness, type Harness, type TokenOverrides } from './harness'

let harness: Harness
let admin: DbHandle
let saeed: string
let omar: string
let today: string

const req = (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, body?: unknown) =>
  harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })

const token = (role: RoleId, overrides: Partial<TokenOverrides> = {}) => harness.token(role, overrides)
const asHr = () => token('hr')
const asTech = () => token('technician', { sub: SEED.techUserId })
const neighbour = () =>
  token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JCERTNEIGHBOUROWNER0001' })

const technician: Principal = {
  userId: SEED.techUserId,
  orgId: SEED.orgId,
  branchId: SEED.mainBranchId,
  role: 'technician',
  scope: 'own',
  name: 'technician',
}

async function asPlatform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    return fn(tx as unknown as Tx)
  })
}

const addDays = (day: string, days: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

async function employeeId(name: string): Promise<string> {
  const [row] = await asPlatform((tx) =>
    tx.select({ id: employees.id }).from(employees).where(and(eq(employees.orgId, SEED.orgId), eq(employees.name, name))),
  )
  if (!row) throw new Error(`the seed carries no employee ${name}`)
  return row.id
}

async function newType(body: Record<string, unknown>): Promise<string> {
  const response = await req('POST', '/certifications/types', await asHr(), body)
  expect(response.statusCode, response.body).toBe(201)
  return response.json()._id as string
}

async function record(body: Record<string, unknown>): Promise<EmployeeCertificateRow> {
  const response = await req('POST', '/certifications/records', await asHr(), body)
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as EmployeeCertificateRow
}

async function recordsOf(id: string): Promise<EmployeeCertificateRow[]> {
  const response = await req('GET', `/certifications/records?employeeId=${id}`, await asHr())
  expect(response.statusCode, response.body).toBe(200)
  return response.json().rows as EmployeeCertificateRow[]
}

async function newDocument(orgId: string, branchId: string, employee: string): Promise<string> {
  const id = ulid()
  await asPlatform((tx) =>
    tx.insert(documents).values({
      id,
      orgId,
      branchId,
      title: 'Certificate scan',
      category: 'hr',
      entityType: 'employee',
      entityId: employee,
      fileName: 'scan.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 10,
      sha256: 'a'.repeat(64),
      storageKey: `certs/${id}`,
    }),
  )
  return id
}

/** The organization-wide settings row, which is what `orgDay` reads. */
async function setZone(timezone: string): Promise<void> {
  await asPlatform(async (tx) => {
    const orgRow = and(eq(orgSettings.orgId, SEED.orgId), isNull(orgSettings.branchId))
    const updated = await tx.update(orgSettings).set({ timezone }).where(orgRow).returning({ id: orgSettings.id })
    if (updated.length === 0) await tx.insert(orgSettings).values({ id: ulid(), orgId: SEED.orgId, timezone })
  })
}

let generic: string

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  saeed = await employeeId('Saeed Al-Zahrani')
  omar = await employeeId('Omar Al-Ghamdi')
  today = await asPlatform((tx) => orgDay(tx, SEED.orgId))
  generic = await newType({ name: 'Forklift licence' })
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await admin?.close()
})

describe('a member of staff and their certificates', () => {
  it('reads their own and nobody else’s', async () => {
    const mine = await record({ employeeId: saeed, certificateTypeId: generic, issuedOn: today })
    await record({ employeeId: omar, certificateTypeId: generic, issuedOn: today })

    const response = await req('GET', '/certifications/mine', await asTech())
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as { linked: boolean; rows: EmployeeCertificateRow[] }
    expect(body.linked).toBe(true)
    expect(body.rows.map((row) => row._id)).toEqual([mine._id])

    const underRls = await withTenant(harness.handle.db, technician, (tx) =>
      tx.select({ employeeId: employeeCertificates.employeeId }).from(employeeCertificates),
    )
    expect(new Set(underRls.map((row) => row.employeeId))).toEqual(new Set([saeed]))
  })

  it('cannot write one, by the route or past it', async () => {
    const tech = await asTech()
    const own = (await recordsOf(saeed))[0]
    const attempts = [
      req('GET', '/certifications/records', tech),
      req('POST', '/certifications/records', tech, { employeeId: saeed, certificateTypeId: generic, issuedOn: today }),
      req('POST', `/certifications/records/${own._id}/revoke`, tech, { reason: 'mine to remove' }),
      req('POST', '/certifications/types', tech, { name: 'Self made' }),
    ]
    for (const response of await Promise.all(attempts)) expect(response.statusCode, response.body).toBe(403)

    await expect(
      withTenant(harness.handle.db, technician, (tx) =>
        tx.insert(employeeCertificates).values({
          id: ulid(),
          orgId: SEED.orgId,
          employeeId: saeed,
          employeeName: 'Saeed Al-Zahrani',
          certificateTypeId: generic,
          issuedOn: today,
        }),
      ),
    ).rejects.toMatchObject({ cause: { code: '42501' } })
    await expect(
      withTenant(harness.handle.db, technician, (tx) =>
        tx.update(employeeCertificates).set({ notes: 'edited' }).where(eq(employeeCertificates.id, own._id)),
      ),
    ).rejects.toMatchObject({ cause: { code: '42501' } })
  })

  it('is refused to a customer account', async () => {
    const response = await req('GET', '/certifications/mine', await token('customer'))
    expect(response.statusCode).toBe(403)
  })
})

describe('another organization', () => {
  it('gets 404 for our records, and sees none of them', async () => {
    const own = (await recordsOf(saeed))[0]
    const other = await neighbour()
    expect((await req('POST', `/certifications/records/${own._id}/revoke`, other, { reason: 'x' })).statusCode).toBe(404)
    expect((await req('PATCH', `/certifications/records/${own._id}`, other, { notes: 'x' })).statusCode).toBe(404)
    expect((await req('PATCH', `/certifications/types/${generic}`, other, { name: 'x' })).statusCode).toBe(404)
    expect((await req('GET', `/certifications/records?employeeId=${saeed}`, other)).statusCode).toBe(404)
    expect((await req('GET', '/certifications/records', other)).json().rows).toEqual([])
  })

  it('cannot lend us its document, nor can another employee’s file be attached', async () => {
    const theirs = await newDocument(SEED.otherOrgId, SEED.otherBranchId, omar)
    const colleagues = await newDocument(SEED.orgId, SEED.mainBranchId, saeed)
    const ours = await newDocument(SEED.orgId, SEED.mainBranchId, omar)
    const body = { employeeId: omar, certificateTypeId: generic, issuedOn: today }
    for (const documentId of [theirs, colleagues]) {
      const refused = await req('POST', '/certifications/records', await asHr(), { ...body, documentId })
      expect(refused.statusCode, refused.body).toBe(404)
    }
    expect((await record({ ...body, documentId: ours })).documentId).toBe(ours)
  })
})

describe('the attached scan', () => {
  it('is uploaded and downloaded by HR, who hold no document-management grant', async () => {
    const hr = await asHr()
    const content = '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'
    const boundary = 'certboundary'
    const upload = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/certifications/documents?employeeId=${omar}`,
      headers: { authorization: `Bearer ${hr}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="scan.pdf"\r\nContent-Type: application/pdf\r\n\r\n${content}\r\n--${boundary}--\r\n`,
    })
    expect(upload.statusCode, upload.body).toBe(201)
    const row = await record({
      employeeId: omar,
      certificateTypeId: generic,
      issuedOn: today,
      documentId: upload.json().documentId,
    })
    const file = await req('GET', `/certifications/records/${row._id}/file`, hr)
    expect(file.statusCode).toBe(200)
    expect(file.body).toBe(content)
    expect((await req('GET', `/certifications/records/${row._id}/file`, await asTech())).statusCode).toBe(403)
  })
})

describe('expiry', () => {
  it('is worked out from today in the organization’s own zone', async () => {
    const type = await newType({ name: 'Zone probe' })
    /* The two zones are 25 hours apart, so their calendar days always differ. */
    await setZone('Pacific/Pago_Pago')
    const early = await asPlatform((tx) => orgDay(tx, SEED.orgId))
    const row = await record({
      employeeId: omar,
      certificateTypeId: type,
      issuedOn: addDays(early, -40),
      expiresOn: early,
    })
    expect(row).toMatchObject({ state: 'expiring', daysLeft: 0 })

    await setZone('Pacific/Kiritimati')
    const later = (await recordsOf(omar)).find((r) => r._id === row._id)!
    expect(later.state).toBe('expired')
    expect(later.daysLeft).toBeLessThan(0)
    await setZone('Asia/Riyadh')
  })

  it('takes its date from the type’s validity, and needs the document a type asks for', async () => {
    const type = await newType({ name: 'Two year', validityMonths: 24, requiresDocument: true })
    const body = { employeeId: omar, certificateTypeId: type, issuedOn: today }
    const without = await req('POST', '/certifications/records', await asHr(), body)
    expect(without.statusCode, without.body).toBe(422)
    const row = await record({ ...body, documentId: await newDocument(SEED.orgId, SEED.mainBranchId, omar) })
    expect(row.expiresOn).toBe(rules.addMonthsToDay(today, 24))
  })
})

describe('completing a training course linked to a type', () => {
  let typeId: string

  beforeAll(async () => {
    typeId = await newType({ name: 'Course award', issuedByCourseCode: 'TRN-0002', validityMonths: 12 })
  })

  const issued = async (employee: string) => (await recordsOf(employee)).filter((r) => r.certificateTypeId === typeId)

  it('issues exactly one, and keeps the completion while it is active', async () => {
    const hr = await asHr()
    const created = await req('POST', '/training/enrolments', hr, { courseCode: 'TRN-0002', employeeId: saeed })
    const enrolment =
      created.statusCode === 201
        ? created.json()
        : (await req('GET', `/training/enrolments?filter[courseCode]=TRN-0002&filter[employeeId]=${saeed}`, hr)).json()
            .rows[0]
    const url = `/training/enrolments/${enrolment._id}`

    const completed = await req('PATCH', url, hr, { status: 'completed' })
    expect(completed.statusCode, completed.body).toBe(200)
    const noted = await req('PATCH', url, hr, { notes: 'edited after completion' })
    expect(noted.statusCode, noted.body).toBe(200)
    const [certificate, ...rest] = await issued(saeed)
    expect(rest).toEqual([])
    expect(certificate).toMatchObject({ source: 'training', expiresOn: rules.addMonthsToDay(today, 12) })

    const withdrawn = await req('PATCH', url, hr, { status: 'withdrawn' })
    expect(withdrawn.statusCode, withdrawn.body).toBe(409)
    expect((await req('DELETE', url, hr)).statusCode).toBe(409)
    expect((await req('GET', url, hr)).json().status).toBe('completed')

    const revoked = await req('POST', `/certifications/records/${certificate._id}/revoke`, hr, { reason: 'Recorded in error' })
    expect(revoked.json()).toMatchObject({ state: 'revoked', revokeReason: 'Recorded in error' })
    expect((await req('PATCH', url, hr, { status: 'withdrawn' })).statusCode).toBe(200)
  })

  it('issues one for an enrolment entered as already completed', async () => {
    const hr = await asHr()
    const enrolled = (await req('GET', '/training/enrolments?filter[courseCode]=TRN-0002&pageSize=100', hr)).json()
      .rows as { employeeId: string }[]
    const everyone = await asPlatform((tx) =>
      tx.select({ id: employees.id }).from(employees).where(eq(employees.orgId, SEED.orgId)),
    )
    const newcomer = everyone.find((e) => !enrolled.some((row) => row.employeeId === e.id))!
    const response = await req('POST', '/training/enrolments', hr, {
      courseCode: 'TRN-0002',
      employeeId: newcomer.id,
      status: 'completed',
    })
    expect(response.statusCode, response.body).toBe(201)
    expect(await issued(response.json().employeeId)).toHaveLength(1)
  })
})

describe('expiry reminders', () => {
  const alertsFor = async (id: string) =>
    asPlatform((tx) => tx.select().from(expiryAlerts).where(eq(expiryAlerts.subjectId, id)))
  const sweep = () => sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today })

  it('uses the type’s lead time, fires once, and goes quiet on revoke', async () => {
    const type = await newType({ name: 'Short notice', reminderDays: 10 })
    const body = { employeeId: omar, certificateTypeId: type, issuedOn: addDays(today, -100) }
    const far = await record({ ...body, employeeId: saeed, expiresOn: addDays(today, 20) })
    const due = await record({ ...body, expiresOn: addDays(today, 5) })

    await sweep()
    await sweep()
    expect(await alertsFor(far._id)).toHaveLength(0)
    const raised = await alertsFor(due._id)
    expect(raised).toHaveLength(1)
    expect(raised[0]).toMatchObject({ kind: 'certificate', thresholdDays: 10 })

    /* The alert names a colleague: a manager may read staff records, an advisor may not. */
    const listed = async (role: RoleId) =>
      ((await req('GET', '/document-expiries', await token(role))).json().rows as { subjectId: string }[]).some(
        (row) => row.subjectId === due._id,
      )
    expect(await listed('manager')).toBe(true)
    expect(await listed('advisor')).toBe(false)
    expect(
      await withTenant(harness.handle.db, technician, (tx) =>
        tx.select().from(expiryAlerts).where(eq(expiryAlerts.subjectId, due._id)),
      ),
    ).toEqual([])
    const ack = await req('POST', `/document-expiries/${raised[0].id}/acknowledge`, await token('advisor'), {})
    expect(ack.statusCode).toBe(404)

    await req('POST', `/certifications/records/${due._id}/revoke`, await asHr(), { reason: 'Lapsed' })
    expect(await listed('manager')).toBe(false)
  })

  it('does not remind about a certificate a newer one has replaced', async () => {
    const type = await newType({ name: 'Renewable' })
    const body = { employeeId: omar, certificateTypeId: type, issuedOn: addDays(today, -100) }
    const old = await record({ ...body, expiresOn: addDays(today, 3) })
    await record({ ...body, issuedOn: today, expiresOn: addDays(today, 400) })
    await sweep()
    expect(await alertsFor(old._id)).toHaveLength(0)
  })
})

const asMainManager = () => token('manager')

describe('the inbox', () => {
  it('says a certificate is running out without saying whose, which or when', async () => {
    const type = await newType({ name: 'Secret welding ticket' })
    const holder = await newEmployee(asPlatform, SEED.mainBranchId, 'Colleague Private')
    const expiresOn = addDays(today, 6)
    await record({ employeeId: holder, certificateTypeId: type, issuedOn: addDays(today, -30), expiresOn })
    const notifier = createNotifier({ db: harness.handle.db, push: createMockPushTransport() })
    await sweepExpiry({ db: harness.handle.db, notifier }, { orgId: SEED.orgId, today })

    for (const role of ['technician', 'advisor'] as const) {
      const inbox = await req('GET', '/notifications?pageSize=100', await token(role))
      expect(inbox.statusCode, inbox.body).toBe(200)
      expect(inbox.body).toContain('A staff certificate is close to its expiry date')
      for (const secret of ['Colleague Private', 'Secret welding ticket', expiresOn]) {
        expect(inbox.body).not.toContain(secret)
      }
    }
  })
})

describe('a branch that is not the employee’s', () => {
  it('reads neither the scan nor a way to it', async () => {
    const hr = await asHr()
    const holder = await newEmployee(asPlatform, SEED.secondBranchId, 'Second Branch Holder')
    const boundary = 'certboundary'
    const upload = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/certifications/documents?employeeId=${holder}`,
      headers: { authorization: `Bearer ${hr}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="scan.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4\n%%EOF\n\r\n--${boundary}--\r\n`,
    })
    const documentId = upload.json().documentId as string
    const row = await record({ employeeId: holder, certificateTypeId: generic, issuedOn: today, documentId })

    const manager = await asMainManager()
    expect((await req('GET', `/certifications/records/${row._id}/file`, manager)).statusCode).toBe(404)
    expect((await req('GET', `/documents/${documentId}/file`, manager)).statusCode).toBe(404)
  })

  it('cannot take back a completion whose certificate it can no longer see', async () => {
    await letManagersRecord(asPlatform)
    const type = await newType({ name: 'Transfer award', issuedByCourseCode: 'TRN-0007' })
    const holder = await newEmployee(asPlatform, SEED.mainBranchId, 'Transferred Holder')
    const hr = await asHr()
    const course = (await req('GET', '/training/courses/TRN-0007', hr)).json()
    if (course.status !== 'active') await req('PATCH', `/training/courses/${course._id}`, hr, { status: 'active' })
    const manager = await asMainManager()
    const created = await req('POST', '/training/enrolments', manager, {
      courseCode: 'TRN-0007',
      employeeId: holder,
      status: 'completed',
    })
    expect(created.statusCode, created.body).toBe(201)
    await moveEmployee(asPlatform, holder, SEED.secondBranchId)

    const url = `/training/enrolments/${created.json()._id}`
    for (const refused of [await req('PATCH', url, manager, { status: 'withdrawn' }), await req('DELETE', url, manager)]) {
      expect(refused.statusCode, refused.body).toBe(409)
      expect(refused.json().error.messages.ar).toBeTruthy()
    }
    const [certificate] = (await recordsOf(holder)).filter((r) => r.certificateTypeId === type)
    expect(certificate.state).toBe('valid')
  })
})

describe('reminders after a change', () => {
  const alertsFor = async (id: string) =>
    asPlatform((tx) => tx.select().from(expiryAlerts).where(eq(expiryAlerts.subjectId, id)))
  const sweep = () => sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today })
  const listed = async (id: string) =>
    ((await req('GET', '/document-expiries', await token('owner'))).json().rows as { subjectId: string }[]).some(
      (row) => row.subjectId === id,
    )
  const expiring = async (typeName: string, days: number) => {
    const type = await newType({ name: typeName })
    const holder = await newEmployee(asPlatform, SEED.mainBranchId, typeName)
    const body = { employeeId: holder, certificateTypeId: type }
    const row = await record({ ...body, issuedOn: addDays(today, -100), expiresOn: addDays(today, days) })
    await sweep()
    return { type, body, row }
  }

  it('puts the old certificate’s alert back when its renewal is revoked', async () => {
    const { body, row } = await expiring('Renewed then revoked', 4)
    const renewal = await record({ ...body, issuedOn: today, expiresOn: addDays(today, 400) })
    expect(await listed(row._id)).toBe(false)
    await req('POST', `/certifications/records/${renewal._id}/revoke`, await asHr(), { reason: 'Wrong person' })
    expect(await listed(row._id)).toBe(true)
  })

  it('reminds once about one expiry date, whatever the reminder time becomes', async () => {
    const { type, row } = await expiring('Reminder moved', 8)
    await req('PATCH', `/certifications/types/${type}`, await asHr(), { reminderDays: 45 })
    await sweep()
    expect(await alertsFor(row._id)).toHaveLength(1)
  })

  it('leaves out an alert whose certificate is no longer active', async () => {
    const { row } = await expiring('Revoked behind the list', 9)
    expect(await listed(row._id)).toBe(true)
    /* As a revocation racing the sweep would leave it: the alert still open. */
    await asPlatform((tx) =>
      tx.execute(sql`update employee_certificates set status = 'revoked', revoked_at = now(),
        revoked_by = ${SEED.techUserId}, revoke_reason = 'x' where id = ${row._id}`),
    )
    expect(await listed(row._id)).toBe(false)
  })

  it('counts the days from the organization’s day, not the UTC one', async () => {
    const type = await newType({ name: 'Ahead of UTC', reminderDays: 10 })
    const holder = await newEmployee(asPlatform, SEED.mainBranchId, 'Ahead of UTC')
    /* 20:00 UTC today is already tomorrow at UTC+14. */
    await setZone('Pacific/Kiritimati')
    const now = new Date(`${new Date().toISOString().slice(0, 10)}T20:00:00Z`)
    const row = await record({
      employeeId: holder,
      certificateTypeId: type,
      issuedOn: addDays(today, -100),
      expiresOn: addDays(now.toISOString().slice(0, 10), 11),
    })
    await asPlatform((tx) =>
      tx.execute(sql`update document_expiry_settings set last_swept_on = null where org_id = ${SEED.orgId}`),
    )
    await runExpirySweepTick({ db: harness.handle.db, log: harness.app.log }, undefined, now)
    await setZone('Asia/Riyadh')
    expect(await alertsFor(row._id)).toHaveLength(1)
  })
})

describe('type codes and dates', () => {
  it('takes the next free code when the counted one is already in use', async () => {
    const hr = await asHr()
    const count = (await req('GET', '/certifications/types', hr)).json().rows.length as number
    await newType({ name: 'Hand coded', code: `CRT_${String(count + 2).padStart(4, '0')}` })
    await newType({ name: 'Auto coded after it' })
  })

  it.each(['0000-01-01', '0050-01-01', '1899-12-31'])('refuses a certificate issued on %s', async (issuedOn) => {
    const response = await req('POST', '/certifications/records', await asHr(), {
      employeeId: omar,
      certificateTypeId: generic,
      issuedOn,
      expiresOn: null,
    })
    expect(response.statusCode, response.body).toBe(400)
  })
})

describe('a certificate a course issued where the type wants its document', () => {
  it('says the document is missing until one is filed', async () => {
    const hr = await asHr()
    const type = await newType({ name: 'Needs a scan', issuedByCourseCode: 'TRN-0001', requiresDocument: true })
    const holder = await newEmployee(asPlatform, SEED.mainBranchId, 'Scanless Holder')
    const course = (await req('GET', '/training/courses/TRN-0001', hr)).json()
    if (course.status !== 'active') await req('PATCH', `/training/courses/${course._id}`, hr, { status: 'active' })
    const done = await req('POST', '/training/enrolments', hr, {
      courseCode: 'TRN-0001',
      employeeId: holder,
      status: 'completed',
    })
    expect(done.statusCode, done.body).toBe(201)
    const [certificate] = (await recordsOf(holder)).filter((r) => r.certificateTypeId === type)
    expect(certificate.documentMissing).toBe(true)
    const filed = await req('PATCH', `/certifications/records/${certificate._id}`, hr, {
      documentId: await newDocument(SEED.orgId, SEED.mainBranchId, holder),
    })
    expect(filed.json().documentMissing).toBe(false)
  })
})

describe('a holder who has left', () => {
  const terminate = (id: string) =>
    asPlatform((tx) => tx.execute(sql`update employees set status = 'terminated' where id = ${id}`))
  const sweep = () => sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today })
  const alertsFor = async (id: string) =>
    asPlatform((tx) => tx.select().from(expiryAlerts).where(eq(expiryAlerts.subjectId, id)))

  it('is not reminded about, and their open alert leaves the list', async () => {
    const type = await newType({ name: 'Leaver ticket' })
    const body = { certificateTypeId: type, issuedOn: addDays(today, -100), expiresOn: addDays(today, 3) }
    const stays = await newEmployee(asPlatform, SEED.mainBranchId, 'Leaves Later')
    const gone = await newEmployee(asPlatform, SEED.mainBranchId, 'Already Gone')
    const open = await record({ ...body, employeeId: stays })
    await terminate(gone)
    /* Recording one for a leaver stays allowed. */
    const quiet = await record({ ...body, employeeId: gone })
    await sweep()
    expect(await alertsFor(quiet._id)).toHaveLength(0)

    const listed = async () =>
      ((await req('GET', '/document-expiries', await token('owner'))).json().rows as { subjectId: string }[]).some(
        (row) => row.subjectId === open._id,
      )
    expect(await listed()).toBe(true)
    await terminate(stays)
    expect(await listed()).toBe(false)
  })
})

describe('certificate types saved at the same moment', () => {
  it('each get a code of their own', async () => {
    const hr = await asHr()
    const responses = await Promise.all(
      [1, 2, 3, 4].map((n) => req('POST', '/certifications/types', hr, { name: `At once ${n}` })),
    )
    expect(responses.map((r) => r.statusCode)).toEqual([201, 201, 201, 201])
    expect(new Set(responses.map((r) => r.json().code)).size).toBe(4)
  })

  it('and so do training courses', async () => {
    const hr = await asHr()
    const responses = await Promise.all(
      [1, 2, 3, 4].map((n) => req('POST', '/training/courses', hr, { title: `Course at once ${n}` })),
    )
    expect(responses.map((r) => r.statusCode), responses.map((r) => r.body).join()).toEqual([201, 201, 201, 201])
  })
})
