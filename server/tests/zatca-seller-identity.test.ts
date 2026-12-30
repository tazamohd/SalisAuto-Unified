/** ZATCA onboarding takes the seller's VAT and CR numbers from the
 *  organization's own record (Settings → Organization), never from a typed
 *  body, and will not certify a published sample or demo VAT number against
 *  a real Fatoora environment.
 *
 *  The simulation harness points ZATCA_API_BASE at a closed local port: every
 *  assertion here is decided before any network call, so a test that reached
 *  the network would fail loudly rather than talk to the authority. */
import { randomBytes } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { withAuthPlane } from '../src/auth/context'
import { organizations } from '../src/db/schema'
import { loadIntegrationConfig } from '../src/integrations/config'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { SEED, startHarness, type Harness } from './harness'

const REAL_FORMAT_VAT = '310122393500003'
const REAL_FORMAT_CR = '1010203040'

const BODY = {
  commonName: 'SalisAuto-EGS-1',
  organizationalUnit: 'Riyadh Main',
  egsSerialNumber: '1-SalisAuto|2-Server|3-seller01',
  location: 'Riyadh',
  seller: {
    address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
  },
}

function caller(harness: () => Harness) {
  return (method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) =>
    harness().app.inject({
      method,
      url: `/api/v1${url}`,
      headers: {
        authorization: `Bearer ${bearer}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { payload: body as Record<string, unknown> }),
    })
}

async function setOrg(harness: Harness, values: { vatNumber: string | null; crNumber: string | null }) {
  await withAuthPlane(harness.handle.db, (tx) => tx.update(organizations).set(values).where(eq(organizations.id, SEED.orgId)))
}

async function liveUnits(harness: Harness): Promise<{ vat_number: string; cr_number: string; seller_name: string }[]> {
  return withAuthPlane(
    harness.handle.db,
    async (tx) =>
      (await tx.execute(
        sql`select vat_number, cr_number, seller_name from zatca_egs_units where org_id = ${SEED.orgId} and status <> 'revoked'`,
      )) as unknown as { vat_number: string; cr_number: string; seller_name: string }[],
  )
}

describe('against the simulation environment', () => {
  let harness: Harness
  const call = caller(() => harness)

  beforeAll(async () => {
    harness = await startHarness({
      integrationConfig: loadIntegrationConfig({
        ...process.env,
        ZATCA_MODE: 'simulation',
        ZATCA_API_BASE: 'http://127.0.0.1:9',
        ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      }),
    })
  }, 120_000)

  afterAll(async () => {
    await harness?.close()
  })

  it('reports the seeded demo VAT number as a stand-in, and the missing CR, on the status', async () => {
    const res = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().seller).toMatchObject({ vatNumber: '300123456700003', crNumber: null, problems: ['vat_test_number', 'cr_missing'] })
  })

  it('refuses to certify the demo VAT number', async () => {
    await setOrg(harness, { vatNumber: '300123456700003', crNumber: REAL_FORMAT_CR })
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toMatch(/sample or demo number/)
    expect(await liveUnits(harness)).toHaveLength(0)
  })

  it('names the sample VAT and the placeholder CR as stand-ins, and refuses to certify either', async () => {
    await setOrg(harness, { vatNumber: '300000000000003', crNumber: '0000000000' })
    const status = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(status.json().seller.problems).toEqual(['vat_test_number', 'cr_test_number'])
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toMatch(/sample or demo number/)
    expect(res.body).toMatch(/commercial registration number is a placeholder/)
    expect(await liveUnits(harness)).toHaveLength(0)
  })

  it('refuses the placeholder CR on its own, against the CR field', async () => {
    await setOrg(harness, { vatNumber: REAL_FORMAT_VAT, crNumber: '0000000000' })
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toMatch(/seller\.crNumber/)
    expect(await liveUnits(harness)).toHaveLength(0)
  })

  it('refuses while no VAT or CR number is recorded, naming both', async () => {
    await setOrg(harness, { vatNumber: null, crNumber: null })
    const status = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(status.json().seller.problems).toEqual(['vat_missing', 'cr_missing'])
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toMatch(/VAT registration number/)
    expect(res.body).toMatch(/commercial registration/)
  })

  it('refuses a body that names a different CR number', async () => {
    await setOrg(harness, { vatNumber: REAL_FORMAT_VAT, crNumber: REAL_FORMAT_CR })
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), {
      ...BODY,
      seller: { ...BODY.seller, crNumber: '1010999999' },
    })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.json().error?.field ?? res.body).toMatch(/crNumber/)
  })

  it('puts the recorded VAT and CR numbers on the unit when the body names none', async () => {
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json().unit.seller).toMatchObject({ vatNumber: REAL_FORMAT_VAT, crNumber: REAL_FORMAT_CR, name: 'SALIS AUTO Riyadh' })
    const [unit] = await liveUnits(harness)
    expect(unit).toMatchObject({ vat_number: REAL_FORMAT_VAT, cr_number: REAL_FORMAT_CR })
  })

  it('takes a registered legal name in place of the display name', async () => {
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), {
      ...BODY,
      seller: { ...BODY.seller, name: 'Salis Auto Workshop LLC' },
    })
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json().unit.seller.name).toBe('Salis Auto Workshop LLC')
  })
})

describe('against the local mock', () => {
  let harness: Harness
  const mock = new MockFatoora()
  const call = caller(() => harness)

  beforeAll(async () => {
    const base = await mock.start()
    harness = await startHarness({
      integrationConfig: loadIntegrationConfig({
        ...process.env,
        ZATCA_MODE: 'mock',
        ZATCA_API_BASE: base,
        ZATCA_KEY_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      }),
    })
  }, 120_000)

  afterAll(async () => {
    await harness?.close()
    await mock.stop()
  })

  it('accepts the demo VAT number, whose certificate certifies nothing', async () => {
    await setOrg(harness, { vatNumber: '300123456700003', crNumber: REAL_FORMAT_CR })
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json().unit.seller.vatNumber).toBe('300123456700003')
  })

  it('accepts the placeholder CR number too, while the status still names it', async () => {
    await setOrg(harness, { vatNumber: '300000000000003', crNumber: '0000000000' })
    const status = await call('GET', '/zatca/status', await harness.token('owner'))
    expect(status.json().seller.problems).toEqual(['vat_test_number', 'cr_test_number'])
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(201)
    expect(res.json().unit.seller.crNumber).toBe('0000000000')
  })

  it('still refuses a missing CR number', async () => {
    await setOrg(harness, { vatNumber: '300123456700003', crNumber: null })
    const res = await call('POST', '/zatca/onboarding/csr', await harness.token('owner'), BODY)
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toMatch(/commercial registration/)
  })
})
