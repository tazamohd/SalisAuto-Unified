/** BLK-013 wave 2, pack AH2 — the admin remainder, on the real database.
 *
 *  Six screens: Templates, Document Management, Franchise Management,
 *  Globalization Layer, Tools and Sales Guide. For each: the happy path,
 *  validation 400s, an RBAC refusal for a role without the module, a
 *  cross-tenant read answered 404 (never 403), branch narrowing where the row
 *  is branch-owned, and every invariant the migration adds — including the
 *  append-only tool checkout log refusing UPDATE and DELETE at the database.
 *
 *  Rows that only a direct write could produce (invoices at a chosen branch
 *  and date, for the royalty base) are inserted under the platform auth plane,
 *  the way `technician-leaderboard.test.ts` does; everything else goes through
 *  the API a screen uses.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { SEED, startHarness, type Harness } from './harness'

/* Documents are written to a throwaway directory, never into the repo. */
const documentDir = mkdtempSync(join(tmpdir(), 'salis-docs-'))
process.env.DOCUMENT_STORAGE_DIR = documentDir

let harness: Harness

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
  rmSync(documentDir, { recursive: true, force: true })
})

type Opts = { orgId?: string; branchId?: string | null; sub?: string }

const tokenFor = (role: RoleId, opts: Opts = {}) => {
  const branchId =
    opts.branchId !== undefined ? opts.branchId : opts.orgId === SEED.otherOrgId ? SEED.otherBranchId : SEED.mainBranchId
  return harness.token(role, { ...opts, branchId })
}

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, bearer: string, payload?: object) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(payload ? { payload } : {}),
  })
  return response
}

const BOUNDARY = 'ah2-boundary'
function upload(url: string, bearer: string, bytes: Buffer, filename: string, mimeType: string) {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const post = `\r\n--${BOUNDARY}--\r\n`
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(pre), bytes, Buffer.from(post)]),
  })
}

const asPlatform = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]) => withAuthPlane(harness.handle.db, fn)

/** The SQLSTATE a raw statement fails with, or null if it succeeded. */
async function rejectionOf(statement: ReturnType<typeof sql>): Promise<string | null> {
  try {
    await asPlatform(async (tx) => {
      await tx.execute(statement)
    })
    return null
  } catch (error) {
    let current: unknown = error
    for (let depth = 0; current && depth < 5; depth += 1) {
      const candidate = current as { code?: string; cause?: unknown }
      if (typeof candidate.code === 'string') return candidate.code
      current = candidate.cause
    }
    return 'unknown'
  }
}

/* ============================================================== Templates */

