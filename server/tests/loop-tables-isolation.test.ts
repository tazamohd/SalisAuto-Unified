/** MVP-08: adversarial cross-scope isolation for the tables the six
 *  workshop-wave migrations created (0131-0136).
 *
 *  Each feature's own suite proves its screens and rules work. This file does
 *  not know how the features work and does not go through the routes at all:
 *  it builds one row per table in three places â€” the main branch, the second
 *  branch, and the neighbour organisation â€” and then attacks the row-level
 *  security directly, under principals shaped exactly like the ones
 *  `applyTenantContext` pushes into the database. One question per attack:
 *  can this scope see or move this row?
 *
 *  Nine tables are covered: `job_service_moves` (0132), `maintenance_templates`
 *  and `vehicle_maintenance_schedules` (0133), `job_holds`,
 *  `reception_queue_entries` and `waiting_room_displays` (0134),
 *  `job_part_requests` (0135), `customer_part_warranties` and
 *  `part_warranty_claims` (0136). 0131's change â€” `r_self` on
 *  `inspection_findings` and `inspection_media` â€” is a modification of existing
 *  tables and stays pinned by `inspection-finding-review.test.ts`.
 *
 *  Every write probe inserts a row that is valid in every other respect: if a
 *  policy were missing, the row would actually land. A refusal must come from
 *  the database (SQLSTATE 42501), because a route could turn anything into a
 *  4xx and prove nothing about the policy beneath it.
 *
 *  The two named public board principals from 0134 (`public-waiting-room-lookup`
 *  and `public-waiting-room`) are asserted as the *deliberate* exceptions they
 *  are: read-only, branch-narrowed, and refused every write, including DELETE,
 *  whose refusal needs the separate `r_external_delete` policies â€” a `FOR ALL`
 *  policy's USING leg would otherwise admit one.
 */
import { createHash } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { DataScope, RoleId } from '@salis/contract'
import type { Principal } from '../src/db/tenant'
import { withTenant } from '../src/db/tenant'
import type { DbHandle } from '../src/db/client'
import { createDb } from '../src/db/client'
import type { Env } from '../src/env'
import { withAuthPlane } from '../src/auth/context'
import { resetDatabase, SEED } from './harness'

const DAY = '2026-10-25'
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

let env: Env
let handle: DbHandle

/** Everything a fixture row needs to name its parents. */
interface Org {
  orgId: string
  branchId: string
  jobId: string
  jobCode: string
  customerId: string
  vehicleId: string
}

let home: Org
let second: Org
let neighbour: Org

/** Fixture row ids per table, `[main, second, neighbour]`. */
const ids: Record<string, [string, string, string]> = {
  job_service_moves: ['', '', ''],
  maintenance_templates: ['', '', ''],
  vehicle_maintenance_schedules: ['', '', ''],
  job_holds: ['', '', ''],
  reception_queue_entries: ['', '', ''],
  waiting_room_displays: ['', '', ''],
  job_part_requests: ['', '', ''],
  customer_part_warranties: ['', '', ''],
  part_warranty_claims: ['', '', ''],
}

type TableName = keyof typeof ids

const TABLES: readonly TableName[] = [
  'job_service_moves',
  'maintenance_templates',
  'vehicle_maintenance_schedules',
  'job_holds',
  'reception_queue_entries',
  'waiting_room_displays',
  'job_part_requests',
  'customer_part_warranties',
  'part_warranty_claims',
]

/** Principals shaped like the server's own. The role is the one that carries
 *  the scope in production (`security/principal.ts`), so the GUCs match what a
 *  real request pushes â€” but the scope is written here directly, exactly as
 *  `applyTenantContext` does it. */
function principal(scope: DataScope, org: Org, overrides: Partial<Principal> = {}): Principal {
  const roleFor: Record<DataScope, RoleId> = {
    platform: 'superadmin',
    org: 'owner',
    all: 'owner',
    branch: 'manager',
    own: 'technician',
    assigned: 'technician',
    self: 'customer',
    external: 'supplier',
    partner: 'partner',
  }
  return {
    userId: overrides.userId ?? SEED.systemUserId,
    orgId: overrides.orgId ?? org.orgId,
    branchId: overrides.branchId ?? org.branchId,
    role: overrides.role ?? roleFor[scope],
    scope: overrides.scope ?? scope,
  }
}

let staffAll: Principal
let branchMain: Principal
let platform: Principal
let selfScope: Principal
let externalScope: Principal
/** An own-scoped principal with no rows of its own â€” someone else's technician. */
let otherTech: Principal
let ownTech: Principal
let lookup: Principal
let board: Principal


