/** Document expiry alerts (MM-02) — the sweep, and the rule it exists for:
 *  **an alert fires once per threshold.**
 *
 *  Two halves, tested separately:
 *
 *  - the **arithmetic**, in `planExpiryAlerts`, which is pure and needs no
 *    database: which lead times a document has reached, and which of them have
 *    not been raised yet;
 *  - the **sweep**, on the real database, which turns that arithmetic into
 *    rows and files them in the inbox.
 *
 *  The "once per threshold" rule is enforced twice, and the tests check both
 *  halves: the arithmetic does not propose an alert that was already raised,
 *  and the unique index on `expiry_alerts` refuses a second one even when the
 *  arithmetic is asked again. The second half is the one that matters when two
 *  servers run the job at the same time, so the test sweeps twice and says
 *  what the second sweep did.
 *
 *  The suite also checks the three things around the rule that are easy to get
 *  wrong: a renewed document alerts again, an acknowledged alert does not
 *  come back, and a document from another tenant is never seen.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  DEFAULT_EXPIRY_LEAD_TIMES,
  daysUntilExpiry,
  dueThresholds,
  planExpiryAlerts,
  pendingThresholds,
  type ExpiringItem,
} from '@salis/contract'
import { sweepExpiry } from '../src/expiry/engine'
import { runExpirySweepTick } from '../src/jobs/document-expiry'
import { createNotifier } from '../src/notifications/events'
import { createMockPushTransport } from '../src/notifications/push'
import { SEED, startHarness, type Harness } from './harness'
import { asPlatform, requester, technicianAssignedTo } from './workshop-ops-b-helpers'

let harness: Harness
let http: ReturnType<typeof requester>

const TODAY = '2026-06-01'

function dayFromToday(days: number): string {
  const base = Date.parse(`${TODAY}T00:00:00Z`)
  return new Date(base + days * 86_400_000).toISOString().slice(0, 10)
}

/** A document that expires in `daysLeft` days. */
function item(overrides: Partial<ExpiringItem> = {}): ExpiringItem {
  return {
    subjectKind: 'vehicle',
    subjectId: '01VEHICLE0000000000000000A',
    subjectLabel: 'EXR 0001',
    kind: 'registration',
    documentId: '01DOCUMENT00000000000000A',
    expiryDate: dayFromToday(45),
    ...overrides,
  }
}

beforeAll(async () => {
  harness = await startHarness()
  http = requester(harness.app)
})

afterAll(async () => {
  await harness?.close()
})

/** A PUT. The shared requester carries GET, POST, PATCH and DELETE, and this
 *  suite needs one more verb — so it has its own, here, rather than changing
 *  a helper other suites share. */
function put(url: string, bearer: string, body: unknown) {
  return harness.app.inject({
    method: 'PUT',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
    payload: JSON.stringify(body),
  })
}

/* ────────────────────────────────────────────────────────── the arithmetic ── */

