/** The remaining lifecycles over HTTP (S3-T3): every non-money status machine
 *  declared in `packages/contract/src/entities/*` is enforced where its status
 *  actually moves — the generic PATCH and bulk-update (through the writer's
 *  `lifecycle` key), and the named actions (open a job card from an
 *  appointment, decide leave, renew a fleet contract, accept a network
 *  quotation).
 *
 *  For each entity the legal moves the app, the routes and the existing tests
 *  rely on still succeed, and a representative illegal move is refused with
 *  422 `rule_violated` naming the lifecycle's field. The rules the tables
 *  follow (`rules/transitions.ts`):
 *
 *   R1 a terminal state has no way out — "… X is final.";
 *   R2 a state only an action may enter is outside the edit whitelist, so a
 *      PATCH to it is refused with the action's hint;
 *   R4 a directory-style status has no terminal state, so its representative
 *      illegal move is a legacy stored status (forced in SQL, below the API),
 *      which fails closed: nothing may move from a state the table does not
 *      recognise.
 *
 *  Every refusal is read back from the database: the status and the row
 *  version did not move, because the throw rolled the transaction back.
 *
 *  The money lifecycles are `money-transitions.test.ts`; the tables themselves
 *  (well-formedness, terminal sets, `checkTransition` semantics) are
 *  `transitions.test.ts`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { withAuthPlane } from '../src/auth/context'
import { insertUser, startHarness, type Harness } from './harness'
import { testPlate } from './plates'

let harness: Harness
let owner: string
const OWNER_SUB = '01JPACKKLIFECYCLEOWNER0001'

const API = '/api/v1'

beforeAll(async () => {
  harness = await startHarness()
  /* The owner holds every grant these lifecycles need (`network:a` to accept
   * a quotation, `hr:a` to decide leave, `estimates:a` to decline a line), so
   * one bearer keeps the tests about the state machine, not the matrix. */
  owner = await harness.token('owner', { sub: OWNER_SUB })
  /* And as a row: deciding a leave request records the decider as
   * `principal.userId`, and `leave_requests_approver_fk` (0142) references
   * `users(org_id, id)`. Without the row the approval is refused with "That
   * reference does not exist" and the state machine never gets a say. */
  await withAuthPlane(harness.handle.db, (tx) =>
    insertUser(tx, { id: OWNER_SUB, role: 'owner', name: 'Lifecycle Owner' }),
  )
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* ------------------------------------------------------------------ helpers */

type Method = 'GET' | 'POST' | 'PATCH'
type Row = Record<string, unknown> & { _id?: string; id?: string }

async function call(method: Method, url: string, body?: unknown, token = owner) {
  return harness.app.inject({
    method,
    url: `${API}${url}`,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: body as object }),
  })
}

async function ok(method: Method, url: string, body?: unknown, expected = 200, token = owner): Promise<Row> {
  const res = await call(method, url, body, token)
  expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(expected)
  return res.json() as Row
}

const idOf = (row: Row): string => String(row._id ?? row.id)

/** The stored value of one column and the row version, read below the API so
 *  a presenter's renaming (`st`, `status`) cannot hide a move. */
async function stored(table: string, id: string, column = 'status'): Promise<{ value: string; version: number }> {
  const rows = await withAuthPlane(harness.handle.db, async (tx) =>
    (await tx.execute(
      sql`select ${sql.identifier(column)} as value, version from ${sql.identifier(table)} where id = ${id}`,
    )) as unknown as { value: string; version: number | string }[],
  )
  const row = rows[0]
  if (!row) throw new Error(`no ${table} row ${id}`)
  return { value: row.value, version: Number(row.version) }
}

/** The same read for a platform-shaped table with no optimistic version. */
async function storedStatus(table: string, id: string): Promise<string> {
  const rows = await withAuthPlane(harness.handle.db, async (tx) =>
    (await tx.execute(
      sql`select status from ${sql.identifier(table)} where id = ${id}`,
    )) as unknown as { status: string }[],
  )
  if (!rows[0]) throw new Error(`no ${table} row ${id}`)
  return rows[0].status
}

/** A status the table does not know, written below the API — a legacy import
 *  or a corrupt row. The lifecycle must refuse every move from it. */
