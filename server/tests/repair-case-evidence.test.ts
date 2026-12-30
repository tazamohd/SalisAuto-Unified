/** The parts of a repair authorization the stage-machine suite
 *  (`repair-cases.test.ts`) writes straight to the database: the policyholder's
 *  one-time codes and the photos. Here they go through their routes.
 *
 *  - a code goes to the number on the file, not one the caller types; a wrong
 *    code is 401 and changes nothing, the right one is what lets consent be
 *    recorded; a second request inside the cooldown is 429;
 *  - a consent code and a sign-off code are different codes for different acts;
 *  - a photo is accepted only in the stage that collects it, is served only to
 *    whoever may read the case, and can be withdrawn until it is submitted;
 *  - the case, its lines, decisions and photos read back through the read
 *    contract. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { DEFAULT_ORG_TIMEZONE } from '../src/db/org-timezone'
import { calendarDay } from '../src/modules/maintenance-schedules/maintenance-schedules.service'
import { startHarness, type Harness } from './harness'
import { OTHER, uploadJpeg } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'
import { runReadContract, type ReadSpec } from './collection-contract'

let harness: Harness
let transport: MemoryTransport
let api: ReturnType<typeof client>
let caseId = ''

const HOLDER_PHONE = '+966552140899'
const REFERENCES = {
  policyNo: 'MTR-1048899',
  claimRef: 'CLM-2026-004899',
  najmRef: 'RD26104499',
  lossDate: calendarDay(DEFAULT_ORG_TIMEZONE, new Date(Date.now() - 2 * 86_400_000)),
}
const CASE = {
  ...REFERENCES,
  insurerName: 'Wadi Cooperative Insurance',
  vehicleMake: 'Toyota Camry',
  vehicleYear: 2023,
  vehiclePlate: 'RKB 4899',
  vehicleVin: '4T1B11HK5PU104899',
  policyVin: '4T1B11HK5PU104899',
  policyPlate: 'RKB 4899',
  holderName: 'Abdullah M. Al-Qahtani',
  holderIdLast4: '4471',
  holderPhone: HOLDER_PHONE,
  deductibleHalalas: 50_000,
}

beforeAll(async () => {
  transport = memoryTransport()
  harness = await startHarness({ otpTransport: transport })
  api = client(harness)
  caseId = expectStatus(await api('accountant').post('/api/v1/repair-cases', undefined, CASE), 201)._id
  expectStatus(await api('accountant').post('/api/v1/repair-cases/:id/confirm-references', { id: caseId }, REFERENCES), 200)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** The resend cooldown is a minute per phone number; this stands in for waiting
 *  it out. On the admin connection: the application role may not rewrite when a
 *  code was issued (0172), and nothing in the product does. In platform scope:
 *  the table forces row-level security, so an owner that is not a superuser
 *  would otherwise match no rows. */
async function letCooldownPass(): Promise<void> {
  const { DATABASE_ADMIN_URL, DATABASE_URL } = harness.env
  const admin = postgres(DATABASE_ADMIN_URL ?? DATABASE_URL, { max: 1, onnotice: () => {} })
  try {
    const aged = await admin.begin(async (tx) => {
      await tx`select set_config('app.scope', 'platform', true)`
      return tx`update otp_challenges set created_at = created_at - interval '5 minutes' where destination = ${HOLDER_PHONE}`
    })
    expect(aged.count).toBeGreaterThan(0)
  } finally {
    await admin.end({ timeout: 5 })
  }
}

const photo = (phase: string, caption = '') =>
  uploadJpeg(harness, 'accountant', '/api/v1/repair-cases/:id/photos', { id: caseId }, { query: `?phase=${phase}&caption=${caption}` })

describe('the policyholder’s consent code', () => {
  it('is sent to the number on the file, and only the right code verifies', async () => {
    const accountant = api('accountant')
    expectStatus(await api('technician').post('/api/v1/repair-cases/:id/consent-otp/request', { id: caseId }), 403)
    expectStatus(await api('accountant', OTHER).post('/api/v1/repair-cases/:id/consent-otp/request', { id: caseId }), 404)

    const asked = expectStatus(await accountant.post('/api/v1/repair-cases/:id/consent-otp/request', { id: caseId }), 202)
    const code = transport.codeFor(HOLDER_PHONE)
    expect(code).toMatch(/^\d{4,8}$/)
    expect(JSON.stringify(asked)).not.toContain(code)
    expect(asked.destination).not.toBe(HOLDER_PHONE)
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/consent-otp/request', { id: caseId }), 429)

    const wrong = code!.replace(/\d$/, (digit) => String((Number(digit) + 1) % 10))
    const refused = await accountant.post('/api/v1/repair-cases/:id/consent-otp/verify', { id: caseId }, {
      challengeId: asked.challengeId,
      code: wrong,
    })
    expect(expectStatus(refused, 401)).toMatchObject({ verified: false, reason: 'wrong_code' })
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/consent', { id: caseId }, { kind: 'share' }), 422)

    const verified = await accountant.post('/api/v1/repair-cases/:id/consent-otp/verify', { id: caseId }, {
      challengeId: asked.challengeId,
      code,
    })
    expect(expectStatus(verified, 200)).toMatchObject({ verified: true })

    expectStatus(await accountant.post('/api/v1/repair-cases/:id/verify-holder', { id: caseId }, { idLast4: '4471' }), 200)
    for (const kind of ['share', 'use']) {
      expectStatus(await accountant.post('/api/v1/repair-cases/:id/consent', { id: caseId }, { kind }), 200)
    }
    const next = await accountant.post('/api/v1/repair-cases/:id/verification-complete', { id: caseId }, {})
    expect(expectStatus(next, 200).stage).toBe('evidence')
  })
})