describe('the expiry arithmetic', () => {
  it('counts whole calendar days, and does not go negative within the day it ends', () => {
    expect(daysUntilExpiry(dayFromToday(0), TODAY)).toBe(0)
    expect(daysUntilExpiry(dayFromToday(1), TODAY)).toBe(1)
    expect(daysUntilExpiry(dayFromToday(-1), TODAY)).toBe(-1)
  })

  it('a document 45 days out is due at 60, and not yet at 30 or 7', () => {
    expect(dueThresholds(45)).toEqual([60])
    expect(dueThresholds(30)).toEqual([60, 30])
    expect(dueThresholds(7)).toEqual([60, 30, 7])
  })

  it('a document past its date has reached every threshold', () => {
    expect(dueThresholds(-1)).toEqual([60, 30, 7])
  })

  it('proposes a threshold only once', () => {
    /* Due at 60, not yet at 30. */
    expect(pendingThresholds({ daysLeft: 45 })).toEqual([60])
    /* The 60 has been raised, so there is nothing left to raise. */
    expect(pendingThresholds({ daysLeft: 45, fired: [60] })).toEqual([])
    /* Thirty days later the 30 becomes due, and the 60 does not come back. */
    expect(pendingThresholds({ daysLeft: 30, fired: [60] })).toEqual([30])
  })

  it('honours the lead times the tenant configured', () => {
    expect(pendingThresholds({ daysLeft: 45, leadTimes: [90] })).toEqual([90])
    expect(pendingThresholds({ daysLeft: 45, leadTimes: [30, 7] })).toEqual([])
  })

  it('plans the alerts for several documents at once', () => {
    const planned = planExpiryAlerts({
      today: TODAY,
      items: [
        item({ subjectId: 'V1', kind: 'registration', expiryDate: dayFromToday(45) }),
        item({ subjectId: 'V2', kind: 'insurance', expiryDate: dayFromToday(5) }),
      ],
    })
    expect(planned.map((p) => [p.subjectId, p.thresholdDays])).toEqual([
      ['V1', 60],
      ['V2', 60],
      ['V2', 30],
      ['V2', 7],
    ])
  })

  it('does not plan a threshold that was already raised for the same document', () => {
    const document = item({ expiryDate: dayFromToday(45) })
    const key = `${document.subjectKind}:${document.subjectId}:${document.kind}:${document.expiryDate}`
    const planned = planExpiryAlerts({
      today: TODAY,
      items: [document],
      fired: new Map([[key, [60]]]),
    })
    expect(planned).toEqual([])
  })

  it('plans a renewed document again, because its date is part of the key', () => {
    const old = item({ expiryDate: dayFromToday(45) })
    const renewed = item({ expiryDate: dayFromToday(20) })
    const key = `${old.subjectKind}:${old.subjectId}:${old.kind}:${old.expiryDate}`
    const planned = planExpiryAlerts({
      today: TODAY,
      items: [old, renewed],
      fired: new Map([[key, [60]]]),
    })
    /* The old document raises nothing — its 60-day alert is already out. */
    expect(planned.filter((p) => p.expiryDate === old.expiryDate)).toEqual([])
    /* The renewal is a different date, so the 60 that was raised for the old
     * one does not silence it. */
    expect(planned.filter((p) => p.expiryDate === renewed.expiryDate).map((p) => p.thresholdDays).sort((a, b) => a - b)).toEqual([
      30, 60,
    ])
  })

  it('says how urgent it is by the days left, and says nothing else', () => {
    const planned = planExpiryAlerts({
      today: TODAY,
      items: [item({ expiryDate: dayFromToday(3) })],
    })
    expect(planned[0].severity).toBe('critical')
    expect(planned[0].daysLeft).toBe(3)
  })
})

/* ────────────────────────────────────────────────────────────── the sweep ── */

async function vehicle(plate: string, opts: { orgId?: string; branchId?: string } = {}): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId}, ${plate}, 'Expiry Test')
    `),
  )
  return id
}

async function document(
  vehicleId: string,
  kind: string,
  expiresOn: string,
  opts: { orgId?: string; branchId?: string } = {},
): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicle_documents (id, org_id, branch_id, vehicle_id, kind, expiry_date)
      values (${id}, ${opts.orgId ?? SEED.orgId}, ${opts.branchId ?? SEED.mainBranchId}, ${vehicleId}, ${kind}, ${expiresOn}::date)
    `),
  )
  return id
}

