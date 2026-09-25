/** The ZATCA Phase-1 QR an issued invoice carries: five TLV fields, base64.
 *
 *  `api.test.ts` already checks tags 1, 2 and 4 with a lenient decoder that
 *  reads whatever length byte it finds. This file decodes strictly and checks
 *  all five tags, their order, and that every length byte equals the UTF-8
 *  byte length of its value — because a verification app trusts this payload
 *  over the printed page, and a TLV that is off by one byte is unreadable,
 *  not approximately right.
 *
 *  Two defects in the encoder, once recorded here as skipped S2-T5 cases, are
 *  fixed and their cases now run: a length byte that wrapped (`len & 0xFF`)
 *  for a seller name over 255 UTF-8 bytes — now refused with 422 before the
 *  invoice is issued — and a tag-3 timestamp read from the wall clock instead
 *  of the invoice's issuedAt.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { organizations } from '../src/db/schema'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

interface TlvField {
  tag: number
  len: number
  value: string
}

/** Strict: every field must have both header bytes and exactly `len` value
 *  bytes, and the last field must end exactly at the end of the buffer.
 *  Anything else throws. A lenient reader (the one in api.test.ts) walks past
 *  a truncated length byte and reports garbage as a value; this one refuses,
 *  which is what makes a corrupted length detectable at all. */
function decodeTlvStrict(base64: string): TlvField[] {
  const buf = Buffer.from(base64, 'base64')
  const fields: TlvField[] = []
  let i = 0
  while (i < buf.length) {
    if (i + 2 > buf.length) throw new Error(`TLV header truncated at byte ${i}`)
    const tag = buf[i]!
    const len = buf[i + 1]!
    if (i + 2 + len > buf.length) throw new Error(`TLV tag ${tag} declares ${len} bytes; only ${buf.length - i - 2} remain`)
    fields.push({ tag, len, value: buf.subarray(i + 2, i + 2 + len).toString('utf8') })
    i += 2 + len
  }
  if (i !== buf.length) throw new Error(`TLV ended at ${i}, buffer is ${buf.length}`)
  return fields
}

const valueOf = (fields: TlvField[], tag: number) => fields.find((f) => f.tag === tag)?.value

interface IssuedInvoice {
  _id: string
  qrCode: string
  sellerVatNumber: string | null
  issuedAt: string
  totalHalalas: number
  taxHalalas: number
}

