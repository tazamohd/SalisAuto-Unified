/** Vehicle Health Monitoring (`GET /vehicle-health`) and the Diagnostics & OBD
 *  Hub summary (`GET /diagnostics/hub-summary`), BLK-013, on the real database.
 *
 *  Both read tables other features write — inspection findings, OBD devices and
 *  their DTC readings — so the rows here are inserted directly, the way
 *  `inspection-findings.test.ts` and `support-queue-summary.test.ts` do. Band
 *  counts are deltas against a read taken first.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

type Band = 'critical' | 'attention' | 'watch' | 'good' | 'unknown'

interface HealthRow {
  vehicleId: string
  band: Band
  findings: number
  worstFinding: string | null
  openDtcs: number
  highDtcs: number
  inspectedJobCode: string | null
  daysSinceService: number | null
}

interface Health {
  vehicles: number
  byBand: Record<Band, number>
  rows: HealthRow[]
  truncated: boolean
  serviceDueTracked: boolean
  continuousTelemetry: boolean
  scoreTracked: boolean
}

async function health(bearer: string): Promise<Health> {
  const response = await http.get('/vehicle-health', bearer)
  expect(response.statusCode, response.body).toBe(200)
  return response.json() as Health
}

async function vehicle(plate: string, opts: { orgId?: string; branchId?: string; lastServiceDaysAgo?: number } = {}): Promise<string> {
  const id = ulid()
  const last =
    opts.lastServiceDaysAgo === undefined ? null : new Date(Date.now() - opts.lastServiceDaysAgo * 86_400_000).toISOString()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model, last_service_at)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId}, ${plate}, 'Health Test', ${last}::timestamptz)
    `),
  )
  return id
}

/** A job card on the vehicle with one finding per severity given. `ageDays`
 *  backdates the job card, so "most recent inspection" is testable. */
async function inspect(vehicleId: string, severities: string[], ageDays = 0, orgId: string = SEED.orgId): Promise<string> {
  const jobId = ulid()
  const code = `VH${ulid().slice(-8)}`
  const createdAt = new Date(Date.now() - ageDays * 86_400_000).toISOString()
  await asPlatform(harness, async (tx) => {
    await tx.execute(sql`
      insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_id, vehicle_label, service, created_at)
      values (${jobId}, ${orgId}, ${SEED.mainBranchId}, ${code}, 'Health Fixture', ${vehicleId}, 'Health Test', 'general', ${createdAt}::timestamptz)
    `)
    for (const severity of severities) {
      await tx.execute(sql`
        insert into inspection_findings (id, org_id, branch_id, job_card_id, category, item, severity)
        values (${ulid()}, ${orgId}, ${SEED.mainBranchId}, ${jobId}, 'Brakes', 'Pads', ${severity})
      `)
    }
  })
  return code
}

async function device(plate: string, opts: { orgId?: string } = {}): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into obd_devices (id, org_id, branch_id, code, plate, status)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${SEED.mainBranchId}, ${`OBD-${ulid().slice(-5)}`}, ${plate}, 'idle')
    `),
  )
  return id
}

async function reading(deviceId: string, opts: { severity: string; cleared?: boolean; mock?: boolean; orgId?: string }): Promise<void> {
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into obd_dtc_readings (id, org_id, branch_id, device_id, dtc_code, severity, source, cleared, mock)
      values (${ulid()}, ${opts.orgId ?? SEED.orgId}, ${SEED.mainBranchId}, ${deviceId}, 'P0301', ${opts.severity},
              'manual', ${opts.cleared ?? false}, ${opts.mock ?? false})
    `),
  )
}

const rowOf = (h: Health, id: string) => h.rows.find((r) => r.vehicleId === id)

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