async function countAs(p: Principal, table: TableName, predicate: ReturnType<typeof sql>): Promise<number> {
  const rows = (await withTenant(handle.db, p, (tx) =>
    tx.execute(sql`select count(*)::int as n from ${sql.identifier(table)} where ${predicate}`),
  )) as unknown as Array<{ n: number }>
  return Number(rows[0]?.n ?? 0)
}

/** The RLS error postgres raises, unwrapped from drizzle's wrapper if present. */
function rlsCode(cause: unknown): string | undefined {
  for (let e: unknown = cause; e; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: string }).code
    if (code) return code
  }
  return undefined
}

/** Runs `attempt` under `p` and asserts the database itself refused it â€”
 *  SQLSTATE 42501, the insufficient-privilege-with-RLS-violation code. */
async function expectRefused(p: Principal, attempt: string): Promise<void> {
  let refused = false
  try {
    await withTenant(handle.db, p, (tx) => tx.execute(sql.raw(attempt)))
  } catch (cause) {
    refused = true
    expect(rlsCode(cause), `expected 42501 for: ${attempt}`).toBe('42501')
  }
  expect(refused, `expected the statement to be refused, but it ran: ${attempt}`).toBe(true)
}

/** The neighbour row each table's refusal probe plants, as SQL valid in every
 *  other respect â€” if the policy were missing, this row would land. */
function plantedRow(table: TableName): string {
  const n = neighbour
  const u = () => ulid()
  const rows: Record<TableName, string> = {
    maintenance_templates: `insert into maintenance_templates (id, org_id, branch_id, name, interval_km) values ('${u()}', '${n.orgId}', '${n.branchId}', 'Planted template', 1000)`,
    vehicle_maintenance_schedules: `insert into vehicle_maintenance_schedules (id, org_id, branch_id, vehicle_id, template_id) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.vehicleId}', '${ids.maintenance_templates[2]}')`,
    job_service_moves: `insert into job_service_moves (id, org_id, branch_id, job_card_id, customer_id, event, source_ref) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.jobId}', '${n.customerId}', 'started', 'planted-${u()}')`,
    job_holds: `insert into job_holds (id, org_id, branch_id, job_card_id, reason) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.jobId}', 'parts')`,
    reception_queue_entries: `insert into reception_queue_entries (id, org_id, branch_id, service_date, ticket_number, source, customer_name) values ('${u()}', '${n.orgId}', '${n.branchId}', '${DAY}', 9997, 'walk_in', 'Planted')`,
    waiting_room_displays: `insert into waiting_room_displays (id, org_id, branch_id, label, token_hash) values ('${u()}', '${n.orgId}', '${n.branchId}', 'Planted board', '${sha256(`planted-${u()}`)}')`,
    job_part_requests: `insert into job_part_requests (id, org_id, branch_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason) values ('${u()}', '${n.orgId}', '${n.branchId}', 'PR-${u()}', '${n.jobId}', '${n.jobCode}', 'X', '${SEED.techUserId}', 'X', 1, 'X')`,
    customer_part_warranties: `insert into customer_part_warranties (id, org_id, branch_id, job_card_id, job_card_code, vehicle_label, part_number, part_name, warranty_start, warranty_end) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.jobId}', '${n.jobCode}', 'X', 'X', 'X', '2026-10-01', '2027-04-01')`,
    part_warranty_claims: `insert into part_warranty_claims (id, org_id, branch_id, claim_number, part_warranty_id, claim_against, oem_name, reason) values ('${u()}', '${n.orgId}', '${n.branchId}', 'WCL-${u()}', '${ids.customer_part_warranties[2]}', 'oem', 'X', 'fitted part failed')`,
  }
  return rows[table]
}

/** The own-organisation row each table's self/external refusal probe attempts.
 *  Valid on its own, so the only thing standing between it and the table is
 *  the `r_self` / `r_external` policy. */
