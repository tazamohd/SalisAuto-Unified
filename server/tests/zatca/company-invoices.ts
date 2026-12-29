/** An organization onboarded against the local Fatoora mock, for suites about
 *  invoices rather than about onboarding (`zatca-e2e.test.ts` covers that). */
import { randomBytes } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { expect } from 'vitest'
import type { RoleId } from '@salis/contract'
import { withAuthPlane } from '../../src/auth/context'
import { loadIntegrationConfig } from '../../src/integrations/config'
import { MockFatoora } from '../../src/zatca/mock/fatoora'
import { SEED, startHarness, type Harness } from '../harness'

export type Send = (
  method: 'GET' | 'POST' | 'PATCH',
  url: string,
  role: RoleId,
  body?: object,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
) => Promise<{ status: number; raw: string; body: any }>

export function senderFor(harness: () => Harness): Send {
  return async (method, url, role, body) => {
    const res = await harness().app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${await harness().token(role)}`,
        'idempotency-key': ulid(),
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { payload: body } : {}),
    })
    return { status: res.statusCode, raw: res.body, body: res.body ? res.json() : null }
  }
}

/** A calendar day `days` from now, for a due date that never goes by. */
export const dayFromNow = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

export async function rowsOf<T>(harness: Harness, statement: ReturnType<typeof sql>): Promise<T[]> {
  return withAuthPlane(harness.handle.db, async (tx) => (await tx.execute(statement)) as unknown as T[])
}

let seq = 0

/** A card at delivery, inserted directly: reaching it is not under test. */
export async function deliveredJob(harness: Harness): Promise<string> {
  const id = ulid()
  await rowsOf(harness, sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage)
    values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${`JZ${String(++seq).padStart(6, '0')}`}, 'ZATCA Fixture', 'Toyota Hilux', 'general', 'in_progress', 'delivery')
  `)
  return id
}

/** A customer, with registration details recorded on its partner. */
export async function customerWith(send: Send, partner: object): Promise<string> {
  seq += 1
  const created = await send('POST', '/customers', 'owner', { name: `Buyer ${seq}`, phone: `+966 50 744 ${String(seq).padStart(4, '0')}` })
  expect(created.status, created.raw).toBe(201)
  const patched = await send('PATCH', `/partners/${created.body.partnerId}`, 'owner', partner)
  expect(patched.status, patched.raw).toBe(200)
  return created.body._id as string
}

/** An approved estimate of 200.00 SAR before VAT. */
export async function approvedEstimate(send: Send, input: { customerId?: string; jobCardId?: string }): Promise<string> {
  const created = await send('POST', '/estimates', 'advisor', {
    ...input,
    customerName: 'Estimate Customer',
    vehicleLabel: 'Toyota Hilux 2023',
    lines: [{ description: 'Oil service', kind: 'labour', qty: 1, unitPriceHalalas: 20_000 }],
  })
  expect(created.status, created.raw).toBe(201)
  const id = created.body._id as string
  expect((await send('PATCH', `/estimates/${id}`, 'advisor', { status: 'sent' })).status).toBe(200)
  const approved = await send('POST', `/estimates/${id}/approve`, 'owner', {})
  expect(approved.status, approved.raw).toBe(200)
  return id
}

/** Starts the mock and an API in `ZATCA_MODE=mock`, and onboards the org. */
export async function startOnboarded(): Promise<{ harness: Harness; mock: MockFatoora; send: Send }> {
  const mock = new MockFatoora()
  const base = await mock.start()
  const harness = await startHarness({
    integrationConfig: loadIntegrationConfig({
      ...process.env,
      ZATCA_MODE: 'mock',
      ZATCA_API_BASE: base,
      ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      ZATCA_HTTP_TIMEOUT_MS: '5000',
    }),
  })
  await rowsOf(harness, sql`update organizations set cr_number = '1010010000' where id = ${SEED.orgId}`)
  const send = senderFor(() => harness)
  const steps: [string, object][] = [
    ['csr', {
      commonName: 'SalisAuto-EGS-1',
      organizationalUnit: 'Riyadh Main',
      egsSerialNumber: '1-SalisAuto|2-Server|3-part8',
      location: 'Riyadh',
      industry: 'Automotive',
      seller: {
        name: 'Salis Auto Workshop',
        vatNumber: '300123456700003',
        crNumber: '1010010000',
        address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
      },
    }],
    ['compliance-csid', { otp: '123345' }],
    ['compliance-checks', {}],
    ['production-csid', {}],
  ]
  for (const [step, body] of steps) {
    const res = await send('POST', `/zatca/onboarding/${step}`, 'owner', body)
    expect(res.status, `${step}: ${res.raw}`).toBeLessThan(300)
  }
  return { harness, mock, send }
}
