/** Call logs and the follow-up queue (BLK-013 pack R).
 *
 *  `CallCenter` and `CallCenter.Logs` were honest gap states naming a
 *  `callLogs` collection that did not exist. It does now (`drizzle/0037`), and
 *  this suite is the proof of what it promises, beyond ordinary CRUD:
 *
 *   1. **Server-owned facts.** The agent is the principal, the code is the
 *      org's CALL sequence, the duration is ended − started, and every link's
 *      snapshot is read from the linked row. A body that posts any of those is
 *      ignored, and a test posts all of them.
 *   2. **Same-org links.** A customer, vehicle, appointment or job card from
 *      another organization is a 404 — the same answer as one that does not
 *      exist — and nothing is written.
 *   3. **RBAC exactly as the matrix says.** Only `callcenter` (and `test`)
 *      record calls; owner and manager view and export; advisor and front desk
 *      view; nobody else reads the log at all. No cell of the matrix moved.
 *   4. **The lifecycle.** logged → follow_up_required → resolved, and resolved
 *      is final.
 *   5. **The tenant boundary** — 404, never 403, on a neighbour's ids.
 *   6. **The database backstop** — every CHECK refuses a raw insert.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { RoleId } from '@salis/contract'
import { systemPrincipal, withTenant } from '../src/db/tenant'
import { dateUS } from '../src/present'
import { riyadhToday } from '../src/routes/payables'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness

const AGENT = '01JCALLAGENT00000000000001'
const AGENT_TWO = '01JCALLAGENT00000000000002'
const NEIGHBOUR_AGENT = '01JCALLNEIGHBOUR0000000001'

interface CallRow {
  _id: string
  _version: number
  id: string
  code: string
  direction: string
  phone: string
  disposition: string
  status: string
  customerId: string | null
  customerName: string
  vehicleId: string | null
  vehicleLabel: string
  appointmentId: string | null
  appointmentLabel: string
  jobCardId: string | null
  jobCode: string
  agentId: string
  agentName: string
  startedAt: string
  endedAt: string | null
  durationSeconds: number | null
  notes: string
  followUpDue: string | null
  resolvedAt: string | null
}

interface FollowUps {
  on: string
  overdue: number
  dueToday: number
  total: number
  truncated: boolean
  rows: CallRow[]
}

const agent = () => h.token('callcenter', { sub: AGENT, name: 'Noura Agent' })
const agentTwo = () => h.token('callcenter', { sub: AGENT_TWO, name: 'Second Agent' })
const neighbour = (role: RoleId = 'callcenter') =>
  h.token(role, { sub: NEIGHBOUR_AGENT, orgId: SEED.otherOrgId, branchId: SEED.otherBranchId, name: 'Neighbour' })

function req(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  bearer: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()

async function logCall(bearer: string, body: Record<string, unknown> = {}): Promise<CallRow> {
  const response = await req('POST', '/call-logs', bearer, {
    direction: 'inbound',
    phone: '+966 55 210 4471',
    startedAt: minutesAgo(10),
    ...body,
  })
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as CallRow
}

function errorOf(response: { json(): unknown }) {
  return (response.json() as { error: { code: string; field?: string; message: string } }).error
}

/* A customer with a vehicle, an appointment and a job card of their own, plus
 * a second customer — created through the API by the owner, so every link the
 * suite uses is a real row of the primary organization. */
let customerA: { id: string; name: string }
let customerB: { id: string; name: string }
let vehicleA: string
let vehicleB: string
let appointmentA: string
let jobA: { id: string; code: string }

async function created(response: { statusCode: number; body: string; json(): unknown }) {
  expect(response.statusCode, response.body).toBe(201)
  return response.json() as Record<string, unknown>
}

beforeAll(async () => {
  h = await startHarness()
  const owner = await h.token('owner')

  const a = await created(await req('POST', '/customers', owner, { name: 'Call Customer A', phone: '0551112222' }))
  const b = await created(await req('POST', '/customers', owner, { name: 'Call Customer B', phone: '0553334444' }))
  customerA = { id: a._id as string, name: 'Call Customer A' }
  customerB = { id: b._id as string, name: 'Call Customer B' }

  vehicleA = (
    await created(
      await req('POST', '/vehicles', owner, { plate: 'CAL 1001', makeModel: 'Toyota Camry 2022', customerId: customerA.id }),
    )
  )._id as string
  vehicleB = (
    await created(
      await req('POST', '/vehicles', owner, { plate: 'CAL 2002', makeModel: 'Nissan Patrol 2021', customerId: customerB.id }),
    )
  )._id as string

  appointmentA = (
    await created(
      await req('POST', '/appointments', owner, {
        scheduledDate: '2031-03-04',
        timeLabel: '10:30 AM',
        startMinute: 630,
        durationMins: 60,
        customerId: customerA.id,
        customerName: customerA.name,
        vehicleId: vehicleA,
        vehicleLabel: 'Toyota Camry 2022',
        plate: 'CAL 1001',
        serviceLabel: 'Oil change',
        bay: 'Call Bay 1',
      }),
    )
  )._id as string

  const job = await created(
    await req('POST', '/jobs', owner, {
      customerId: customerA.id,
      customerName: customerA.name,
      vehicleId: vehicleA,
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
    }),
  )
  jobA = { id: job._id as string, code: job.id as string }
}, 120_000)

