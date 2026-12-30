/** The external VIN service (`integrations/vin-service.ts`) and what
 *  `POST /vin/decode` reports from it.
 *
 *  The two vPIC replies below are trimmed copies of what the real
 *  `DecodeVinValues` endpoint answered on 2026-11-30: one for the published
 *  2003 Honda Accord VIN (a clean decode) and one for a Toyota Land Cruiser
 *  VIN that vPIC flags, which is the shape a Gulf-spec vehicle usually takes.
 *  No test here calls the network: the live adapter is driven through its
 *  injected `fetch`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadIntegrationConfig } from '../src/integrations/config'
import { ProviderFailure, type FetchLike } from '../src/integrations/http'
import {
  liveNhtsaVinService,
  lookupVinDetails,
  mockVinService,
  unconfiguredVinService,
  vinServiceFor,
  vinServiceStatus,
  vpicAnswer,
} from '../src/integrations/vin-service'
import { startHarness, type Harness } from './harness'
import { requester } from './workshop-ops-b-helpers'

const HONDA = '1HGCM82633A004352'
const LAND_CRUISER = 'JTMHV05J604000001'

const VPIC_HONDA = {
  Count: 1,
  Message: 'Results returned successfully.',
  Results: [
    {
      VIN: HONDA,
      Make: 'HONDA',
      Model: 'Accord',
      ModelYear: '2003',
      Series: '',
      Trim: 'EX-V6',
      BodyClass: 'Coupe',
      VehicleType: 'PASSENGER CAR',
      Doors: '2',
      EngineModel: 'J30A4',
      EngineCylinders: '6',
      DisplacementL: '2.998832712',
      FuelTypePrimary: 'Gasoline',
      DriveType: '',
      TransmissionStyle: 'Automatic',
      PlantCountry: 'UNITED STATES (USA)',
      BedType: 'Not Applicable',
      ErrorCode: '0',
      ErrorText: '0 - VIN decoded clean. Check Digit (9th position) is correct',
      AdditionalErrorText: '',
    },
  ],
}

const VPIC_FLAGGED = {
  Count: 1,
  Message: 'Results returned successfully.',
  Results: [
    {
      VIN: LAND_CRUISER,
      Make: 'TOYOTA',
      Model: 'Land Cruiser',
      ModelYear: '',
      Series: 'UJZ100L',
      Trim: 'VX-R',
      BodyClass: 'Sport Utility Vehicle [SUV]/Multipurpose Vehicle [MPV]',
      VehicleType: 'MULTIPURPOSE PASSENGER VEHICLE (MPV)',
      Doors: '4',
      EngineModel: '',
      EngineCylinders: '',
      DisplacementL: '',
      FuelTypePrimary: '',
      DriveType: '4WD/4-Wheel Drive/4x4',
      TransmissionStyle: '',
      PlantCountry: 'JAPAN',
      TrailerType: 'Not Applicable',
      ErrorCode: '1,11,14,400',
      ErrorText:
        '1 - Check Digit (9th position) does not calculate properly; 14 - Unable to provide information for some of the characters in the VIN, based on the manufacturer submission.',
      AdditionalErrorText: 'Unused position(s): 5.',
    },
  ],
}

const NHTSA_CONFIG = loadIntegrationConfig({
  VIN_SERVICE_TRANSPORT: 'nhtsa',
  NHTSA_VPIC_API_BASE: 'https://vpic.test/api/',
} as NodeJS.ProcessEnv)

interface FakeFetch {
  fetchImpl: FetchLike
  calls: { url: string; method: string }[]
  /** What the next calls answer: a reply, an HTTP status, a thrown error, or
   *  headers followed by a body that breaks off while it is being read. */
  next: { status: number; body: unknown } | { status: number; brokenBody: Error } | Error
}

function fakeFetch(initial: FakeFetch['next']): FakeFetch {
  const fake: FakeFetch = {
    calls: [],
    next: initial,
    fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
      fake.calls.push({ url: String(url), method: init?.method ?? 'GET' })
      if (fake.next instanceof Error) throw fake.next
      if ('brokenBody' in fake.next) {
        const failure = fake.next.brokenBody
        const stream = new ReadableStream({ start: (controller) => controller.error(failure) })
        return new Response(stream, { status: fake.next.status })
      }
      const { status, body } = fake.next
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
    }) as FetchLike,
  }
  return fake
}

