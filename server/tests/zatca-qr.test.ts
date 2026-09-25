/** The ZATCA Phase-1 QR an issued invoice carries: five TLV fields, base64.
 *
 *  `api.test.ts` already checks tags 1, 2 and 4 with a lenient decoder that
 *  reads whatever length byte it finds. This file decodes strictly and checks
 *  all five tags, their order, and that every length byte equals the UTF-8
 *  byte length of its value — because a verification app trusts this payload
 *  over the printed page, and a TLV that is off by one byte is unreadable,
 *  not approximately right.
 *
 *  Two known defects in the encoder are recorded here as skipped cases marked
 *  S2-T5 rather than fixed: the route is sprint S2's to change. They document
 *  the gap without failing CI, and S2 un-skips them.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq } from 'drizzle-orm'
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
    return await issue(token, invoice._id)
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

    /* Current behaviour: the encoder reads the wall clock, the row reads SQL
     * now(). Same request, so close — not equal. Equality is the S2-T5 case
     * below. */
    const stamp = valueOf(fields, 3)!
    expect(stamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/)
    expect(Math.abs(Date.parse(stamp) - Date.parse(body.issuedAt))).toBeLessThan(10_000)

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
    const response = await issueAsSeller(name)
    expect(response.statusCode, response.body).toBe(200)

    const fields = decodeTlvStrict((response.json() as IssuedInvoice).qrCode)
    expect(fields.map((f) => f.tag)).toEqual([1, 2, 3, 4, 5])
    expect(valueOf(fields, 1)).toBe(name)
    expect(fields[0]!.len).toBe(Buffer.byteLength(name, 'utf8'))
    expect(valueOf(fields, 2)).toBe('300123456700003')
  })

  // S2-T5: the TLV length is one byte, written as Buffer.from([tag, len]), so
  // it stores len & 0xFF. A 130-character Arabic name is 260 UTF-8 bytes
  // (organizations.name is varchar(200) characters, so the database accepts
  // it) and encodes a length byte of 4 followed by 260 bytes: every reader
  // then misparses the rest of the payload. S2 may either encode it correctly
  // or refuse to issue with 422; both are accepted here.
  it.skip('S2-T5: a seller name over 255 UTF-8 bytes is encoded without corruption', async () => {
    const name = 'م'.repeat(130)
    const response = await issueAsSeller(name)
    if (response.statusCode === 422) return
    expect(response.statusCode, response.body).toBe(200)
    const fields = decodeTlvStrict((response.json() as IssuedInvoice).qrCode)
    expect(valueOf(fields, 1)).toBe(name)
  })

  // S2-T5: tag 3 is written from new Date() inside zatcaQr, while the row's
  // issued_at is SQL now() (transaction start). They are two clock reads, so
  // the QR's timestamp is not the invoice's issue time; ZATCA expects it to be.
  it.skip('S2-T5: tag 3 is the invoice issuedAt, not the wall clock at encode time', async () => {
    const token = await harness.token('accountant')
    const invoice = await createInvoice(token)
    const response = await issue(token, invoice._id)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as IssuedInvoice
    expect(valueOf(decodeTlvStrict(body.qrCode), 3)).toBe(body.issuedAt)
  })
})