describe('Templates (document_templates)', () => {
  const base = {
    name: `Ready for pickup ${ulid()}`,
    kind: 'sms',
    locale: 'ar',
    body: 'مرحبا {{customer.name}}، سيارتك {{ vehicle.plate }} جاهزة — {{org.name}}',
  }

  it('creates a template whose placeholders are all in the kind allowlist, org-owned', async () => {
    const owner = await tokenFor('owner')
    const created = await call('POST', '/document-templates', owner, base)
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as { _id: string; placeholders: string[]; status: string }
    expect(row.placeholders).toEqual(['customer.name', 'vehicle.plate', 'org.name'])
    expect(row.status).toBe('draft')

    /* Written with branch_id null, so a manager at another branch reads it. */
    const manager = await tokenFor('manager', { branchId: SEED.secondBranchId })
    const read = await call('GET', `/document-templates/${row._id}`, manager)
    expect(read.statusCode, read.body).toBe(200)
  })

  it('refuses an unknown placeholder, a malformed one, and a subject on a non-email kind', async () => {
    const owner = await tokenFor('owner')
    const unknown = await call('POST', '/document-templates', owner, {
      ...base,
      name: `bad ${ulid()}`,
      body: 'Total {{invoice.vat}}',
    })
    expect(unknown.statusCode).toBe(400)
    expect(unknown.json().error.field).toBe('body')
    expect(unknown.json().error.message).toContain('invoice.vat')

    const malformed = await call('POST', '/document-templates', owner, {
      ...base,
      name: `bad ${ulid()}`,
      body: 'Hello {{Customer Name}} and {{vehicle.plate}',
    })
    expect(malformed.statusCode).toBe(400)

    const subject = await call('POST', '/document-templates', owner, {
      ...base,
      name: `bad ${ulid()}`,
      subject: 'Hi',
    })
    expect(subject.statusCode).toBe(400)
    expect(subject.json().error.field).toBe('subject')
  })

  it('re-checks the stored body when only the kind changes', async () => {
    const owner = await tokenFor('owner')
    const created = await call('POST', '/document-templates', owner, {
      name: `Invoice email ${ulid()}`,
      kind: 'invoice',
      locale: 'en',
      body: 'VAT {{invoice.vat}} on {{invoice.number}}',
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = (created.json() as { _id: string })._id
    /* `invoice.vat` is not an SMS placeholder, so moving the kind is refused. */
    const moved = await call('PATCH', `/document-templates/${id}`, owner, { kind: 'sms' })
    expect(moved.statusCode).toBe(400)
    expect(moved.json().error.field).toBe('body')
  })

  it('previews with sample values only, labelled as a preview, and reports unknown names', async () => {
    const owner = await tokenFor('owner')
    const response = await call('POST', '/document-templates/preview', owner, {
      kind: 'email',
      locale: 'en',
      subject: 'Invoice {{invoice.number}}',
      body: 'Dear {{customer.name}}, total {{invoice.total}}. {{job.status}}',
    })
    expect(response.statusCode, response.body).toBe(200)
    const preview = response.json() as { preview: boolean; body: string; subject: string; unknown: string[] }
    expect(preview.preview).toBe(true)
    expect(preview.subject).toBe('Invoice [Sample] Invoice number')
    expect(preview.body).toContain('[Sample] Customer name')
    /* `job.status` is not an email placeholder: reported and left as written. */
    expect(preview.unknown).toEqual(['job.status'])
    expect(preview.body).toContain('{{job.status}}')
  })

  it('is gated on admin: an advisor is refused, a manager may read but not write', async () => {
    const advisor = await tokenFor('advisor')
    expect((await call('GET', '/document-templates', advisor)).statusCode).toBe(403)
    expect((await call('POST', '/document-templates/preview', advisor, { kind: 'sms', locale: 'en', body: 'x' })).statusCode).toBe(403)
    const manager = await tokenFor('manager')
    expect((await call('GET', '/document-templates', manager)).statusCode).toBe(200)
    expect((await call('POST', '/document-templates', manager, { ...base, name: `m ${ulid()}` })).statusCode).toBe(403)
  })

  it('answers another tenant 404, never 403', async () => {
    const owner = await tokenFor('owner')
    const created = await call('POST', '/document-templates', owner, { ...base, name: `iso ${ulid()}` })
    const id = (created.json() as { _id: string })._id
    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', `/document-templates/${id}`, foreign)).statusCode).toBe(404)
    expect((await call('PATCH', `/document-templates/${id}`, foreign, { name: 'x' })).statusCode).toBe(404)
  })

  it('refuses an unknown kind at the database, not only at the contract', async () => {
    const code = await rejectionOf(sql`
      insert into document_templates (id, org_id, name, kind, locale, body)
      values (${ulid()}, ${SEED.orgId}, 'raw', 'fax', 'en', 'x')
    `)
    expect(code).toBe('23514')
  })
})

/* ============================================================= Documents */

const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from('1 0 obj << >> endobj\n%%EOF\n')])
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])
const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0, 0])

async function aVehicleId(bearer: string): Promise<string> {
  const list = await call('GET', '/vehicles?pageSize=1', bearer)
  return (list.json() as { rows: { _id: string }[] }).rows[0]!._id
}