describe('GET /vehicle-health', () => {
  it('bands each vehicle by the worst recorded signal, and counts unmeasured vehicles as unknown, not good', async () => {
    const owner = await harness.token('owner')
    const before = await health(owner)

    const critical = await vehicle('VHM 0001')
    await inspect(critical, ['ok', 'urgent'])
    const watch = await vehicle('VHM 0002')
    await inspect(watch, ['ok', 'monitor'])
    const good = await vehicle('VHM 0003', { lastServiceDaysAgo: 40 })
    const code = await inspect(good, ['ok', 'ok'])
    const unknown = await vehicle('VHM 0004')

    const after = await health(owner)
    expect(after.vehicles).toBe(before.vehicles + 4)
    expect(after.byBand.critical).toBe(before.byBand.critical + 1)
    expect(after.byBand.watch).toBe(before.byBand.watch + 1)
    expect(after.byBand.good).toBe(before.byBand.good + 1)
    expect(after.byBand.unknown).toBe(before.byBand.unknown + 1)
    expect(Object.values(after.byBand).reduce((a, b) => a + b, 0)).toBe(after.vehicles)

    expect(rowOf(after, critical)).toMatchObject({ band: 'critical', worstFinding: 'urgent', findings: 2 })
    expect(rowOf(after, good)).toMatchObject({ band: 'good', inspectedJobCode: code, daysSinceService: 40 })
    expect(rowOf(after, unknown)).toMatchObject({ band: 'unknown', findings: 0, daysSinceService: null })
  })

  it('counts only the most recent inspection: an older urgent finding does not outlive a clean re-inspection', async () => {
    const owner = await harness.token('owner')
    const id = await vehicle('VHM 0010')
    await inspect(id, ['urgent'], 30)
    await inspect(id, ['ok'], 1)
    expect(rowOf(await health(owner), id)).toMatchObject({ band: 'good', worstFinding: 'ok' })
  })

  it('reads uncleared DTCs from a device whose plate matches, ignoring spacing, case and cleared codes', async () => {
    const owner = await harness.token('owner')
    const medium = await vehicle('VHM 0020')
    const d1 = await device('vhm0020')
    await reading(d1, { severity: 'medium' })
    await reading(d1, { severity: 'high', cleared: true })

    const high = await vehicle('VHM 0021')
    const d2 = await device('VHM  0021')
    await reading(d2, { severity: 'high' })

    const h = await health(owner)
    expect(rowOf(h, medium)).toMatchObject({ band: 'attention', openDtcs: 1, highDtcs: 0 })
    expect(rowOf(h, high)).toMatchObject({ band: 'critical', openDtcs: 1, highDtcs: 1 })
  })

  it('names what it does not measure rather than zeroing it', async () => {
    const h = await health(await harness.token('owner'))
    expect(h.serviceDueTracked).toBe(false)
    expect(h.continuousTelemetry).toBe(false)
    expect(h.scoreTracked).toBe(false)
  })

  it('never counts another tenant\'s vehicle, and narrows a branch manager to their branch', async () => {
    const owner = await harness.token('owner')
    const manager = await harness.token('manager')
    const before = await health(owner)
    const foreign = await vehicle('VHM 9001', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    const second = await vehicle('VHM 9002', { branchId: SEED.secondBranchId })
    const after = await health(owner)
    expect(after.vehicles).toBe(before.vehicles + 1)
    expect(rowOf(after, foreign)).toBeUndefined()
    expect(rowOf(after, second)).toBeDefined()
    expect(rowOf(await health(manager), second)).toBeUndefined()
  })

  it('refuses a role without vehicles (403)', async () => {
    expect((await http.get('/vehicle-health', await harness.token('parts'))).statusCode).toBe(403)
    expect((await http.get('/vehicle-health', await harness.token('hr'))).statusCode).toBe(403)
  })
})

describe('GET /diagnostics/hub-summary', () => {
  interface Hub {
    bridge: { configured: boolean; state: string; requires: string[]; transport: string }
    devices: number
    readings: number
    openCodes: number
    liveReadings: number
    mockReadings: number
    readingsToday: number
    onlineTracked: boolean
    openCodesBySeverity: { severity: string; readings: number }[]
  }

  async function hub(bearer: string): Promise<Hub> {
    const response = await http.get('/diagnostics/hub-summary', bearer)
    expect(response.statusCode, response.body).toBe(200)
    return response.json() as Hub
  }

  it('reports the bridge as unconfigured by default, naming what it needs', async () => {
    const h = await hub(await harness.token('advisor'))
    expect(h.bridge.configured).toBe(false)
    expect(h.bridge.transport).toBe('unconfigured')
    expect(h.bridge.requires).toEqual(['OBD_BRIDGE_URL', 'OBD_BRIDGE_TOKEN'])
    expect(h.onlineTracked).toBe(false)
  })

  it('counts devices and readings over the whole tenant, keeping mock readings apart from live ones', async () => {
    const owner = await harness.token('owner')
    const before = await hub(owner)
    const id = await device('HUB 0001')
    await reading(id, { severity: 'high' })
    await reading(id, { severity: 'low', mock: true })
    await reading(id, { severity: 'medium', cleared: true })

    const after = await hub(owner)
    expect(after.devices).toBe(before.devices + 1)
    expect(after.readings).toBe(before.readings + 3)
    expect(after.openCodes).toBe(before.openCodes + 2)
    expect(after.liveReadings).toBe(before.liveReadings + 2)
    expect(after.mockReadings).toBe(before.mockReadings + 1)
    expect(after.readingsToday).toBe(before.readingsToday + 3)
  })

  it('never counts another tenant\'s devices or readings, and refuses a role without jobcards', async () => {
    const owner = await harness.token('owner')
    const before = await hub(owner)
    const foreign = await device('HUB 9001', { orgId: SEED.otherOrgId })
    await reading(foreign, { severity: 'high', orgId: SEED.otherOrgId })
    const after = await hub(owner)
    expect(after.devices).toBe(before.devices)
    expect(after.readings).toBe(before.readings)
    expect((await http.get('/diagnostics/hub-summary', await harness.token('hr'))).statusCode).toBe(403)
  })
})