describe('the case photos', () => {
  it('are taken in their own stage, served to whoever may read the case, and withdrawn before submission', async () => {
    const early = await photo('after')
    expect(early.status, early.text).toBe(422)
    const unnamed = await photo('during')
    expect(unnamed.status, unnamed.text).toBe(400)

    const taken = await photo('damage', 'Front%20left')
    expect(taken.status, taken.text).toBe(201)
    expect(taken.body).toMatchObject({ caseId, phase: 'damage', caption: 'Front left', mimeType: 'image/jpeg' })
    const photoId = taken.body._id as string

    const file = await api('owner').get('/api/v1/repair-case-photos/:id/file', { id: photoId })
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toBe('image/jpeg')
    expect(file.headers['cache-control']).toBe('private, no-store')
    expectStatus(await api('technician').get('/api/v1/repair-case-photos/:id/file', { id: photoId }), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/repair-case-photos/:id/file', { id: photoId }), 404)

    const remove = (role: 'accountant' | 'manager') =>
      api(role).post('/api/v1/repair-cases/:id/photos/:photoId/remove', { id: caseId, photoId }, {})
    expectStatus(await remove('manager'), 403)
    expect(expectStatus(await remove('accountant'), 200)).toEqual({ removed: true })
    expectStatus(await remove('accountant'), 404)
    expectStatus(await api('owner').get('/api/v1/repair-case-photos/:id/file', { id: photoId }), 404)
  })

  it('make the case ready to submit and decide', async () => {
    const accountant = api('accountant')
    for (let i = 0; i < 4; i++) {
      const taken = await photo('damage')
      expect(taken.status, taken.text).toBe(201)
    }
    const lines = [{ description: 'Front bumper cover (OEM)', kind: 'part', quantity: 1, unitHalalas: 145_000 }]
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/lines', { id: caseId }, { lines }), 200)
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/submit', { id: caseId }, {}), 200)
    const decided = await api('owner').post('/api/v1/repair-cases/:id/decision', { id: caseId }, {
      decision: 'approve',
      approvedHalalas: 140_000,
    })
    expect(expectStatus(decided, 200).stage).toBe('repair')
  })
})

describe('the sign-off code', () => {
  it('is asked for only once the work is finished, and is not the consent code', async () => {
    const accountant = api('accountant')
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/signoff-otp/request', { id: caseId }), 422)
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/start-repair', { id: caseId }, {}), 200)
    expectStatus(await accountant.post('/api/v1/repair-cases/:id/finish', { id: caseId }, {}), 200)

    expectStatus(await api('technician').post('/api/v1/repair-cases/:id/signoff-otp/request', { id: caseId }), 403)
    await letCooldownPass()
    transport.clear()
    const asked = expectStatus(await accountant.post('/api/v1/repair-cases/:id/signoff-otp/request', { id: caseId }), 202)
    const code = transport.codeFor(HOLDER_PHONE)
    expect(code).toMatch(/^\d{4,8}$/)

    /* A sign-off code answers the sign-off and nothing else. */
    expectStatus(
      await accountant.post('/api/v1/repair-cases/:id/consent-otp/verify', { id: caseId }, { challengeId: asked.challengeId, code }),
      422,
    )
    const signed = await accountant.post('/api/v1/repair-cases/:id/signoff', { id: caseId }, { challengeId: asked.challengeId, code })
    expectStatus(signed, 200)
    const row = expectStatus(await accountant.get('/api/v1/repair-cases/:id', { id: caseId }), 200)
    expect(row.signoffAt).toBeTruthy()
  })
})

const INSURANCE = { reader: 'accountant', cannotView: 'technician', exporter: 'accountant', cannotExport: 'superadmin' } as const

const SPECS: ReadSpec[] = [
  {
    name: 'repair cases',
    list: '/api/v1/repair-cases',
    one: '/api/v1/repair-cases/:id',
    export: '/api/v1/repair-cases/export',
    ...INSURANCE,
  },
  {
    name: 'repair-case lines',
    list: '/api/v1/repair-case-lines',
    one: '/api/v1/repair-case-lines/:id',
    export: '/api/v1/repair-case-lines/export',
    ...INSURANCE,
  },
  {
    name: 'repair-case decisions',
    list: '/api/v1/repair-case-decisions',
    one: '/api/v1/repair-case-decisions/:id',
    export: '/api/v1/repair-case-decisions/export',
    ...INSURANCE,
  },
  {
    name: 'repair-case photos',
    list: '/api/v1/repair-case-photos',
    one: '/api/v1/repair-case-photos/:id',
    export: '/api/v1/repair-case-photos/export',
    ...INSURANCE,
  },
]

describe('the case on file', () => {
  it.each(SPECS.map((spec) => [spec.name, spec] as const))('%s: read and exported by the roles that may', async (_name, spec) =>
    runReadContract(api, spec),
  )
})