afterAll(async () => {
  await h?.close()
})

/* ------------------------------------------------------------------- CRUD */

describe('call logs · CRUD through the generic router', () => {
  it('creates a call with a CALL code, the principal as agent and a derived duration', async () => {
    const bearer = await agent()
    const started = minutesAgo(12)
    const ended = new Date(new Date(started).getTime() + 185_500).toISOString()
    const response = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '  +966 55 000 1111 ',
      disposition: 'answered',
      startedAt: started,
      endedAt: ended,
      notes: 'Asked about brake pads',
      /* Every one of these is the server's, and must be ignored. */
      agentId: '01JFORGEDAGENT000000000001',
      agentName: 'Somebody Else',
      durationSeconds: 99_999,
      customerName: 'Forged Name',
      resolvedAt: new Date().toISOString(),
    })
    expect(response.statusCode, response.body).toBe(201)
    const row = response.json() as CallRow
    expect(row.code).toMatch(/^CALL-\d{4}-\d{4}$/)
    expect(row.id).toBe(row.code)
    expect(row.agentId).toBe(AGENT)
    expect(row.agentName).toBe('Noura Agent')
    expect(row.durationSeconds).toBe(185)
    expect(row.customerName).toBe('')
    expect(row.resolvedAt).toBeNull()
    expect(row.status).toBe('logged')
    expect(row.phone).toBe('+966 55 000 1111')
    expect(row.startedAt).toBe(started)
    expect(row.endedAt).toBe(ended)
  })

  it('has no duration when no end time was logged — unknown, not zero', async () => {
    const row = await logCall(await agent())
    expect(row.endedAt).toBeNull()
    expect(row.durationSeconds).toBeNull()
  })

  it('reads a call by ULID and by code, and edits it under If-Match', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { notes: 'first' })

    const byId = await req('GET', `/call-logs/${row._id}`, bearer)
    expect(byId.statusCode, byId.body).toBe(200)
    const byCode = await req('GET', `/call-logs/${row.code}`, bearer)
    expect(byCode.statusCode, byCode.body).toBe(200)
    expect((byCode.json() as CallRow)._id).toBe(row._id)

    const ended = new Date(new Date(row.startedAt).getTime() + 60_000).toISOString()
    const patched = await req(
      'PATCH',
      `/call-logs/${row._id}`,
      bearer,
      { notes: 'second', endedAt: ended, disposition: 'voicemail' },
      { 'if-match-version': String(row._version) },
    )
    expect(patched.statusCode, patched.body).toBe(200)
    const after = patched.json() as CallRow
    expect(after._version).toBe(row._version + 1)
    expect(after.notes).toBe('second')
    expect(after.disposition).toBe('voicemail')
    expect(after.durationSeconds).toBe(60)

    /* A stale version is refused rather than silently overwriting. */
    const stale = await req(
      'PATCH',
      `/call-logs/${row._id}`,
      bearer,
      { notes: 'third' },
      { 'if-match-version': String(row._version) },
    )
    expect(stale.statusCode, stale.body).toBe(409)
  })

  it('keeps the facts of the call fixed after creation', async () => {
    const bearer = await agent()
    const row = await logCall(bearer)
    const patched = await req('PATCH', `/call-logs/${row._id}`, bearer, {
      direction: 'outbound',
      phone: '0500000000',
      startedAt: minutesAgo(500),
    })
    expect(patched.statusCode, patched.body).toBe(200)
    const after = patched.json() as CallRow
    expect(after.direction).toBe(row.direction)
    expect(after.phone).toBe(row.phone)
    expect(after.startedAt).toBe(row.startedAt)
  })

  it('soft-deletes, and the list no longer shows the call', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { phone: '0590000001' })
    const deleted = await req('DELETE', `/call-logs/${row._id}`, bearer)
    expect([200, 204]).toContain(deleted.statusCode)
    const list = await req('GET', '/call-logs?q=0590000001', bearer)
    expect((list.json() as { rows: CallRow[] }).rows).toHaveLength(0)
    expect((await req('GET', `/call-logs/${row._id}`, bearer)).statusCode).toBe(404)
  })

  it('searches phone, customer name and notes server-side', async () => {
    const bearer = await agent()
    await logCall(bearer, { phone: '0597770001', notes: 'zebra-crossing complaint', customerId: customerB.id })

    const byPhone = await req('GET', '/call-logs?q=0597770001', bearer)
    expect((byPhone.json() as { rows: CallRow[] }).rows).toHaveLength(1)
    const byNotes = await req('GET', '/call-logs?q=zebra-crossing', bearer)
    expect((byNotes.json() as { rows: CallRow[] }).rows).toHaveLength(1)
    const byCustomer = await req('GET', `/call-logs?q=${encodeURIComponent('Call Customer B')}`, bearer)
    expect((byCustomer.json() as { rows: CallRow[] }).rows.length).toBeGreaterThanOrEqual(1)
  })

  it('filters by status, direction and agent, and refuses an unknown filter', async () => {
    const one = await agent()
    const two = await agentTwo()
    await logCall(two, { direction: 'outbound', phone: '0598880001' })

    const outbound = await req('GET', '/call-logs?filter[direction]=outbound&pageSize=200', one)
    expect(outbound.statusCode, outbound.body).toBe(200)
    const outRows = (outbound.json() as { rows: CallRow[] }).rows
    expect(outRows.length).toBeGreaterThanOrEqual(1)
    expect(outRows.every((r) => r.direction === 'outbound')).toBe(true)

    const mine = await req('GET', `/call-logs?filter[agentId]=${AGENT_TWO}&pageSize=200`, one)
    const mineRows = (mine.json() as { rows: CallRow[] }).rows
    expect(mineRows.length).toBeGreaterThanOrEqual(1)
    expect(mineRows.every((r) => r.agentId === AGENT_TWO)).toBe(true)

    const logged = await req('GET', '/call-logs?filter[status]=logged&pageSize=200', one)
    expect((logged.json() as { rows: CallRow[] }).rows.every((r) => r.status === 'logged')).toBe(true)

    const unknown = await req('GET', '/call-logs?filter[agentName]=x', one)
    expect(unknown.statusCode).toBe(400)
  })

  it('lists newest call first by default', async () => {
    const bearer = await agent()
    const list = await req('GET', '/call-logs?pageSize=200', bearer)
    const rows = (list.json() as { rows: CallRow[] }).rows
    const times = rows.map((r) => r.startedAt)
    expect(times).toEqual([...times].sort().reverse())
  })

  it('exports CSV for a manager', async () => {
    const response = await req('GET', '/call-logs/export', await h.token('manager'))
    expect(response.statusCode, response.body).toBe(200)
    expect(response.headers['content-type']).toMatch(/csv/)
  })
})

