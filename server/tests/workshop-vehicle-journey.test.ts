/** One vehicle, one job card — the garage journey, from the booking to the
 *  history read.
 *
 *  `workshop-full-flow.test.ts` walks a card from check-in to closed and proves
 *  every stage gate. This file starts where that one does not — at the booking —
 *  and follows one real vehicle and one real job card through the five
 *  properties the journey is supposed to guarantee:
 *
 *    1. **the join.** A kept booking becomes a job card that carries the
 *       booking's customer, vehicle and service label — the appointment's, not
 *       the request's — lands at `checkin`/`pending`, closes the booking, and
 *       can be done only once.
 *    2. **permissions.** The two steps of this journey a role may not take: the
 *       booking conversion without `jobcards:c`, and the stock issue without
 *       `inventory:e`.
 *    3. **parts usage.** A part drawn from the shelf against the job card: the
 *       quantity falls, the ledger names the card in its `ref`, the movement
 *       reaches the books, and the ledger is the owning tenant's alone.
 *    4. **document expiry.** The sweep raises one alert for the vehicle's paper,
 *       once per threshold, and never one for another tenant's paper.
 *    5. **tenant isolation.** The other tenant gets 404 — not 403, not 500 — on
 *       every read of this journey's records, and the history read closes it.
 *
 *  Every request goes through a real route with a real bearer token. The only
 *  rows written behind the API's back are the second organization's, which no
 *  route creates; everything else is set up by the same routes a garage uses.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { withAuthPlane } from '../src/auth/context'
import { runExpirySweepTick } from '../src/jobs/document-expiry'
import { SEED, startHarness, type Harness } from './harness'
import { client, expectStatus, idemKey } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>

/** The day the sweep counts in, and the day the documents are dated from. */
const TODAY = new Date().toISOString().slice(0, 10)

/** The booking's free-text label, which has no mapping into the eight-value
 *  `service` enum and therefore travels into the card's `complaint`. */
const SERVICE_LABEL = 'Full service - 40k km'
const VEHICLE_LABEL = 'Toyota Camry 2022'

/** The advisor who opens the card, and the technician who may not. */
const ADVISOR = '01JOURNEYADVISOR000000001'
const TECHNICIAN = SEED.techUserId

function dayFromToday(days: number): string {
  const base = Date.parse(`${TODAY}T00:00:00Z`)
  return new Date(base + days * 86_400_000).toISOString().slice(0, 10)
}

let phoneSeq = 0
/** A phone of this shape, unique per call. */
function aPhone(): string {
  phoneSeq += 1
  return `+9665${String(Date.now()).slice(-6)}${String(phoneSeq).padStart(2, '0')}`
}

/** The second organization: a tenant of its own, with a branch and a user to
 *  act as. No route creates an organization, so these three rows are the one
 *  fixture in this file that is written directly. */
