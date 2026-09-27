/** Administration & platform (BLK-013 wave 2, pack AH).
 *
 *  The settings editor's catalog shape and undo, the organization profile
 *  write, the platform console (every organization, subscription review), the
 *  message templates, the document store, the backup-run log, the branch
 *  rollup and the customer CSV import. Each block proves the business rule,
 *  an RBAC refusal, and that one organization never reaches another's rows —
 *  and, for the platform routes, that a tenant principal is refused even when
 *  its role holds the `superadmin` module.
 */
import { createHash } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withTenant, type Principal } from '../src/db/tenant'
import { backupRuns } from '../src/db/schema'
import { recordBackupRun } from '../scripts/record-backup-run'
import { startHarness, SEED, type Harness } from './harness'

let h: Harness

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

type Json = Record<string, unknown>

function call(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
  version?: unknown,
) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(version === undefined ? {} : { 'if-match-version': String(version) }),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

const other = () => h.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, sub: '01JBBBBBBBBBBBBBBBBBBOWNER' })

/* ------------------------------------------------------ settings editor */

describe('org settings editor support', () => {
  it('describes each key’s input from its schema and says whether the caller may edit it', async () => {
    const res = await call('GET', '/org-decisions', await h.token('owner'))
    expect(res.statusCode).toBe(200)
    const rows = (res.json() as { rows: Json[] }).rows
    const fiscal = rows.find((r) => r.key === 'finance.fiscalYearStartMonth')
    /* owner holds accounting `vax` — may view, may not edit. */
    expect(fiscal).toMatchObject({ editable: false, input: { kind: 'integer', min: 1, max: 12, unit: 'month' } })
    const revenue = rows.find((r) => r.key === 'kpi.monthlyRevenueTargetHalalas')
    expect(revenue).toMatchObject({ editable: true, input: { kind: 'integer', min: 0, unit: 'halalas' } })
    const zone = rows.find((r) => r.key === 'bi.reportingTimeZone')
    expect(zone).toMatchObject({ input: { kind: 'text', format: 'timeZone' } })
    const waste = rows.find((r) => r.key === 'environment.monthlyWasteLimits')
    expect(waste).toMatchObject({ input: { kind: 'json' } })
  })

  it('returns a key to "not configured" on DELETE, audited, and only with the module’s edit grant', async () => {
    const accountant = await h.token('accountant')
    expect((await call('PUT', '/org-decisions/finance.fiscalYearStartMonth', accountant, { value: 4 })).statusCode).toBe(200)

    const refused = await call('DELETE', '/org-decisions/finance.fiscalYearStartMonth', await h.token('owner'))
    expect(refused.statusCode).toBe(403)

    const cleared = await call('DELETE', '/org-decisions/finance.fiscalYearStartMonth', accountant)
    expect(cleared.statusCode).toBe(200)
    expect(cleared.json()).toMatchObject({ configured: false, value: null })

    const audit = await withTenant(h.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }, (tx) =>
      tx.execute(sql`select action from audit_log where entity = 'org_setting' and action = 'delete'`),
    )
    expect((audit as unknown as unknown[]).length).toBeGreaterThan(0)
  })

  it('cannot clear another organization’s value', async () => {
    const accountant = await h.token('accountant')
    await call('PUT', '/org-decisions/finance.fiscalYearStartMonth', accountant, { value: 7 })
    const otherAccountant = await h.token('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    await call('DELETE', '/org-decisions/finance.fiscalYearStartMonth', otherAccountant)
    const mine = ((await call('GET', '/org-decisions', accountant)).json() as { rows: Json[] }).rows
    expect(mine.find((r) => r.key === 'finance.fiscalYearStartMonth')).toMatchObject({ configured: true, value: 7 })
  })
})

/* ------------------------------------------------- organization profile */

describe('PATCH /organization', () => {
  it('lets the owner record the VAT and CR numbers, and GET /organization reads them back', async () => {
    const owner = await h.token('owner')
    const res = await call('PATCH', '/organization', owner, { vatNumber: '300000000000003', crNumber: '1010101010' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ vatNumber: '300000000000003', crNumber: '1010101010' })
    const read = (await call('GET', '/organization', owner)).json() as Json
    expect(read).toMatchObject({ vatNumber: '300000000000003', crNumber: '1010101010' })
  })

  it('refuses a malformed VAT number rather than stamping it on invoices', async () => {
    const res = await call('PATCH', '/organization', await h.token('owner'), { vatNumber: '12345' })
    expect(res.statusCode).toBe(400)
  })

  it('refuses a branch manager (admin view only) and a technician', async () => {
    expect((await call('PATCH', '/organization', await h.token('manager'), { name: 'X' })).statusCode).toBe(403)
    expect((await call('PATCH', '/organization', await h.token('technician'), { name: 'X' })).statusCode).toBe(403)
  })

  it('changes only the caller’s own organization', async () => {
    const before = (await call('GET', '/organization', await other())).json() as Json
    await call('PATCH', '/organization', await h.token('owner'), { name: 'Renamed Workshop' })
    const after = (await call('GET', '/organization', await other())).json() as Json
    expect(after.name).toBe(before.name)
  })
})

