/** What staff do from the vehicle profile (BOARD-014): record the car's specs,
 *  hand it to a new owner, set a reminder for work the customer declined, and
 *  text the owner about a paper that runs out. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import type { DirectMessageDispatch, MessagingTransport } from '../src/integrations/messaging'
import { asPlatform, call, insertCustomer, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let owner: string
/** An app whose provider accepts every message, and what it was handed. */
let liveApp: FastifyInstance
const sent: DirectMessageDispatch[] = []
let providerDown = false

const provider: MessagingTransport = {
  name: 'test-provider',
  configured: true,
  async dispatch(message) {
    if (providerDown) throw new Error('socket hang up')
    sent.push(message as DirectMessageDispatch)
    return { dispatchedAt: new Date().toISOString(), mock: false, accepted: 1, refused: 0 }
  },
}

beforeAll(async () => {
  kit = await startKit()
  owner = await kit.token('owner')
  liveApp = await buildApp({ db: kit.harness.handle.db, env: kit.harness.env, messagingTransport: provider })
  await liveApp.ready()
}, 120_000)

afterAll(async () => {
  await liveApp?.close()
  await kit?.close()
})

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
const post = (url: string, body?: Record<string, unknown>, bearer = owner, app = kit.app) =>
  call(app, 'POST', url, bearer, body)

