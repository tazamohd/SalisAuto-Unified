/** Audit task 6.1.3 — appointments link to the organization's service bays.
 *
 *  0196 adds `appointments.bay_id` and moves the existing bay text into it by
 *  matching a live `service_bays` row of the same organization by name (the
 *  English name or the Arabic one, trimmed and case-insensitively). Rows that
 *  do not match keep their bay text, stay unlinked, and are counted in the
 *  migration's notice output.
 *
 *  The test inserts fixtures into the migrated database with `bay_id` still
 *  null and then executes the real 0196 SQL file against it, capturing the
 *  RAISE NOTICE lines:
 *
 *   - matching rows are linked (English name, Arabic name, trimmed/case folding);
 *   - an appointment naming another organization's bay, a deleted bay or a bay
 *     name that does not exist keeps its text and stays unlinked;
 *   - the notice reports the linked and unmatched totals, matching the table;
 *   - the composite foreign key refuses a bay from another organization;
 *   - running the migration SQL a second time links nothing more.
 *
 *  The last two describes go through the API. A booking saved with a `bayId`
 *  stores the link, and the bay overlap rule still refuses a second booking in
 *  the same bay and time (422 `rule_violated`). A `bayId` is only accepted
 *  when it is one of this organization's own bays, that bay is active, and
 *  the bay's name is the bay text the booking stores; anything else is a 400
 *  carrying the reason in Arabic and English, and nothing is written.
 */
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import postgres from 'postgres'
import { withAuthPlane } from '../src/auth/context'
import type { Tx } from '../src/db/tenant'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
let admin: ReturnType<typeof postgres>

const MIGRATION_SQL = readFileSync(new URL('../drizzle/0196_appointment_bay_link.sql', import.meta.url), 'utf8')

const bayAlpha = ulid()
const bayBeta = ulid()
const bayGamma = ulid()
const bayDeleted = ulid()
const org2 = ulid()

interface LinkedRow {
  plate: string
  bay: string
  bay_id: string | null
}

interface Refusal {
  error: {
    code: string
    message: string
    field?: string
    messages?: { en: string; ar: string }
  }
}

/** Executes the migration's statements one by one on a connection that records
 *  the server's NOTICE lines, the way a migration run prints them. */
async function runMigrationSql(): Promise<string[]> {
  const notices: string[] = []
  const client = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, {
    max: 1,
    onnotice: (notice) => {
      if (notice && 'message' in notice && notice.message) notices.push(String(notice.message))
    },
  })
  try {
    const statements = MIGRATION_SQL.split('--> statement-breakpoint')
      .map((statement) => statement.trim())
      .filter(Boolean)
    /* One transaction, as the migrator runs it: the scope it sets is local. */
    await client.begin(async (tx) => {
      for (const statement of statements) await tx.unsafe(statement)
    })
  } finally {
    await client.end({ timeout: 5 })
  }
  return notices
}

async function platform<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  return withAuthPlane(h.handle.db, run)
}

async function linkedRows(): Promise<LinkedRow[]> {
  return platform(async (tx) =>
    (await tx.execute(sql`
      select plate, bay, bay_id from appointments where plate like 'LNK %' order by plate
    `)) as unknown as LinkedRow[],
  )
}

async function bayIdOf(plate: string): Promise<string | null> {
  const rows = await platform(async (tx) =>
    (await tx.execute(sql`select bay_id from appointments where plate = ${plate}`)) as unknown as {
      bay_id: string | null
    }[],
  )
  return rows[0]?.bay_id ?? null
}

async function appointmentRow(plate: string): Promise<{ id: string; bay: string; bay_id: string | null } | null> {
  const rows = await platform(async (tx) =>
    (await tx.execute(sql`select id, bay, bay_id from appointments where plate = ${plate}`)) as unknown as {
      id: string
      bay: string
      bay_id: string | null
    }[],
  )
  return rows[0] ?? null
}

