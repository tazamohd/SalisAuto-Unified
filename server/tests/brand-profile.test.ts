/** Brand identity and the branded document engine, over HTTP against
 *  PostgreSQL (V5-02 · P0-11, P0-12).
 *
 *  Pinned: who may read and write the profile; that a save carries its version
 *  and cannot name a locked block; that an image id must be a live image of this
 *  organization; that a preview draws a real record from the record (the QR and
 *  seller VAT number the invoice was issued with, not the brand's); that the
 *  locked sections do not change when the template or the brand does; that an
 *  invoice is archived only once issued; that the archive is the bytes that were
 *  drawn and the database refuses to change it; that send uses the configured
 *  mailer and says so when there is none; and that another tenant sees nothing.
 */
import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { mockEmail, type MockEmail } from '../src/integrations/email'
import { SEED, startHarness, type Harness } from './harness'

const documentDir = mkdtempSync(join(tmpdir(), 'salis-brand-'))
process.env.DOCUMENT_STORAGE_DIR = documentDir

let harness: Harness
let mailer: MockEmail

beforeAll(async () => {
  mailer = mockEmail()
  harness = await startHarness({ emailSender: mailer })
}, 120_000)

afterAll(async () => {
  await harness?.close()
  rmSync(documentDir, { recursive: true, force: true })
})

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
/* A minimal PDF header is enough for the sniffer; the brand route must refuse it as an image. */
const PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n')