function ownOrgRow(table: TableName): string {
  const n = home
  const u = () => ulid()
  const rows: Record<TableName, string> = {
    maintenance_templates: `insert into maintenance_templates (id, org_id, branch_id, name, interval_km) values ('${u()}', '${n.orgId}', '${n.branchId}', 'Planted template', 1000)`,
    vehicle_maintenance_schedules: `insert into vehicle_maintenance_schedules (id, org_id, branch_id, vehicle_id, template_id) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.vehicleId}', '${ids.maintenance_templates[0]}')`,
    job_service_moves: `insert into job_service_moves (id, org_id, branch_id, job_card_id, customer_id, event, source_ref) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.jobId}', '${n.customerId}', 'started', 'planted-${u()}')`,
    job_holds: `insert into job_holds (id, org_id, branch_id, job_card_id, reason) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.jobId}', 'parts')`,
    reception_queue_entries: `insert into reception_queue_entries (id, org_id, branch_id, service_date, ticket_number, source, customer_name) values ('${u()}', '${n.orgId}', '${n.branchId}', '${DAY}', 9996, 'walk_in', 'Planted')`,
    waiting_room_displays: `insert into waiting_room_displays (id, org_id, branch_id, label, token_hash) values ('${u()}', '${n.orgId}', '${n.branchId}', 'Planted board', '${sha256(`planted-${u()}`)}')`,
    job_part_requests: `insert into job_part_requests (id, org_id, branch_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason) values ('${u()}', '${n.orgId}', '${n.branchId}', 'PR-${u()}', '${n.jobId}', '${n.jobCode}', 'X', '${SEED.techUserId}', 'X', 1, 'X')`,
    customer_part_warranties: `insert into customer_part_warranties (id, org_id, branch_id, job_card_id, job_card_code, vehicle_label, part_number, part_name, warranty_start, warranty_end) values ('${u()}', '${n.orgId}', '${n.branchId}', '${n.jobId}', '${n.jobCode}', 'X', 'X', 'X', '2026-10-01', '2027-04-01')`,
    part_warranty_claims: `insert into part_warranty_claims (id, org_id, branch_id, claim_number, part_warranty_id, claim_against, oem_name, reason) values ('${u()}', '${n.orgId}', '${n.branchId}', 'WCL-${u()}', '${ids.customer_part_warranties[0]}', 'oem', 'X', 'fitted part failed')`,
  }
  return rows[table]
}