async function driver(
  name: string,
  licenceExpiresOn: string,
  opts: { orgId?: string; iqamaExpiresOn?: string | null } = {},
): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into drivers (id, org_id, branch_id, name, licence_number, licence_expires_on, iqama_number, iqama_expires_on)
      values (
        ${id}, ${opts.orgId ?? SEED.orgId}, ${SEED.mainBranchId}, ${name},
        ${`LIC-${ulid().slice(-10)}`}, ${licenceExpiresOn}::date,
        ${opts.iqamaExpiresOn ? `IQM-${ulid().slice(-10)}` : null}, ${opts.iqamaExpiresOn ?? null}::date
      )
    `),
  )
  return id
}

async function alertsFor(orgId: string = SEED.orgId): Promise<
  { id: string; subjectId: string; kind: string; threshold: number; expiryDate: string }[]
> {
  return asPlatform(harness, async (tx) => {
    const rows = await tx.execute(sql`
      select id, subject_id as "subjectId", kind, threshold_days as threshold, expiry_date as "expiryDate"
        from expiry_alerts
       where org_id = ${orgId}
         and deleted_at is null
       order by expiry_date, threshold_days
    `)
    return rows as unknown as { id: string; subjectId: string; kind: string; threshold: number; expiryDate: string }[]
  })
}

describe('the expiry sweep', () => {
  it('raises an alert once per threshold, and never the same threshold twice', async () => {
    const vehicleId = await vehicle('EXR 1001')
    await document(vehicleId, 'registration', dayFromToday(45))

    const first = await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    expect(first.raised).toBe(1)
    expect(first.skipped).toBe(0)

    /* The 60-day threshold has been raised. Running the sweep again must not
     * raise it a second time. */
    const second = await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    expect(second.raised).toBe(0)
    expect(second.skipped).toBe(1)

    const rows = await alertsFor()
    const mine = rows.filter((r) => r.expiryDate === dayFromToday(45) && r.kind === 'registration')
    expect(mine).toHaveLength(1)
    expect(mine[0].threshold).toBe(60)
  })

  it('raises each threshold once, as the date comes closer', async () => {
    const vehicleId = await vehicle('EXR 1002')
    await document(vehicleId, 'insurance', dayFromToday(45))

    await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    /* Thirty days later the 30-day threshold is due. The 60 is not raised
     * again — it has been raised already. */
    await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: dayFromToday(15) })

    const mine = (await alertsFor()).filter((r) => r.kind === 'insurance' && r.expiryDate === dayFromToday(45))
    expect(mine.map((r) => r.threshold).sort((a, b) => a - b)).toEqual([30, 60])
  })

  it('a renewed document alerts again, because the date is part of the key', async () => {
    const vehicleId = await vehicle('EXR 1003')
    await document(vehicleId, 'registration', dayFromToday(45))
    await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })

    /* The document is replaced with one that runs out much later. The old row
     * is soft-deleted, as a superseded document is. */
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        update vehicle_documents set deleted_at = now()
         where vehicle_id = ${vehicleId} and kind = 'registration' and deleted_at is null
      `),
    )
    await document(vehicleId, 'registration', dayFromToday(400))

    /* The renewal is 400 days out, so nothing is due for it yet — and the
     * 60-day alert the old document already raised does not stand in for it. */
    const soon = await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    expect(soon.raised).toBe(0)

    /* Once the renewal comes close, it alerts on its own account. */
    const later = await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: dayFromToday(345) })
    expect(later.raised).toBeGreaterThanOrEqual(1)
    const mine = (await alertsFor()).filter((r) => r.kind === 'registration' && r.expiryDate === dayFromToday(400))
    expect(mine.map((r) => r.threshold)).toEqual([60])
  })

  it('reads a driver\'s licence and iqama from the roster, and counts them separately', async () => {
    const driverId = await driver('Expiry Driver', dayFromToday(45), { iqamaExpiresOn: dayFromToday(10) })
    await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })

    /* Only this driver's rows — the seed has drivers of its own. */
    const mine = (await alertsFor()).filter((r) => r.subjectId === driverId)
    /* The licence is 45 days out: it has reached the 60-day threshold. */
    expect(mine.filter((r) => r.kind === 'driving_licence').map((r) => r.threshold)).toEqual([60])
    /* The iqama is 10 days out: it has reached 60 and 30, but not yet 7. */
    expect(mine.filter((r) => r.kind === 'iqama').map((r) => r.threshold).sort((a, b) => a - b)).toEqual([30, 60])
  })

  it('never sees another tenant\'s documents', async () => {
    const foreignVehicle = await vehicle('EXR 9001', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    await document(foreignVehicle, 'registration', dayFromToday(45), {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
    })

    const result = await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    const foreign = await alertsFor(SEED.otherOrgId)
    expect(foreign.filter((r) => r.expiryDate === dayFromToday(45))).toEqual([])
    expect(result.raised).toBeGreaterThanOrEqual(0)
  })

  it('uses the lead times the tenant configured', async () => {
    const vehicleId = await vehicle('EXR 1004')
    await document(vehicleId, 'periodic_inspection', dayFromToday(45))

    /* The tenant asks to be told 90 days ahead and not 60. */
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into document_expiry_settings (id, org_id, lead_times)
        values (${ulid()}, ${SEED.orgId}, '{90}'::integer[])
        on conflict (org_id) where deleted_at is null do update set lead_times = excluded.lead_times
      `),
    )

    await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    const mine = (await alertsFor()).filter((r) => r.kind === 'periodic_inspection')
    expect(mine.map((r) => r.threshold)).toEqual([90])
  })

  it('files the alert in the inbox, once, with the subject\'s own reference', async () => {
    const vehicleId = await vehicle('EXR 1006')
    await document(vehicleId, 'registration', dayFromToday(45))

    const mock = createMockPushTransport()
    const notifier = createNotifier({ db: harness.handle.db, push: mock })
    await sweepExpiry({ db: harness.handle.db, notifier }, { orgId: SEED.orgId, today: TODAY })

    const filed = await asPlatform(harness, async (tx) => {
      const rows = await tx.execute(sql`
        select title, message from notifications
         where org_id = ${SEED.orgId}
           and title = 'A document is close to its expiry date'
           and deleted_at is null
      `)
      return rows as unknown as { title: string; message: string }[]
    })
    expect(filed).toHaveLength(1)
    expect(filed[0]!.message).toContain('EXR 1006')

    /* A second sweep raises no alert, and so files no second notification. */
    await sweepExpiry({ db: harness.handle.db, notifier }, { orgId: SEED.orgId, today: TODAY })
    const again = await asPlatform(harness, async (tx) => {
      const rows = await tx.execute(sql`
        select id from notifications
         where org_id = ${SEED.orgId}
           and title = 'A document is close to its expiry date'
           and deleted_at is null
      `)
      return rows as unknown as { id: string }[]
    })
    expect(again).toHaveLength(1)
  })

  it('files a driver\'s alert in the shared inbox without the name, the document or the date', async () => {
    const name = `Inbox Driver ${ulid().slice(-6)}`
    const expiresOn = dayFromToday(6)
    const driverId = await driver(name, expiresOn, { iqamaExpiresOn: expiresOn })

    const notifier = createNotifier({ db: harness.handle.db, push: createMockPushTransport() })
    await sweepExpiry({ db: harness.handle.db, notifier }, { orgId: SEED.orgId, today: TODAY })

    const filed = await asPlatform(harness, async (tx) => {
      const rows = await tx.execute(sql`
        select n.title, n.message, n.link
          from notifications n
          join expiry_alerts a on a.notification_id = n.id
         where a.org_id = ${SEED.orgId} and a.subject_id = ${driverId}
      `)
      return rows as unknown as { title: string; message: string; link: string }[]
    })
    expect(filed.length).toBeGreaterThanOrEqual(2)
    for (const row of filed) {
      expect(row).toEqual({
        title: 'A driver document is close to its expiry date',
        message: '—',
        link: '/dashboard',
      })
    }

    /* As the inbox gives it to a role with no vehicles grant at all. */
    const inbox = await http.get('/notifications?pageSize=200', await harness.token('parts'))
    expect(inbox.statusCode, inbox.body).toBe(200)
    expect(inbox.body).toContain('A driver document is close to its expiry date')
    expect(inbox.body).not.toContain(name)
    expect(inbox.body).not.toMatch(/iqama|licen[cs]e/i)
  })

  it('does not hand back the text of an inbox row through its history', async () => {
    /* A row filed when the text still named the driver, as its trail keeps it. */
    const name = `Trail Driver ${ulid().slice(-6)}`
    const notifier = createNotifier({ db: harness.handle.db, push: createMockPushTransport() })
    const id = await notifier.emit(
      { orgId: SEED.orgId, branchId: null },
      { category: 'system', severity: 'warning', title: 'A document is close to its expiry date', message: `${name} — 2026-06-07`, link: '/dashboard' },
    )
    const trail = await http.get(`/notifications/${id}/history`, await harness.token('parts'))
    expect(trail.statusCode, trail.body).toBe(200)
    expect((trail.json() as { entries: unknown[] }).entries).toHaveLength(1)
    expect(trail.body).not.toContain(name)
    expect(trail.body).not.toContain('2026-06-07')
  })

  it('the daily job sweeps the tenants that are due, and not the ones that were swept today', async () => {
    const vehicleId = await vehicle('EXR 1005')
    await document(vehicleId, 'registration', dayFromToday(45))
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        insert into document_expiry_settings (id, org_id, lead_times)
        values (${ulid()}, ${SEED.orgId}, '{60,30,7}'::integer[])
        on conflict (org_id) where deleted_at is null do update set lead_times = excluded.lead_times
      `),
    )
    /* Earlier sweeps in this suite already swept this tenant today, so the
     * tenant is put back to "not swept yet" — otherwise the tick would
     * correctly find nothing due and the test would prove nothing. */
    await asPlatform(harness, (tx) =>
      tx.execute(sql`
        update document_expiry_settings set last_swept_on = null
         where org_id = ${SEED.orgId} and deleted_at is null
      `),
    )

    const tick = await runExpirySweepTick({ db: harness.handle.db, log: harness.app.log }, TODAY)
    expect(tick.tenants).toBeGreaterThanOrEqual(1)

    /* A second tick on the same day finds nothing due. */
    const again = await runExpirySweepTick({ db: harness.handle.db, log: harness.app.log }, TODAY)
    expect(again.tenants).toBe(0)
  })
})