/* ------------------------------------------------------------------- RBAC */

describe('call logs · RBAC is the matrix, unchanged', () => {
  it('owner and manager view and export but cannot record or edit a call', async () => {
    const row = await logCall(await agent())
    for (const role of ['owner', 'manager'] as const) {
      const bearer = await h.token(role)
      expect((await req('GET', '/call-logs', bearer)).statusCode, role).toBe(200)
      expect((await req('GET', '/call-logs/export', bearer)).statusCode, role).toBe(200)
      const post = await req('POST', '/call-logs', bearer, {
        direction: 'inbound',
        phone: '0551234567',
        startedAt: minutesAgo(1),
      })
      expect(post.statusCode, role).toBe(403)
      expect((await req('PATCH', `/call-logs/${row._id}`, bearer, { notes: 'x' })).statusCode, role).toBe(403)
      expect((await req('DELETE', `/call-logs/${row._id}`, bearer)).statusCode, role).toBe(403)
    }
  })

  it('advisor and front desk view only', async () => {
    const row = await logCall(await agent())
    for (const role of ['advisor', 'frontdesk'] as const) {
      const bearer = await h.token(role)
      expect((await req('GET', '/call-logs', bearer)).statusCode, role).toBe(200)
      expect((await req('GET', '/call-center/follow-ups?on=2030-01-01', bearer)).statusCode, role).toBe(200)
      const post = await req('POST', '/call-logs', bearer, {
        direction: 'inbound',
        phone: '0551234567',
        startedAt: minutesAgo(1),
      })
      expect(post.statusCode, role).toBe(403)
      expect((await req('PATCH', `/call-logs/${row._id}`, bearer, { notes: 'x' })).statusCode, role).toBe(403)
      expect((await req('GET', '/call-logs/export', bearer)).statusCode, role).toBe(403)
    }
  })

  it('every role without callcenter:v is refused the log and the queue', async () => {
    for (const role of ['technician', 'qc', 'parts', 'accountant', 'hr', 'procurement', 'supplier', 'customer'] as const) {
      const bearer = await h.token(role)
      expect((await req('GET', '/call-logs', bearer)).statusCode, role).toBe(403)
      expect((await req('GET', '/call-center/follow-ups?on=2030-01-01', bearer)).statusCode, role).toBe(403)
    }
  })
})

/* ------------------------------------------------------------- validation */