async function countWithPlatePrefix(prefix: string): Promise<number> {
  const rows = await platform(async (tx) =>
    (await tx.execute(sql`select count(*)::int as n from appointments where plate like ${prefix + '%'}`)) as unknown as {
      n: number
    }[],
  )
  return rows[0]!.n
}

function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, body?: unknown) {
  return h.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

beforeAll(async () => {
  h = await startHarness()
  admin = postgres(h.env.DATABASE_ADMIN_URL ?? h.env.DATABASE_URL, { max: 1, onnotice: () => {} })

  await platform(async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug) values (${org2}, 'Second Bay Garage', ${'second-bay-' + org2.toLowerCase()})`)
    await tx.execute(sql`
      insert into service_bays (id, org_id, branch_id, code, name, name_ar, kind, status) values
        (${bayAlpha}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-0190-A', 'Bay Alpha 0190', 'خليّة ألفا 0190', 'general', 'active'),
        (${bayBeta}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-0190-B', 'Bay Beta 0190', 'خليّة بيتا 0190', 'lift', 'blocked'),
        (${bayGamma}, ${org2}, null, 'BAY-0190-C', 'Bay Gamma 0190', null, 'general', 'active')
    `)
    await tx.execute(sql`
      insert into service_bays (id, org_id, branch_id, code, name, kind, status, deleted_at)
      values (${bayDeleted}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-0190-D', 'Bay Deleted 0190', 'general', 'active', now())
    `)

    const appointment = (
      plate: string,
      bay: string,
      orgId: string,
      branchId: string | null,
      deleted = false,
    ) =>
      tx.execute(sql`
        insert into appointments
          (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
           customer_name, vehicle_label, plate, service_label, bay, deleted_at)
        values
          (${ulid()}, ${orgId}, ${branchId}, '2032-05-01', '9:00 AM', 540, 60,
           'Bay Link Fixture', 'Toyota Corolla 2020', ${plate}, 'Oil change', ${bay}, ${deleted ? sql`now()` : null})
      `)

    await appointment('LNK 0001', 'Bay Alpha 0190', SEED.orgId, SEED.mainBranchId)
    await appointment('LNK 0002', '  bay alpha 0190 ', SEED.orgId, SEED.mainBranchId)
    await appointment('LNK 0003', 'خليّة بيتا 0190', SEED.orgId, SEED.mainBranchId)
    await appointment('LNK 0004', 'Bay Gamma 0190', SEED.orgId, SEED.mainBranchId)
    await appointment('LNK 0005', 'Ghost Bay 0190', SEED.orgId, SEED.mainBranchId)
    await appointment('LNK 0006', 'ghost bay 0190', SEED.orgId, SEED.mainBranchId)
    await appointment('LNK 0007', 'Bay Gamma 0190', org2, null)
    await appointment('LNK 0008', 'Bay Alpha 0190', SEED.orgId, SEED.mainBranchId, true)
    await appointment('LNK 0009', 'Bay Deleted 0190', SEED.orgId, SEED.mainBranchId)
  })
}, 180_000)

afterAll(async () => {
  await admin?.end({ timeout: 5 })
  await h?.close()
})

describe('0196 · appointments link to the organization\'s service bays', () => {
  it('moves the bay text into bay_id by bay name within the organization and reports counts', async () => {
    const notices = await runMigrationSql()
    const migrationNotice = notices.filter((line) => line.startsWith('0196 appointment bay link'))
    expect(migrationNotice, JSON.stringify(notices)).toHaveLength(1)

    const rows = await linkedRows()
    const linked = new Map(rows.map((row) => [row.plate, row.bay_id]))
    expect(linked.get('LNK 0001')).toBe(bayAlpha)
    expect(linked.get('LNK 0002')).toBe(bayAlpha)
    expect(linked.get('LNK 0003')).toBe(bayBeta)
    expect(linked.get('LNK 0004')).toBeNull()
    expect(linked.get('LNK 0005')).toBeNull()
    expect(linked.get('LNK 0006')).toBeNull()
    expect(linked.get('LNK 0007')).toBe(bayGamma)
    expect(linked.get('LNK 0008')).toBe(bayAlpha)
    expect(linked.get('LNK 0009')).toBeNull()

    /* Unmatched rows kept their text untouched. */
    const unmatched = rows.find((row) => row.plate === 'LNK 0005')
    expect(unmatched).toMatchObject({ bay: 'Ghost Bay 0190', bay_id: null })

    /* The notice's two counts are exactly what the table holds now. */
    const counts = (await platform(async (tx) =>
      (await tx.execute(sql`
        select count(*) filter (where bay_id is not null)::int as linked,
               count(*) filter (where bay_id is null)::int as unmatched
          from appointments
      `)) as unknown as { linked: number; unmatched: number }[],
    ))[0]!
    const match = /0196 appointment bay link: (\d+) appointment\(s\) linked to a service bay, (\d+) unmatched row\(s\)/.exec(
      migrationNotice[0]!,
    )
    expect(match, migrationNotice[0]).not.toBeNull()
    expect(Number(match![1])).toBe(counts.linked)
    expect(Number(match![2])).toBe(counts.unmatched)
    expect(counts.unmatched).toBeGreaterThanOrEqual(4)
  })

  it('links under an owner role that is not a superuser, which row-level security still binds', async () => {
    const statements = MIGRATION_SQL.split('--> statement-breakpoint')
    const rolledBack = new Error('rolled back')
    let linked: string | null = null
    let scopeAfter: string | null = null
    await expect(
      admin.begin(async (tx) => {
        await tx.unsafe(`update appointments set bay_id = null where plate = 'LNK 0001'`)
        /* Production's owner role (deploy/stack/README.md 9.1). Everything here,
         * the role included, goes with the rollback. */
        await tx.unsafe(`create role bay_link_owner nologin nosuperuser nobypassrls`)
        await tx.unsafe(`grant usage, create on schema public to bay_link_owner`)
        await tx.unsafe(`alter table appointments owner to bay_link_owner`)
        await tx.unsafe(`alter table appointment_series owner to bay_link_owner`)
        await tx.unsafe(`alter table service_bays owner to bay_link_owner`)
        /* `appointments.r_own` names the technician's record (0225), so whoever
         * reads bookings must be able to read `technicians`, as production's
         * owner of every table can. */
        await tx.unsafe(`alter table technicians owner to bay_link_owner`)
        // And `r_self` names the fleet's customers (0228).
        await tx.unsafe(`alter table customers owner to bay_link_owner`)
        await tx.unsafe(`set local role bay_link_owner`)
        for (const statement of statements) await tx.unsafe(statement)
        const [scope] = await tx.unsafe(`select current_setting('app.scope', true) as scope`)
        scopeAfter = scope!.scope as string
        await tx.unsafe(`reset role`)
        const [row] = await tx.unsafe(`select bay_id from appointments where plate = 'LNK 0001'`)
        linked = row!.bay_id as string | null
        throw rolledBack
      }),
    ).rejects.toBe(rolledBack)
    expect(linked).toBe(bayAlpha)
    expect(scopeAfter).toBe('')
  })

  it('refuses a booking linked to another organization\'s bay', async () => {
    await expect(
      admin.unsafe(
        `insert into appointments
          (id, org_id, branch_id, scheduled_date, time_label, start_minute, duration_mins,
           customer_name, vehicle_label, plate, service_label, bay, bay_id)
         values ('${ulid()}', '${SEED.orgId}', '${SEED.mainBranchId}', '2032-05-02', '9:00 AM', 540, 60,
           'Cross Org Fixture', 'Kia Sportage 2021', 'XOR 0001', 'Oil change', 'Bay Gamma 0190', '${bayGamma}')`,
      ),
    ).rejects.toThrow(/appointments_bay_fk/)
  })

  it('is idempotent: a second run links nothing new and keeps the unmatched count', async () => {
    const before = await platform(async (tx) =>
      (await tx.execute(sql`select count(*)::int as linked from appointments where bay_id is not null`)) as unknown as {
        linked: number
      }[],
    )
    const notices = await runMigrationSql()
    const line = notices.find((text) => text.startsWith('0196 appointment bay link'))
    expect(line).toBeDefined()
    expect(line).toMatch(/0196 appointment bay link: 0 appointment\(s\) linked/)
    const after = await platform(async (tx) =>
      (await tx.execute(sql`select count(*)::int as linked from appointments where bay_id is not null`)) as unknown as {
        linked: number
      }[],
    )
    expect(after[0]!.linked).toBe(before[0]!.linked)
    expect(await bayIdOf('LNK 0001')).toBe(bayAlpha)
  })
})

describe('6.1.3 · the bay overlap check still works with linked bookings', () => {
  const liveBay = ulid()
  const day = '2032-06-11'
  const bayName = 'Live Link Bay 0190'

  function book(plate: string, startMinute: number, bayId?: string | null) {
    return call('POST', '/appointments', tokens.advisor!, {
      scheduledDate: day,
      timeLabel: '9:00 AM',
      startMinute,
      durationMins: 60,
      customerName: 'Linked Bay Customer',
      vehicleLabel: 'Nissan Sunny 2022',
      plate,
      serviceLabel: 'Oil change',
      bay: bayName,
      ...(bayId === undefined ? {} : { bayId }),
    })
  }

  const tokens: { advisor?: string } = {}

  beforeAll(async () => {
    await platform(async (tx) => {
      await tx.execute(sql`
        insert into service_bays (id, org_id, branch_id, code, name, name_ar, kind, status)
        values (${liveBay}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-0190-LIVE', ${bayName}, 'خليّة الربط', 'general', 'active')
      `)
    })
    tokens.advisor = await h.token('advisor')
  })

  it('stores the bay link on a new booking and still refuses the same bay and time twice', async () => {
    const first = await book('LNK 2001', 540, liveBay)
    expect(first.statusCode, first.body).toBe(201)
    const stored = await platform(async (tx) =>
      (await tx.execute(sql`select bay, bay_id from appointments where plate = 'LNK 2001'`)) as unknown as {
        bay: string
        bay_id: string | null
      }[],
    )
    expect(stored[0]).toEqual({ bay: bayName, bay_id: liveBay })

    const overlapWithLink = await book('LNK 2002', 570, liveBay)
    expect(overlapWithLink.statusCode, overlapWithLink.body).toBe(422)
    expect((overlapWithLink.json() as { error: { code: string; message: string } }).error.code).toBe('rule_violated')

    /* A client that sends only the bay text is still held to the same rule. */
    const overlapTextOnly = await book('LNK 2003', 570)
    expect(overlapTextOnly.statusCode, overlapTextOnly.body).toBe(422)
    expect((overlapTextOnly.json() as { error: { code: string; message: string } }).error.message).toContain(bayName)

    const second = await book('LNK 2004', 660, liveBay)
    expect(second.statusCode, second.body).toBe(201)
  })

  it('books a bay whose name is as long as a bay name may be', async () => {
    const longBay = ulid()
    const longName = 'Long Named Bay '.padEnd(120, 'x')
    await platform((tx) =>
      tx.execute(sql`
        insert into service_bays (id, org_id, branch_id, code, name, kind, status)
        values (${longBay}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-0190-LONG', ${longName}, 'general', 'active')
      `),
    )
    const booked = await call('POST', '/appointments', tokens.advisor!, {
      scheduledDate: day,
      timeLabel: '9:00 AM',
      startMinute: 540,
      durationMins: 60,
      customerName: 'Long Bay Customer',
      vehicleLabel: 'Nissan Sunny 2022',
      plate: 'LNK 2005',
      serviceLabel: 'Oil change',
      bay: longName,
      bayId: longBay,
    })
    expect(booked.statusCode, booked.body).toBe(201)
    expect(await appointmentRow('LNK 2005')).toMatchObject({ bay: longName, bay_id: longBay })
  })
})

describe('6.1.3 · a bay id is checked against the organization, the bay\'s status and the stored bay name', () => {
  const activeBay = ulid()
  const blockedBay = ulid()
  const deletedBay = ulid()
  const day = '2032-07-14'
  const activeName = 'Checked Link Bay'
  const activeNameAr = 'مسار خدمة الربط المفحوص'
  const tokens: { advisor?: string } = {}

  function book(plate: string, startMinute: number, bay: string, bayId?: string | null) {
    return call('POST', '/appointments', tokens.advisor!, {
      scheduledDate: day,
      timeLabel: '9:00 AM',
      startMinute,
      durationMins: 60,
      customerName: 'Checked Bay Customer',
      vehicleLabel: 'Hyundai Elantra 2023',
      plate,
      serviceLabel: 'Oil change',
      bay,
      ...(bayId === undefined ? {} : { bayId }),
    })
  }

  beforeAll(async () => {
    await platform(async (tx) => {
      await tx.execute(sql`
        insert into service_bays (id, org_id, branch_id, code, name, name_ar, kind, status) values
          (${activeBay}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-CHK-A', ${activeName}, ${activeNameAr}, 'general', 'active'),
          (${blockedBay}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-CHK-B', 'Blocked Link Bay', null, 'lift', 'blocked')
      `)
      await tx.execute(sql`
        insert into service_bays (id, org_id, branch_id, code, name, kind, status, deleted_at)
        values (${deletedBay}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-CHK-D', 'Deleted Link Bay', 'general', 'active', now())
      `)
    })
    tokens.advisor = await h.token('advisor')
  })

  it('accepts the organization\'s own active bay named in English or Arabic, trimmed and case-insensitively', async () => {
    const english = await book('KHK 0001', 540, activeName, activeBay)
    expect(english.statusCode, english.body).toBe(201)
    const arabic = await book('KHK 0002', 660, ` ${activeNameAr} `, activeBay)
    expect(arabic.statusCode, arabic.body).toBe(201)
    const folded = await book('KHK 0003', 780, '  checked link bay  ', activeBay)
    expect(folded.statusCode, folded.body).toBe(201)

    expect(await appointmentRow('KHK 0001')).toMatchObject({ bay: activeName, bay_id: activeBay })
    expect(await appointmentRow('KHK 0002')).toMatchObject({ bay: activeNameAr, bay_id: activeBay })
    expect(await appointmentRow('KHK 0003')).toMatchObject({ bay: 'checked link bay', bay_id: activeBay })
  })

  it('refuses another organization\'s bay, an unknown id, a deleted bay, a blocked bay and a name that does not match', async () => {
    const cases = [
      /* Another organization's bay — its name matches the text, its owner does not. */
      { plate: 'KHK 1001', bay: 'Bay Gamma 0190', bayId: bayGamma, en: /not one of this organization/ },
      { plate: 'KHK 1002', bay: 'No Such Bay', bayId: ulid(), en: /not one of this organization/ },
      { plate: 'KHK 1003', bay: 'Deleted Link Bay', bayId: deletedBay, en: /not one of this organization/ },
      /* The garage's own bay, but not in service. */
      { plate: 'KHK 1004', bay: 'Blocked Link Bay', bayId: blockedBay, en: /not active/ },
      /* The garage's own active bay, but the booking stores a different name. */
      { plate: 'KHK 1005', bay: 'Some Other Bay', bayId: activeBay, en: /does not match/ },
    ]
    for (const { plate, bay, bayId, en } of cases) {
      const response = await book(plate, 900, bay, bayId)
      expect(response.statusCode, `${plate} ${response.body}`).toBe(400)
      const { error } = response.json() as Refusal
      expect(error.code).toBe('bad_request')
      expect(error.field).toBe('bayId')
      /* The reason, in both languages. */
      expect(error.messages, plate).toBeDefined()
      expect(error.messages!.en, plate).toMatch(en)
      expect(error.messages!.ar, plate).toMatch(/[\u0600-\u06FF]/)
      expect(error.message, plate).toBe(error.messages!.en)
    }
    /* A refused booking writes nothing. */
    expect(await countWithPlatePrefix('KHK 1')).toBe(0)
  })

  it('links the bay the name says when no id is sent, and follows the name when it is edited', async () => {
    const created = await book('KHK 2001', 1020, activeNameAr)
    expect(created.statusCode, created.body).toBe(201)
    const row = await appointmentRow('KHK 2001')
    expect(row).toMatchObject({ bay: activeNameAr, bay_id: activeBay })
    const edit = (body: unknown) => call('PATCH', `/appointments/${row!.id}`, tokens.advisor!, body)

    /* A name no bay answers to: the booking keeps the text and has no link. */
    expect((await edit({ bay: 'Typed Over Bay' })).statusCode).toBe(200)
    expect(await appointmentRow('KHK 2001')).toMatchObject({ bay: 'Typed Over Bay', bay_id: null })

    expect((await edit({ bay: activeName })).statusCode).toBe(200)
    expect(await appointmentRow('KHK 2001')).toMatchObject({ bay: activeName, bay_id: activeBay })

    /* A name and an id that disagree are still refused, and change nothing. */
    const contradicted = await edit({ bay: 'Typed Over Bay', bayId: activeBay })
    expect(contradicted.statusCode, contradicted.body).toBe(400)
    expect((contradicted.json() as Refusal).error.messages!.en).toMatch(/does not match/)
    expect(await appointmentRow('KHK 2001')).toMatchObject({ bay: activeName, bay_id: activeBay })

    expect((await edit({ bayId: null })).statusCode).toBe(200)
    expect(await appointmentRow('KHK 2001')).toMatchObject({ bay: activeName, bay_id: null })
  })

  it('lets a booking be moved and cancelled after its bay was blocked or renamed', async () => {
    const bayId = ulid()
    const name = 'Later Blocked Bay'
    await platform((tx) =>
      tx.execute(sql`
        insert into service_bays (id, org_id, branch_id, code, name, kind, status)
        values (${bayId}, ${SEED.orgId}, ${SEED.mainBranchId}, 'BAY-CHK-L', ${name}, 'general', 'active')
      `),
    )
    const created = await book('KHK 3001', 540, name, bayId)
    expect(created.statusCode, created.body).toBe(201)
    const row = await appointmentRow('KHK 3001')
    await platform((tx) =>
      tx.execute(sql`update service_bays set status = 'blocked', name = 'Renamed Bay' where id = ${bayId}`),
    )

    /* The form sends the bay back unchanged beside the new time. */
    const moved = await call('PATCH', `/appointments/${row!.id}`, tokens.advisor!, {
      timeLabel: '1:00 PM',
      startMinute: 780,
      bay: name,
      bayId,
    })
    expect(moved.statusCode, moved.body).toBe(200)
    const cancelled = await call('PATCH', `/appointments/${row!.id}`, tokens.advisor!, { status: 'cancelled' })
    expect(cancelled.statusCode, cancelled.body).toBe(200)
    expect(await appointmentRow('KHK 3001')).toMatchObject({ bay: name, bay_id: bayId })
  })

  it('links every booking of a recurring series', async () => {
    const response = await call('POST', '/appointment-series', tokens.advisor!, {
      scheduledDate: '2032-09-06',
      endDate: '2032-09-20',
      frequency: 'weekly',
      timeLabel: '9:00 AM',
      startMinute: 540,
      durationMins: 60,
      customerName: 'Series Bay Customer',
      vehicleLabel: 'Hyundai Elantra 2023',
      plate: 'KHK 4001',
      serviceLabel: 'Oil change',
      bay: activeName,
    })
    expect(response.statusCode, response.body).toBe(201)
    const links = await platform(async (tx) =>
      (await tx.execute(sql`select bay_id from appointments where plate = 'KHK 4001'`)) as unknown as { bay_id: string }[],
    )
    expect(links.map((link) => link.bay_id)).toEqual([activeBay, activeBay, activeBay])
  })
})