async function createInvoice(token: string, unitPriceHalalas = 100_000) {
  const response = await harness.app.inject({
    method: 'POST',
    url: '/api/v1/invoices',
    ...json(token, {
      customerName: 'Ahmed Al-Rashid',
      dueDate: '2026-09-01',
      lines: [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas }],
    }),
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as { _id: string; totalHalalas: number }
}

function issue(token: string, id: string) {
  return harness.app.inject({ method: 'POST', url: `/api/v1/invoices/${id}/issue`, ...json(token, {}) })
}

/** Issues one invoice from the seeded organization under a different
 *  seller name, then puts the name back.
 *
 *  The home org rather than the neighbour: issuing posts a journal entry, and
 *  the neighbour org is seeded with neither a VAT number nor a chart of
 *  accounts, so it is refused before any QR is written (422 "The chart of
 *  accounts has no account 1100 …"). Restored in `finally` so the seeded-name
 *  assertion in the first case does not depend on test order. Written through
 *  the auth plane, the way customer-registration.test.ts writes organization
 *  rows. */
async function issueAsSeller(name: string) {
  const setName = (value: string) =>
    withAuthPlane(harness.handle.db, (tx) =>
      tx.update(organizations).set({ name: value }).where(eq(organizations.id, SEED.orgId)),
    )
  const [original] = await withAuthPlane(harness.handle.db, (tx) =>
    tx.select({ name: organizations.name }).from(organizations).where(eq(organizations.id, SEED.orgId)),
  )
  await setName(name)
  try {
    const token = await harness.token('accountant')
    const invoice = await createInvoice(token)
    /* The id travels with the response: a refused issue (422) does not
     * return the invoice, and the refusal cases read it back. */
    return { response: await issue(token, invoice._id), invoiceId: invoice._id }
  } finally {
    await setName(original!.name)
  }
}

describe('ZATCA Phase-1 QR on issued invoices (5-tag TLV)', () => {
  it('encodes seller, VAT number, timestamp, total and VAT in tag order with exact lengths', async () => {
    const token = await harness.token('accountant')
    const invoice = await createInvoice(token)
    const response = await issue(token, invoice._id)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as IssuedInvoice
    expect(body.totalHalalas).toBe(115_000)
    expect(body.taxHalalas).toBe(15_000)

    const fields = decodeTlvStrict(body.qrCode)
    expect(fields.map((f) => f.tag)).toEqual([1, 2, 3, 4, 5])
    for (const f of fields) expect(f.len, `tag ${f.tag}`).toBe(Buffer.byteLength(f.value, 'utf8'))

    /* Seeded org: SEED.orgId → 'SALIS AUTO Riyadh', vatNumber '300123456700003'. */
    expect(valueOf(fields, 1)).toBe('SALIS AUTO Riyadh')
    expect(valueOf(fields, 2)).toBe('300123456700003')
    expect(valueOf(fields, 2)).toBe(body.sellerVatNumber)

    /* Tag 3 is the row's issuedAt — one instant, read once at the tax point,
     * not two clock reads that land close together. */
    const stamp = valueOf(fields, 3)!
    expect(stamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/)
    expect(stamp).toBe(body.issuedAt)

    expect(valueOf(fields, 4)).toBe((body.totalHalalas / 100).toFixed(2))
    expect(valueOf(fields, 4)).toBe('1150.00')
    expect(valueOf(fields, 5)).toBe((body.taxHalalas / 100).toFixed(2))
    expect(valueOf(fields, 5)).toBe('150.00')
  })

  it('persists the QR on the row, and a second issue neither succeeds nor re-encodes it', async () => {
    const token = await harness.token('accountant')
    const invoice = await createInvoice(token)
    const first = await issue(token, invoice._id)
    expect(first.statusCode, first.body).toBe(200)
    const qr = (first.json() as IssuedInvoice).qrCode

    const read = () =>
      harness.app.inject({ method: 'GET', url: `/api/v1/invoices/${invoice._id}`, ...json(token) })
    const stored = await read()
    expect(stored.statusCode, stored.body).toBe(200)
    expect(stored.json().qrCode).toBe(qr)

    const again = await issue(token, invoice._id)
    expect(again.statusCode, again.body).toBe(409)
    expect((await read()).json().qrCode).toBe(qr)
  })

  it('round-trips an Arabic seller name under 255 UTF-8 bytes', async () => {
    const name = 'ورشة الجار'
    const { response } = await issueAsSeller(name)
    expect(response.statusCode, response.body).toBe(200)

    const fields = decodeTlvStrict((response.json() as IssuedInvoice).qrCode)
    expect(fields.map((f) => f.tag)).toEqual([1, 2, 3, 4, 5])
    expect(valueOf(fields, 1)).toBe(name)
    expect(fields[0]!.len).toBe(Buffer.byteLength(name, 'utf8'))
    expect(valueOf(fields, 2)).toBe('300123456700003')
  })

  // S2-T5: the TLV length is one byte, and it used to be written as
  // Buffer.from([tag, len]) with no bound, which stores len & 0xFF: a
  // 130-character Arabic name is 260 UTF-8 bytes (organizations.name is
  // varchar(200) *characters*, so the database accepts it) and encoded a length
  // byte of 4 followed by 260 bytes, which every reader misparses. Decision:
  // refuse. Phase-1 TLV has no long-form length (a 0x81/0x82 prefix would be
  // misread by verifier apps the same way), and truncating would silently
  // change the seller's legal name on a tax document. So issuing is a 422 and
  // the invoice stays a draft with no QR and no tax point.
  it('S2-T5: a seller name over 255 UTF-8 bytes is refused, and the invoice stays a draft', async () => {
    const name = 'م'.repeat(130)
    const { response, invoiceId } = await issueAsSeller(name)
    expect(response.statusCode, response.body).toBe(422)
    expect(response.json().error.code).toBe('rule_violated')
    expect(response.json().error.message).toMatch(/255/)

    const token = await harness.token('accountant')
    const read = await harness.app.inject({ method: 'GET', url: `/api/v1/invoices/${invoiceId}`, ...json(token) })
    expect(read.statusCode, read.body).toBe(200)
    const row = read.json() as { status: string; qrCode: string | null; issuedAt: string | null }
    expect(row.status).toBe('draft')
    expect(row.qrCode ?? null).toBeNull()
    expect(row.issuedAt ?? null).toBeNull()
  })

  it('accepts a seller name of exactly 255 UTF-8 bytes and refuses 256', async () => {
    /* 127 two-byte letters and one ASCII byte: 255 bytes in 128 characters. */
    const fits = 'م'.repeat(127) + 'a'
    expect(Buffer.byteLength(fits, 'utf8')).toBe(255)
    const ok = await issueAsSeller(fits)
    expect(ok.response.statusCode, ok.response.body).toBe(200)
    const fields = decodeTlvStrict((ok.response.json() as IssuedInvoice).qrCode)
    expect(fields.map((f) => f.tag)).toEqual([1, 2, 3, 4, 5])
    expect(valueOf(fields, 1)).toBe(fits)
    expect(fields[0]!.len).toBe(255)

    const over = 'م'.repeat(128)
    expect(Buffer.byteLength(over, 'utf8')).toBe(256)
    const refused = await issueAsSeller(over)
    expect(refused.response.statusCode, refused.response.body).toBe(422)

    /* The refusal rolled the whole issue back — including the ledger: no
     * journal entry was posted for the invoice. Read on the auth plane, the
     * same way ledger-posting.test.ts reads, so RLS context cannot make an
     * entry that exists look absent. */
    const entries = await withAuthPlane(harness.handle.db, async (tx) =>
      (await tx.execute(
        sql`select id from journal_entries where source = 'invoice' and source_id = ${refused.invoiceId}`,
      )) as unknown as { id: string }[],
    )
    expect(entries).toHaveLength(0)
  })

  // S2-T5: tag 3 used to be written from new Date() inside zatcaQr, while the
  // row's issued_at was SQL now() (transaction start) — two clock reads, so the
  // QR's timestamp was not the invoice's issue time. Both now come from one
  // Date taken at the tax point.
  it('S2-T5: tag 3 is the invoice issuedAt, not the wall clock at encode time', async () => {
    const token = await harness.token('accountant')
    const invoice = await createInvoice(token)
    const response = await issue(token, invoice._id)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as IssuedInvoice
    expect(valueOf(decodeTlvStrict(body.qrCode), 3)).toBe(body.issuedAt)
  })
})
