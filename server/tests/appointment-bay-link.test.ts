/** Audit task 6.1.3 — appointments link to the organization's service bays.
 *
 *  0190 adds `appointments.bay_id` and moves the existing bay text into it by
 *  matching a live `service_bays` row of the same organization by name (the
 *  English name or the Arabic one, trimmed and case-insensitively). Rows that
 *  do not match keep their bay text, stay unlinked, and are counted in the
 *  migration's notice output.
 *
 *  The test inserts fixtures into the migrated database with `bay_id` still
 *  null and then executes the real 0190 SQL file against it, capturing the
 *  RAISE NOTICE lines:
 *
 *   - matching rows are linked (English name, Arabic name, trimmed/case folding);
 *   - an appointment naming another organization's bay, a deleted bay or a bay
 *     name that does not exist keeps its text and stays unlinked;
 *   - the notice reports the linked and unmatched totals, matching the table;
 *   - the composite foreign key refuses a bay from another organization;
 *   - running the migration SQL a second time links nothing more.
 *
 *  The last case books through `POST /appointments` with a `bayId`: the
 *  booking is stored with the link and the bay overlap rule still refuses a
 *  second booking in the same bay and time (422 `rule_violated`).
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

const MIGRATION_SQL = readFileSync(new URL('../drizzle/0190_appointment_bay_link.sql', import.meta.url), 'utf8')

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
    for (const statement of statements) await client.unsafe(statement)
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

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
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

describe('0190 · appointments link to the organization\'s service bays', () => {
  it('moves the bay text into bay_id by bay name within the organization and reports counts', async () => {
    const notices = await runMigrationSql()
    const migrationNotice = notices.filter((line) => line.startsWith('0190 appointment bay link'))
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
    const match = /0190 appointment bay link: (\d+) appointment\(s\) linked to a service bay, (\d+) unmatched row\(s\)/.exec(
      migrationNotice[0]!,
    )
    expect(match, migrationNotice[0]).not.toBeNull()
    expect(Number(match![1])).toBe(counts.linked)
    expect(Number(match![2])).toBe(counts.unmatched)
    expect(counts.unmatched).toBeGreaterThanOrEqual(4)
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
    ).rejects.toThrow(/appointments_org_bay_fk/)
  })

  it('is idempotent: a second run links nothing new and keeps the unmatched count', async () => {
    const before = await platform(async (tx) =>
      (await tx.execute(sql`select count(*)::int as linked from appointments where bay_id is not null`)) as unknown as {
        linked: number
      }[],
    )
    const notices = await runMigrationSql()
    const line = notices.find((text) => text.startsWith('0190 appointment bay link'))
    expect(line).toBeDefined()
    expect(line).toMatch(/0190 appointment bay link: 0 appointment\(s\) linked/)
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
})
