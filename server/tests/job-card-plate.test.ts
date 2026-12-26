/** BOARD-006 · a job card carries its linked vehicle's plate, and the customer
 *  register can be read for a page of cards by id.
 *
 *  - The plate is on the list and the detail, from the live vehicle record.
 *  - A card with no vehicle, a deleted one, or another organization's says null.
 *  - The phone is never on the card. `GET /customers?filter[id]=` serves it to
 *    a role that may read contacts, without it to a technician, not at all to
 *    a role without the register, and never another organization's customer. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
const PHONE = '+966554821190'

async function asOrg(orgId: string, statement: ReturnType<typeof sql>): Promise<void> {
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    await tx.execute(statement)
  })
}

async function customer(orgId: string, name: string, phone: string): Promise<string> {
  const id = ulid()
  await asOrg(orgId, sql`insert into customers (id, org_id, name, phone) values (${id}, ${orgId}, ${name}, ${phone})`)
  return id
}
async function vehicle(orgId: string, plate: string): Promise<string> {
  const id = ulid()
  await asOrg(orgId, sql`insert into vehicles (id, org_id, plate, make_model) values (${id}, ${orgId}, ${plate}, 'Toyota Camry')`)
  return id
}
async function card(code: string, vehicleId: string | null, customerId: string | null = null): Promise<void> {
  await asOrg(SEED.orgId, sql`
    insert into job_cards (id, org_id, branch_id, code, customer_name, vehicle_label, service, status, stage, vehicle_id, customer_id)
    values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, ${code}, 'Plate Fixture', 'Toyota Camry', 'general', 'in_progress', 'repair', ${vehicleId}, ${customerId})`)
}
async function get(role: Parameters<Harness['token']>[0], url: string) {
  return harness.app.inject({
    method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${await harness.token(role)}` },
  })
}

let customerId: string
let neighbourCustomerId: string

beforeAll(async () => {
  harness = await startHarness()
  customerId = await customer(SEED.orgId, 'Plate Owner', PHONE)
  neighbourCustomerId = await customer(SEED.otherOrgId, 'Neighbour Owner', '+966554821191')
  await card('PLT-1', await vehicle(SEED.orgId, 'QQA 4821'), customerId)
  await card('PLT-2', null)
  const gone = await vehicle(SEED.orgId, 'QQA 4822')
  await card('PLT-3', gone)
  await asOrg(SEED.orgId, sql`update vehicles set deleted_at = now() where id = ${gone}`)
}, 120_000)

afterAll(async () => { await harness?.close() })

describe('the plate on a job card', () => {
  it('is on the detail and the list, for a role with no vehicle register too', async () => {
    expect((await get('parts', '/jobs/PLT-1')).json()).toMatchObject({ plate: 'QQA 4821' })
    const list = (await get('owner', '/jobs?sort=createdAt:desc&pageSize=200')).json() as { rows: { id: string; plate: string | null }[] }
    expect(list.rows.find((row) => row.id === 'PLT-1')?.plate).toBe('QQA 4821')
  })

  it('is null with no vehicle and with a deleted one', async () => {
    expect((await get('owner', '/jobs/PLT-2')).json().plate).toBeNull()
    expect((await get('owner', '/jobs/PLT-3')).json().plate).toBeNull()
  })

  it('leaves the customer’s phone off the card', async () => {
    expect((await get('owner', '/jobs/PLT-1')).body).not.toContain('482 1190')
    expect((await get('owner', '/jobs/PLT-1')).body).not.toContain(PHONE)
  })
})

describe('customers read by id', () => {
  const byId = (id: string) => `/customers?filter%5Bid%5D=${id}`

  it('serves the phone to a role that may read contacts, and only the rows asked for', async () => {
    const body = (await get('advisor', byId(customerId))).json() as { rows: { _id: string; phone: string }[] }
    expect(body.rows.map((row) => row._id)).toEqual([customerId])
    expect(body.rows[0]!.phone.replace(/\s/g, '')).toBe(PHONE)
  })

  it('sends a technician no phone, and refuses a role without the register', async () => {
    const technician = await get('technician', byId(customerId))
    expect(technician.body.replace(/\s/g, '')).not.toContain(PHONE)
    expect((await get('parts', byId(customerId))).statusCode).toBe(403)
  })

  it('returns nothing for another organization’s customer', async () => {
    expect((await get('owner', byId(neighbourCustomerId))).json().rows).toEqual([])
  })
})