const quietLog = { warn: () => undefined }

describe('choosing the VIN service', () => {
  it('sends no VIN anywhere by default, and selects the live adapter only when asked', () => {
    const fallback = loadIntegrationConfig({} as NodeJS.ProcessEnv)
    expect(fallback.vinServiceConfigured).toBe(false)
    expect(vinServiceFor(fallback)).toBe(unconfiguredVinService)

    expect(vinServiceFor(loadIntegrationConfig({ VIN_SERVICE_TRANSPORT: 'mock' } as NodeJS.ProcessEnv))).toBe(mockVinService)
    expect(mockVinService.configured).toBe(false)

    expect(NHTSA_CONFIG.vinServiceConfigured).toBe(true)
    const live = vinServiceFor(NHTSA_CONFIG)
    expect(live.name).toBe('nhtsa')
    expect(live.configured).toBe(true)
  })

  it('stays unconfigured when nhtsa is selected without a base URL: no endpoint is assumed', () => {
    const unset = loadIntegrationConfig({ VIN_SERVICE_TRANSPORT: 'nhtsa' } as NodeJS.ProcessEnv)
    expect(unset.NHTSA_VPIC_API_BASE).toBe('')
    expect(vinServiceFor(unset)).toBe(unconfiguredVinService)
    const blank = loadIntegrationConfig({ VIN_SERVICE_TRANSPORT: 'nhtsa', NHTSA_VPIC_API_BASE: ' ' } as NodeJS.ProcessEnv)
    expect(blank.vinServiceConfigured).toBe(false)
    expect(vinServiceFor(blank)).toBe(unconfiguredVinService)
    expect(vinServiceStatus(blank, vinServiceFor(blank)).state).toContain('NHTSA_VPIC_API_BASE is empty')
  })

  it('reports its state for the diagnostics list', () => {
    const live = vinServiceStatus(NHTSA_CONFIG, vinServiceFor(NHTSA_CONFIG))
    expect(live).toMatchObject({ id: 'vin_service', configured: true })
    const off = loadIntegrationConfig({} as NodeJS.ProcessEnv)
    expect(vinServiceStatus(off, unconfiguredVinService)).toMatchObject({ id: 'vin_service', configured: false })
    expect(vinServiceStatus(off, unconfiguredVinService).state).toContain('offline only')
    expect(vinServiceStatus(off, mockVinService).state).toContain('mock')
  })
})