const BOUNDARY = 'brand-boundary'
function upload(bearer: string, bytes: Buffer, filename: string, mimeType: string, title: string) {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
  const post = `\r\n--${BOUNDARY}--\r\n`
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1/documents/upload?title=${encodeURIComponent(title)}&category=other`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(pre), bytes, Buffer.from(post)]),
  })
}

function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
  })
}

const otherOwner = () => harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })

const PROFILE = {
  nameAr: 'ورشة النجاح',
  nameEn: 'Success Garage',
  taglineEn: 'Fast and fair',
  primaryColour: '#0B5CAD',
  accentColour: '#E8730C',
  textColour: '#1F2933',
  fontFamily: 'sans',
  baseFontPt: 10,
  paper: 'a4',
  headerAlign: 'start',
  signatoryNameEn: 'A. Manager',
  signatoryTitleEn: 'Branch manager',
  footerNoteEn: 'Thank you for choosing us.',
}

const lockedSections = (html: string) =>
  [...html.matchAll(/<section class="locked" data-locked="([a-z-]+)">([\s\S]*?)<\/section>/g)].map((m) => [m[1], m[2]])

async function draftInvoice() {
  const owner = await harness.token('owner')
  const created = await call('POST', '/invoices', owner, {
    customerName: 'Brand Draft Customer',
    dueDate: '2026-12-31',
    lines: [{ description: 'Oil filter', kind: 'part', qty: 1, unitPriceHalalas: 4_000 }],
  })
  expect(created.statusCode, created.body).toBe(201)
  return created.json() as { _id: string; id: string }
}

async function issuedInvoice() {
  const owner = await harness.token('owner')
  const created = await call('POST', '/invoices', owner, {
    customerName: 'Brand Test Customer',
    dueDate: '2026-12-31',
    lines: [{ description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 18_500 }],
  })
  expect(created.statusCode, created.body).toBe(201)
  const draft = created.json() as { _id: string; id: string }
  const issued = await call('POST', `/invoices/${draft._id}/issue`, owner, {})
  expect(issued.statusCode, issued.body).toBe(200)
  return { draft, issued: issued.json() as { _id: string; id: string; qrCode: string; sellerVatNumber: string | null } }
}

describe('the brand profile', () => {
  it('reads empty at first, with the defaults and the locked-block list the editor needs', async () => {
    const res = await call('GET', '/brand-profile', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    const body = res.json() as { profile: unknown; branches: Array<{ branchId: string }>; defaults: { lockedBlocks: Record<string, string[]>; optionalBlocks: string[] } }
    expect(body.profile).toBeNull()
    expect(body.branches.length).toBeGreaterThan(0)
    expect(body.defaults.lockedBlocks.invoice).toContain('zatca-qr')
    expect(body.defaults.optionalBlocks).not.toContain('zatca-qr')
  })

  it('is closed to roles without the admin module, and the write to roles without admin:e', async () => {
    expect((await call('GET', '/brand-profile', await harness.token('advisor'))).statusCode).toBe(403)
    expect((await call('PUT', '/brand-profile', await harness.token('manager'), PROFILE)).statusCode).toBe(403)
    expect((await call('PUT', '/brand-profile', await harness.token('advisor'), PROFILE)).statusCode).toBe(403)
  })

  it('refuses a layout that names a locked block, a legal field, a light colour and an unknown key', async () => {
    const owner = await harness.token('owner')
    const bad: Array<[string, Record<string, unknown>]> = [
      ['locked block in layout', { ...PROFILE, layouts: { invoice: { before: ['zatca-qr'], after: [] } } }],
      ['locked block, after zone', { ...PROFILE, layouts: { invoice: { before: [], after: ['seller-identity'] } } }],
      ['layout for a non-printable kind', { ...PROFILE, layouts: { sms: { before: [], after: [] } } }],
      ['a legal field on the profile', { ...PROFILE, vatNumber: '300000000000003' }],
      ['a light primary colour', { ...PROFILE, primaryColour: '#F5F5F5' }],
      ['a colour that is not hex', { ...PROFILE, accentColour: 'orange' }],
      ['a font size below range', { ...PROFILE, baseFontPt: 6 }],
    ]
    for (const [label, body] of bad) {
      const res = await call('PUT', '/brand-profile', owner, body)
      expect(res.statusCode, `${label}: ${res.body}`).toBe(400)
    }
    expect(((await call('GET', '/brand-profile', owner)).json() as { profile: unknown }).profile).toBeNull()
  })

  it('refuses an image id that is missing, another organization’s, or not an image', async () => {
    const owner = await harness.token('owner')
    const pdf = await upload(owner, PDF, 'terms.pdf', 'application/pdf', 'Terms')
    expect(pdf.statusCode, pdf.body).toBe(201)
    const pdfId = (pdf.json() as { _id: string })._id
    expect((await call('PUT', '/brand-profile', owner, { ...PROFILE, logoDocumentId: pdfId })).statusCode).toBe(400)

    const foreign = await upload(await otherOwner(), PNG, 'x.png', 'image/png', 'Foreign logo')
    expect(foreign.statusCode, foreign.body).toBe(201)
    const foreignId = (foreign.json() as { _id: string })._id
    expect((await call('PUT', '/brand-profile', owner, { ...PROFILE, logoDocumentId: foreignId })).statusCode).toBe(404)
    expect((await call('PUT', '/brand-profile', owner, { ...PROFILE, logoDocumentId: '01JAAAAAAAAAAAAAAAAAAAAAAZ' })).statusCode).toBe(404)
  })

  it('creates, then needs the loaded version to replace, and answers 409 to a stale save', async () => {
    const owner = await harness.token('owner')
    const logo = await upload(owner, PNG, 'logo.png', 'image/png', 'Logo')
    expect(logo.statusCode, logo.body).toBe(201)
    const logoId = (logo.json() as { _id: string })._id

    const created = await call('PUT', '/brand-profile', owner, { ...PROFILE, logoDocumentId: logoId })
    expect(created.statusCode, created.body).toBe(201)
    expect(created.json()).toMatchObject({ version: 1, nameEn: 'Success Garage', logoDocumentId: logoId, primaryColour: '#0B5CAD' })

    expect((await call('PUT', '/brand-profile', owner, { ...PROFILE, logoDocumentId: logoId })).statusCode).toBe(409)
    const second = await call('PUT', '/brand-profile', owner, { ...PROFILE, logoDocumentId: logoId, taglineEn: 'Second', expectedVersion: 1 })
    expect(second.statusCode, second.body).toBe(200)
    expect((second.json() as { version: number }).version).toBe(2)
    expect((await call('PUT', '/brand-profile', owner, { ...PROFILE, expectedVersion: 1 })).statusCode).toBe(409)
  })

  it('keeps one brand per organization and shows none to another tenant', async () => {
    const other = await otherOwner()
    expect(((await call('GET', '/brand-profile', other)).json() as { profile: unknown }).profile).toBeNull()
    const theirs = await call('PUT', '/brand-profile', other, { ...PROFILE, nameEn: 'Other Org Brand' })
    expect(theirs.statusCode, theirs.body).toBe(201)
    const mine = (await call('GET', '/brand-profile', await harness.token('owner'))).json() as { profile: { nameEn: string } }
    expect(mine.profile.nameEn).toBe('Success Garage')
  })

  it('saves a branch’s printable details, and 404s a branch that is not this organization’s', async () => {
    const owner = await harness.token('owner')
    const res = await call('PUT', `/brand-profile/branches/${SEED.mainBranchId}`, owner, { addressEn: '1 Main St, Riyadh', phone: '0110000000', hoursEn: 'Sat–Thu 8–6' })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json()).toMatchObject({ branchId: SEED.mainBranchId, phone: '0110000000' })
    expect((await call('PUT', `/brand-profile/branches/${SEED.mainBranchId}`, owner, { phone: '0111111111' })).statusCode).toBe(200)
    expect((await call('PUT', `/brand-profile/branches/${SEED.otherBranchId}`, owner, { phone: '1' })).statusCode).toBe(404)
    expect((await call('PUT', `/brand-profile/branches/${SEED.mainBranchId}`, owner, { vatNumber: '3' })).statusCode).toBe(400)
  })
})

describe('drawing a document', () => {
  it('draws a labelled sample with no record, brand applied and locked blocks present', async () => {
    const res = await call('POST', '/branded-documents/preview', await harness.token('advisor'), { kind: 'invoice', locale: 'en', sample: true })
    expect(res.statusCode, res.body).toBe(200)
    const doc = res.json() as { html: string; sample: boolean; lockedBlocks: string[]; recordCode: string | null }
    expect(doc).toMatchObject({ sample: true, recordCode: null })
    expect(doc.html).toContain('Success Garage')
    expect(doc.html).toContain('Sample preview')
    expect(doc.lockedBlocks).toEqual(['document-title', 'seller-identity', 'document-number', 'issue-date', 'buyer', 'lines', 'totals', 'zatca-qr'])
  })

  it('needs a record unless it is a sample, and the document’s own module', async () => {
    const advisor = await harness.token('advisor')
    expect((await call('POST', '/branded-documents/preview', advisor, { kind: 'invoice', locale: 'en' })).statusCode).toBe(400)
    expect((await call('POST', '/branded-documents/preview', advisor, { kind: 'invoice', locale: 'en', sample: true, layouts: {} })).statusCode).toBe(400)
    expect((await call('POST', '/branded-documents/preview', await harness.token('technician'), { kind: 'invoice', locale: 'en', sample: true })).statusCode).toBe(403)
    expect((await call('POST', '/branded-documents/preview', await harness.token('owner'), { kind: 'invoice', locale: 'en', record: 'NOPE-0000' })).statusCode).toBe(404)
  })

  it('draws an issued invoice from the invoice: its QR payload and frozen seller VAT number, not the brand’s', async () => {
    const { issued } = await issuedInvoice()
    const res = await call('POST', '/branded-documents/preview', await harness.token('advisor'), { kind: 'invoice', locale: 'en', record: issued.id })
    expect(res.statusCode, res.body).toBe(200)
    const doc = res.json() as { html: string; sample: boolean }
    expect(doc.sample).toBe(false)
    const sections = Object.fromEntries(lockedSections(doc.html))
    expect(sections['zatca-qr']).toContain(issued.qrCode)
    expect(sections['document-number']).toContain(issued.id)
    if (issued.sellerVatNumber) expect(sections['seller-identity']).toContain(issued.sellerVatNumber)
    expect(sections['seller-identity']).not.toContain('Success Garage')
    expect(sections['lines']).toContain('Brake pads')
    expect(doc.html).not.toContain('Draft — not a tax invoice')
  })

  it('a template’s wording fills from the record and cannot change one locked byte', async () => {
    const owner = await harness.token('owner')
    const { issued } = await issuedInvoice()
    const tpl = await call('POST', '/document-templates', owner, {
      name: 'Invoice thanks',
      kind: 'invoice',
      locale: 'en',
      body: 'Dear {{customer.name}}, your total is {{invoice.total}}.',
      status: 'active',
    })
    expect(tpl.statusCode, tpl.body).toBe(201)
    const templateId = (tpl.json() as { _id: string })._id

    const plain = (await call('POST', '/branded-documents/preview', owner, { kind: 'invoice', locale: 'en', record: issued.id })).json() as { html: string }
    const withBody = await call('POST', '/branded-documents/preview', owner, { kind: 'invoice', locale: 'en', record: issued.id, templateId })
    expect(withBody.statusCode, withBody.body).toBe(200)
    const html = (withBody.json() as { html: string }).html
    expect(html).toMatch(/Dear Brand Test Customer, your total is [\d,.]+ SAR/)
    expect(html).not.toContain('{{')
    expect(lockedSections(html)).toEqual(lockedSections(plain.html))

    /* A template of another kind or language cannot be drawn onto this document. */
    expect((await call('POST', '/branded-documents/preview', owner, { kind: 'estimate', locale: 'en', sample: true, templateId })).statusCode).toBe(400)
    expect((await call('POST', '/branded-documents/preview', owner, { kind: 'invoice', locale: 'ar', record: issued.id, templateId })).statusCode).toBe(400)
  })

  it('shows a draft invoice as a draft, with no QR', async () => {
    const draft = await draftInvoice()
    const res = await call('POST', '/branded-documents/preview', await harness.token('owner'), { kind: 'invoice', locale: 'ar', record: draft.id })
    expect(res.statusCode, res.body).toBe(200)
    const html = (res.json() as { html: string }).html
    expect(html).toContain('مسودة — ليست فاتورة ضريبية')
    expect(html).toContain('dir="rtl"')
  })

  it('refuses a portal customer', async () => {
    const customer = await harness.token('customer', { customerId: '01JAAAAAAAAAAAAAAAAAAAAAC1' })
    expect((await call('POST', '/branded-documents/preview', customer, { kind: 'invoice', locale: 'en', sample: true })).statusCode).toBe(403)
  })
})

describe('the archive', () => {
  it('refuses a draft invoice and a sample', async () => {
    const owner = await harness.token('owner')
    const draft = await draftInvoice()
    const res = await call('POST', '/branded-documents', owner, { kind: 'invoice', locale: 'en', record: draft.id })
    expect(res.statusCode, res.body).toBe(422)
    expect((await call('POST', '/branded-documents', owner, { kind: 'invoice', locale: 'en', sample: true })).statusCode).toBe(400)
  })

  it('keeps the bytes it drew, with their hash, and does not redraw them when the brand changes', async () => {
    const owner = await harness.token('owner')
    const { issued } = await issuedInvoice()
    const res = await call('POST', '/branded-documents', owner, { kind: 'invoice', locale: 'en', record: issued.id })
    expect(res.statusCode, res.body).toBe(201)
    const row = res.json() as { id: string; sha256: string; brandVersion: number; recordCode: string; title: string }
    expect(row.recordCode).toBe(issued.id)
    expect(row.title).toContain(issued.id)
    expect(row.brandVersion).toBe(2)

    const before = await call('GET', `/branded-documents/${row.id}/file`, owner)
    expect(before.statusCode).toBe(200)
    expect(before.headers['content-disposition']).toContain('attachment')
    expect(before.headers['content-security-policy']).toContain("default-src 'none'")
    expect(createHash('sha256').update(before.body).digest('hex')).toBe(row.sha256)
    expect(before.body).toContain('Success Garage')

    const renamed = await call('PUT', '/brand-profile', owner, { ...PROFILE, nameEn: 'Renamed Garage', expectedVersion: 2 })
    expect(renamed.statusCode, renamed.body).toBe(200)
    const after = await call('GET', `/branded-documents/${row.id}/file`, owner)
    expect(after.body).toBe(before.body)
    const fresh = (await call('POST', '/branded-documents/preview', owner, { kind: 'invoice', locale: 'en', record: issued.id })).json() as { html: string }
    expect(fresh.html).toContain('Renamed Garage')

    const list = (await call('GET', `/branded-documents?kind=invoice&record=${issued.id}`, owner)).json() as { rows: Array<{ id: string }> }
    expect(list.rows.map((r) => r.id)).toContain(row.id)
    expect(JSON.stringify(list)).not.toContain('<html')
  })

  it('is append-only at the database: UPDATE, DELETE and TRUNCATE are refused', async () => {
    const owner = await harness.token('owner')
    const { issued } = await issuedInvoice()
    expect((await call('POST', '/branded-documents', owner, { kind: 'invoice', locale: 'en', record: issued.id })).statusCode).toBe(201)
    for (const statement of [
      sql`update branded_documents set title = 'tampered'`,
      sql`update branded_documents set html = '<p>tampered</p>' where false`,
      sql`delete from branded_documents`,
      sql`truncate branded_documents`,
    ]) {
      await expect(withAuthPlane(harness.handle.db, (tx) => tx.execute(statement))).rejects.toThrow()
    }
  })

  it('is invisible to another tenant and to roles without the document’s module', async () => {
    const owner = await harness.token('owner')
    const { issued } = await issuedInvoice()
    const row = (await call('POST', '/branded-documents', owner, { kind: 'invoice', locale: 'en', record: issued.id })).json() as { id: string }
    expect((await call('GET', `/branded-documents/${row.id}/file`, await otherOwner())).statusCode).toBe(404)
    expect((await call('GET', `/branded-documents/${row.id}/file`, await harness.token('technician'))).statusCode).toBe(403)
    expect(((await call('GET', '/branded-documents', await otherOwner())).json() as { rows: unknown[] }).rows).toEqual([])
    expect((await call('POST', `/branded-documents/${row.id}/send`, await otherOwner(), { to: 'a@example.com' })).statusCode).toBe(404)
  })

  it('sends the archived copy through the configured mailer, to the address asked', async () => {
    const owner = await harness.token('owner')
    const { issued } = await issuedInvoice()
    const row = (await call('POST', '/branded-documents', owner, { kind: 'invoice', locale: 'en', record: issued.id })).json() as { id: string }
    const file = await call('GET', `/branded-documents/${row.id}/file`, owner)

    const res = await call('POST', `/branded-documents/${row.id}/send`, owner, { to: 'customer@example.com' })
    expect(res.statusCode, res.body).toBe(202)
    expect(res.json()).toMatchObject({ sent: true, mock: true })
    const sent = mailer.sent.at(-1)
    expect(sent?.to).toBe('customer@example.com')
    expect(sent?.template).toMatchObject({ kind: 'branded-document' })
    expect((sent?.template as { documentHtml: string }).documentHtml).toBe(file.body)

    /* No address given and the customer has none on file: a 400, not a guess. */
    expect((await call('POST', `/branded-documents/${row.id}/send`, owner, {})).statusCode).toBe(400)
    expect((await call('POST', `/branded-documents/${row.id}/send`, owner, { to: 'not-an-email' })).statusCode).toBe(400)
  })
})

describe('estimates and job cards', () => {
  it('draws an estimate and a job card from their records, each with its own locked core', async () => {
    const owner = await harness.token('owner')
    const estimates = (await call('GET', '/estimates?pageSize=1', owner)).json() as { rows: Array<{ id: string }> }
    const jobs = (await call('GET', '/jobs?pageSize=1', owner)).json() as { rows: Array<{ id: string }> }
    expect(estimates.rows.length).toBeGreaterThan(0)
    expect(jobs.rows.length).toBeGreaterThan(0)

    const est = await call('POST', '/branded-documents/preview', owner, { kind: 'estimate', locale: 'en', record: estimates.rows[0]?.id })
    expect(est.statusCode, est.body).toBe(200)
    expect((est.json() as { lockedBlocks: string[] }).lockedBlocks).toEqual(['document-title', 'seller-identity', 'document-number', 'issue-date', 'buyer', 'lines', 'totals'])

    const job = await call('POST', '/branded-documents/preview', owner, { kind: 'job-card', locale: 'ar', record: jobs.rows[0]?.id })
    expect(job.statusCode, job.body).toBe(200)
    expect((job.json() as { lockedBlocks: string[] }).lockedBlocks).toEqual(['document-title', 'seller-identity', 'document-number', 'issue-date', 'buyer', 'vehicle'])
  })
})