async function insertVehicle(customerId: string | null, orgId: string = SEED.orgId): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model, owner_name, mileage_km, customer_id)
        values (${id}, ${orgId}, ${orgId === SEED.orgId ? SEED.mainBranchId : null}, ${`VP${id.slice(-6)}`},
                'Toyota Camry 2022', 'Previous Owner', 48200, ${customerId})`,
  )
  return id
}

const parties = (vehicleId: string) =>
  asPlatform<{ role: string; party_id: string; active: boolean; start_date: string | null; end_date: string | null }>(
    kit,
    sql`select role, party_id, active, start_date::text as start_date, end_date::text as end_date
          from vehicle_parties where vehicle_id = ${vehicleId} and deleted_at is null order by created_at, id`,
  )

describe('the specs', () => {
  it('are kept as typed, cleared with null, and empty until recorded', async () => {
    const id = await insertVehicle(await insertCustomer(kit))
    const read = async () => (await call(kit.app, 'GET', `/vehicles/${id}`, owner)).body
    const none = { engine: null, gearbox: null, colour: null, fuel: null, engineOil: null, tyreSize: null }
    expect(await read()).toMatchObject(none)
    const specs = {
      engine: '2.5L 4-cyl',
      gearbox: 'أوتوماتيك 8',
      colour: 'أبيض لؤلؤي',
      fuel: 'بنزين 91',
      engineOil: '0W-20 · 4.5 L',
      tyreSize: '235/45R18',
    }
    const saved = await call(kit.app, 'PATCH', `/vehicles/${id}`, owner, specs)
    expect(saved.status, saved.raw).toBe(200)
    expect(await read()).toMatchObject(specs)
    expect((await call(kit.app, 'PATCH', `/vehicles/${id}`, owner, { colour: null })).status).toBe(200)
    expect(await read()).toMatchObject({ ...specs, colour: null })
    expect((await call(kit.app, 'PATCH', `/vehicles/${id}`, owner, { tyreSize: 'x'.repeat(25) })).status).toBe(400)
  })
})

describe('handing a car to a new owner', () => {
  it('moves the car, ends the old roles that day and starts the new one, and leaves past work alone', async () => {
    const [from, to, insurer] = [await insertCustomer(kit), await insertCustomer(kit), await insertCustomer(kit)]
    const id = await insertVehicle(from)
    const card = await post('/jobs', {
      customerId: from,
      customerName: 'Previous Owner',
      vehicleId: id,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'repair',
    })
    expect(card.status, card.raw).toBe(201)
    const role = (body: Record<string, unknown>) =>
      post('/vehicle-parties', { vehicleId: id, partyType: 'customer', ...body })
    expect((await role({ role: 'legal_owner', partyId: from, startDate: '2024-01-01' })).status).toBe(201)
    expect((await role({ role: 'responsible_payer', partyId: from })).status).toBe(201)
    expect((await role({ role: 'authorized_driver', partyId: insurer })).status).toBe(201)

    const date = inDays(-3)
    const moved = await post(`/vehicles/${id}/transfer-owner`, { customerId: to, date })
    expect(moved.status, moved.raw).toBe(200)
    expect(moved.body).toMatchObject({ _id: id, customerId: to, date })

    expect((await call(kit.app, 'GET', `/vehicles/${id}`, owner)).body.customerId).toBe(to)
    const rows = await parties(id)
    expect(rows).toHaveLength(4)
    expect(rows).toEqual(
      expect.arrayContaining([
        { role: 'legal_owner', party_id: from, active: false, start_date: '2024-01-01', end_date: date },
        { role: 'responsible_payer', party_id: from, active: false, start_date: null, end_date: date },
        { role: 'authorized_driver', party_id: insurer, active: true, start_date: null, end_date: null },
        { role: 'legal_owner', party_id: to, active: true, start_date: date, end_date: null },
      ]),
    )
    const [old] = await asPlatform<{ customer_id: string }>(
      kit,
      sql`select customer_id from job_cards where vehicle_id = ${id}`,
    )
    expect(old!.customer_id).toBe(from)

    /* The next card is the new owner's. */
    const next = await post('/jobs', { vehicleId: id, customerName: 'New Owner', customerId: to, vehicleLabel: 'Toyota Camry 2022', service: 'repair' })
    expect(next.status, next.raw).toBe(201)
    expect(next.body.customerId).toBe(to)

    const [audit] = await asPlatform<{ after: { command: string } }>(
      kit,
      sql`select after from audit_log where entity = 'vehicle' and entity_id = ${id} and action = 'command'`,
    )
    expect(audit!.after).toMatchObject({ command: 'transfer_owner', customerId: to, date })
  })

  it('writes down who owned a car that had no owner role, and keeps a payer who is somebody else', async () => {
    const [from, to, payer] = [await insertCustomer(kit), await insertCustomer(kit), await insertCustomer(kit)]
    const id = await insertVehicle(from)
    await post('/vehicle-parties', { vehicleId: id, partyType: 'customer', role: 'responsible_payer', partyId: payer })
    const date = inDays(-1)
    expect((await post(`/vehicles/${id}/transfer-owner`, { customerId: to, date })).status).toBe(200)
    const rows = await parties(id)
    expect(rows).toHaveLength(3)
    expect(rows).toEqual(
      expect.arrayContaining([
        { role: 'responsible_payer', party_id: payer, active: true, start_date: null, end_date: null },
        { role: 'legal_owner', party_id: from, active: false, start_date: null, end_date: date },
        { role: 'legal_owner', party_id: to, active: true, start_date: date, end_date: null },
      ]),
    )
    /* And back again: the first owner may hold the role a second time. */
    expect((await post(`/vehicles/${id}/transfer-owner`, { customerId: from, date: inDays(-1) })).status).toBe(200)
  })

  it('refuses the same owner, a future date and one before the current owner began, and changes nothing', async () => {
    const [from, to] = [await insertCustomer(kit), await insertCustomer(kit)]
    const id = await insertVehicle(from)
    await post('/vehicle-parties', {
      vehicleId: id, partyType: 'customer', role: 'legal_owner', partyId: from, startDate: inDays(-5),
    })
    const move = (customerId: string, date: string) => post(`/vehicles/${id}/transfer-owner`, { customerId, date })
    expect((await move(from, inDays(-1))).status).toBe(409)
    for (const date of [inDays(3), inDays(-9)]) {
      const refused = await move(to, date)
      expect(refused.status, refused.raw).toBe(400)
      expect(refused.body.error.field).toBe('date')
      expect(refused.body.error.messages.ar).toBeTruthy()
    }
    expect((await call(kit.app, 'GET', `/vehicles/${id}`, owner)).body.customerId).toBe(from)
    expect(await parties(id)).toHaveLength(1)
  })

  it('is for staff who may change vehicles, inside their own workshop', async () => {
    const to = await insertCustomer(kit)
    const id = await insertVehicle(await insertCustomer(kit))
    const body = { customerId: to, date: inDays(-1) }
    expect((await post(`/vehicles/${id}/transfer-owner`, body, await kit.token('qc'))).status).toBe(403)
    expect((await post(`/vehicles/${id}/transfer-owner`, body, await kit.token('customer'))).status).toBe(403)
    const foreign = await insertVehicle(null, SEED.otherOrgId)
    expect((await post(`/vehicles/${foreign}/transfer-owner`, body)).status).toBe(404)
    const theirs = ulid()
    await asPlatform(
      kit,
      sql`insert into customers (id, org_id, name, phone) values (${theirs}, ${SEED.otherOrgId}, 'Elsewhere', '+966551230987')`,
    )
    expect((await post(`/vehicles/${id}/transfer-owner`, { ...body, customerId: theirs })).status).toBe(404)
  })
})

describe('a reminder for declined work', () => {
  async function declinedOn(vehicleId: string | null, orgId: string = SEED.orgId): Promise<string> {
    const id = ulid()
    const estimateId = ulid()
    const branchId = orgId === SEED.orgId ? SEED.mainBranchId : null
    await asPlatform(
      kit,
      sql`insert into estimates (id, org_id, branch_id, code, customer_name, vehicle_label)
          values (${estimateId}, ${orgId}, ${branchId}, ${`EST-${id.slice(-8)}`}, 'Declining Customer', 'Toyota Camry 2022')`,
    )
    await asPlatform(
      kit,
      sql`insert into declined_jobs (id, org_id, branch_id, estimate_id, customer_name, vehicle_id, vehicle_label,
                                     description, reason_category, safety_severity, value_halalas, status)
          values (${id}, ${orgId}, ${branchId}, ${estimateId}, 'Declining Customer',
                  ${vehicleId}, 'Toyota Camry 2022', 'Rear brake pads', 'price', 'recommended', 42000, 'declined')`,
    )
    return id
  }
  const remind = (vehicleId: string, sourceId?: string) =>
    post('/service-reminders', {
      vehicleId, serviceType: 'Rear brake pads', dueKm: 49_200, dueDate: inDays(30), createdFrom: 'declined_job',
      ...(sourceId ? { sourceId } : {}),
    })

  it('is set once per line until it is closed, and names the line it is for', async () => {
    const vehicleId = await insertVehicle(await insertCustomer(kit))
    const line = await declinedOn(vehicleId)
    const made = await remind(vehicleId, line)
    expect(made.status, made.raw).toBe(201)
    expect(made.body).toMatchObject({ createdFrom: 'declined_job', sourceId: line, status: 'pending', dueKm: 49_200 })
    expect((await remind(vehicleId, line)).status).toBe(409)
    const closed = await call(kit.app, 'PATCH', `/service-reminders/${made.body.id}/status`, owner, {
      status: 'dismissed', version: made.body.version,
    })
    expect(closed.status, closed.raw).toBe(200)
    expect((await remind(vehicleId, line)).status).toBe(201)
  })

  it('refuses a line of another car, of another workshop, or none', async () => {
    const vehicleId = await insertVehicle(await insertCustomer(kit))
    const other = await insertVehicle(await insertCustomer(kit))
    expect((await remind(vehicleId, await declinedOn(other))).status).toBe(422)
    expect((await remind(vehicleId, await declinedOn(null, SEED.otherOrgId))).status).toBe(404)
    expect((await remind(vehicleId)).status).toBe(400)
  })
})

describe('texting the owner about a paper', () => {
  const file = async (vehicleId: string, kind = 'insurance', expiresOn = inDays(20)) => {
    const made = await post('/vehicle-documents', { vehicleId, kind, expiresOn })
    expect(made.status, made.raw).toBe(201)
    return made.body._id as string
  }
  const list = async (vehicleId: string) =>
    (await call(kit.app, 'GET', `/vehicle-documents?vehicleId=${vehicleId}`, owner)).body as {
      _id: string; lastRemindedAt: string | null; reminderText: string
    }[]
  const remind = (id: string, app: FastifyInstance = liveApp, bearer = owner) =>
    post(`/vehicle-documents/${id}/remind`, undefined, bearer, app)

  it('sends one text in both languages, says when, and starts over when the date changes', async () => {
    const vehicleId = await insertVehicle(await insertCustomer(kit))
    const id = await file(vehicleId)
    const [before] = await list(vehicleId)
    expect(before!.lastRemindedAt).toBeNull()
    sent.length = 0

    const done = await remind(id)
    expect(done.status, done.raw).toBe(200)
    expect(done.body.mock).toBe(false)
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ channel: 'sms', reference: { entity: 'vehicle_document', id } })
    expect(sent[0]!.body).toBe(before!.reminderText)
    expect(sent[0]!.body).toContain(`VP${vehicleId.slice(-6)}`)
    expect(sent[0]!.body).toContain(inDays(20))
    expect(sent[0]!.body).toContain('التأمين')
    expect((await list(vehicleId))[0]!.lastRemindedAt).toBe(done.body.lastRemindedAt)

    expect((await remind(id)).status, 'a second press the same day').toBe(409)
    expect(sent).toHaveLength(1)

    const edit = (body: Record<string, unknown>) => call(kit.app, 'PATCH', `/vehicle-documents/${id}`, owner, body)
    expect((await edit({ expiresOn: inDays(20), notes: 'same date' })).status).toBe(200)
    expect((await list(vehicleId))[0]!.lastRemindedAt).not.toBeNull()
    expect((await edit({ expiresOn: inDays(25) })).status).toBe(200)
    expect((await list(vehicleId))[0]!.lastRemindedAt).toBeNull()
  })

  it('does not count a text to the old owner as one to the new', async () => {
    const vehicleId = await insertVehicle(await insertCustomer(kit))
    const id = await file(vehicleId)
    const reminded = async () => (await list(vehicleId))[0]!.lastRemindedAt

    expect((await remind(id)).status).toBe(200)
    const moved = await post(`/vehicles/${vehicleId}/transfer-owner`, { customerId: await insertCustomer(kit), date: inDays(0) })
    expect(moved.status, moved.raw).toBe(200)
    expect(await reminded()).toBeNull()

    expect((await remind(id)).status, 'the new owner has had none').toBe(200)
    const change = (body: Record<string, unknown>) => call(kit.app, 'PATCH', `/vehicles/${vehicleId}`, owner, body)
    expect((await change({ color: 'White' })).status).toBe(200)
    expect(await reminded(), 'the same owner').not.toBeNull()
    expect((await change({ customerId: await insertCustomer(kit) })).status).toBe(200)
    expect(await reminded(), 'an owner changed on the form').toBeNull()
  })

  it('leaves nothing marked as sent when nothing was', async () => {
    const vehicleId = await insertVehicle(await insertCustomer(kit))
    const id = await file(vehicleId)
    expect((await remind(id, kit.app)).status, 'no provider').toBe(503)
    const simulated = await remind(id, kit.mockApp)
    expect(simulated.body).toEqual({ _id: id, mock: true, lastRemindedAt: null })
    providerDown = true
    const failed = await remind(id)
    providerDown = false
    expect(failed.status).toBe(503)
    expect(failed.body.error.messages.ar).toBeTruthy()
    expect((await list(vehicleId))[0]!.lastRemindedAt).toBeNull()
  })

  it('respects the customer who turned these texts off, and a car with nobody to text', async () => {
    const customerId = await insertCustomer(kit)
    await asPlatform(
      kit,
      sql`insert into customer_notification_preferences (id, org_id, customer_id, channel, event, enabled)
          values (${ulid()}, ${SEED.orgId}, ${customerId}, 'sms', 'service', false)`,
    )
    sent.length = 0
    for (const linked of [customerId, null]) {
      const refused = await remind(await file(await insertVehicle(linked)))
      expect(refused.status, refused.raw).toBe(422)
      expect(refused.body.error.messages.ar).toBeTruthy()
    }
    expect(sent).toHaveLength(0)
  })

  it('is for staff who may change vehicles, inside their own workshop', async () => {
    const id = await file(await insertVehicle(await insertCustomer(kit)))
    expect((await remind(id, liveApp, await kit.token('qc'))).status).toBe(403)
    expect((await remind(id, liveApp, await kit.token('customer'))).status).toBe(403)
    expect((await remind(id, liveApp, await kit.token('owner', { orgId: SEED.otherOrgId }))).status).toBe(404)
  })
})