async function createSecondTenant(): Promise<{ orgId: string; branchId: string; userId: string }> {
  const orgId = ulid()
  const branchId = ulid()
  const userId = ulid()
  const slug = `journey-neighbour-${orgId.slice(-6).toLowerCase()}`
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`
      insert into organizations (id, name, slug, kind, plan, status, saas_plan_id)
      values (${orgId}, 'Journey Neighbour Garage', ${slug}, 'garage', 'starter', 'active', ${SEED.starterPlanId})
    `)
    await tx.execute(sql`
      insert into branches (id, org_id, branch_id, name, city, is_main)
      values (${branchId}, ${orgId}, ${branchId}, 'Journey Neighbour Main', 'Dammam', true)
    `)
    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, role)
      values (${userId}, ${orgId}, ${branchId}, ${`owner@${slug}.test`}, 'Journey Neighbour Owner', 'owner')
    `)
  })
  return { orgId, branchId, userId }
}

/** The job card's own row, read across tenants so the assertion is about the
 *  columns the route wrote rather than about what the presenter chooses to
 *  show. */
async function jobCardRow(id: string): Promise<{
  customerId: string | null
  vehicleId: string | null
  complaint: string | null
  stage: string
  status: string
  service: string
  appointmentId: string | null
}> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const rows = await tx.execute(sql`
      select customer_id as "customerId",
             vehicle_id as "vehicleId",
             complaint,
             stage,
             status,
             service,
             appointment_id as "appointmentId"
        from job_cards
       where id = ${id}
    `)
    return (rows as unknown as { customerId: string | null; vehicleId: string | null; complaint: string | null; stage: string; status: string; service: string; appointmentId: string | null }[])[0]!
  })
}

/** How many job cards a booking has opened. */
async function cardsForAppointment(appointmentId: string): Promise<number> {
  return withAuthPlane(harness.handle.db, async (tx) => {
    const rows = await tx.execute(sql`
      select count(*)::int as n from job_cards where appointment_id = ${appointmentId}
    `)
    return (rows as unknown as { n: number }[])[0]!.n
  })
}

interface Journey {
  customerId: string
  customerName: string
  vehicleId: string
  plate: string
  appointmentId: string
  jobCardId: string
  jobCardCode: string
  /** The card as the route presented it the moment it was opened. */
  opened: { _id: string; id: string; stage: string; st: string; svc: string; cust: string; veh: string; appointmentId: string }
  /** The card's own row, read the moment it was opened. */
  openedRow: { customerId: string | null; vehicleId: string | null; complaint: string | null; stage: string; status: string; service: string; appointmentId: string | null }
  partId: string
  /** The second booking — the one the technician was refused on. */
  refusedBookingId: string
  /** The second tenant, and the car it registered. */
  other: { orgId: string; branchId: string; userId: string; vehicleId: string }
}

let journey: Journey

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)

  /* ── the second tenant ──────────────────────────────────────────────── */
  const other = await createSecondTenant()
  const otherToken = { orgId: other.orgId, branchId: other.branchId, sub: other.userId }

  /* ── the customer, the car and the booking ───────────────────────────── */
  const stamp = ulid()
  const plate = `JV ${stamp.slice(-6)}`
  const customerName = `Journey Customer ${stamp.slice(-6)}`

  const customer = await api('advisor', { sub: ADVISOR }).post('/api/v1/customers', undefined, {
    name: customerName,
    phone: aPhone(),
  })
  const customerId = (expectStatus(customer, 201) as { _id: string })._id

  const vehicle = await api('advisor', { sub: ADVISOR }).post('/api/v1/vehicles', undefined, {
    plate,
    makeModel: VEHICLE_LABEL,
    customerId,
    mileageKm: 48213,
  })
  const vehicleId = (expectStatus(vehicle, 201) as { _id: string })._id

  const booking = await api('advisor', { sub: ADVISOR }).post('/api/v1/appointments', undefined, {
    scheduledDate: '2031-05-06',
    timeLabel: '09:00 AM',
    startMinute: 540,
    durationMins: 90,
    customerId,
    customerName,
    vehicleId,
    vehicleLabel: VEHICLE_LABEL,
    plate,
    serviceLabel: SERVICE_LABEL,
    bay: 'Journey Bay 1',
  })
  const appointmentId = (expectStatus(booking, 201) as { _id: string })._id

  /* ── the join: the booking becomes the job card ──────────────────────── */
  const opened = await api('advisor', { sub: ADVISOR }).post(
    '/api/v1/appointments/:id/job-card',
    { id: appointmentId },
    { service: 'repair' },
  )
  const openedCard = expectStatus(opened, 201) as Journey['opened']
  const openedRow = await jobCardRow(openedCard._id)

  /* ── a second booking, for the technician's refused conversion ────────── */
  const secondBooking = await api('advisor', { sub: ADVISOR }).post('/api/v1/appointments', undefined, {
    scheduledDate: '2031-05-07',
    timeLabel: '11:00 AM',
    startMinute: 660,
    durationMins: 60,
    customerId,
    customerName,
    vehicleId,
    vehicleLabel: VEHICLE_LABEL,
    plate,
    serviceLabel: 'Brake inspection',
    bay: 'Journey Bay 2',
  })
  const refusedBookingId = (expectStatus(secondBooking, 201) as { _id: string })._id

  /* ── the part, and the issue against the card ────────────────────────── */
  const part = await api('parts').post('/api/v1/inventory', undefined, {
    name: 'Journey brake pad',
    sku: `JV-PART-${stamp.slice(-6)}`,
    priceHalalas: 45_000,
    costHalalas: 30_000,
    openingStock: 6,
  })
  const partId = (expectStatus(part, 201) as { _id: string })._id

  expectStatus(
    await api('parts').post(
      '/api/v1/inventory/:id/movement',
      { id: partId },
      { type: 'out', qty: 2, ref: openedCard._id },
      { headers: { 'idempotency-key': idemKey('journey-mv') } },
    ),
    200,
  )

  /* ── the papers on both cars ─────────────────────────────────────────── */
  expectStatus(
    await api('advisor', { sub: ADVISOR }).post('/api/v1/vehicle-documents', undefined, {
      vehicleId,
      kind: 'registration',
      referenceNumber: 'REG-JOURNEY-0001',
      expiresOn: dayFromToday(45),
    }),
    201,
  )

  const otherVehicle = await api('owner', otherToken).post('/api/v1/vehicles', undefined, {
    plate: `OTH ${stamp.slice(-6)}`,
    makeModel: 'Kia Sportage 2021',
  })
  const otherVehicleId = (expectStatus(otherVehicle, 201) as { _id: string })._id
  expectStatus(
    await api('owner', otherToken).post('/api/v1/vehicle-documents', undefined, {
      vehicleId: otherVehicleId,
      kind: 'registration',
      referenceNumber: 'REG-OTHER-0001',
      expiresOn: dayFromToday(45),
    }),
    201,
  )

  /* Both tenants register themselves with the daily job by opening the list —
   * that is how a tenant becomes sweepable at all. */
  expectStatus(await api('advisor', { sub: ADVISOR }).get('/api/v1/document-expiries'), 200)
  expectStatus(await api('owner', otherToken).get('/api/v1/document-expiries'), 200)
  await runExpirySweepTick({ db: harness.handle.db, log: harness.app.log }, TODAY)

  /* ── the check-in, so the trail has a transition to carry ────────────── */
  const checkedIn = await api('advisor', { sub: ADVISOR }).post(
    '/api/v1/jobs/:id/transition',
    { id: openedCard._id },
    { to: 'inspection' },
  )
  expectStatus(checkedIn, 200)

  journey = {
    customerId,
    customerName,
    vehicleId,
    plate,
    appointmentId,
    jobCardId: openedCard._id,
    jobCardCode: openedCard.id,
    opened: openedCard,
    openedRow,
    partId,
    refusedBookingId,
    other: { ...other, vehicleId: otherVehicleId },
  }
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

describe('one booking, one vehicle, one job card', () => {
  it('opens the card from the booking, carrying the booking\'s customer, vehicle and service label', async () => {
    /* The card as the route presented it: the stage machine's start, and the
     * status that goes with it. */
    expect(journey.opened).toMatchObject({
      stage: 'checkin',
      st: 'pending',
      svc: 'repair',
      cust: journey.customerName,
      veh: VEHICLE_LABEL,
      appointmentId: journey.appointmentId,
    })

    /* And the card's own row: the customer, the vehicle and the complaint came
     * from the booking — there is nowhere else for them to have come from, the
     * request body carries no customer, vehicle or plate at all. */
    expect(journey.openedRow).toMatchObject({
      customerId: journey.customerId,
      vehicleId: journey.vehicleId,
      complaint: SERVICE_LABEL,
      stage: 'checkin',
      status: 'pending',
      service: 'repair',
      appointmentId: journey.appointmentId,
    })

    /* The booking is now `completed` — it was kept, and the work is tracked on
     * the card from here. */
    const appointment = await api('advisor', { sub: ADVISOR }).get('/api/v1/appointments/:id', {
      id: journey.appointmentId,
    })
    expect((expectStatus(appointment, 200) as { status: string }).status).toBe('completed')
  })

  it('keeps the customer\'s booking note and copies it onto the card beside the complaint (0178, 0179)', async () => {
    const note = 'Squeal from the front left wheel when braking downhill.'
    const booked = await api('advisor', { sub: ADVISOR }).post('/api/v1/appointments', undefined, {
      scheduledDate: '2031-05-08',
      timeLabel: '10:00 AM',
      startMinute: 600,
      durationMins: 60,
      customerId: journey.customerId,
      customerName: journey.customerName,
      vehicleId: journey.vehicleId,
      vehicleLabel: VEHICLE_LABEL,
      plate: journey.plate,
      serviceLabel: 'Brake check',
      bay: 'Journey Bay 3',
      customerNote: `  ${note}  `,
    })
    const booking = expectStatus(booked, 201) as { _id: string; customerNote: string | null }
    // Stored trimmed, and read back on the row.
    expect(booking.customerNote).toBe(note)
    const read = await api('advisor', { sub: ADVISOR }).get('/api/v1/appointments/:id', { id: booking._id })
    expect((expectStatus(read, 200) as { customerNote: string | null }).customerNote).toBe(note)

    const opened = await api('advisor', { sub: ADVISOR }).post(
      '/api/v1/appointments/:id/job-card',
      { id: booking._id },
      { service: 'repair' },
    )
    const card = expectStatus(opened, 201) as { _id: string }
    /* The complaint is the service booked; the note is its own field, so
     * erasing it never means searching the complaint (0179). */
    expect((await jobCardRow(card._id)).complaint).toBe('Brake check')
    const served = await api('advisor', { sub: ADVISOR }).get('/api/v1/jobs/:id', { id: card._id })
    const job = expectStatus(served, 200) as { complaint: string | null; customerNote: string | null }
    expect(job.complaint).toBe('Brake check')
    expect(job.customerNote).toBe(note)
  })

  it('refuses a second conversion of the same booking, and opens no second card', async () => {
    const again = await api('advisor', { sub: ADVISOR }).post(
      '/api/v1/appointments/:id/job-card',
      { id: journey.appointmentId },
      { service: 'repair' },
    )
    expectStatus(again, 409)
    expect(await cardsForAppointment(journey.appointmentId)).toBe(1)
  })

  it('refuses the conversion to a role without jobcards:c, and opens no card for that booking', async () => {
    const refused = await api('technician', { sub: TECHNICIAN }).post(
      '/api/v1/appointments/:id/job-card',
      { id: journey.refusedBookingId },
      { service: 'repair' },
    )
    expectStatus(refused, 403)
    expect(await cardsForAppointment(journey.refusedBookingId)).toBe(0)
  })

  it('draws the part from the shelf against the job card, and posts it to the books', async () => {
    const part = expectStatus(
      await api('parts').get('/api/v1/inventory/:id', { id: journey.partId }),
      200,
    ) as { stock: number }
    expect(part.stock).toBe(4)

    const ledger = expectStatus(
      await api('parts').get('/api/v1/inventory/:id/movements', { id: journey.partId }),
      200,
    ) as {
      rows: {
        type: string
        delta: number
        qty: number
        ref: string | null
        journalEntryId: string | null
        valuedHalalas: number
      }[]
    }
    expect(ledger.rows).toHaveLength(1)
    expect(ledger.rows[0]).toMatchObject({ type: 'out', qty: 2, delta: -2, ref: journey.jobCardId })
    /* The movement is a valuation as well as a quantity: it reached the chart
     * of accounts at the part's cost. */
    expect(ledger.rows[0]!.journalEntryId).not.toBeNull()
    expect(ledger.rows[0]!.valuedHalalas).toBe(60_000)
  })

  it('refuses the stock issue to a role without inventory:e', async () => {
    const refused = await api('technician', { sub: TECHNICIAN }).post(
      '/api/v1/inventory/:id/movement',
      { id: journey.partId },
      { type: 'out', qty: 1, ref: journey.jobCardId },
      { headers: { 'idempotency-key': idemKey('journey-mv') } },
    )
    expectStatus(refused, 403)
  })

  it('raises one expiry alert for the vehicle document, and only one', async () => {
    const list = expectStatus(
      await api('advisor', { sub: ADVISOR }).get('/api/v1/document-expiries'),
      200,
    ) as { rows: { subjectId: string; kind: string; thresholdDays: number; expiryDate: string }[] }

    const mine = list.rows.filter(
      (row) => row.subjectId === journey.vehicleId && row.kind === 'registration',
    )
    expect(mine).toHaveLength(1)
    expect(mine[0]!.thresholdDays).toBe(60)
    expect(mine[0]!.expiryDate).toBe(dayFromToday(45))

    /* Sweeping again raises nothing: the rule is once per threshold, and the
     * alert is already out. */
    const again = expectStatus(
      await api('advisor', { sub: ADVISOR }).post('/api/v1/document-expiry/sweep', undefined, {}),
      200,
    ) as { raised: number; skipped: number }
    expect(again.raised).toBe(0)
    expect(again.skipped).toBeGreaterThanOrEqual(1)

    const after = expectStatus(
      await api('advisor', { sub: ADVISOR }).get('/api/v1/document-expiries'),
      200,
    ) as { rows: { subjectId: string; kind: string; thresholdDays: number }[] }
    expect(
      after.rows.filter((row) => row.subjectId === journey.vehicleId && row.kind === 'registration'),
    ).toHaveLength(1)
  })

  it('never raises an alert here for another tenant\'s document', async () => {
    const mine = expectStatus(
      await api('advisor', { sub: ADVISOR }).get('/api/v1/document-expiries'),
      200,
    ) as { rows: { subjectId: string }[] }
    expect(mine.rows.filter((row) => row.subjectId === journey.other.vehicleId)).toEqual([])

    /* And the other tenant's own list holds the alert for its own car — so the
     * sweep reached that tenant and filed the alert there, and nowhere else. */
    const theirs = expectStatus(
      await api('owner', {
        orgId: journey.other.orgId,
        branchId: journey.other.branchId,
        sub: journey.other.userId,
      }).get('/api/v1/document-expiries'),
      200,
    ) as { rows: { subjectId: string; kind: string }[] }
    expect(theirs.rows.filter((row) => row.subjectId === journey.other.vehicleId)).toHaveLength(1)
    expect(theirs.rows.filter((row) => row.subjectId === journey.vehicleId)).toEqual([])
  })

  it('answers 404 — not 403, not 500 — to the other tenant on every read of this journey', async () => {
    const otherToken = {
      orgId: journey.other.orgId,
      branchId: journey.other.branchId,
      sub: journey.other.userId,
    }
    const reads: [string, Record<string, string>][] = [
      ['/api/v1/jobs/:id', { id: journey.jobCardId }],
      ['/api/v1/vehicles/:id', { id: journey.vehicleId }],
      ['/api/v1/jobs/:id/work-lines', { id: journey.jobCardId }],
      ['/api/v1/inventory/:id/movements', { id: journey.partId }],
      ['/api/v1/jobs/:id/history', { id: journey.jobCardId }],
    ]
    for (const [pattern, params] of reads) {
      const reply = await api('owner', otherToken).get(pattern, params)
      expect(reply.status, `${pattern}: ${reply.text}`).toBe(404)
    }
  })

  it('answers the owning tenant the same reads, so the 404 is about the tenant and not the route', async () => {
    expectStatus(await api('advisor', { sub: ADVISOR }).get('/api/v1/jobs/:id', { id: journey.jobCardId }), 200)
    expectStatus(await api('advisor', { sub: ADVISOR }).get('/api/v1/vehicles/:id', { id: journey.vehicleId }), 200)
    const lines = expectStatus(
      await api('advisor', { sub: ADVISOR }).get('/api/v1/jobs/:id/work-lines', { id: journey.jobCardId }),
      200,
    ) as { jobCardId: string }
    expect(lines.jobCardId).toBe(journey.jobCardId)
  })

  it('reads the history of the card: who opened it and who checked it in', async () => {
    const history = expectStatus(
      await api('advisor', { sub: ADVISOR }).get('/api/v1/jobs/:id/history', { id: journey.jobCardId }),
      200,
    ) as {
      entityId: string
      entries: {
        action: string
        actorId: string | null
        actorRole: string | null
        reason: string | null
        after: unknown
      }[]
      sodConflicts: unknown[]
    }

    expect(history.entityId).toBe(journey.jobCardId)
    expect(history.sodConflicts).toEqual([])

    const created = history.entries.find((entry) => entry.action === 'create')
    expect(created).toBeDefined()
    expect(created).toMatchObject({ actorId: ADVISOR, actorRole: 'advisor' })
    expect(created!.reason).toContain(journey.plate)

    const moved = history.entries.find((entry) => entry.action === 'transition')
    expect(moved).toBeDefined()
    expect(moved).toMatchObject({ actorId: ADVISOR, actorRole: 'advisor' })
    expect(moved!.after).toMatchObject({ stage: 'inspection' })
  })
})