describe('call logs · validation names the field', () => {
  it('refuses an end before the start', async () => {
    const response = await req('POST', '/call-logs', await agent(), {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(5),
      endedAt: minutesAgo(10),
    })
    expect(response.statusCode, response.body).toBe(422)
    expect(errorOf(response).field).toBe('endedAt')
  })

  it('refuses an end before the start on an edit too', async () => {
    const bearer = await agent()
    const row = await logCall(bearer)
    const response = await req('PATCH', `/call-logs/${row._id}`, bearer, { endedAt: minutesAgo(60) })
    expect(response.statusCode, response.body).toBe(422)
    expect(errorOf(response).field).toBe('endedAt')
  })

  it('refuses a start more than five minutes in the future, and allows ordinary clock skew', async () => {
    const bearer = await agent()
    const future = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    })
    expect(future.statusCode, future.body).toBe(422)
    expect(errorOf(future).field).toBe('startedAt')

    const skewed = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: new Date(Date.now() + 60_000).toISOString(),
    })
    expect(skewed.statusCode, skewed.body).toBe(201)
  })

  it('refuses a follow-up with no due date, on create and on edit', async () => {
    const bearer = await agent()
    const create = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(1),
      status: 'follow_up_required',
    })
    expect(create.statusCode, create.body).toBe(422)
    expect(errorOf(create).field).toBe('followUpDue')

    const row = await logCall(bearer)
    const edit = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: 'follow_up_required' })
    expect(edit.statusCode, edit.body).toBe(422)
    expect(errorOf(edit).field).toBe('followUpDue')

    /* And an open follow-up cannot have its date taken away. */
    const open = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2030-02-02' })
    const cleared = await req('PATCH', `/call-logs/${open._id}`, bearer, { followUpDue: null })
    expect(cleared.statusCode, cleared.body).toBe(422)
    expect(errorOf(cleared).field).toBe('followUpDue')
  })

  it('refuses a vehicle, appointment or job card belonging to a different customer', async () => {
    const bearer = await agent()
    const vehicle = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(1),
      customerId: customerA.id,
      vehicleId: vehicleB,
    })
    expect(vehicle.statusCode, vehicle.body).toBe(422)
    expect(errorOf(vehicle).field).toBe('vehicleId')

    const job = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(1),
      customerId: customerB.id,
      jobCardId: jobA.id,
    })
    expect(job.statusCode, job.body).toBe(422)
    expect(errorOf(job).field).toBe('jobCardId')

    /* Changing the customer on a call that already carries A's appointment. */
    const row = await logCall(bearer, { appointmentId: appointmentA })
    const moved = await req('PATCH', `/call-logs/${row._id}`, bearer, { customerId: customerB.id })
    expect(moved.statusCode, moved.body).toBe(422)
    expect(errorOf(moved).field).toBe('appointmentId')
  })

  it('refuses an unknown status or disposition as a bad request', async () => {
    const bearer = await agent()
    const row = await logCall(bearer)
    const status = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: 'archived' })
    expect(status.statusCode, status.body).toBe(400)
    expect(errorOf(status).field).toBe('status')
    const disposition = await req('POST', '/call-logs', bearer, {
      direction: 'sideways',
      phone: '0551234567',
      startedAt: minutesAgo(1),
    })
    expect(disposition.statusCode, disposition.body).toBe(400)
  })
})

/* ------------------------------------------------------------------ links */

describe('call logs · links are same-org and their labels come from the row', () => {
  it('fills every snapshot from the linked rows, never from the body', async () => {
    const row = await logCall(await agent(), {
      customerId: customerA.id,
      vehicleId: vehicleA,
      appointmentId: appointmentA,
      jobCardId: jobA.id,
      vehicleLabel: 'Forged',
      jobCode: 'FORGED',
    })
    expect(row.customerId).toBe(customerA.id)
    expect(row.customerName).toBe(customerA.name)
    expect(row.vehicleLabel).toBe('Toyota Camry 2022 · CAL 1001')
    expect(row.appointmentLabel).toBe('2031-03-04 10:30 AM')
    expect(row.jobCode).toBe(jobA.code)
  })

  it('adopts the customer the linked records agree on', async () => {
    const row = await logCall(await agent(), { vehicleId: vehicleA, jobCardId: jobA.id })
    expect(row.customerId).toBe(customerA.id)
    expect(row.customerName).toBe(customerA.name)
  })

  it('clears a snapshot when its link is set to null', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { customerId: customerA.id, jobCardId: jobA.id })
    const patched = await req('PATCH', `/call-logs/${row._id}`, bearer, { jobCardId: null })
    expect(patched.statusCode, patched.body).toBe(200)
    const after = patched.json() as CallRow
    expect(after.jobCardId).toBeNull()
    expect(after.jobCode).toBe('')
    expect(after.customerName).toBe(customerA.name)
  })

  it("refuses another organization's customer with 404, and writes nothing", async () => {
    const foreign = await req('POST', '/customers', await neighbour('owner'), {
      name: 'Neighbour Customer',
      phone: '0556667777',
    })
    expect(foreign.statusCode, foreign.body).toBe(201)
    const foreignId = (foreign.json() as { _id: string })._id

    const bearer = await agent()
    const before = (await req('GET', '/call-logs?pageSize=1', bearer)).json() as { page: { total: number } }
    const response = await req('POST', '/call-logs', bearer, {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(1),
      customerId: foreignId,
    })
    expect(response.statusCode, response.body).toBe(404)
    const after = (await req('GET', '/call-logs?pageSize=1', bearer)).json() as { page: { total: number } }
    expect(after.page.total).toBe(before.page.total)
  })

  it('refuses a soft-deleted link with 404', async () => {
    const owner = await h.token('owner')
    const gone = await created(await req('POST', '/customers', owner, { name: 'Gone Customer', phone: '0559990000' }))
    const del = await req('DELETE', `/customers/${gone._id as string}`, owner)
    expect([200, 204]).toContain(del.statusCode)
    const response = await req('POST', '/call-logs', await agent(), {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(1),
      customerId: gone._id,
    })
    expect(response.statusCode, response.body).toBe(404)
  })

  it('refuses an unknown vehicle id with 404', async () => {
    const response = await req('POST', '/call-logs', await agent(), {
      direction: 'inbound',
      phone: '0551234567',
      startedAt: minutesAgo(1),
      vehicleId: ulid(),
    })
    expect(response.statusCode, response.body).toBe(404)
  })
})