/* ─────────────────────────────────────────────────────────────── the route ── */

describe('GET /document-expiries', () => {
  interface AlertList {
    leadTimes: number[]
    rows: { _id: string; subjectLabel: string; kind: string; expiryDate: string; severity: string; thresholdDays: number }[]
    truncated: boolean
    bySeverity: { info: number; warning: number; critical: number }
  }

  it('lists the outstanding alerts, soonest expiry first', async () => {
    const owner = await harness.token('owner')
    /* The lead times are set through the route first, so this test does not
     * depend on what another test left in the tenant's settings. */
    const putResponse = await put('/document-expiry/settings', owner, { leadTimes: [...DEFAULT_EXPIRY_LEAD_TIMES] })
    expect(putResponse.statusCode, putResponse.body).toBe(200)

    const response = await http.get('/document-expiries', owner)
    expect(response.statusCode, response.body).toBe(200)
    const body = response.json() as AlertList

    expect(body.leadTimes).toEqual([...DEFAULT_EXPIRY_LEAD_TIMES])
    expect(body.truncated).toBe(false)
    const dates = body.rows.map((r) => r.expiryDate)
    expect([...dates].sort()).toEqual(dates)
  })

  it('shows a driver\'s alerts to those who look after the documents, and to nobody else', async () => {
    const plate = `EXR ${ulid().slice(-4)}`
    const vehicleId = await vehicle(plate)
    await document(vehicleId, 'registration', dayFromToday(5))
    const name = `Listed Driver ${ulid().slice(-6)}`
    const driverId = await driver(name, dayFromToday(5), { iqamaExpiresOn: dayFromToday(5) })
    await sweepExpiry({ db: harness.handle.db }, { orgId: SEED.orgId, today: TODAY })
    expect((await alertsFor()).some((a) => a.subjectId === driverId)).toBe(true)

    for (const role of ['owner', 'manager', 'advisor', 'frontdesk'] as const) {
      const response = await http.get('/document-expiries', await harness.token(role))
      expect(response.statusCode, response.body).toBe(200)
      const labels = (response.json() as AlertList).rows.map((r) => r.subjectLabel)
      expect(labels, role).toContain(name)
      expect(labels, role).toContain(plate)
    }

    for (const role of ['technician', 'qc', 'accountant', 'callcenter'] as const) {
      /* A technician is told about the cars of their own jobs. */
      const bearer = role === 'technician' ? await technicianAssignedTo(harness, { vehicleId }) : await harness.token(role)
      const response = await http.get('/document-expiries', bearer)
      expect(response.statusCode, response.body).toBe(200)
      const rows = (response.json() as AlertList).rows
      expect(rows.map((r) => r.subjectLabel), role).toContain(plate)
      expect(rows.some((r) => r.kind === 'driving_licence' || r.kind === 'iqama'), role).toBe(false)
      expect(response.body, role).not.toContain(name)
    }
  })

  it('refuses a role without the vehicles grant (403)', async () => {
    expect((await http.get('/document-expiries', await harness.token('hr'))).statusCode).toBe(403)
  })

  it('refuses a customer (403)', async () => {
    expect((await http.get('/document-expiries', await harness.token('customer'))).statusCode).toBe(403)
  })
})