async function forceStatus(table: string, id: string, value: string, column = 'status'): Promise<void> {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update ${sql.identifier(table)} set ${sql.identifier(column)} = ${value} where id = ${id}`),
  )
}

/** A lifecycle refusal: 422 `rule_violated` on `field`, and the row — status
 *  and version — did not move. Returns the message for the caller to pin. */
async function refused(
  method: Method,
  url: string,
  body: unknown,
  row: { table: string; id: string; column?: string },
  field = 'status',
  token = owner,
): Promise<string> {
  const before = await stored(row.table, row.id, row.column)
  const res = await call(method, url, body, token)
  expect(res.statusCode, `${method} ${url}: ${res.body}`).toBe(422)
  const error = (res.json() as { error: { code: string; field?: string; message: string } }).error
  expect(error.code).toBe('rule_violated')
  expect(error.field).toBe(field)
  const after = await stored(row.table, row.id, row.column)
  expect(after).toEqual(before)
  return error.message
}

async function patchStatus(path: string, id: string, status: string, column = 'status', token = owner): Promise<Row> {
  return ok('PATCH', `${path}/${id}`, { [column]: status }, 200, token)
}

let serial = 0
const next = () => {
  serial += 1
  return serial
}

async function employee(): Promise<string> {
  const row = await ok('POST', '/employees', { name: `Lifecycle Employee ${next()}`, salaryHalalas: 500_000 }, 201)
  return idOf(row)
}

/* ------------------------------------------------------------- appointment */

describe('appointment lifecycle', () => {
  /** A booking in a bay nothing else uses, so the double-booking rule in the
   *  appointment writer never refuses the fixture. */
  async function booking(): Promise<string> {
    const n = next()
    const row = await ok(
      'POST',
      '/appointments',
      {
        scheduledDate: '2026-12-02',
        timeLabel: '9:00 AM',
        startMinute: 540,
        durationMins: 60,
        customerName: 'Lifecycle Customer',
        vehicleLabel: 'Toyota Camry 2021',
        plate: `LKA ${n}`,
        serviceLabel: 'Full service',
        bay: `Lifecycle Bay ${n}`,
      },
      201,
    )
    return idOf(row)
  }

  it('confirms by edit, and is completed by opening a job card from it', async () => {
    const id = await booking()
    expect((await stored('appointments', id)).value).toBe('awaiting')
    await patchStatus('/appointments', id, 'confirmed')
    expect((await stored('appointments', id)).value).toBe('confirmed')

    await ok('POST', `/appointments/${id}/job-card`, { service: 'maintenance' }, 201)
    expect((await stored('appointments', id)).value).toBe('completed')

    const message = await refused('PATCH', `/appointments/${id}`, { status: 'awaiting' }, { table: 'appointments', id })
    expect(message).toContain('completed is final')
  })

  it('refuses an edit to completed — a kept booking has a job card behind it', async () => {
    const id = await booking()
    const message = await refused('PATCH', `/appointments/${id}`, { status: 'completed' }, { table: 'appointments', id })
    expect(message).toContain('Open a job card from it')
  })

  it('never revives a cancelled booking, and still refuses a job card from it in its own words', async () => {
    const id = await booking()
    await patchStatus('/appointments', id, 'cancelled')
    const message = await refused('PATCH', `/appointments/${id}`, { status: 'confirmed' }, { table: 'appointments', id })
    expect(message).toContain('cancelled is final')

    const res = await call('POST', `/appointments/${id}/job-card`, { service: 'maintenance' })
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toContain('was not kept')
  })
})

/* ---------------------------------------------------------------- supplier */

describe('supplier lifecycle', () => {
  it('switches between active and inactive, and fails closed on a legacy status', async () => {
    const id = idOf(await ok('POST', '/procurement/suppliers', { name: `Lifecycle Supplier ${next()}` }, 201))
    await patchStatus('/procurement/suppliers', id, 'inactive')
    await patchStatus('/procurement/suppliers', id, 'active')
    expect((await stored('suppliers', id)).value).toBe('active')

    await forceStatus('suppliers', id, 'legacy')
    const message = await refused(
      'PATCH',
      `/procurement/suppliers/${id}`,
      { status: 'inactive' },
      { table: 'suppliers', id },
    )
    expect(message).toContain('unrecognised status (legacy)')
  })
})

/* ---------------------------------------------------------------------- hr */

describe('timesheet lifecycle', () => {
  it('resubmits a rejected sheet and approves it; an approved sheet is final', async () => {
    const employeeId = await employee()
    const id = idOf(await ok('POST', '/timesheets', { employeeId, workDate: '2026-10-05', minutes: 480 }, 201))
    expect((await stored('timesheets', id)).value).toBe('submitted')
    await patchStatus('/timesheets', id, 'rejected')
    await patchStatus('/timesheets', id, 'submitted')
    await patchStatus('/timesheets', id, 'approved')

    const message = await refused('PATCH', `/timesheets/${id}`, { status: 'submitted' }, { table: 'timesheets', id })
    expect(message).toContain('approved is final')
  })
})

describe('leave-request lifecycle', () => {
  async function leave(): Promise<string> {
    const employeeId = await employee()
    const row = await ok(
      'POST',
      '/leave-requests',
      { employeeId, type: 'annual', startDate: '2026-12-10', endDate: '2026-12-10', days: 1 },
      201,
    )
    return idOf(row)
  }

  it('is decided by its action; an edit cannot move it, and a second decision is still 409', async () => {
    const id = await leave()
    await ok('POST', `/leave-requests/${id}/approve`, {})
    expect((await stored('leave_requests', id)).value).toBe('approved')

    /* `leaveRequestUpdate` carries no status: the key is stripped, the edit
     * succeeds and moves nothing. */
    await ok('PATCH', `/leave-requests/${id}`, { status: 'submitted' })
    expect((await stored('leave_requests', id)).value).toBe('approved')

    const again = await call('POST', `/leave-requests/${id}/reject`, { reason: 'Changed my mind.' })
    expect(again.statusCode, again.body).toBe(409)
    expect(again.body).toContain('already approved')
  })

  it('refuses to decide a request whose stored status it does not recognise', async () => {
    const id = await leave()
    await forceStatus('leave_requests', id, 'cancelled')
    const message = await refused('POST', `/leave-requests/${id}/approve`, {}, { table: 'leave_requests', id })
    expect(message).toContain('unrecognised status (cancelled)')
  })
})

describe('employment lifecycle', () => {
  it('goes on leave, returns, and is terminated; termination is final', async () => {
    const id = await employee()
    await patchStatus('/employees', id, 'on_leave')
    await patchStatus('/employees', id, 'active')
    await patchStatus('/employees', id, 'terminated')

    const message = await refused('PATCH', `/employees/${id}`, { status: 'active' }, { table: 'employees', id })
    expect(message).toContain('terminated is final')
  })
})

/* ----------------------------------------------------------- parts network */

describe('parts-network member lifecycle', () => {
  it('is suspended and reinstated, and never goes back to pending', async () => {
    const id = idOf(await ok('POST', '/parts-network/members', { name: `Lifecycle Member ${next()}` }, 201))
    await patchStatus('/parts-network/members', id, 'suspended')
    await patchStatus('/parts-network/members', id, 'active')

    const message = await refused(
      'PATCH',
      `/parts-network/members/${id}`,
      { status: 'pending' },
      { table: 'parts_network_members', id },
    )
    expect(message).toBe('A network member at active cannot move to pending.')
  })
})

describe('parts-network request, quotation and order lifecycles', () => {
  async function request(): Promise<string> {
    return idOf(await ok('POST', '/parts-network/requests', { partName: `Lifecycle Part ${next()}` }, 201))
  }
  async function quotation(requestId: string): Promise<string> {
    return idOf(
      await ok(
        'POST',
        '/parts-network/quotations',
        { requestId, memberName: 'Lifecycle Supplier', unitPriceHalalas: 12_000, qtyAvailable: 5 },
        201,
      ),
    )
  }

  let acceptedQuotationId = ''

  it('is quoted by a quotation, ordered by an acceptance, and closed by an edit; closed is final', async () => {
    const id = await request()
    const quote = await quotation(id)
    expect((await stored('parts_network_requests', id)).value).toBe('quoted')

    await ok('POST', `/parts-network/quotations/${quote}/accept`, {}, 201)
    acceptedQuotationId = quote
    expect((await stored('parts_network_requests', id)).value).toBe('ordered')
    expect((await stored('parts_network_quotations', quote)).value).toBe('accepted')

    await patchStatus('/parts-network/requests', id, 'closed')
    const message = await refused(
      'PATCH',
      `/parts-network/requests/${id}`,
      { status: 'open' },
      { table: 'parts_network_requests', id },
    )
    expect(message).toContain('closed is final')
  })

  it('refuses an edit to ordered — an order is raised by accepting a quotation', async () => {
    const id = await request()
    const message = await refused(
      'PATCH',
      `/parts-network/requests/${id}`,
      { status: 'ordered' },
      { table: 'parts_network_requests', id },
    )
    expect(message).toContain('ordered when one is accepted')
  })

  it('never reopens a cancelled request', async () => {
    const id = await request()
    await patchStatus('/parts-network/requests', id, 'cancelled')
    const message = await refused(
      'PATCH',
      `/parts-network/requests/${id}`,
      { status: 'open' },
      { table: 'parts_network_requests', id },
    )
    expect(message).toContain('cancelled is final')
  })

  it('withdraws a pending quotation; withdrawn and accepted are final', async () => {
    const id = await quotation(await request())
    await patchStatus('/parts-network/quotations', id, 'withdrawn')
    const message = await refused(
      'PATCH',
      `/parts-network/quotations/${id}`,
      { status: 'pending' },
      { table: 'parts_network_quotations', id },
    )
    expect(message).toContain('withdrawn is final')

    /* An accepted quotation has an order raised against it; editing it to
     * rejected used to succeed. */
    expect(acceptedQuotationId).not.toBe('')
    const accepted = await refused(
      'PATCH',
      `/parts-network/quotations/${acceptedQuotationId}`,
      { status: 'rejected' },
      { table: 'parts_network_quotations', id: acceptedQuotationId },
    )
    expect(accepted).toContain('accepted is final')
  })

  it('refuses accepting a quotation twice in its existing words', async () => {
    expect(acceptedQuotationId).not.toBe('')
    const res = await call('POST', `/parts-network/quotations/${acceptedQuotationId}/accept`, {})
    expect(res.statusCode, res.body).toBe(422)
    expect(res.body).toContain('cannot be accepted')
  })

  it('ships and receives an order; received and cancelled are final', async () => {
    const order = async () =>
      idOf(
        await ok(
          'POST',
          '/parts-network/orders',
          { memberName: 'Lifecycle Supplier', partName: `Lifecycle Order ${next()}` },
          201,
        ),
      )
    const received = await order()
    expect((await stored('parts_network_orders', received)).value).toBe('placed')
    await patchStatus('/parts-network/orders', received, 'shipped')
    await patchStatus('/parts-network/orders', received, 'received')
    const message = await refused(
      'PATCH',
      `/parts-network/orders/${received}`,
      { status: 'cancelled' },
      { table: 'parts_network_orders', id: received },
    )
    expect(message).toContain('received is final')

    const cancelled = await order()
    await patchStatus('/parts-network/orders', cancelled, 'cancelled')
    const revived = await refused(
      'PATCH',
      `/parts-network/orders/${cancelled}`,
      { status: 'placed' },
      { table: 'parts_network_orders', id: cancelled },
    )
    expect(revived).toContain('cancelled is final')
  })
})

/* ---------------------------------------------------------------- training */

describe('training course and enrolment lifecycles', () => {
  async function course(): Promise<string> {
    return idOf(await ok('POST', '/training/courses', { title: `Lifecycle Course ${next()}` }, 201))
  }

  it('publishes, archives and republishes a course; a draft is never archived', async () => {
    const id = await course()
    expect((await stored('training_courses', id)).value).toBe('draft')
    await patchStatus('/training/courses', id, 'active')
    await patchStatus('/training/courses', id, 'archived')
    await patchStatus('/training/courses', id, 'active')

    const draft = await course()
    const message = await refused(
      'PATCH',
      `/training/courses/${draft}`,
      { status: 'archived' },
      { table: 'training_courses', id: draft },
    )
    expect(message).toBe('A training course at draft cannot move to archived.')
  })

  it('withdraws a completed enrolment; withdrawn is final', async () => {
    const courseId = await course()
    await patchStatus('/training/courses', courseId, 'active')
    const courseCode = (await stored('training_courses', courseId, 'code')).value
    const employeeId = await employee()
    const id = idOf(await ok('POST', '/training/enrolments', { courseCode, employeeId }, 201))
    expect((await stored('training_enrolments', id)).value).toBe('enrolled')

    await patchStatus('/training/enrolments', id, 'completed')
    await patchStatus('/training/enrolments', id, 'withdrawn')
    const message = await refused(
      'PATCH',
      `/training/enrolments/${id}`,
      { status: 'enrolled' },
      { table: 'training_enrolments', id },
    )
    expect(message).toContain('withdrawn is final')
  })
})

/* ---------------------------------------------------------------- warranty */

describe('warranty lifecycle', () => {
  it('is claimed, the claim withdrawn, and then expires; expired is final', async () => {
    /* Warranties sit under `accounting`, which the owner views but does not
     * write; the accountant does. */
    const accountant = await harness.token('accountant')
    const id = idOf(
      await ok(
        'POST',
        '/equipment-warranties',
        { itemName: 'Lifecycle Lift', provider: 'Lift Co', startDate: '2026-01-01', endDate: '2027-01-01' },
        201,
        accountant,
      ),
    )
    await patchStatus('/equipment-warranties', id, 'claimed', 'status', accountant)
    await patchStatus('/equipment-warranties', id, 'active', 'status', accountant)
    await patchStatus('/equipment-warranties', id, 'expired', 'status', accountant)

    const message = await refused(
      'PATCH',
      `/equipment-warranties/${id}`,
      { status: 'claimed' },
      { table: 'equipment_warranties', id },
      'status',
      accountant,
    )
    expect(message).toContain('expired is final')
  })
})

/* ------------------------------------------------------------ declined job */

describe('declined-job follow-up lifecycle', () => {
  it('is born by the decline action, followed up, and resolved; nothing re-enters declined', async () => {
    const estimate = await ok(
      'POST',
      '/estimates',
      {
        customerName: 'Lifecycle Decline Customer',
        vehicleLabel: 'Nissan Altima 2022',
        lines: [
          { description: 'Brake pad replacement', kind: 'labour', qty: 1, unitPriceHalalas: 25_000 },
          { description: 'Cabin air filter', kind: 'part', qty: 1, unitPriceHalalas: 8_000 },
          { description: 'Oil change', kind: 'labour', qty: 1, unitPriceHalalas: 5_000 },
        ],
      },
      201,
    )
    const estimateId = idOf(estimate)
    const lines = (await ok('GET', `/estimates/${estimateId}/lines`)).rows as { id: string }[]
    const decline = async (lineId: string) =>
      idOf(await ok('POST', `/estimates/${estimateId}/lines/${lineId}/decline`, {}, 201))

    const resolved = await decline(lines[0]!.id)
    expect((await stored('declined_jobs', resolved)).value).toBe('declined')
    await patchStatus('/declined-jobs', resolved, 'contacted')
    await patchStatus('/declined-jobs', resolved, 'permanently_declined')
    const message = await refused(
      'PATCH',
      `/declined-jobs/${resolved}`,
      { status: 'reconsidering' },
      { table: 'declined_jobs', id: resolved },
    )
    expect(message).toContain('permanently_declined is final')

    const active = await decline(lines[1]!.id)
    await patchStatus('/declined-jobs', active, 'contacted')
    const back = await refused(
      'PATCH',
      `/declined-jobs/${active}`,
      { status: 'declined' },
      { table: 'declined_jobs', id: active },
    )
    expect(back).toBe('A declined job at contacted cannot move to declined.')
  })
})

/* ---------------------------------------------------------- warehouse zone */

describe('warehouse-zone lifecycle', () => {
  it('goes into maintenance, back into service, and is closed; closed is final', async () => {
    const id = idOf(await ok('POST', '/warehouse-zones', { name: `Lifecycle Zone ${next()}` }, 201))
    await patchStatus('/warehouse-zones', id, 'maintenance')
    await patchStatus('/warehouse-zones', id, 'active')
    await patchStatus('/warehouse-zones', id, 'closed')

    const message = await refused(
      'PATCH',
      `/warehouse-zones/${id}`,
      { status: 'maintenance' },
      { table: 'warehouse_zones', id },
    )
    expect(message).toContain('closed is final')
  })
})

/* ---------------------------------------------------------------- crm task */

describe('CRM task lifecycle', () => {
  it('reopens a done task, and fails closed on a legacy status', async () => {
    const id = idOf(await ok('POST', '/crm/tasks', { title: `Lifecycle Task ${next()}` }, 201))
    await patchStatus('/crm/tasks', id, 'done')
    await patchStatus('/crm/tasks', id, 'todo')

    await forceStatus('crm_tasks', id, 'legacy')
    const message = await refused('PATCH', `/crm/tasks/${id}`, { status: 'done' }, { table: 'crm_tasks', id })
    expect(message).toContain('unrecognised status (legacy)')
  })
})

/* ---------------------------------------------------- subscription request */

describe('subscription-request lifecycle', () => {
  it('is filed pending and has no tenant write path to move it', async () => {
    const row = await ok('POST', '/subscription/requests', { toPlan: 'lifecycle-plan', direction: 'upgrade' }, 201)
    expect(row.status).toBe('pending')
    /* The decision is the platform's; no tenant route exists to edit it, so
     * the table is enforced by unit coverage until that endpoint is built. */
    const res = await call('PATCH', `/subscription/requests/${idOf(row)}`, { status: 'approved' })
    expect(res.statusCode).toBe(404)
    expect(await storedStatus('subscription_requests', idOf(row))).toBe('pending')
  })
})

/* ----------------------------------------------------------- fleet contract */

describe('fleet-contract lifecycle (contractStatus)', () => {
  async function fleet(): Promise<string> {
    return idOf(await ok('POST', '/fleets', { name: `Lifecycle Fleet ${next()}` }, 201))
  }

  it('is suspended by edit and reactivated only by renewal', async () => {
    const id = await fleet()
    await patchStatus('/fleets', id, 'suspended', 'contractStatus')

    const message = await refused(
      'PATCH',
      `/fleets/${id}`,
      { contractStatus: 'active' },
      { table: 'fleets', id, column: 'contract_status' },
      'contractStatus',
    )
    expect(message).toContain('Renew it')

    await ok('POST', `/fleets/${id}/renew`, { contractEndDate: '2027-12-31' })
    expect((await stored('fleets', id, 'contract_status')).value).toBe('active')
  })

  it('renews a lapsed contract, and refuses to renew around a status it does not recognise', async () => {
    const id = await fleet()
    await patchStatus('/fleets', id, 'expired', 'contractStatus')
    await ok('POST', `/fleets/${id}/renew`, { contractEndDate: '2028-06-30' })
    expect((await stored('fleets', id, 'contract_status')).value).toBe('active')

    await forceStatus('fleets', id, 'legacy', 'contract_status')
    const message = await refused(
      'POST',
      `/fleets/${id}/renew`,
      { contractEndDate: '2029-06-30' },
      { table: 'fleets', id, column: 'contract_status' },
      'contractStatus',
    )
    expect(message).toContain('unrecognised status (legacy)')
  })
})

/* ----------------------------------------------------------------- vehicle */

describe('vehicle lifecycle', () => {
  it('moves freely by edit and by bulk-update, and fails closed on a legacy status on both paths', async () => {
    const customers = (await ok('GET', '/customers?pageSize=1')) as unknown as { rows: Row[] }
    const customerId = idOf(customers.rows[0]!)
    const id = idOf(await ok('POST', '/vehicles', { plate: `LKV ${next()}`, makeModel: 'Toyota Hilux 2020', customerId }, 201))
    await patchStatus('/vehicles', id, 'service')
    await patchStatus('/vehicles', id, 'active')
    await ok('POST', '/vehicles/bulk-update', { ids: [id], patch: { status: 'service' } })
    expect((await stored('vehicles', id)).value).toBe('service')

    await forceStatus('vehicles', id, 'legacy')
    const message = await refused('PATCH', `/vehicles/${id}`, { status: 'active' }, { table: 'vehicles', id })
    expect(message).toContain('unrecognised status (legacy)')
    await refused('POST', '/vehicles/bulk-update', { ids: [id], patch: { status: 'active' } }, { table: 'vehicles', id })
  })
})

/* ------------------------------------------------------------- job card */

describe('job card opening position', () => {
  const body = { customerName: 'Lifecycle Job Customer', vehiclePlate: testPlate(), vehicleLabel: 'Kia Sportage 2023', service: 'maintenance' }

  it('opens at check-in when no position is named', async () => {
    const id = idOf(await ok('POST', '/jobs', body, 201))
    const stage = await stored('job_cards', id, 'stage')
    expect(stage.value).toBe('checkin')
    expect((await stored('job_cards', id)).value).toBe('pending')
  })

  it('refuses a job card opened past QC, or with a board status ahead of its stage', async () => {
    for (const extra of [{ stage: 'delivery' }, { stage: 'checkin', status: 'completed' }, { status: 'delivered' }]) {
      const res = await call('POST', '/jobs', { ...body, ...extra })
      expect(res.statusCode, `${JSON.stringify(extra)}: ${res.body}`).toBe(422)
      const error = (res.json() as { error: { code: string; field?: string; message: string } }).error
      expect(error).toMatchObject({ code: 'rule_violated', field: 'stage' })
      expect(error.message).toContain('opens at check-in')
    }
    /* Nothing was written. */
    const rows = await withAuthPlane(harness.handle.db, async (tx) =>
      (await tx.execute(
        sql`select count(*)::int as n from job_cards where customer_name = ${body.customerName} and stage <> 'checkin'`,
      )) as unknown as { n: number }[],
    )
    expect(rows[0]!.n).toBe(0)
  })
})