describe('Document Management (documents via storage/documents.ts)', () => {
  it('stores a real PDF, never exposes its storage key, and serves the same bytes back', async () => {
    const owner = await tokenFor('owner')
    const vehicleId = await aVehicleId(owner)
    const response = await upload(
      `/documents/upload?title=Registration&category=registration&entityType=vehicle&entityId=${vehicleId}`,
      owner,
      PDF,
      'istimara.pdf',
      'application/pdf',
    )
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as Record<string, unknown>
    expect(row.mimeType).toBe('application/pdf')
    expect(row.sizeBytes).toBe(PDF.byteLength)
    expect(row.entityId).toBe(vehicleId)
    expect(row.url).toBe(`documents/${row._id as string}/file`)
    expect(response.body).not.toContain('storageKey')
    expect(response.body).not.toContain(documentDir)

    const file = await call('GET', `/documents/${row._id as string}/file`, owner)
    expect(file.statusCode).toBe(200)
    expect(file.headers['content-type']).toBe('application/pdf')
    expect(file.headers['x-content-type-options']).toBe('nosniff')
    expect(String(file.headers['content-disposition'])).toContain('attachment')
    expect(file.rawPayload.equals(PDF)).toBe(true)
  })

  it('decides the type from the bytes: a PNG labelled PDF, a ZIP, and garbage are refused', async () => {
    const owner = await tokenFor('owner')
    const lying = await upload('/documents/upload?title=x', owner, PNG, 'a.pdf', 'application/pdf')
    expect(lying.statusCode).toBe(400)
    expect(lying.json().error.message).toContain('image/png')

    const zip = await upload('/documents/upload?title=x', owner, ZIP, 'sheet.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    expect(zip.statusCode).toBe(400)

    const garbage = await upload('/documents/upload?title=x', owner, Buffer.from('MZ\x90\x00 not a document'), 'a.exe', 'application/pdf')
    expect(garbage.statusCode).toBe(400)

    const empty = await upload('/documents/upload?title=x', owner, Buffer.alloc(0), 'a.pdf', 'application/pdf')
    expect(empty.statusCode).toBe(400)

    /* A PNG honestly labelled is accepted. */
    const png = await upload('/documents/upload?title=Photo', owner, PNG, 'p.png', 'image/png')
    expect(png.statusCode, png.body).toBe(201)
  })

  it('enforces the size limit', async () => {
    const owner = await tokenFor('owner')
    const big = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)])
    const response = await upload('/documents/upload?title=Big', owner, big, 'big.pdf', 'application/pdf')
    expect(response.statusCode).toBe(400)
    expect(response.json().error.field).toBe('file')
  })

  it('validates the metadata, and resolves a link only to a record the caller can see', async () => {
    const owner = await tokenFor('owner')
    expect((await upload('/documents/upload', owner, PDF, 'a.pdf', 'application/pdf')).statusCode).toBe(400)
    expect(
      (await upload(`/documents/upload?title=x&entityType=vehicle`, owner, PDF, 'a.pdf', 'application/pdf')).statusCode,
    ).toBe(400)

    /* A real vehicle, in the neighbouring tenant. */
    const foreignVehicle = ulid()
    await asPlatform((tx) =>
      tx.execute(sql`
        insert into vehicles (id, org_id, branch_id, plate, make_model)
        values (${foreignVehicle}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, ${`F-${foreignVehicle.slice(-6)}`}, 'Foreign Car')
      `),
    )
    const crossLink = await upload(
      `/documents/upload?title=x&entityType=vehicle&entityId=${foreignVehicle}`,
      owner,
      PDF,
      'a.pdf',
      'application/pdf',
    )
    expect(crossLink.statusCode).toBe(404)
  })

  it('never creates a document through the generic POST', async () => {
    const owner = await tokenFor('owner')
    const response = await call('POST', '/documents', owner, { title: 'no bytes' })
    expect(response.statusCode).toBe(400)
  })

  it('edits the filing, soft-deletes, and then serves neither row nor bytes', async () => {
    const owner = await tokenFor('owner')
    const created = (await upload('/documents/upload?title=Old', owner, PDF, 'a.pdf', 'application/pdf')).json() as {
      _id: string
    }
    const renamed = await call('PATCH', `/documents/${created._id}`, owner, { title: 'Insurance policy', category: 'insurance' })
    expect(renamed.statusCode, renamed.body).toBe(200)
    expect(renamed.json().title).toBe('Insurance policy')
    /* The file itself is not editable: its type, size and bytes are fixed. */
    expect((await call('PATCH', `/documents/${created._id}`, owner, { mimeType: 'text/html' })).statusCode).toBe(400)

    expect((await call('DELETE', `/documents/${created._id}`, owner)).statusCode).toBe(204)
    expect((await call('GET', `/documents/${created._id}`, owner)).statusCode).toBe(404)
    expect((await call('GET', `/documents/${created._id}/file`, owner)).statusCode).toBe(404)
  })

  it('is gated on admin, and answers another tenant 404 for the row and the bytes', async () => {
    const owner = await tokenFor('owner')
    const created = (await upload('/documents/upload?title=Iso', owner, PDF, 'a.pdf', 'application/pdf')).json() as {
      _id: string
    }
    const advisor = await tokenFor('advisor')
    expect((await upload('/documents/upload?title=x', advisor, PDF, 'a.pdf', 'application/pdf')).statusCode).toBe(403)
    expect((await call('GET', '/documents', advisor)).statusCode).toBe(403)
    const manager = await tokenFor('manager')
    expect((await upload('/documents/upload?title=x', manager, PDF, 'a.pdf', 'application/pdf')).statusCode).toBe(403)

    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', `/documents/${created._id}`, foreign)).statusCode).toBe(404)
    expect((await call('GET', `/documents/${created._id}/file`, foreign)).statusCode).toBe(404)
  })

  it('narrows a branch manager to their own branch documents', async () => {
    const owner = await tokenFor('owner', { branchId: SEED.secondBranchId })
    const created = (await upload('/documents/upload?title=Second', owner, PDF, 'a.pdf', 'application/pdf')).json() as {
      _id: string
    }
    const mainManager = await tokenFor('manager', { branchId: SEED.mainBranchId })
    expect((await call('GET', `/documents/${created._id}`, mainManager)).statusCode).toBe(404)
    const secondManager = await tokenFor('manager', { branchId: SEED.secondBranchId })
    expect((await call('GET', `/documents/${created._id}`, secondManager)).statusCode).toBe(200)
  })
})

