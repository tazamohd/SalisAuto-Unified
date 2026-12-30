/** The routes around a vehicle's upkeep that no suite called: its papers and
 *  their expiry alerts, its type, the maintenance template an interval hangs
 *  from, its reminders — and two workshop read-outs, the job timer's set-up
 *  and the waiting-room displays. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { DEFAULT_ORG_TIMEZONE } from '../src/db/org-timezone'
import { calendarDay } from '../src/modules/maintenance-schedules/maintenance-schedules.service'
import { SEED, startHarness, type Harness } from './harness'
import { OTHER, insertVehicle } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'

const MISSING = '01JDZZZZZZZZZZZZZZZZZZZZZZ'
const inDays = (days: number) => calendarDay(DEFAULT_ORG_TIMEZONE, new Date(Date.now() + days * 86_400_000))

let harness: Harness
let api: ReturnType<typeof client>

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('a vehicle’s papers', () => {
  it('are listed for one vehicle, corrected, and removed once', async () => {
    const { id: vehicleId } = await insertVehicle(harness)
    const document = { vehicleId, kind: 'insurance', expiresOn: inDays(300), referenceNumber: 'POL-77120' }
    const made = expectStatus(await api('advisor').post('/api/v1/vehicle-documents', undefined, document), 201)
    const list = (role: 'advisor' | 'parts') =>
      api(role).get('/api/v1/vehicle-documents', undefined, { query: { vehicleId } })

    const [listed] = expectStatus(await list('advisor'), 200)
    expect(listed).toMatchObject({ _id: made._id, ...document, expired: false })
    expectStatus(await api('advisor').get('/api/v1/vehicle-documents'), 400)
    expectStatus(await list('parts'), 403)

    const id = made._id as string
    const renewed = await api('advisor').patch('/api/v1/vehicle-documents/:id', { id }, { expiresOn: inDays(400) })
    expect(expectStatus(renewed, 200)).toEqual({ _id: id, vehicleId, kind: 'insurance', expiresOn: inDays(400) })
    expectStatus(await api('qc').patch('/api/v1/vehicle-documents/:id', { id }, { expiresOn: inDays(1) }), 403)
    expectStatus(await api('advisor', OTHER).patch('/api/v1/vehicle-documents/:id', { id }, { expiresOn: inDays(1) }), 404)

    expectStatus(await api('advisor').delete('/api/v1/vehicle-documents/:id', { id }), 403)
    expect(expectStatus(await api('owner').delete('/api/v1/vehicle-documents/:id', { id }), 200)).toEqual({ _id: id, deleted: true })
    expectStatus(await api('owner').delete('/api/v1/vehicle-documents/:id', { id }), 404)
    expect(expectStatus(await list('advisor'), 200)).toEqual([])
  })

  it('raise an alert inside the lead time, which leaves the list once acknowledged', async () => {
    const settings = expectStatus(await api('advisor').get('/api/v1/document-expiry/settings'), 200)
    expect(settings.effectiveLeadTimes.length).toBeGreaterThan(0)
    expectStatus(await api('parts').get('/api/v1/document-expiry/settings'), 403)

    const { id: vehicleId } = await insertVehicle(harness)
    const document = { vehicleId, kind: 'registration', expiresOn: inDays(1) }
    const { _id: documentId } = expectStatus(await api('advisor').post('/api/v1/vehicle-documents', undefined, document), 201)
    expectStatus(await api('owner').post('/api/v1/document-expiry/sweep', undefined), 200)

    const alerts = async () =>
      expectStatus(await api('owner').get('/api/v1/document-expiries'), 200).rows as { _id: string; documentId: string }[]
    const alert = (await alerts()).find((row) => row.documentId === documentId)
    expect(alert, 'the sweep raised an alert for the document').toBeDefined()
    const id = alert!._id

    expectStatus(await api('qc').post('/api/v1/document-expiries/:id/acknowledge', { id }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/document-expiries/:id/acknowledge', { id }), 404)
    const taken = await api('advisor').post('/api/v1/document-expiries/:id/acknowledge', { id })
    expect(expectStatus(taken, 200)).toEqual({ _id: id, acknowledged: true })
    expect((await alerts()).map((row) => row._id)).not.toContain(id)
  })
})

describe('a vehicle’s upkeep', () => {
  it('records the type a maintenance template is matched on, and clears it', async () => {
    const { id } = await insertVehicle(harness)
    const put = (vehicleType: unknown) => api('advisor').put('/api/v1/vehicles/:id/vehicle-type', { id }, { vehicleType })
    expect(expectStatus(await put('pickup'), 200)).toEqual({ vehicleId: id, vehicleType: 'pickup' })
    expect(expectStatus(await put(null), 200)).toEqual({ vehicleId: id, vehicleType: null })
    expectStatus(await put('hovercraft'), 400)
    expectStatus(await api('qc').put('/api/v1/vehicles/:id/vehicle-type', { id }, { vehicleType: 'suv' }), 403)
    expectStatus(await api('advisor', OTHER).put('/api/v1/vehicles/:id/vehicle-type', { id }, { vehicleType: 'suv' }), 404)
  })

  it('edits a maintenance template but never leaves it without an interval', async () => {
    const template = expectStatus(
      await api('owner').post('/api/v1/maintenance-templates', undefined, { name: 'Oil and filter', intervalKm: 10_000 }),
      201,
    )
    const id = template._id as string
    const patch = (body: unknown) => api('advisor').patch('/api/v1/maintenance-templates/:id', { id }, body)
    expect(expectStatus(await patch({ intervalDays: 180 }), 200)).toMatchObject({ _id: id, intervalKm: 10_000, intervalDays: 180 })
    expect(expectStatus(await patch({ intervalKm: null }), 200)).toMatchObject({ intervalKm: null, intervalDays: 180 })
    expectStatus(await patch({ intervalDays: null }), 422)
    expectStatus(await api('qc').patch('/api/v1/maintenance-templates/:id', { id }, { intervalKm: 1 }), 403)
    expectStatus(await api('advisor', OTHER).patch('/api/v1/maintenance-templates/:id', { id }, { intervalKm: 5000 }), 404)
    expectStatus(await api('advisor').patch('/api/v1/maintenance-templates/:id', { id: MISSING }, { intervalKm: 5000 }), 404)
  })

  it('lists one vehicle’s reminders, and flips one that has fallen due', async () => {
    const { id: vehicleId, plate } = await insertVehicle(harness)
    const remind = (serviceType: string, dueDate: string) =>
      api('advisor').post('/api/v1/service-reminders', undefined, { vehicleId, serviceType, dueDate, createdFrom: 'manual' })
    expectStatus(await remind('Brake fluid', inDays(90)), 201)
    expectStatus(await remind('Oil change', inDays(-1)), 201)

    const read = await api('advisor').get('/api/v1/service-reminders', undefined, { query: { vehicleId } })
    const { rows, scheduler } = expectStatus(read, 200)
    expect(scheduler).toBe(false)
    expect(rows.map((row: Record<string, unknown>) => [row.plate, row.serviceType, row.status])).toEqual([
      [plate, 'Oil change', 'due'],
      [plate, 'Brake fluid', 'pending'],
    ])
    expectStatus(await api('parts').get('/api/v1/service-reminders'), 403)
    const foreign = await api('advisor', OTHER).get('/api/v1/service-reminders', undefined, { query: { vehicleId } })
    expect(expectStatus(foreign, 200).rows).toEqual([])
  })
})

describe('workshop read-outs', () => {
  it('serves the job timer’s pause reasons in both languages, and its settings', async () => {
    const { reasons } = expectStatus(await api('technician').get('/api/v1/job-timer/reasons'), 200)
    expect(reasons.length).toBeGreaterThan(0)
    for (const reason of reasons) {
      expect(reason.labelEn, reason.code).toBeTruthy()
      expect(reason.labelAr, reason.code).toMatch(/[\u0600-\u06FF]/)
    }
    expectStatus(await api('advisor').get('/api/v1/job-timer/reasons'), 403)
    const settings = expectStatus(await api('technician').get('/api/v1/job-timer/settings'), 200)
    expect(settings.requireOpenShift).toBeTypeOf('boolean')
    expectStatus(await api('advisor').get('/api/v1/job-timer/settings'), 403)
  })

  it('lists the waiting-room displays without the token that opens them', async () => {
    const body = { label: 'Reception screen', branchId: SEED.mainBranchId }
    const { display, token } = expectStatus(await api('owner').post('/api/v1/waiting-room/displays', undefined, body), 201)
    const listed = await api('advisor').get('/api/v1/waiting-room/displays')
    const { rows } = expectStatus(listed, 200)
    expect(rows).toContainEqual(display)
    expect(listed.text).not.toContain(token)
    expect(listed.text).not.toMatch(/token/i)
    expectStatus(await api('hr').get('/api/v1/waiting-room/displays'), 403)
    expect(expectStatus(await api('advisor', OTHER).get('/api/v1/waiting-room/displays'), 200).rows).toEqual([])
  })
})
