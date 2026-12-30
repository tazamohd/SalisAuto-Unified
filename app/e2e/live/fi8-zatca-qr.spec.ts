/** FI8 (8.2.6) — ZATCA Phase 2 onboarding, a cleared standard invoice and its
 *  Phase-2 QR, end to end against the local Fatoora mock.
 *
 *  Deployment under test: the API started with `ZATCA_MODE=mock`,
 *  `ZATCA_API_BASE=http://127.0.0.1:7443/e-invoicing/mock` and a 32-byte
 *  base64 `ZATCA_KEY_ENCRYPTION_KEY`, beside the mock server
 *  (`npm run zatca:mock` in server/). CI's live-e2e job starts both; without
 *  them the first assertion fails saying so.
 *
 *  The spec signs in as the e2e seed's owner (not the demo owner) so the unit
 *  it onboards belongs to the e2e tenant and cannot change what the other
 *  live specs see in the demo tenant. It starts from a known state (retires
 *  any active unit a previous attempt left behind), onboards a fresh EGS
 *  unit through all four steps, issues a standard B2B invoice and clears it
 *  synchronously through the mock, decodes the stored QR TLV strictly, and
 *  finally proves the invoice screen renders the server's QR and status. The
 *  unit is revoked at the end so later specs in the lane issue exactly as
 *  they did before this test ran.
 *
 *  Why the invoice is created through the API: the app's InvoiceCreate screen
 *  has no buyer-address input, and the server refuses a standard (B2B)
 *  invoice with no buyer address before it signs anything. The standard
 *  invoice therefore comes from the real routes, and the browser half of
 *  FI8 is the invoice-detail screen showing the cleared status and the QR
 *  the server stored.
 */
import type { APIRequestContext } from '@playwright/test'
import { apiToken, expect, test, uniq } from './fixtures'
import { E2E_LOGIN, riyadhDateOffset } from './e2e-org'

const OWNER_VAT = /^3\d{13}3$/

interface ZatcaStatus {
  mode: string
  configured: boolean
  missing: string[]
  unit: { status: string } | null
}

interface OrganizationIdentity {
  name: string
  vatNumber: string | null
  crNumber: string | null
}

interface InvoiceWire {
  _id: string
  id: string
  status: string
  zatcaStatus: string | null
  zatcaProfile: string | null
  qrCode: string
  icv: number
  totalHalalas: number
  taxHalalas: number
}

/** Tag → value bytes, refusing a truncated or repeated entry. Same strictness
 *  as the server's decoder: a Phase-2 QR is a flat sequence of (tag, length,
 *  value) entries. */
function decodeQr(base64: string): Map<number, Buffer> {
  const buf = Buffer.from(base64, 'base64')
  const out = new Map<number, Buffer>()
  let i = 0
  while (i < buf.length) {
    const tag = buf[i] as number
    const len = buf[i + 1]
    if (len === undefined || i + 2 + len > buf.length) throw new Error('QR: truncated TLV entry')
    if (out.has(tag)) throw new Error(`QR: tag ${tag} repeated`)
    out.set(tag, buf.subarray(i + 2, i + 2 + len))
    i += 2 + len
  }
  return out
}

async function readStatus(request: APIRequestContext, auth: Record<string, string>): Promise<ZatcaStatus> {
  const res = await request.get('/api/v1/zatca/status', { headers: auth })
  expect(
    res.status(),
    `GET /zatca/status: ${await res.text()}. The live API must be started with ZATCA_MODE=mock, ` +
      `ZATCA_API_BASE pointing at the mock and ZATCA_KEY_ENCRYPTION_KEY set.`,
  ).toBe(200)
  return (await res.json()) as ZatcaStatus
}