/* ================================================== Franchise Management */

async function insertInvoice(args: {
  branchId: string
  status: string
  subtotal: number
  discount?: number
  issuedAt: string
}) {
  await asPlatform(async (tx) => {
    await tx.execute(sql`
      insert into invoices (id, org_id, branch_id, code, customer_name, due_date, status,
                            subtotal_halalas, discount_halalas, tax_halalas, total_halalas, issued_at)
      values (${ulid()}, ${SEED.orgId}, ${args.branchId}, ${`RY-${ulid()}`}, 'Royalty Customer', '2026-12-31',
              ${args.status}, ${args.subtotal}, ${args.discount ?? 0}, 0, ${args.subtotal - (args.discount ?? 0)},
              ${args.issuedAt}::timestamptz)
    `)
  })
}

interface RoyaltyBody {
  timezone: string
  units: {
    code: string
    status: string
    window: { from: string; to: string | null } | null
    invoiceCount: number | null
    revenueHalalas: number | null
    royaltyDueHalalas: number | null
  }[]
  royaltyPaidTracked: boolean
  feeCollectedTracked: boolean
}

describe('Franchise Management (franchise_units + royalty from real invoices)', () => {
  let unitCode = ''

  it('records a unit over one of the tenant’s own branches, once', async () => {
    const owner = await tokenFor('owner')
    const created = await call('POST', '/franchise/units', owner, {
      unitBranchId: SEED.secondBranchId,
      franchiseeName: 'Al-Noor Auto Services',
      agreementStart: '2026-03-01',
      agreementEnd: '2029-02-28',
      royaltyRateBps: 750,
      feeHalalas: 5_000_000,
      status: 'active',
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as { code: string; branchId: string; fee: string; royaltyRateBps: number }
    expect(row.code).toMatch(/^FRN-\d{4}$/)
    expect(row.branchId).toBe(SEED.secondBranchId)
    expect(row.royaltyRateBps).toBe(750)
    expect(row.fee).toBe('SAR 50,000')
    unitCode = row.code

    const again = await call('POST', '/franchise/units', owner, {
      unitBranchId: SEED.secondBranchId,
      franchiseeName: 'Someone else',
      agreementStart: '2026-01-01',
      royaltyRateBps: 100,
    })
    expect(again.statusCode).toBe(409)
  })

  it('refuses another tenant’s branch as 404, and bad terms as 400', async () => {
    const owner = await tokenFor('owner')
    const foreign = await call('POST', '/franchise/units', owner, {
      unitBranchId: SEED.otherBranchId,
      franchiseeName: 'x',
      agreementStart: '2026-01-01',
      royaltyRateBps: 100,
    })
    expect(foreign.statusCode).toBe(404)

    for (const bad of [
      { royaltyRateBps: 10_001 },
      { royaltyRateBps: 2.5 },
      { feeHalalas: -1 },
      { agreementEnd: '2025-12-31' },
      { branchId: SEED.mainBranchId },
    ]) {
      const response = await call('POST', '/franchise/units', owner, {
        unitBranchId: SEED.mainBranchId,
        franchiseeName: 'x',
        agreementStart: '2026-01-01',
        royaltyRateBps: 100,
        ...bad,
      })
      expect(response.statusCode, JSON.stringify(bad)).toBe(400)
    }
  })

  it('computes royalty from the branch’s issued invoices inside the agreement, ex-VAT, floored', async () => {
    const owner = await tokenFor('owner')
    /* Counted: issued at the unit's branch, inside the agreement. */
    await insertInvoice({ branchId: SEED.secondBranchId, status: 'issued', subtotal: 100_000, issuedAt: '2026-06-10T10:00:00+03:00' })
    await insertInvoice({ branchId: SEED.secondBranchId, status: 'paid', subtotal: 40_000, discount: 6_667, issuedAt: '2026-06-11T10:00:00+03:00' })
    /* Not counted: a draft, a cancelled one, one before the agreement, one at another branch. */
    await insertInvoice({ branchId: SEED.secondBranchId, status: 'draft', subtotal: 999_999, issuedAt: '2026-06-12T10:00:00+03:00' })
    await insertInvoice({ branchId: SEED.secondBranchId, status: 'cancelled', subtotal: 999_999, issuedAt: '2026-06-12T10:00:00+03:00' })
    await insertInvoice({ branchId: SEED.secondBranchId, status: 'issued', subtotal: 999_999, issuedAt: '2026-02-27T10:00:00+03:00' })
    await insertInvoice({ branchId: SEED.mainBranchId, status: 'issued', subtotal: 999_999, issuedAt: '2026-06-12T10:00:00+03:00' })

    const response = await call('GET', '/franchise/royalty-summary?from=2026-06-01&to=2026-06-30', owner)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as RoyaltyBody
    const unit = body.units.find((u) => u.code === unitCode)!
    expect(unit.window).toEqual({ from: '2026-06-01', to: '2026-06-30' })
    expect(unit.invoiceCount).toBe(2)
    expect(unit.revenueHalalas).toBe(133_333)
    /* 133333 × 750 / 10000 = 9999.975 → 9999, never rounded up. */
    expect(unit.royaltyDueHalalas).toBe(9_999)
    expect(body.timezone).toBe('Asia/Riyadh')
    expect(body.royaltyPaidTracked).toBe(false)
    expect(body.feeCollectedTracked).toBe(false)
  })

  it('dates an invoice in the organization’s time zone, not UTC', async () => {
    const owner = await tokenFor('owner')
    /* 00:30 Riyadh on 1 July is 21:30 UTC on 30 June: it belongs to July. */
    await insertInvoice({ branchId: SEED.secondBranchId, status: 'issued', subtotal: 10_000, issuedAt: '2026-07-01T00:30:00+03:00' })
    const june = (await call('GET', '/franchise/royalty-summary?from=2026-06-01&to=2026-06-30', owner)).json() as RoyaltyBody
    const july = (await call('GET', '/franchise/royalty-summary?from=2026-07-01&to=2026-07-31', owner)).json() as RoyaltyBody
    expect(june.units.find((u) => u.code === unitCode)!.revenueHalalas).toBe(133_333)
    expect(july.units.find((u) => u.code === unitCode)!.revenueHalalas).toBe(10_000)
  })

  it('names a prospect’s royalty as absent rather than zero', async () => {
    const owner = await tokenFor('owner')
    const created = await call('POST', '/franchise/units', owner, {
      unitBranchId: SEED.mainBranchId,
      franchiseeName: 'Prospective Partner',
      agreementStart: '2026-01-01',
      royaltyRateBps: 500,
      status: 'prospect',
    })
    expect(created.statusCode, created.body).toBe(201)
    const code = (created.json() as { code: string }).code
    const body = (await call('GET', '/franchise/royalty-summary', owner)).json() as RoyaltyBody
    const unit = body.units.find((u) => u.code === code)!
    expect(unit.window).toBeNull()
    expect(unit.revenueHalalas).toBeNull()
    expect(unit.royaltyDueHalalas).toBeNull()
  })

  it('narrows a branch manager to their own unit, refuses an advisor, and hides it from another tenant', async () => {
    const mainManager = await tokenFor('manager', { branchId: SEED.mainBranchId })
    const list = (await call('GET', '/franchise/units', mainManager)).json() as { rows: { code: string }[] }
    expect(list.rows.map((r) => r.code)).not.toContain(unitCode)
    expect((await call('GET', `/franchise/units/${unitCode}`, mainManager)).statusCode).toBe(404)
    const secondManager = await tokenFor('manager', { branchId: SEED.secondBranchId })
    expect((await call('GET', `/franchise/units/${unitCode}`, secondManager)).statusCode).toBe(200)

    const advisor = await tokenFor('advisor')
    expect((await call('GET', '/franchise/units', advisor)).statusCode).toBe(403)
    expect((await call('GET', '/franchise/royalty-summary', advisor)).statusCode).toBe(403)

    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', `/franchise/units/${unitCode}`, foreign)).statusCode).toBe(404)
    const foreignSummary = (await call('GET', '/franchise/royalty-summary', foreign)).json() as RoyaltyBody
    expect(foreignSummary.units.map((u) => u.code)).not.toContain(unitCode)
  })

  it('refuses a bad range and an agreement ending before it starts on update', async () => {
    const owner = await tokenFor('owner')
    expect((await call('GET', '/franchise/royalty-summary?from=June', owner)).statusCode).toBe(400)
    expect((await call('GET', '/franchise/royalty-summary?from=2026-06-30&to=2026-06-01', owner)).statusCode).toBe(400)
    const moved = await call('PATCH', `/franchise/units/${unitCode}`, owner, { agreementEnd: '2020-01-01' })
    expect(moved.statusCode).toBe(422)
  })

  it('holds the rate bounds at the database', async () => {
    const code = await rejectionOf(sql`
      insert into franchise_units (id, org_id, branch_id, code, franchisee_name, agreement_start, royalty_rate_bps)
      values (${ulid()}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'FRN-RAW', 'raw', '2026-01-01', 20000)
    `)
    expect(code).toBe('23514')
  })
})

/* =================================================== Globalization Layer */

describe('Globalization Layer (organizations locale columns)', () => {
  it('reads the organization’s real defaults, with currency fixed at SAR', async () => {
    const owner = await tokenFor('owner', { orgId: SEED.otherOrgId })
    const response = await call('GET', '/organization/locale', owner)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.json()).toEqual({
      defaultLanguage: 'ar',
      timezone: 'Asia/Riyadh',
      calendar: 'gregorian',
      numberFormat: 'latn',
      currency: 'SAR',
      currencyConfigurable: false,
    })
  })

  it('updates the settings, validates the zone, and refuses a currency', async () => {
    const owner = await tokenFor('owner')
    const updated = await call('PATCH', '/organization/locale', owner, { calendar: 'both', numberFormat: 'arab' })
    expect(updated.statusCode, updated.body).toBe(200)
    expect(updated.json().calendar).toBe('both')

    expect((await call('PATCH', '/organization/locale', owner, { timezone: 'Mars/Olympus_Mons' })).statusCode).toBe(400)
    expect((await call('PATCH', '/organization/locale', owner, { currency: 'USD' })).statusCode).toBe(400)
    expect((await call('PATCH', '/organization/locale', owner, { calendar: 'lunar' })).statusCode).toBe(400)
    expect((await call('PATCH', '/organization/locale', owner, {})).statusCode).toBe(400)

    /* Another tenant's settings are untouched. */
    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', '/organization/locale', foreign)).json().calendar).toBe('gregorian')

    /* And the write is audited. */
    const [row] = (await asPlatform((tx) =>
      tx.execute(sql`select count(*)::int as n from audit_log where entity = 'organization_locale' and org_id = ${SEED.orgId}`),
    )) as unknown as { n: number }[]
    expect(row!.n).toBeGreaterThan(0)

    await call('PATCH', '/organization/locale', owner, { calendar: 'gregorian', numberFormat: 'latn' })
  })

  it('is gated on settings: an advisor may not read, a manager may edit', async () => {
    expect((await call('GET', '/organization/locale', await tokenFor('advisor'))).statusCode).toBe(403)
    expect((await call('PATCH', '/organization/locale', await tokenFor('accountant'), { calendar: 'hijri' })).statusCode).toBe(403)
    const manager = await tokenFor('manager')
    const response = await call('PATCH', '/organization/locale', manager, { timezone: 'Asia/Dubai' })
    expect(response.statusCode, response.body).toBe(200)
    await call('PATCH', '/organization/locale', manager, { timezone: 'Asia/Riyadh' })
  })

  it('refuses an unknown calendar at the database', async () => {
    expect(await rejectionOf(sql`update organizations set calendar = 'lunar' where id = ${SEED.orgId}`)).toBe('23514')
  })
})

/* ================================================================= Tools */

async function aTechnicianId(orgId: string = SEED.orgId): Promise<string> {
  const rows = (await asPlatform((tx) =>
    tx.execute(sql`select id from technicians where org_id = ${orgId} and deleted_at is null order by id limit 1`),
  )) as unknown as { id: string }[]
  if (rows[0]) return rows[0].id
  const id = ulid()
  await asPlatform((tx) =>
    tx.execute(sql`insert into technicians (id, org_id, name) values (${id}, ${orgId}, 'Fixture Technician')`),
  )
  return id
}

interface ToolSummary {
  tools: number
  byStatus: { available: number; checkedOut: number; maintenance: number; retired: number }
  calibration: { overdue: number; dueSoon: number; noCalibrationDate: number; windowDays: number }
}

describe('Tools (workshop_tools + append-only checkout log)', () => {
  let toolId = ''
  let techId = ''

  it('registers a tool with its permanent assignee resolved from the roster', async () => {
    techId = await aTechnicianId()
    const parts = await tokenFor('parts')
    const created = await call('POST', '/workshop-tools', parts, {
      name: 'Torque wrench 40–200 Nm',
      category: 'measuring',
      serialNumber: 'TW-88213',
      location: 'Bay 3 cabinet',
      assignedTechnicianId: techId,
      calibrationDue: '2020-01-01',
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as { _id: string; code: string; assignedTechnicianName: string; status: string }
    expect(row.code).toMatch(/^TL-[0-9A-F]{6}$/)
    expect(row.assignedTechnicianName).toBeTruthy()
    expect(row.status).toBe('available')
    toolId = row._id
  })

  it('refuses checked_out through a generic write, and an unknown or foreign technician or warranty', async () => {
    const owner = await tokenFor('owner')
    expect((await call('POST', '/workshop-tools', owner, { name: 'x', status: 'checked_out' })).statusCode).toBe(400)
    expect((await call('PATCH', `/workshop-tools/${toolId}`, owner, { status: 'checked_out' })).statusCode).toBe(400)
    expect((await call('PATCH', `/workshop-tools/${toolId}`, owner, { holderTechnicianId: techId })).statusCode).toBe(400)
    const foreignTech = await aTechnicianId(SEED.otherOrgId)
    expect((await call('PATCH', `/workshop-tools/${toolId}`, owner, { assignedTechnicianId: foreignTech })).statusCode).toBe(422)
    expect((await call('PATCH', `/workshop-tools/${toolId}`, owner, { warrantyId: ulid() })).statusCode).toBe(404)
  })

  it('checks out and returns, writing the log in the same transaction', async () => {
    const parts = await tokenFor('parts')
    const out = await call('POST', `/workshop-tools/${toolId}/checkout`, parts, { technicianId: techId, note: 'Brake job' })
    expect(out.statusCode, out.body).toBe(200)
    expect(out.json().status).toBe('checked_out')
    expect(out.json().holderTechnicianId).toBe(techId)

    expect((await call('POST', `/workshop-tools/${toolId}/checkout`, parts, { technicianId: techId })).statusCode).toBe(409)
    /* Nothing but a return ends a checkout. */
    expect((await call('PATCH', `/workshop-tools/${toolId}`, parts, { status: 'maintenance' })).statusCode).toBe(422)

    const back = await call('POST', `/workshop-tools/${toolId}/return`, parts, { note: 'Clean' })
    expect(back.statusCode, back.body).toBe(200)
    expect(back.json().status).toBe('available')
    expect(back.json().holderTechnicianId).toBeNull()
    expect((await call('POST', `/workshop-tools/${toolId}/return`, parts, {})).statusCode).toBe(409)

    const log = await call('GET', `/workshop-tool-checkouts?filter[toolId]=${toolId}&sort=recordedAt:asc`, parts)
    expect(log.statusCode, log.body).toBe(200)
    const entries = (log.json() as { rows: { action: string; technicianId: string; note: string }[] }).rows
    expect(entries.map((e) => e.action)).toEqual(['checkout', 'return'])
    expect(entries.every((e) => e.technicianId === techId)).toBe(true)
  })

  it('keeps the checkout log append-only at the database', async () => {
    expect(await rejectionOf(sql`update workshop_tool_checkouts set note = 'tampered' where tool_id = ${toolId}`)).toBe('42501')
    expect(await rejectionOf(sql`delete from workshop_tool_checkouts where tool_id = ${toolId}`)).toBe('42501')
    expect(await rejectionOf(sql`truncate workshop_tool_checkouts`)).toBe('42501')
    /* And the register cannot say "checked out" to nobody. */
    expect(await rejectionOf(sql`update workshop_tools set status = 'checked_out' where id = ${toolId}`)).toBe('23514')
  })

  it('counts the whole register server-side, calibration included', async () => {
    const owner = await tokenFor('owner')
    const before = (await call('GET', '/workshop-tools/summary', owner)).json() as ToolSummary
    const soon = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
    await call('POST', '/workshop-tools', owner, { name: 'Scan tool', category: 'diagnostic', calibrationDue: soon })
    await call('POST', '/workshop-tools', owner, { name: 'Hammer', category: 'hand' })
    const after = (await call('GET', '/workshop-tools/summary', owner)).json() as ToolSummary
    expect(after.tools).toBe(before.tools + 2)
    expect(after.calibration.dueSoon).toBe(before.calibration.dueSoon + 1)
    expect(after.calibration.noCalibrationDate).toBe(before.calibration.noCalibrationDate + 1)
    expect(after.calibration.overdue).toBeGreaterThanOrEqual(1)
    expect(after.calibration.windowDays).toBe(30)
  })

  it('lets a technician view but not check out, and answers another tenant 404', async () => {
    const tech = await tokenFor('technician', { sub: SEED.techUserId })
    expect((await call('GET', '/workshop-tools/summary', tech)).statusCode).toBe(200)
    expect((await call('POST', `/workshop-tools/${toolId}/checkout`, tech, { technicianId: techId })).statusCode).toBe(403)
    const frontdesk = await tokenFor('frontdesk')
    expect((await call('GET', '/workshop-tools', frontdesk)).statusCode).toBe(403)

    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', `/workshop-tools/${toolId}`, foreign)).statusCode).toBe(404)
    expect((await call('POST', `/workshop-tools/${toolId}/checkout`, foreign, { technicianId: techId })).statusCode).toBe(404)
  })
})

/* =========================================================== Sales Guide */

describe('Sales Guide (sales_playbook_entries)', () => {
  let entryId = ''

  it('lets an advisor author an org-wide entry, with the publish date derived', async () => {
    const advisor = await tokenFor('advisor')
    const created = await call('POST', '/sales-playbook', advisor, {
      title: 'Answering “that is too expensive”',
      category: 'objection',
      body: 'Break the estimate into safety-critical and can-wait items.',
      locale: 'en',
      position: 10,
      published: true,
    })
    expect(created.statusCode, created.body).toBe(201)
    const row = created.json() as { _id: string; publishedAt: string | null }
    expect(row.publishedAt).not.toBeNull()
    entryId = row._id
    expect(created.body).not.toMatch(/winRate|conversion|score/i)

    /* branch_id null: an advisor at the other branch reads it too. */
    const other = await tokenFor('advisor', { branchId: SEED.secondBranchId })
    expect((await call('GET', `/sales-playbook/${entryId}`, other)).statusCode).toBe(200)

    const unpublished = await call('PATCH', `/sales-playbook/${entryId}`, advisor, { published: false })
    expect(unpublished.json().publishedAt).toBeNull()
    const draftOnly = await call('GET', '/sales-playbook?filter[published]=true', advisor)
    expect((draftOnly.json() as { rows: { _id: string }[] }).rows.map((r) => r._id)).not.toContain(entryId)
  })

  it('validates, refuses a role without crm, and answers another tenant 404', async () => {
    const advisor = await tokenFor('advisor')
    expect((await call('POST', '/sales-playbook', advisor, { title: 'x', body: '', locale: 'en' })).statusCode).toBe(400)
    expect((await call('POST', '/sales-playbook', advisor, { title: 'x', body: 'y', locale: 'fr' })).statusCode).toBe(400)
    expect((await call('POST', '/sales-playbook', advisor, { title: 'x', body: 'y', locale: 'en', publishedAt: '2026-01-01T00:00:00Z' })).statusCode).toBe(400)
    expect((await call('GET', '/sales-playbook', await tokenFor('technician'))).statusCode).toBe(403)
    const foreign = await tokenFor('owner', { orgId: SEED.otherOrgId })
    expect((await call('GET', `/sales-playbook/${entryId}`, foreign)).statusCode).toBe(404)
  })
})