/* ------------------------------------------------------------ transitions */

describe('call logs · the lifecycle', () => {
  it('moves logged → follow_up_required → resolved and stamps the resolution', async () => {
    const bearer = await agent()
    const row = await logCall(bearer)
    const follow = await req('PATCH', `/call-logs/${row._id}`, bearer, {
      status: 'follow_up_required',
      followUpDue: '2030-05-05',
    })
    expect(follow.statusCode, follow.body).toBe(200)
    expect((follow.json() as CallRow).resolvedAt).toBeNull()

    const resolved = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: 'resolved' })
    expect(resolved.statusCode, resolved.body).toBe(200)
    expect((resolved.json() as CallRow).resolvedAt).not.toBeNull()

    const [stored] = await withTenant(h.handle.db, systemPrincipal(SEED.orgId, AGENT), (tx) =>
      tx.execute(sql`select resolved_by from call_logs where id = ${row._id}`),
    ) as unknown as { resolved_by: string }[]
    expect(stored?.resolved_by).toBe(AGENT)
  })

  it('refuses to reopen a resolved call — resolved is final', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'resolved' })
    expect(row.resolvedAt).not.toBeNull()
    for (const to of ['logged', 'follow_up_required']) {
      const response = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: to, followUpDue: '2030-01-01' })
      expect(response.statusCode, `${to}: ${response.body}`).toBe(422)
      expect(errorOf(response).field).toBe('status')
      expect(errorOf(response).message).toContain('resolved is final.')
    }
  })

  it('refuses follow_up_required → logged', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2030-01-01' })
    const response = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: 'logged' })
    expect(response.statusCode, response.body).toBe(422)
  })

  it('refuses an illegal bulk move with 422', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'resolved' })
    const response = await req('POST', '/call-logs/bulk-update', bearer, {
      ids: [row._id],
      patch: { status: 'logged' },
    })
    expect(response.statusCode, response.body).toBe(422)
  })
})

/* -------------------------------------------------------------- isolation */

describe('call logs · the tenant boundary', () => {
  it("a neighbour sees none of the primary org's calls, and gets 404 — not 403 — on their ids", async () => {
    const row = await logCall(await agent(), { status: 'follow_up_required', followUpDue: '2029-12-31' })
    const other = await neighbour()

    const list = await req('GET', '/call-logs?pageSize=200', other)
    expect(list.statusCode, list.body).toBe(200)
    expect((list.json() as { rows: CallRow[] }).rows).toHaveLength(0)

    expect((await req('GET', `/call-logs/${row._id}`, other)).statusCode).toBe(404)
    expect((await req('GET', `/call-logs/${row.code}`, other)).statusCode).toBe(404)
    expect((await req('PATCH', `/call-logs/${row._id}`, other, { notes: 'x' })).statusCode).toBe(404)
    expect((await req('DELETE', `/call-logs/${row._id}`, other)).statusCode).toBe(404)

    const queue = await req('GET', '/call-center/follow-ups?on=2030-01-01', other)
    expect(queue.statusCode, queue.body).toBe(200)
    expect((queue.json() as FollowUps).rows).toHaveLength(0)
    expect((queue.json() as FollowUps).total).toBe(0)
  })

  it("a neighbour's own call gets its own CALL series and stays theirs", async () => {
    const theirs = await logCall(await neighbour(), { phone: '0561112222' })
    expect(theirs.code).toMatch(/^CALL-\d{4}-0001$/)
    expect((await req('GET', `/call-logs/${theirs._id}`, await agent())).statusCode).toBe(404)
  })
})