beforeAll(async () => {
  env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 5)

  await withAuthPlane(handle.db, async (tx) => {
    /* The job the seed assigns to the demo technician â€” `own` scope's positive
     * case needs a job whose `assigned_tech_id` is a real user id. */
    const assigned = (await tx.execute(
      sql`select id::text as id, code::text as code from job_cards where org_id = ${SEED.orgId} and code = ${SEED.assignedJobCode} limit 1`,
    )) as unknown as Array<{ id: string; code: string }>
    if (!assigned[0]) throw new Error('seed has no assigned job card')

    const vehicles = (await tx.execute(
      sql`select id::text as id from vehicles where org_id = ${SEED.orgId} order by id limit 1`,
    )) as unknown as Array<{ id: string }>
    if (!vehicles[0]) throw new Error('seed has no vehicle')

    const customers = (await tx.execute(
      sql`select org_id::text as org, id::text as id from customers where org_id in (${SEED.orgId}, ${SEED.otherOrgId})`,
    )) as unknown as Array<{ org: string; id: string }>
    const homeCustomer = customers.find((c) => c.org === SEED.orgId)
    const neighbourCustomer = customers.find((c) => c.org === SEED.otherOrgId)
    if (!homeCustomer || !neighbourCustomer) throw new Error('seed has no customers')

    /* The neighbour organisation needs a job card and a vehicle of its own, or
     * the leak probes below would pass on empty tables â€” a read of nothing
     * proves nothing about enforcement. */
    const neighbourVehicle = (await tx.execute(
      sql`insert into vehicles (id, org_id, branch_id, plate, make_model, mileage_km) values (${ulid()}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'MVP08-B', 'Neighbour Motor', 10) returning id::text as id`,
    )) as unknown as Array<{ id: string }>
    const neighbourJob = (await tx.execute(
      sql`insert into job_cards (id, org_id, branch_id, code, customer_id, customer_name, vehicle_id, vehicle_label, service) values (${ulid()}, ${SEED.otherOrgId}, ${SEED.otherBranchId}, 'MVP08B1', ${neighbourCustomer.id}, 'Neighbour Customer', ${neighbourVehicle[0].id}, 'Neighbour Motor', 'General') returning id::text as id`,
    )) as unknown as Array<{ id: string }>

    home = { orgId: SEED.orgId, branchId: SEED.mainBranchId, jobId: assigned[0].id, jobCode: assigned[0].code, customerId: homeCustomer.id, vehicleId: vehicles[0].id }
    second = { ...home, branchId: SEED.secondBranchId }
    neighbour = {
      orgId: SEED.otherOrgId,
      branchId: SEED.otherBranchId,
      jobId: neighbourJob[0].id,
      jobCode: 'MVP08B1',
      customerId: neighbourCustomer.id,
      vehicleId: neighbourVehicle[0].id,
    }

    staffAll = principal('all', home)
    branchMain = principal('branch', home)
    platform = principal('platform', home)
    selfScope = principal('self', home)
    externalScope = principal('external', home)
    otherTech = principal('own', home, { userId: '01JMV08OTHERTECHXXXXXXXXXX' })
    ownTech = principal('own', home, { userId: SEED.techUserId })
    lookup = { userId: 'public-waiting-room-lookup', orgId: home.orgId, branchId: null, role: 'supplier', scope: 'external' }
    board = { userId: 'public-waiting-room', orgId: home.orgId, branchId: home.branchId, role: 'supplier', scope: 'external' }
  })

  await withAuthPlane(handle.db, async (tx) => {
    for (const [i, org] of [home, second, neighbour].entries()) {
      const tag = ['main', 'second', 'nb'][i]!
      const u = () => ulid()

      const template = (await tx.execute(
        sql`insert into maintenance_templates (id, org_id, branch_id, name, interval_km) values (${u()}, ${org.orgId}, ${org.branchId}, ${`MVP08 Template ${tag}`}, 10000) returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.maintenance_templates[i] = template[0].id

      const schedule = (await tx.execute(
        sql`insert into vehicle_maintenance_schedules (id, org_id, branch_id, vehicle_id, template_id) values (${u()}, ${org.orgId}, ${org.branchId}, ${org.vehicleId}, ${template[0].id}) returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.vehicle_maintenance_schedules[i] = schedule[0].id

      const move = (await tx.execute(
        sql`insert into job_service_moves (id, org_id, branch_id, job_card_id, customer_id, event, source_ref) values (${u()}, ${org.orgId}, ${org.branchId}, ${org.jobId}, ${org.customerId}, 'started', ${`mvp08-${tag}`}) returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.job_service_moves[i] = move[0].id

      /* One open hold per (org, job, reason): the second-branch fixture takes
       * the other reason, because main and second here share a job card. */
      const hold = (await tx.execute(
        sql`insert into job_holds (id, org_id, branch_id, job_card_id, reason) values (${u()}, ${org.orgId}, ${org.branchId}, ${org.jobId}, ${tag === 'second' ? 'approval' : 'parts'}) returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.job_holds[i] = hold[0].id

      const entry = (await tx.execute(
        sql`insert into reception_queue_entries (id, org_id, branch_id, service_date, ticket_number, source, customer_name) values (${u()}, ${org.orgId}, ${org.branchId}, ${DAY}, ${9771 + i}, 'walk_in', 'MVP08 Walk-in') returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.reception_queue_entries[i] = entry[0].id

      const display = (await tx.execute(
        sql`insert into waiting_room_displays (id, org_id, branch_id, label, token_hash) values (${u()}, ${org.orgId}, ${org.branchId}, ${`MVP08 Board ${tag}`}, ${sha256(`mvp08-display-${tag}`)}) returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.waiting_room_displays[i] = display[0].id

      const request = (await tx.execute(
        sql`insert into job_part_requests (id, org_id, branch_id, code, job_card_id, job_code, technician_name, requested_by, description, qty, reason) values (${u()}, ${org.orgId}, ${org.branchId}, ${`PR-MVP08-${tag}`}, ${org.jobId}, ${org.jobCode}, 'Saeed Al-Zahrani', ${org.orgId === SEED.orgId ? SEED.techUserId : '01JMV08NBTECHXXXXXXXXXXXXX'}, 'MVP08 brake pads', 1, 'worn below limit') returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.job_part_requests[i] = request[0].id

      const warranty = (await tx.execute(
        sql`insert into customer_part_warranties (id, org_id, branch_id, job_card_id, job_card_code, vehicle_label, part_number, part_name, warranty_start, warranty_end) values (${u()}, ${org.orgId}, ${org.branchId}, ${org.jobId}, ${org.jobCode}, 'MVP08 Car', 'MVP08-PN', 'MVP08 Part', '2026-10-01', '2027-04-01') returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.customer_part_warranties[i] = warranty[0].id

      const claim = (await tx.execute(
        sql`insert into part_warranty_claims (id, org_id, branch_id, claim_number, part_warranty_id, claim_against, oem_name, reason) values (${u()}, ${org.orgId}, ${org.branchId}, ${`WCL-MVP08-${tag}`}, ${warranty[0].id}, 'oem', 'MVP08 OEM', 'fitted part failed') returning id::text as id`,
      )) as unknown as Array<{ id: string }>
      ids.part_warranty_claims[i] = claim[0].id
    }
  })

  for (const table of TABLES) {
    for (const id of ids[table]) expect(id, `${table} fixture missing`).not.toBe('')
  }
}, 180_000)

afterAll(async () => {
  await handle?.close()
})

describe('staff scope all: own organisation only', () => {
  it.each(TABLES)('%s: sees its own two rows, none of the neighbour’s', async (table) => {
    expect(await countAs(staffAll, table, sql`id in (${ids[table][0]}, ${ids[table][1]})`)).toBe(2)
    expect(await countAs(staffAll, table, sql`id = ${ids[table][2]}`)).toBe(0)
  })

  it.each(TABLES)('%s: refuses to insert into the neighbour organisation', async (table) => {
    await expectRefused(staffAll, plantedRow(table))
  })

  it.each(TABLES)('%s: updates and deletes touch no neighbour row', async (table) => {
    await withTenant(handle.db, staffAll, async (tx) => {
      const updated = (await tx.execute(
        sql`update ${sql.identifier(table)} set version = version where id = ${ids[table][2]} returning id`,
      )) as unknown as Array<unknown>
      expect(updated).toHaveLength(0)
      const deleted = (await tx.execute(
        sql`delete from ${sql.identifier(table)} where id = ${ids[table][2]} returning id`,
      )) as unknown as Array<unknown>
      expect(deleted).toHaveLength(0)
    })
    /* The neighbour's row is still there, unchanged. */
    expect(await countAs(platform, table, sql`id = ${ids[table][2]}`)).toBe(1)
  })
})

describe('branch scope: own branch only', () => {
  it.each(TABLES)('%s: sees its own branch, not the second branch, not the neighbour', async (table) => {
    expect(await countAs(branchMain, table, sql`id = ${ids[table][0]}`)).toBe(1)
    expect(await countAs(branchMain, table, sql`id = ${ids[table][1]}`)).toBe(0)
    expect(await countAs(branchMain, table, sql`id = ${ids[table][2]}`)).toBe(0)
  })

  it.each(TABLES)('%s: refuses to insert naming another branch', async (table) => {
    /* A row valid in every other respect â€” own org, own-org parents â€” naming
     * the second branch, so only `r_branch` stands between it and the table. */
    await expectRefused(branchMain, ownOrgRow(table).replace(`'${home.branchId}'`, `'${second.branchId}'`))
  })

  it('lets a nullable-branch row through to every branch, as 0103 documents', async () => {
    /* Seven of the nine tables leave `branch_id` nullable; a template with no
     * branch is the organisation-wide case, and `r_branch` admits it. */
    await withAuthPlane(handle.db, async (tx) => {
      await tx.execute(
        sql`insert into maintenance_templates (id, org_id, branch_id, name, interval_km) values (${ulid()}, ${home.orgId}, null, 'MVP08 org-wide', 5000)`,
      )
    })
    expect(await countAs(branchMain, 'maintenance_templates', sql`name = 'MVP08 org-wide'`)).toBe(1)
    /* reception_queue_entries carries NOT NULL branch â€” the counter is always
     * somebody's counter â€” and `r_branch` has no NULL escape there. */
    await expectRefused(branchMain, `insert into reception_queue_entries (id, org_id, branch_id, service_date, ticket_number, source, customer_name) values ('${ulid()}', '${home.orgId}', null, '${DAY}', 9995, 'walk_in', 'X')`)
  })
})

describe('self and external scope: nothing at all', () => {
  it.each(TABLES)('%s: a customer reads zero rows and writes none', async (table) => {
    expect(await countAs(selfScope, table, sql`org_id = ${home.orgId}`)).toBe(0)
    await expectRefused(selfScope, ownOrgRow(table))
  })

  it.each(TABLES)('%s: an external caller reads zero rows and writes none', async (table) => {
    expect(await countAs(externalScope, table, sql`org_id = ${home.orgId}`)).toBe(0)
    await expectRefused(externalScope, ownOrgRow(table))
  })
})

describe('own and assigned scope: only what the caller owns', () => {
  it('job_part_requests: the requesting technician sees the request; another sees none', async () => {
    expect(await countAs(ownTech, 'job_part_requests', sql`id = ${ids.job_part_requests[0]}`)).toBe(1)
    expect(await countAs(otherTech, 'job_part_requests', sql`id = ${ids.job_part_requests[0]}`)).toBe(0)
    /* `assigned` shares the same policies as `own` â€” assert that too. */
    const assignedTech: Principal = { ...ownTech, scope: 'assigned' }
    expect(await countAs(assignedTech, 'job_part_requests', sql`id = ${ids.job_part_requests[0]}`)).toBe(1)
  })

  it('job_part_requests: cannot raise a request against a job the caller cannot see', async () => {
    /* The neighbour's job card is invisible under `p_tenant` already; the
     * refusal must hold whichever policy catches it. */
    await expectRefused(ownTech, plantedRow('job_part_requests'))
  })

  it('job_holds: the assigned technician sees the hold; another technician none', async () => {
    expect(await countAs(ownTech, 'job_holds', sql`id = ${ids.job_holds[0]}`)).toBe(1)
    expect(await countAs(otherTech, 'job_holds', sql`id = ${ids.job_holds[0]}`)).toBe(0)
    expect(await countAs(otherTech, 'job_holds', sql`id = ${ids.job_holds[2]}`)).toBe(0)
  })
})

/** A DELETE whose target the policy makes invisible does not error — it
 *  matches zero rows. The assertion that matters is that the row survives. */
async function expectDeleteToMiss(p: Principal, table: TableName, id: string): Promise<void> {
  await withTenant(handle.db, p, async (tx) => {
    const deleted = (await tx.execute(
      sql`delete from ${sql.identifier(table)} where id = ${id} returning id`,
    )) as unknown as Array<unknown>
    expect(deleted).toHaveLength(0)
  })
  expect(await countAs(platform, table, sql`id = ${id}`)).toBe(1)
}

describe('the waiting-room board principals (0134’s deliberate external exceptions)', () => {
  it('the lookup principal finds a display by hash in any organisation, and writes nothing', async () => {
    expect(await countAs(lookup, 'waiting_room_displays', sql`token_hash in (${sha256('mvp08-display-main')}, ${sha256('mvp08-display-nb')})`)).toBe(2)
    await expectRefused(lookup, ownOrgRow('waiting_room_displays'))
    await expectRefused(
      lookup,
      `update waiting_room_displays set revoked_at = now(), revoke_reason = 'x' where id = '${ids.waiting_room_displays[0]}'`,
    )
    /* A DELETE whose row the policy makes invisible matches nothing rather
     * than erroring — `r_external_delete` keeps the row alive, and that is
     * what is asserted. */
    await expectDeleteToMiss(lookup, 'waiting_room_displays', ids.waiting_room_displays[0])
  })

  it('the board principal reads only its own branch’s queue and job cards, and writes nothing', async () => {
    expect(await countAs(board, 'reception_queue_entries', sql`id = ${ids.reception_queue_entries[0]}`)).toBe(1)
    expect(await countAs(board, 'reception_queue_entries', sql`id = ${ids.reception_queue_entries[1]}`)).toBe(0)
    expect(await countAs(board, 'reception_queue_entries', sql`id = ${ids.reception_queue_entries[2]}`)).toBe(0)
    expect(await countAs(board, 'job_cards', sql`id = ${home.jobId}`)).toBe(1)
    expect(await countAs(board, 'job_cards', sql`id = ${neighbour.jobId}`)).toBe(0)
    /* The board is not the lookup: it finds no display rows at all. */
    expect(await countAs(board, 'waiting_room_displays', sql`org_id = ${home.orgId}`)).toBe(0)
    await expectRefused(board, ownOrgRow('reception_queue_entries'))
    await expectRefused(board, `update reception_queue_entries set status = 'called' where id = '${ids.reception_queue_entries[0]}'`)
    /* The DELETE refusal is `r_external_delete` doing work the `FOR ALL` USING
     * leg cannot: with it gone, the leg above would make the row deletable. */
    await expectDeleteToMiss(board, 'reception_queue_entries', ids.reception_queue_entries[0])
    await expectDeleteToMiss(board, 'job_cards', home.jobId)
  })
})

describe('platform scope: the one role past every boundary, asserted', () => {
  it.each(TABLES)('%s: sees all three fixtures â€” the control that keeps the denials honest', async (table) => {
    expect(await countAs(platform, table, sql`id in (${ids[table][0]}, ${ids[table][1]}, ${ids[table][2]})`)).toBe(3)
  })
})
