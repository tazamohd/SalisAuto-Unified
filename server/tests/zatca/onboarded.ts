/** What the queue suites share: an organization onboarded against the local
 *  Fatoora mock, and invoices issued under it, all over HTTP as an owner
 *  would. Nothing here reaches a real ZATCA address. */
import { randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { expect } from 'vitest'
import { withAuthPlane } from '../../src/auth/context'
import { loadIntegrationConfig, type IntegrationConfig } from '../../src/integrations/config'
import { SEED, type Harness } from '../harness'

export function mockConfig(base: string, kek = randomBytes(32).toString('base64')): IntegrationConfig {
  return loadIntegrationConfig({
    ...process.env,
    ZATCA_MODE: 'mock',
    ZATCA_API_BASE: base,
    ZATCA_KEY_ENCRYPTION_KEY: kek,
    ZATCA_HTTP_TIMEOUT_MS: '5000',
  })
}

export const ORG_A = { orgId: SEED.orgId as string, branchId: SEED.mainBranchId as string }
export const ORG_B = { orgId: SEED.otherOrgId as string, branchId: SEED.otherBranchId as string }
type Org = typeof ORG_A

export async function rows<T>(harness: Harness, statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

export async function post(harness: Harness, org: Org, url: string, body: unknown) {
  return harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${await harness.token('owner', org)}`,
      'content-type': 'application/json',
      'idempotency-key': `k-${crypto.randomUUID()}`,
    },
    payload: body as Record<string, unknown>,
  })
}

/** Walks the four onboarding steps; the unit is active afterwards. */
export async function onboard(harness: Harness, org: Org): Promise<void> {
  await rows(harness, sql`update organizations set vat_number = '300123456700003', cr_number = '1010010000' where id = ${org.orgId}`)
  const steps: [string, unknown, number][] = [
    [
      'csr',
      {
        commonName: 'EGS-1',
        organizationalUnit: 'Main',
        egsSerialNumber: '1-SalisAuto|2-Server|3-queue01',
        location: 'Riyadh',
        seller: {
          address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
        },
      },
      201,
    ],
    /* Any six digits: the mock's own code, not one from ZATCA. */
    ['compliance-csid', { otp: '123345' }, 200],
    ['compliance-checks', {}, 200],
    ['production-csid', {}, 200],
  ]
  for (const [step, body, expected] of steps) {
    const res = await post(harness, org, `/zatca/onboarding/${step}`, body)
    expect(res.statusCode, `${step}: ${res.body}`).toBe(expected)
  }
}

export interface Issued {
  id: string
  code: string
}

/** Drafts and issues one invoice to an individual (simplified, reported). */
export async function issueInvoice(harness: Harness, org: Org, customerName = 'Walk-in Customer'): Promise<Issued> {
  const draft = await post(harness, org, '/invoices', {
    customerName,
    dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
    lines: [{ description: 'Labour', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
  })
  expect(draft.statusCode, draft.body).toBe(201)
  const { _id } = draft.json() as { _id: string }
  const issued = await post(harness, org, `/invoices/${_id}/issue`, {})
  expect(issued.statusCode, issued.body).toBe(200)
  const [row] = await rows<{ code: string }>(harness, sql`select code from invoices where id = ${_id}`)
  return { id: _id, code: row!.code }
}

export interface QueueRow {
  status: string
  attempts: number
  zatca_status: string
  zatca_uuid: string
}

export async function queueRow(harness: Harness, invoiceId: string): Promise<QueueRow> {
  const [row] = await rows<QueueRow>(
    harness,
    sql`select s.status, s.attempts, i.zatca_status, i.zatca_uuid
          from zatca_submissions s join invoices i on i.id = s.document_id
         where s.document_id = ${invoiceId}`,
  )
  return row!
}