/* -------------------------------------------------------- follow-up queue */

describe('GET /call-center/follow-ups', () => {
  it('counts overdue and due-today, excludes future and resolved, and orders by due date', async () => {
    const on = '2032-06-15'
    const bearer = await agent()
    const before = (await req('GET', `/call-center/follow-ups?on=${on}`, bearer)).json() as FollowUps

    const overdueLate = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2032-06-14' })
    const overdueEarly = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2032-06-01' })
    const today = await logCall(bearer, { status: 'follow_up_required', followUpDue: on })
    const future = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2032-06-16' })
    const resolved = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2032-06-10' })
    expect(
      (await req('PATCH', `/call-logs/${resolved._id}`, bearer, { status: 'resolved' })).statusCode,
    ).toBe(200)

    const response = await req('GET', `/call-center/follow-ups?on=${on}`, bearer)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as FollowUps
    expect(body.on).toBe(on)
    expect(typeof body.overdue).toBe('number')
    expect(typeof body.dueToday).toBe('number')
    expect(body.overdue - before.overdue).toBe(2)
    expect(body.dueToday - before.dueToday).toBe(1)
    expect(body.total).toBe(body.overdue + body.dueToday)
    expect(body.truncated).toBe(false)

    const ids = body.rows.map((r) => r._id)
    expect(ids).toContain(overdueLate._id)
    expect(ids).toContain(overdueEarly._id)
    expect(ids).toContain(today._id)
    expect(ids).not.toContain(future._id)
    expect(ids).not.toContain(resolved._id)
    expect(ids.indexOf(overdueEarly._id)).toBeLessThan(ids.indexOf(overdueLate._id))
    expect(ids.indexOf(overdueLate._id)).toBeLessThan(ids.indexOf(today._id))
    const dues = body.rows.map((r) => r.followUpDue!)
    expect(dues).toEqual([...dues].sort())
  })

  it('requires an explicit calendar date', async () => {
    const bearer = await agent()
    expect((await req('GET', '/call-center/follow-ups', bearer)).statusCode).toBe(400)
    expect((await req('GET', '/call-center/follow-ups?on=tomorrow', bearer)).statusCode).toBe(400)
  })

  it('serves rows in the list wire shape', async () => {
    const bearer = await agent()
    await logCall(bearer, { status: 'follow_up_required', followUpDue: '2020-01-01', customerId: customerA.id })
    const body = (await req('GET', '/call-center/follow-ups?on=2020-01-01', bearer)).json() as FollowUps
    const row = body.rows.find((r) => r.customerId === customerA.id)!
    expect(row.code).toMatch(/^CALL-/)
    expect(row.customerName).toBe(customerA.name)
    expect(typeof row._version).toBe('number')
  })
})

/* ------------------------------------------------- derived CRM follow-up task */