/* ------------------------------------------------------ platform console */

describe('platform console', () => {
  it('lists every organization with counts over live rows, for the platform administrator', async () => {
    const res = await call('GET', '/platform/organizations', await h.token('superadmin'))
    expect(res.statusCode).toBe(200)
    const body = res.json() as { organizations: Array<Json & { counts: Json }>; totals: Json }
    const ids = body.organizations.map((o) => o.id)
    expect(ids).toEqual(expect.arrayContaining([SEED.orgId, SEED.otherOrgId]))
    expect(body.totals.organizations).toBe(body.organizations.length)

    /* The count is a count: compare it with an independent read. */
    const [truth] = (await withTenant(h.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }, (tx) =>
      tx.execute(sql`select count(*)::int as n from job_cards where deleted_at is null`),
    )) as unknown as Array<{ n: number }>
    const mine = body.organizations.find((o) => o.id === SEED.orgId)!
    expect(mine.counts.jobCards).toBe(truth!.n)
  })

  it('refuses a tenant owner even though the owner role holds the superadmin module', async () => {
    const owner = await h.token('owner')
    expect((await call('GET', '/platform/organizations', owner)).statusCode).toBe(403)
    expect((await call('GET', '/platform/subscription-requests', owner)).statusCode).toBe(403)
    expect((await call('GET', '/platform/organizations', await h.token('test'))).statusCode).toBe(403)
    expect((await call('GET', '/platform/organizations', await h.token('manager'))).statusCode).toBe(403)
  })

  it('approves a request: the plan moves, the review is stamped by the server, and it cannot be reviewed twice', async () => {
    const owner = await h.token('owner')
    const filed = await call('POST', '/subscription/requests', owner, { toPlan: 'pro', direction: 'upgrade' })
    expect(filed.statusCode).toBe(201)
    const id = (filed.json() as Json).id as string

    const superadmin = await h.token('superadmin')
    const queue = (await call('GET', '/platform/subscription-requests?status=pending', superadmin)).json() as { rows: Json[] }
    expect(queue.rows.map((r) => r.id)).toContain(id)

    /* A tenant cannot review its own request. */
    expect((await call('POST', `/platform/subscription-requests/${id}/review`, owner, { decision: 'approved' })).statusCode).toBe(403)

    const approved = await call('POST', `/platform/subscription-requests/${id}/review`, superadmin, { decision: 'approved', note: 'ok' })
    expect(approved.statusCode).toBe(200)
    expect(approved.json()).toMatchObject({ status: 'approved' })
    expect((approved.json() as Json).reviewedAt).toEqual(expect.any(String))
    expect((approved.json() as Json).effectiveAt).toEqual(expect.any(String))

    const overview = (await call('GET', '/subscription', owner)).json() as { plan: string }
    expect(overview.plan).toBe('pro')

    const again = await call('POST', `/platform/subscription-requests/${id}/review`, superadmin, { decision: 'rejected' })
    expect(again.statusCode).toBe(422)
  })

  it('refuses to approve a stale request filed against a plan the organization has left', async () => {
    const owner = await h.token('owner')
    const superadmin = await h.token('superadmin')
    const a = (await call('POST', '/subscription/requests', owner, { toPlan: 'enterprise', direction: 'upgrade' })).json() as Json
    const b = (await call('POST', '/subscription/requests', owner, { toPlan: 'starter', direction: 'downgrade' })).json() as Json
    expect((await call('POST', `/platform/subscription-requests/${a.id}/review`, superadmin, { decision: 'approved' })).statusCode).toBe(200)
    const stale = await call('POST', `/platform/subscription-requests/${b.id}/review`, superadmin, { decision: 'approved' })
    expect(stale.statusCode).toBe(409)
    const rejected = await call('POST', `/platform/subscription-requests/${b.id}/review`, superadmin, { decision: 'rejected' })
    expect(rejected.statusCode).toBe(200)
    expect(rejected.json()).toMatchObject({ status: 'rejected', effectiveAt: null })
  })

  it('never shows one tenant another tenant’s requests through the tenant route', async () => {
    await call('POST', '/subscription/requests', await h.token('owner'), { toPlan: 'pro', direction: 'upgrade' })
    const theirs = (await call('GET', '/subscription', await other())).json() as { requests: Json[] }
    expect(theirs.requests).toHaveLength(0)
  })
})