describe('the live NHTSA vPIC adapter', () => {
  it('asks vPIC for the VIN and returns what it reports', async () => {
    const fake = fakeFetch({ status: 200, body: VPIC_HONDA })
    const answer = await liveNhtsaVinService(NHTSA_CONFIG, fake.fetchImpl).lookup(HONDA)

    expect(fake.calls).toEqual([
      { url: `https://vpic.test/api/vehicles/DecodeVinValues/${HONDA}?format=json`, method: 'GET' },
    ])
    expect(answer).toMatchObject({ source: 'nhtsa_vpic', mock: false, clean: true, note: null })
    expect(answer.details).toEqual({
      make: 'HONDA',
      model: 'Accord',
      series: null,
      trim: 'EX-V6',
      modelYear: 2003,
      bodyClass: 'Coupe',
      vehicleType: 'PASSENGER CAR',
      doors: 2,
      engineModel: 'J30A4',
      engineCylinders: 6,
      displacementLitres: 3,
      fuelType: 'Gasoline',
      driveType: null,
      transmission: 'Automatic',
      plantCountry: 'UNITED STATES (USA)',
    })
    expect(Number.isNaN(new Date(answer.fetchedAt).getTime())).toBe(false)
  })

  it('carries vPIC’s own flag and wording when the decode is not clean', () => {
    const answer = vpicAnswer(LAND_CRUISER, VPIC_FLAGGED, '2026-11-30T00:00:00.000Z')
    expect(answer.clean).toBe(false)
    expect(answer.note).toContain('Check Digit (9th position) does not calculate properly')
    expect(answer.note).toContain('Unused position(s): 5.')
    /* What vPIC has is passed on; what it lacks is null, never a default. */
    expect(answer.details).toMatchObject({
      model: 'Land Cruiser',
      series: 'UJZ100L',
      modelYear: null,
      engineModel: null,
      engineCylinders: null,
      displacementLitres: null,
      fuelType: null,
    })
  })

  it('reads an empty value and "Not Applicable" as no data', () => {
    const reply = { Results: [{ VIN: HONDA, ErrorCode: '0', Make: '  ', Model: 'Not Applicable', Doors: 'two', DisplacementL: '0' }] }
    const { details } = vpicAnswer(HONDA, reply, '2026-11-30T00:00:00.000Z')
    expect(details).toMatchObject({ make: null, model: null, doors: null, displacementLitres: null })
  })

  it('refuses a reply it would have to guess from', () => {
    const at = '2026-11-30T00:00:00.000Z'
    expect(() => vpicAnswer(HONDA, 'Service Unavailable', at)).toThrow(ProviderFailure)
    expect(() => vpicAnswer(HONDA, { Results: [] }, at)).toThrow(ProviderFailure)
    expect(() => vpicAnswer(HONDA, { Results: [null] }, at)).toThrow(ProviderFailure)
    /* No ErrorCode: the reply does not say whether the decode can be trusted. */
    expect(() => vpicAnswer(HONDA, { Results: [{ VIN: HONDA, Model: 'Accord' }] }, at)).toThrow(ProviderFailure)
    /* An answer about some other vehicle is not an answer about this one… */
    expect(() => vpicAnswer(LAND_CRUISER, VPIC_HONDA, at)).toThrow(/different VIN/)
    /* …and neither is one that does not say which vehicle it is about. */
    expect(() => vpicAnswer(HONDA, { Results: [{ Model: 'Accord', ErrorCode: '0' }] }, at)).toThrow(/which VIN/)
  })

  it('raises a provider failure for an error status or an unreachable service', async () => {
    const down = fakeFetch({ status: 503, body: 'Service Unavailable' })
    await expect(liveNhtsaVinService(NHTSA_CONFIG, down.fetchImpl).lookup(HONDA)).rejects.toBeInstanceOf(ProviderFailure)
    const offline = fakeFetch(new Error('getaddrinfo ENOTFOUND vpic.test'))
    await expect(liveNhtsaVinService(NHTSA_CONFIG, offline.fetchImpl).lookup(HONDA)).rejects.toBeInstanceOf(ProviderFailure)
    /* Headers arrived, then the body stalled or the connection dropped. */
    const cutOff = fakeFetch({ status: 200, brokenBody: new DOMException('The operation timed out.', 'TimeoutError') })
    const interrupted = await liveNhtsaVinService(NHTSA_CONFIG, cutOff.fetchImpl)
      .lookup(HONDA)
      .catch((error: unknown) => error)
    expect(interrupted).toBeInstanceOf(ProviderFailure)
    /* The request reached the provider, so the shared helper may not claim
     * that nothing happened — it also carries payment and refund POSTs. */
    expect((interrupted as ProviderFailure).message).toContain('outcome of the request is unknown')
    expect((interrupted as ProviderFailure).message).not.toContain('Nothing was charged')
  })
})

describe('lookupVinDetails', () => {
  it('asks nothing when no service is configured', async () => {
    expect(await lookupVinDetails(unconfiguredVinService, { vin: HONDA, problems: [] }, quietLog)).toEqual({ state: 'unconfigured' })
  })

  it('does not send a VIN that is not seventeen legal characters', async () => {
    const fake = fakeFetch({ status: 200, body: VPIC_HONDA })
    const service = liveNhtsaVinService(NHTSA_CONFIG, fake.fetchImpl)
    expect(await lookupVinDetails(service, { vin: '1HGCM8263', problems: ['length'] }, quietLog)).toEqual({ state: 'not_sent' })
    expect(fake.calls).toEqual([])
  })

  it('reports an unusable service as unavailable and logs why, without throwing', async () => {
    const warnings: Record<string, unknown>[] = []
    const fake = fakeFetch({ status: 200, body: { Results: [] } })
    const service = liveNhtsaVinService(NHTSA_CONFIG, fake.fetchImpl)
    const result = await lookupVinDetails(service, { vin: HONDA, problems: [] }, { warn: (details) => warnings.push(details) })
    expect(result).toEqual({ state: 'unavailable' })
    expect(warnings).toHaveLength(1)
  })

  it('lets a programming error through rather than hiding it as "unavailable"', async () => {
    const broken = { ...mockVinService, lookup: async () => Promise.reject(new TypeError('boom')) }
    await expect(lookupVinDetails(broken, { vin: HONDA, problems: [] }, quietLog)).rejects.toBeInstanceOf(TypeError)
  })

  it('says the mock looked nothing up', async () => {
    expect(await lookupVinDetails(mockVinService, { vin: HONDA, problems: [] }, quietLog)).toMatchObject({
      state: 'answered',
      source: 'mock',
      mock: true,
      details: null,
    })
  })
})