describe('call logs · a follow-up is a CRM task too', () => {
  interface TaskRow {
    _id: string
    title: string
    assigned: string
    due: string
    status: string
    type: string
  }

  /** The derived tasks for one call, read through the CRM collection by the
   *  owner (the callcenter role holds no `crm` permission). */
  async function tasksFor(code: string): Promise<TaskRow[]> {
    const list = await req('GET', `/crm/tasks?q=${encodeURIComponent(code)}&pageSize=200`, await h.token('owner'))
    expect(list.statusCode, list.body).toBe(200)
    return (list.json() as { rows: TaskRow[] }).rows.filter(
      (row) => row.type === 'call_follow_up' && row.title.endsWith(` · ${code}`),
    )
  }

  it('creates one task, linked by customer name and due date, when a follow-up is requested', async () => {
    const row = await logCall(await agent(), {
      customerId: customerA.id,
      status: 'follow_up_required',
      followUpDue: '2033-01-10',
    })
    const tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!.title).toBe(`Follow up ${customerA.name} · ${row.code}`)
    /* The collection presents `due` as its display string (`dateUS`). */
    expect(tasks[0]!.due).toBe(dateUS('2033-01-10'))
    expect(tasks[0]!.status).toBe('todo')
    expect(tasks[0]!.assigned).toBe('Noura Agent')
  })

  it('creates no task for a call that owes no follow-up', async () => {
    const row = await logCall(await agent(), { status: 'resolved' })
    expect(await tasksFor(row.code)).toHaveLength(0)
  })

  it('does not duplicate the task when the call log is re-saved, and reschedules it in place', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-02-01' })
    expect(await tasksFor(row.code)).toHaveLength(1)

    /* An edit that does not touch the follow-up — new notes — is a no-op. */
    const notes = await req('PATCH', `/call-logs/${row._id}`, bearer, { notes: 'called, no answer yet' })
    expect(notes.statusCode, notes.body).toBe(200)
    let tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!.due).toBe(dateUS('2033-02-01'))

    /* A reschedule moves the one task's due date, never adds a second. */
    const moved = await req('PATCH', `/call-logs/${row._id}`, bearer, { followUpDue: '2033-02-15' })
    expect(moved.statusCode, moved.body).toBe(200)
    tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!.due).toBe(dateUS('2033-02-15'))
  })

  it('marks the task done when the follow-up is resolved', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-03-01' })
    const resolved = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: 'resolved' })
    expect(resolved.statusCode, resolved.body).toBe(200)
    const tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!.status).toBe('done')
  })

  it('closes the open derived task when the call log is soft-deleted', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-04-01' })
    expect((await tasksFor(row.code))[0]!.status).toBe('todo')

    const deleted = await req('DELETE', `/call-logs/${row._id}`, bearer)
    expect(deleted.statusCode, deleted.body).toBe(204)

    const tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!.status).toBe('done')
  })

  it('leaves a task the CRM side already completed exactly as the user left it', async () => {
    const bearer = await agent()
    const owner = await h.token('owner')
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-04-02' })
    const [task] = await tasksFor(row.code)

    /* The CRM user ticks the follow-up done before the call is deleted. */
    const ticked = await req('PATCH', `/crm/tasks/${task!._id}`, owner, { status: 'done' })
    expect(ticked.statusCode, ticked.body).toBe(200)
    const doneVersion = (ticked.json() as { _version: number })._version

    const deleted = await req('DELETE', `/call-logs/${row._id}`, bearer)
    expect(deleted.statusCode, deleted.body).toBe(204)

    /* Still done, and not rewritten: the version did not move. */
    const after = (await tasksFor(row.code)) as (TaskRow & { _version: number })[]
    expect(after).toHaveLength(1)
    expect(after[0]!.status).toBe('done')
    expect(after[0]!._version).toBe(doneVersion)
  })

  it('a notes edit never reopens a completed task; a re-date does', async () => {
    const bearer = await agent()
    const owner = await h.token('owner')
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-04-05' })
    const [task] = await tasksFor(row.code)

    /* The CRM user ticks the follow-up done while the call still owes it. */
    const ticked = await req('PATCH', `/crm/tasks/${task!._id}`, owner, { status: 'done' })
    expect(ticked.statusCode, ticked.body).toBe(200)
    const doneVersion = (ticked.json() as { _version: number })._version

    /* New notes change nothing the task carries: their tick stays put. */
    const notes = await req('PATCH', `/call-logs/${row._id}`, bearer, { notes: 'spoke to the office' })
    expect(notes.statusCode, notes.body).toBe(200)
    const after = (await tasksFor(row.code)) as (TaskRow & { _version: number })[]
    expect(after).toHaveLength(1)
    expect(after[0]!.status).toBe('done')
    expect(after[0]!._version).toBe(doneVersion)

    /* Moving the follow-up date is new work owed: the task reopens with it. */
    const moved = await req('PATCH', `/call-logs/${row._id}`, bearer, { followUpDue: '2033-04-20' })
    expect(moved.statusCode, moved.body).toBe(200)
    const reopened = await tasksFor(row.code)
    expect(reopened).toHaveLength(1)
    expect(reopened[0]!.status).toBe('todo')
    expect(reopened[0]!.due).toBe(dateUS('2033-04-20'))
  })

  it('refuses a CRM edit that would cut the task from its call, but lets the CRM work the task', async () => {
    const bearer = await agent()
    const owner = await h.token('owner')
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-05-01' })
    const [task] = await tasksFor(row.code)

    /* The title's tail and the type are the only link to the call. */
    const retitled = await req('PATCH', `/crm/tasks/${task!._id}`, owner, { title: 'Ring them back' })
    expect(retitled.statusCode, retitled.body).toBe(422)
    const retyped = await req('PATCH', `/crm/tasks/${task!._id}`, owner, { type: 'general' })
    expect(retyped.statusCode, retyped.body).toBe(422)

    /* A form that resends the row unchanged, with a new status, still saves. */
    const worked = await req('PATCH', `/crm/tasks/${task!._id}`, owner, {
      title: task!.title,
      type: 'call_follow_up',
      status: 'in_progress',
    })
    expect(worked.statusCode, worked.body).toBe(200)

    /* So the link holds: a re-date moves the same task, and resolving closes it. */
    const moved = await req('PATCH', `/call-logs/${row._id}`, bearer, { followUpDue: '2033-05-09' })
    expect(moved.statusCode, moved.body).toBe(200)
    let tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!._id).toBe(task!._id)
    expect(tasks[0]!.due).toBe(dateUS('2033-05-09'))
    const resolved = await req('PATCH', `/call-logs/${row._id}`, bearer, { status: 'resolved' })
    expect(resolved.statusCode, resolved.body).toBe(200)
    tasks = await tasksFor(row.code)
    expect(tasks[0]!.status).toBe('done')
  })

  it('refuses a hand-made task that claims to follow a call', async () => {
    const owner = await h.token('owner')
    const row = await logCall(await agent(), { status: 'resolved' })
    const forged = await req('POST', '/crm/tasks', owner, {
      title: `Follow up someone · ${row.code}`,
      type: 'call_follow_up',
    })
    expect(forged.statusCode, forged.body).toBe(422)
    expect(await tasksFor(row.code)).toHaveLength(0)

    /* Nor can an ordinary task be re-typed into one. */
    const plain = await req('POST', '/crm/tasks', owner, { title: `Plain task · ${row.code}` })
    expect(plain.statusCode, plain.body).toBe(201)
    const id = (plain.json() as { _id: string })._id
    const adopted = await req('PATCH', `/crm/tasks/${id}`, owner, { type: 'call_follow_up' })
    expect(adopted.statusCode, adopted.body).toBe(422)
  })

  it("deleting one call leaves another call's task open", async () => {
    const bearer = await agent()
    const doomed = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-04-03' })
    const kept = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-04-03' })

    const deleted = await req('DELETE', `/call-logs/${doomed._id}`, bearer)
    expect(deleted.statusCode, deleted.body).toBe(204)

    expect((await tasksFor(doomed.code))[0]!.status).toBe('done')
    expect((await tasksFor(kept.code))[0]!.status).toBe('todo')
  })

  it('a refused delete leaves the task untouched — the close is in the same transaction', async () => {
    const bearer = await agent()
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: '2033-04-04' })

    /* Bulk delete processes ids in order inside one transaction: the real
     * call is soft-deleted and its task closed, then the unknown id 404s and
     * everything rolls back — so both the call and its open task survive. */
    const refused = await req('POST', '/call-logs/bulk-delete', bearer, { ids: [row._id, ulid()] })
    expect(refused.statusCode, refused.body).toBe(404)

    const still = await req('GET', `/call-logs/${row._id}`, bearer)
    expect(still.statusCode, still.body).toBe(200)
    expect((still.json() as CallRow).status).toBe('follow_up_required')
    const tasks = await tasksFor(row.code)
    expect(tasks).toHaveLength(1)
    expect(tasks[0]!.status).toBe('todo')
  })

  it("lands on today's queue when due today on the workshop's calendar (Asia/Riyadh)", async () => {
    const today = riyadhToday()
    const bearer = await agent()
    const before = (await req('GET', `/call-center/follow-ups?on=${today}`, bearer)).json() as FollowUps
    const row = await logCall(bearer, { status: 'follow_up_required', followUpDue: today })

    const response = await req('GET', `/call-center/follow-ups?on=${today}`, bearer)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as FollowUps
    expect(body.dueToday - before.dueToday).toBe(1)
    expect(body.rows.map((r) => r._id)).toContain(row._id)
    expect((await tasksFor(row.code))[0]!.due).toBe(dateUS(today))
  })
})