test.describe('FI8 — ZATCA Phase 2 mock, cleared invoice QR', () => {
  test('onboard, clear a standard invoice, and show its QR on the invoice screen', async ({ page, request, signIn }, testInfo) => {
    test.setTimeout(120_000)
    const stamp = uniq(testInfo)
    const token = await apiToken(request, E2E_LOGIN.owner)
    const auth = { authorization: `Bearer ${token}` }
    const jsonHeaders = { ...auth, 'content-type': 'application/json' }

    /* ── Deployment and starting point. */
    const before = await readStatus(request, auth)
    expect(before).toMatchObject({ mode: 'mock', configured: true, missing: [] })
    if (before.unit?.status === 'active') {
      const revoke = await request.post('/api/v1/zatca/onboarding/revoke', {
        headers: jsonHeaders,
        data: { reason: 'FI8 live e2e: retire a unit left by a previous attempt' },
      })
      expect(revoke.status(), `revoke leftover unit: ${await revoke.text()}`).toBe(200)
    }

    const orgRes = await request.get('/api/v1/organization', { headers: auth })
    expect(orgRes.status(), `GET /organization: ${await orgRes.text()}`).toBe(200)
    const org = (await orgRes.json()) as OrganizationIdentity
    const vatNumber = org.vatNumber ?? ''
    expect(vatNumber, 'the e2e organization has a registered VAT number').toMatch(OWNER_VAT)

    /* The seed records the e2e organization's VAT number but not its CR
     * number, and onboarding reads both from the organization row (Settings →
     * Organization) instead of trusting the request body. Record a valid CR
     * through the real profile route when none is recorded yet, and put the
     * original value back at the end of the test. */
    const crNumber = org.crNumber !== null && /^\d{10}$/.test(org.crNumber) ? org.crNumber : '1010010000'
    const recordedCr = org.crNumber === crNumber
    if (!recordedCr) {
      const patch = await request.patch('/api/v1/organization', {
        headers: jsonHeaders,
        data: { crNumber },
      })
      expect(patch.status(), `PATCH /organization crNumber: ${await patch.text()}`).toBe(200)
      expect(((await patch.json()) as { crNumber: string | null }).crNumber).toBe(crNumber)
    }

    /* ── 1. key and CSR. */
    const csr = await request.post('/api/v1/zatca/onboarding/csr', {
      headers: jsonHeaders,
      data: {
        commonName: 'SalisAuto-EGS-Live-E2E',
        organizationalUnit: 'Riyadh Main',
        egsSerialNumber: `1-SalisAuto|2-LiveE2E|3-${stamp}`,
        location: 'Riyadh',
        industry: 'Automotive',
        seller: {
          name: org.name,
          vatNumber,
          crNumber,
          address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
        },
      },
    })
    expect(csr.status(), `onboarding CSR: ${await csr.text()}`).toBe(201)
    expect(((await csr.json()) as { unit: { status: string } }).unit.status).toBe('csr_generated')

    /* ── 2–4. compliance CSID, compliance checks, production CSID. */
    const compliance = await request.post('/api/v1/zatca/onboarding/compliance-csid', {
      headers: jsonHeaders,
      data: { otp: '123345' },
    })
    expect(compliance.status(), `compliance CSID: ${await compliance.text()}`).toBe(200)
    expect(((await compliance.json()) as { unit: { status: string } }).unit.status).toBe('compliance_issued')

    const checks = await request.post('/api/v1/zatca/onboarding/compliance-checks', {
      headers: jsonHeaders,
      data: {},
    })
    expect(checks.status(), `compliance checks: ${await checks.text()}`).toBe(200)
    expect(((await checks.json()) as { passed: boolean }).passed).toBe(true)

    const production = await request.post('/api/v1/zatca/onboarding/production-csid', {
      headers: jsonHeaders,
      data: {},
    })
    expect(production.status(), `production CSID: ${await production.text()}`).toBe(200)
    expect(((await production.json()) as { unit: { status: string } }).unit.status).toBe('active')
    expect((await readStatus(request, auth)).unit?.status).toBe('active')

    /* ── A standard B2B invoice: SAR 670.00 net + 15% VAT = SAR 770.50. */
    const draft = await request.post('/api/v1/invoices', {
      headers: { ...jsonHeaders, 'idempotency-key': `fi8-draft-${stamp}` },
      data: {
        customerName: `FI8 Fleet ${stamp}`,
        dueDate: riyadhDateOffset(30),
        buyerVatNumber: '311111111100003',
        buyerAddress: { street: 'Olaya Street', buildingNumber: '7788', district: 'Al Olaya', city: 'Riyadh', postalCode: '12611' },
        lines: [
          { description: 'Brake pads', kind: 'part', qty: 2, unitPriceHalalas: 18_500 },
          { description: 'Labour', kind: 'labour', qty: 1.5, unitPriceHalalas: 20_000 },
        ],
      },
    })
    expect(draft.status(), `create draft invoice: ${await draft.text()}`).toBe(201)
    const draftWire = (await draft.json()) as { _id: string }

    const issue = await request.post(`/api/v1/invoices/${draftWire._id}/issue`, { headers: jsonHeaders, data: {} })
    expect(issue.status(), `issue invoice: ${await issue.text()}`).toBe(200)
    const issued = (await issue.json()) as InvoiceWire
    expect(issued).toMatchObject({ status: 'unpaid', zatcaStatus: 'cleared', zatcaProfile: 'standard' })
    expect(issued.totalHalalas).toBe(77_050)
    expect(issued.taxHalalas).toBe(10_050)
    expect(issued.icv).toBeGreaterThan(0)
    expect(issued.qrCode).toBeTruthy()
    const code = issued.id
    expect(code).toMatch(/^INV-/)

    /* ── Strict TLV decode: a standard Phase-2 document carries tags 1–8. */
    const tags = decodeQr(issued.qrCode)
    expect([...tags.keys()]).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    const value = (tag: number) => tags.get(tag)?.toString('utf8') ?? ''
    expect(value(1), 'tag 1 preserves the seller name').toBe(org.name)
    expect(value(2), 'tag 2 preserves the seller VAT number').toBe(vatNumber)
    expect(value(3), 'tag 3 preserves the invoice timestamp').toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)
    expect(value(4), 'tag 4 preserves the total with VAT').toBe((issued.totalHalalas / 100).toFixed(2))
    expect(value(5), 'tag 5 preserves the VAT total').toBe((issued.taxHalalas / 100).toFixed(2))
    expect(Buffer.from(value(6), 'base64'), 'tag 6 preserves the SHA-256 invoice hash').toHaveLength(32)
    expect(tags.get(7)?.length ?? 0, 'tag 7 carries the ECDSA signature').toBeGreaterThan(0)
    expect(tags.get(8)?.length ?? 0, 'tag 8 carries the public key').toBeGreaterThan(0)

    /* ── The invoice screen shows the server's status, QR image and payload. */
    await signIn(page, E2E_LOGIN.owner)
    await page.goto(`/invoice-detail?id=${encodeURIComponent(code)}`)
    await expect(page.getByRole('heading', { name: new RegExp(code) })).toBeVisible()
    // The QR and its status live on the ZATCA tab, not the default line-items tab.
    await page.getByRole('tab', { name: 'ZATCA' }).click()
    await expect(page.getByText('ZATCA: cleared', { exact: true }).first()).toBeVisible()
    const qrImage = page.getByAltText('ZATCA E-Invoice QR Code')
    await expect(qrImage).toBeVisible()
    await expect(qrImage).toHaveAttribute('src', /^data:image\/png;base64,/)
    await expect(page.getByTitle(issued.qrCode)).toBeVisible()

    /* ── Leave the tenant un-onboarded for the specs that follow. */
    const cleanup = await request.post('/api/v1/zatca/onboarding/revoke', {
      headers: jsonHeaders,
      data: { reason: 'FI8 live e2e: leave the tenant un-onboarded for the rest of the lane' },
    })
    expect(cleanup.status(), `revoke after FI8: ${await cleanup.text()}`).toBe(200)
    expect((await readStatus(request, auth)).unit).toBeNull()
    if (!recordedCr) {
      const restore = await request.patch('/api/v1/organization', {
        headers: jsonHeaders,
        data: { crNumber: org.crNumber },
      })
      expect(restore.status(), `restore organization crNumber: ${await restore.text()}`).toBe(200)
    }
  })
})