/* ---------------------------------------------------- message templates */

describe('message templates', () => {
  const draft = {
    name: 'Invoice ready',
    channel: 'sms',
    purpose: 'invoice',
    locale: 'en',
    body: 'Hello {{customer.name}}, invoice {{invoice.number}} for {{invoice.totalSar}} is ready.',
  }

  it('creates a draft with a server code and derived placeholders', async () => {
    const res = await call('POST', '/templates', await h.token('owner'), draft)
    expect(res.statusCode).toBe(201)
    const row = res.json() as Json
    expect(row).toMatchObject({ status: 'draft', activatedAt: null, placeholders: ['customer.name', 'invoice.number', 'invoice.totalSar'] })
    expect(String(row.code)).toMatch(/^TPL-[0-9A-Z]{6}$/)
  })

  it('refuses a placeholder the purpose does not allow, and a subject on an SMS', async () => {
    const owner = await h.token('owner')
    const bad = await call('POST', '/templates', owner, { ...draft, body: 'Hi {{customer.salary}}' })
    expect(bad.statusCode).toBe(422)
    expect((bad.json() as { error: Json }).error.message).toContain('{{customer.salary}}')
    const subj = await call('POST', '/templates', owner, { ...draft, subject: 'Hi' })
    expect(subj.statusCode).toBe(422)
    const email = await call('POST', '/templates', owner, { ...draft, channel: 'email' })
    expect(email.statusCode).toBe(422)
  })

  it('activates one template per purpose, channel and language; edits need draft', async () => {
    const owner = await h.token('owner')
    const a = (await call('POST', '/templates', owner, { ...draft, locale: 'ar', name: 'A' })).json() as Json
    const b = (await call('POST', '/templates', owner, { ...draft, locale: 'ar', name: 'B' })).json() as Json

    const on = await call('PATCH', `/templates/${a._id}`, owner, { status: 'active' }, a._version)
    expect(on.statusCode).toBe(200)
    expect((on.json() as Json).activatedAt).toEqual(expect.any(String))

    const second = await call('PATCH', `/templates/${b._id}`, owner, { status: 'active' }, b._version)
    expect(second.statusCode).toBe(409)

    const active = on.json() as Json
    const edit = await call('PATCH', `/templates/${a._id}`, owner, { body: 'Changed' }, active._version)
    expect(edit.statusCode).toBe(422)

    const back = await call('PATCH', `/templates/${a._id}`, owner, { status: 'draft', body: 'Changed {{branch.name}}' }, active._version)
    expect(back.statusCode).toBe(200)
    expect(back.json()).toMatchObject({ status: 'draft', activatedAt: null, body: 'Changed {{branch.name}}' })
  })

  it('lets a manager read but not write, refuses a technician, and hides templates across organizations', async () => {
    const created = (await call('POST', '/templates', await h.token('owner'), { ...draft, name: 'Private' })).json() as Json
    expect((await call('GET', '/templates', await h.token('manager'))).statusCode).toBe(200)
    expect((await call('POST', '/templates', await h.token('manager'), draft)).statusCode).toBe(403)
    expect((await call('GET', '/templates', await h.token('technician'))).statusCode).toBe(403)
    const cross = await call('GET', `/templates/${created._id}`, await other())
    expect(cross.statusCode).toBe(404)
  })
})

/* ------------------------------------------------------------ documents */