/* --------------------------------------------------------------- database */

describe('call_logs · the CHECK constraints are the backstop', () => {
  async function rejectedBy(overrides: Record<string, string | number | null>): Promise<string | null> {
    const columns: Record<string, string | number | null> = {
      id: ulid(),
      org_id: SEED.orgId,
      code: `CALL-RAW-${ulid().slice(-8)}`,
      direction: 'inbound',
      phone: '0551234567',
      disposition: 'answered',
      status: 'logged',
      agent_id: AGENT,
      agent_name: 'raw',
      started_at: '2030-01-01T10:00:00Z',
      ...overrides,
    }
    const names = Object.keys(columns)
    const statement = sql`insert into call_logs (${sql.raw(names.map((n) => `"${n}"`).join(', '))}) values (${sql.join(
      names.map((n) => sql`${columns[n]}`),
      sql`, `,
    )})`
    try {
      await withTenant(h.handle.db, systemPrincipal(SEED.orgId, AGENT), (tx) => tx.execute(statement))
      return null
    } catch (error) {
      let current: unknown = error
      for (let depth = 0; current && depth < 5; depth += 1) {
        const e = current as { code?: string; constraint_name?: string; cause?: unknown }
        if (e.code === '23514') return e.constraint_name ?? 'unknown'
        current = e.cause
      }
      throw error
    }
  }

  it('accepts a well-formed row', async () => {
    expect(await rejectedBy({})).toBeNull()
  })

  it.each([
    [{ direction: 'sideways' }, 'call_logs_direction_valid'],
    [{ status: 'archived' }, 'call_logs_status_valid'],
    [{ disposition: 'hung_up' }, 'call_logs_disposition_valid'],
    [{ duration_seconds: -1 }, 'call_logs_duration_non_negative'],
    [{ ended_at: '2030-01-01T09:00:00Z' }, 'call_logs_ended_after_started'],
    [{ status: 'follow_up_required', follow_up_due: null }, 'call_logs_follow_up_has_due'],
  ] as const)('refuses %j with %s', async (overrides, constraint) => {
    expect(await rejectedBy(overrides as Record<string, string | number | null>)).toBe(constraint)
  })
})