describe('POST /vin/decode with the live service selected', () => {
  let harness: Harness
  let http: ReturnType<typeof requester>
  const fake = fakeFetch({ status: 200, body: VPIC_HONDA })

  beforeAll(async () => {
    harness = await startHarness({
      integrationConfig: NHTSA_CONFIG,
      vinService: liveNhtsaVinService(NHTSA_CONFIG, fake.fetchImpl),
    })
    http = requester(harness.app)
  })

  afterAll(async () => {
    await harness?.close()
  })

  it('returns the service’s details beside the offline decode, and still logs the decode', async () => {
    fake.next = { status: 200, body: VPIC_HONDA }
    const advisor = await harness.token('advisor')
    const response = await http.post('/vin/decode', advisor, { vin: HONDA.toLowerCase() })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { log: Record<string, unknown>; decode: Record<string, unknown>; service: Record<string, unknown> }
    expect(body.decode).toMatchObject({ vin: HONDA, valid: true, make: 'Honda', modelYear: 2003 })
    expect(body.log).toMatchObject({ vin: HONDA, make: 'Honda' })
    expect(body.service).toMatchObject({
      state: 'answered',
      source: 'nhtsa_vpic',
      mock: false,
      clean: true,
      details: { model: 'Accord', trim: 'EX-V6', engineModel: 'J30A4', displacementLitres: 3 },
    })
  })

  it('still decodes and logs when the service cannot be reached', async () => {
    fake.next = new Error('connect ETIMEDOUT')
    const advisor = await harness.token('advisor')
    const response = await http.post('/vin/decode', advisor, { vin: HONDA })
    expect(response.statusCode, response.body).toBe(201)
    const body = response.json() as { log: { _id: string }; decode: { valid: boolean }; service: unknown }
    expect(body.service).toEqual({ state: 'unavailable' })
    expect(body.decode.valid).toBe(true)
    expect((await http.get(`/vin/decodes/${body.log._id}`, advisor)).statusCode).toBe(200)
  })

  it('still decodes and logs when the reply breaks off, and shows the caller nothing the service said', async () => {
    const advisor = await harness.token('advisor')
    fake.next = { status: 200, brokenBody: new DOMException('The operation timed out.', 'TimeoutError') }
    const cutOff = await http.post('/vin/decode', advisor, { vin: HONDA })
    expect(cutOff.statusCode, cutOff.body).toBe(201)
    expect((cutOff.json() as { service: unknown }).service).toEqual({ state: 'unavailable' })

    fake.next = { status: 502, body: 'upstream-secret-diagnostic-text' }
    const refused = await http.post('/vin/decode', advisor, { vin: HONDA })
    expect(refused.statusCode, refused.body).toBe(201)
    expect((refused.json() as { service: unknown }).service).toEqual({ state: 'unavailable' })
    expect(refused.body).not.toContain('upstream-secret-diagnostic-text')
  })

  it('does not send a malformed VIN to the service', async () => {
    fake.next = { status: 200, body: VPIC_HONDA }
    const before = fake.calls.length
    const advisor = await harness.token('advisor')
    const response = await http.post('/vin/decode', advisor, { vin: '1HGCM8263' })
    expect(response.statusCode).toBe(201)
    expect((response.json() as { service: unknown }).service).toEqual({ state: 'not_sent' })
    expect(fake.calls.length).toBe(before)
  })

  it('does not call the service for a role that may not decode', async () => {
    const before = fake.calls.length
    const tech = await harness.token('technician')
    expect((await http.post('/vin/decode', tech, { vin: HONDA })).statusCode).toBe(403)
    expect(fake.calls.length).toBe(before)
  })

  it('lists the VIN service among the deployment’s integrations', async () => {
    const owner = await harness.token('owner')
    const response = await http.get('/diagnostics/integrations', owner)
    expect(response.statusCode, response.body).toBe(200)
    expect(response.body).toContain('"vin_service"')
  })
})