const BOUNDARY = '----salis-doc-boundary'
function multipart(bytes: Buffer, filename: string, mimeType: string): Buffer {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  return Buffer.concat([Buffer.from(pre), bytes, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)])
}
function upload(query: string, bearer: string, bytes: Buffer, filename: string, mimeType: string) {
  return h.app.inject({
    method: 'POST',
    url: `/api/v1/documents/upload?${query}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: multipart(bytes, filename, mimeType),
  })
}
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')

describe('documents', () => {
  it('stores a PDF, records its hash, and streams the same bytes back as an attachment', async () => {
    const owner = await h.token('owner')
    const res = await upload('title=Trade%20licence&category=licence&expiresOn=2020-01-01', owner, PDF, 'licence.pdf', 'application/pdf')
    expect(res.statusCode).toBe(201)
    const row = res.json() as Json
    expect(row).toMatchObject({ title: 'Trade licence', category: 'licence', mimeType: 'application/pdf', expired: true })
    expect(row.sha256).toBe(createHash('sha256').update(PDF).digest('hex'))
    expect(row).not.toHaveProperty('storageKey')

    const file = await call('GET', `/${row.url}`, owner)
    expect(file.statusCode).toBe(200)
    expect(file.headers['content-disposition']).toContain('attachment')
    expect(file.rawPayload.equals(PDF)).toBe(true)

    /* Another organization: the row and the bytes are a 404, never a 403. */
    const cross = await call('GET', `/${row.url}`, await other())
    expect(cross.statusCode).toBe(404)
  })

  it('refuses a file whose bytes do not match its declared type, and a type outside the list', async () => {
    const owner = await h.token('owner')
    const fake = await upload('title=Fake', owner, Buffer.from('MZ\x90\x00not a pdf'), 'x.pdf', 'application/pdf')
    expect(fake.statusCode).toBe(400)
    const zip = await upload('title=Zip', owner, Buffer.from('PK\x03\x04'), 'x.zip', 'application/zip')
    expect(zip.statusCode).toBe(400)
  })

  it('lets a manager read but not upload, and a technician do neither', async () => {
    expect((await upload('title=No', await h.token('manager'), PDF, 'x.pdf', 'application/pdf')).statusCode).toBe(403)
    expect((await call('GET', '/documents', await h.token('manager'))).statusCode).toBe(200)
    expect((await call('GET', '/documents', await h.token('technician'))).statusCode).toBe(403)
  })

  it('edits metadata but never accepts a create through the generic router', async () => {
    const owner = await h.token('owner')
    const row = (await upload('title=Policy', owner, PDF, 'p.pdf', 'application/pdf')).json() as Json
    const patched = await call('PATCH', `/documents/${row._id}`, owner, { title: 'Insurance policy', category: 'insurance' }, row._version)
    expect(patched.statusCode).toBe(200)
    expect(patched.json()).toMatchObject({ title: 'Insurance policy', category: 'insurance' })
    expect((await call('POST', '/documents', owner, { title: 'x' })).statusCode).toBe(400)
  })
})

/* ---------------------------------------------------------- backup runs */

describe('backup status', () => {
  it('says plainly that no backup is recorded, and that automation is not in this repository', async () => {
    await h.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      await tx.delete(backupRuns)
    })
    const res = await call('GET', '/system/backups', await h.token('owner'))
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      automation: { inRepository: false },
      retention: { decided: false, decision: 'D-160' },
      lastSuccessfulBackupAt: null,
      lastSuccessfulRestoreDrillAt: null,
      runs: [],
    })
  })

  it('shows what ops tooling recorded', async () => {
    await recordBackupRun(h.handle.db, {
      kind: 'backup',
      outcome: 'succeeded',
      startedAt: '2026-09-25T01:00:00Z',
      completedAt: '2026-09-25T01:18:00Z',
      dumpIdentifier: 'salis-2026-09-25.dump',
      sizeBytes: 4_521_000_000,
      operator: 'cron@db-1',
    })
    await recordBackupRun(h.handle.db, {
      kind: 'restore_drill',
      outcome: 'failed',
      startedAt: '2026-09-25T09:00:00Z',
      completedAt: '2026-09-25T09:40:00Z',
      dumpIdentifier: 'salis-2026-09-25.dump',
      operator: 'A. Ops',
      notes: 'rbac-lab failed on restored data',
    })
    const body = (await call('GET', '/system/backups', await h.token('manager'))).json() as Json
    expect(body).toMatchObject({
      lastSuccessfulBackupAt: '2026-09-25T01:18:00.000Z',
      lastSuccessfulRestoreDrillAt: null,
      counts: { backups: 1, restoreDrills: 1, failed: 1 },
    })
    const runs = body.runs as Json[]
    expect(runs[0]).toMatchObject({ kind: 'restore_drill', outcome: 'failed', durationSeconds: 2400 })
    expect(runs[1]).toMatchObject({ kind: 'backup', sizeBytes: 4_521_000_000, durationSeconds: 1080 })
  })

  it('refuses a role without settings, and a tenant transaction cannot write the log', async () => {
    expect((await call('GET', '/system/backups', await h.token('technician'))).statusCode).toBe(403)
    const owner: Principal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }
    await expect(
      withTenant(h.handle.db, owner, (tx) =>
        tx.insert(backupRuns).values({
          id: '01JZZZZZZZZZZZZZZZZZZZZZZ1',
          kind: 'backup',
          outcome: 'succeeded',
          startedAt: new Date(),
          completedAt: new Date(),
          dumpIdentifier: 'forged',
          operator: 'tenant',
        }),
      ),
    ).rejects.toThrow()
  })
})

/* -------------------------------------------------------- branch rollup */

describe('GET /enterprise/branch-rollup', () => {
  it('groups recorded job cards, invoices and customers by branch, with totals equal to the whole', async () => {
    const res = await call('GET', '/enterprise/branch-rollup', await h.token('owner'))
    expect(res.statusCode).toBe(200)
    const body = res.json() as { branches: Json[]; totals: Json; franchiseModelled: boolean }
    expect(body.franchiseModelled).toBe(false)
    const ids = body.branches.map((b) => b.branchId)
    expect(ids).toEqual(expect.arrayContaining([SEED.mainBranchId]))
    expect(ids).not.toContain(SEED.otherBranchId)
    const [truth] = (await withTenant(h.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'all' }, (tx) =>
      tx.execute(sql`select count(*)::int as jobs,
                            (select coalesce(sum(total_halalas),0)::bigint from invoices where deleted_at is null and status not in ('draft','cancelled')) as invoiced
                       from job_cards where deleted_at is null`),
    )) as unknown as Array<{ jobs: number; invoiced: string }>
    expect(body.totals.jobCards).toBe(truth!.jobs)
    expect(body.totals.invoicedHalalas).toBe(Number(truth!.invoiced))
  })

  it('refuses a role without executive reports', async () => {
    expect((await call('GET', '/enterprise/branch-rollup', await h.token('technician'))).statusCode).toBe(403)
    expect((await call('GET', '/enterprise/branch-rollup', await h.token('advisor'))).statusCode).toBe(403)
  })
})

/* -------------------------------------------------------- customer import */

describe('POST /import/customers', () => {
  const good = 'name,phone,email,type\n"Import, One",+966 55 900 0001,one@example.sa,individual\nImport Two,+966 55 900 0002,,fleet\n'

  it('dry-runs with per-line errors and writes nothing', async () => {
    const owner = await h.token('owner')
    const csv = [
      'name,phone,email,favourite',
      'Valid Person,+966 55 900 0101,,x',
      ',+966 55 900 0102,,',
      'Bad Phone,abc,,',
      'Dup Person,+966 55 900 0101,,',
      'Bad Email,+966 55 900 0103,not-an-email,',
    ].join('\n')
    const res = await call('POST', '/import/customers?mode=dry-run', owner, { csv })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { totalRows: number; validRows: number; errors: Json[]; unknownColumns: string[]; created: number }
    expect(body).toMatchObject({ totalRows: 5, validRows: 1, created: 0, unknownColumns: ['favourite'] })
    expect([...new Set(body.errors.map((e) => e.line))]).toEqual([3, 4, 5, 6])
    expect(body.errors.find((e) => e.line === 5)).toMatchObject({ field: 'phone' })

    const list = (await call('GET', '/customers?q=Valid%20Person', owner)).json() as { rows: Json[] }
    expect(list.rows).toHaveLength(0)
  })

  it('refuses a commit with any bad row, writing nothing', async () => {
    const owner = await h.token('owner')
    const res = await call('POST', '/import/customers?mode=commit', owner, { csv: 'name,phone\nOk One,+966 55 900 0201\nBad,xyz\n' })
    expect(res.statusCode).toBe(422)
    const report = (res.json() as { error: { report: { errors: Json[] } } }).error.report
    expect(report.errors.length).toBeGreaterThan(0)
    expect(report.errors.every((e) => e.line === 3)).toBe(true)
    const list = (await call('GET', '/customers?q=Ok%20One', owner)).json() as { rows: Json[] }
    expect(list.rows).toHaveLength(0)
  })

  it('commits a clean file through the customer writer, audited as an import', async () => {
    const owner = await h.token('owner')
    const res = await call('POST', '/import/customers?mode=commit', owner, { csv: good })
    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({ created: 2, errors: [] })
    const list = (await call('GET', '/customers?q=Import', owner)).json() as { rows: Json[] }
    expect(list.rows.map((r) => r.name).sort()).toEqual(['Import Two', 'Import, One'])

    /* A second run finds both phones taken. */
    const again = (await call('POST', '/import/customers?mode=dry-run', owner, { csv: good })).json() as { errors: Json[] }
    expect(again.errors).toHaveLength(2)

    /* The other organization never sees them. */
    const theirs = (await call('GET', '/customers?q=Import', await other())).json() as { rows: Json[] }
    expect(theirs.rows).toHaveLength(0)
  })

  it('refuses a role that cannot create customers', async () => {
    expect((await call('POST', '/import/customers?mode=dry-run', await h.token('technician'), { csv: good })).statusCode).toBe(403)
  })
})
