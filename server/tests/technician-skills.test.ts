/** BOARD-050: a technician's skills with levels, and the efficiency target. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { ROLE_IDS, TECHNICIAN_MAX_SKILLS, can, type RoleId } from '@salis/contract'
import { SEED, startHarness, type Harness } from './harness'

let h: Harness
const tech = ulid()
const elsewhere = ulid()

const admin = (query: ReturnType<typeof sql>) =>
  h.handle.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`)
    return tx.execute(query)
  })

type Body = { version: number; skills: unknown[]; error?: { field?: string; messages?: { ar: string } } }
async function save(bearer: string, body: unknown, id = tech) {
  const res = await h.app.inject({ method: 'PUT', url: `/api/v1/technicians/${id}/skills`, headers: { authorization: `Bearer ${bearer}` }, payload: body as object })
  return { status: res.statusCode, body: res.json() as Body }
}
async function get(url: string, bearer: string) {
  const res = await h.app.inject({ method: 'GET', url: `/api/v1${url}`, headers: { authorization: `Bearer ${bearer}` } })
  expect(res.statusCode, res.body).toBe(200)
  return res.json()
}
const read = async () => (await get(`/technicians/${tech}`, await h.token('manager'))) as { _version: number; skills: unknown[] }

beforeAll(async () => {
  h = await startHarness()
  const branch = ulid()
  await admin(sql`insert into branches (id, org_id, name) values (${branch}, ${SEED.orgId}, 'Skills branch')`)
  for (const [id, at] of [[tech, SEED.mainBranchId], [elsewhere, branch]] as const) {
    await admin(sql`insert into technicians (id, org_id, branch_id, name) values (${id}, ${SEED.orgId}, ${at}, 'Skilled Tech')`)
  }
}, 120_000)

afterAll(async () => h?.close())

describe('technician skills', () => {
  it('starts empty, keeps the order written, and is read with the technician', async () => {
    const before = await read()
    expect(before.skills).toEqual([])
    const skills = [
      { name: ' Brakes ', nameAr: 'فرامل', level: 3 },
      { name: 'Air conditioning', nameAr: '' },
    ]
    const saved = await save(await h.token('manager'), { skills, expectedVersion: before._version })
    expect(saved.status, JSON.stringify(saved.body)).toBe(200)
    const after = await read()
    expect(after.skills).toEqual([
      { name: 'Brakes', nameAr: 'فرامل', level: 3 },
      { name: 'Air conditioning', nameAr: null, level: null },
    ])
    /* A list has no place in a spreadsheet cell. */
    const csv = await h.app.inject({ method: 'GET', url: '/api/v1/technicians/export', headers: { authorization: `Bearer ${await h.token('manager')}` } })
    expect(csv.statusCode).toBe(200)
    expect(csv.body).toContain('Skilled Tech')
    expect(csv.body).not.toMatch(/skills|Brakes/)
    expect(after._version).toBe(saved.body.version)
    expect(after._version).toBeGreaterThan(before._version)
    const trail = await admin(sql`select before, after from audit_log where entity = 'technician' and entity_id = ${tech}`)
    expect([...trail]).toEqual([{ before: { skills: [] }, after: { skills: after.skills } }])
  })

  it('refuses a list made on an older version, in both languages', async () => {
    const before = await read()
    const stale = await save(await h.token('hr'), { skills: [], expectedVersion: before._version - 1 })
    expect(stale.status).toBe(409)
    expect(stale.body.error?.messages?.ar).toMatch(/أعد التحميل/)
    expect((await read()).skills).toEqual(before.skills)
  })

  it('refuses a level outside 1 to 3, a blank or repeated name, and too many', async () => {
    const { _version: expectedVersion } = await read()
    const bearer = await h.token('manager')
    const tooMany = Array.from({ length: TECHNICIAN_MAX_SKILLS + 1 }, (_, index) => ({ name: `Skill ${index}` }))
    for (const skills of [[{ name: 'A', level: 4 }], [{ name: 'A', level: 0 }], [{ name: ' ' }], [{ name: 'A' }, { name: 'a' }], tooMany]) {
      expect((await save(bearer, { skills, expectedVersion })).status, JSON.stringify(skills).slice(0, 60)).toBe(400)
    }
    expect((await save(bearer, { skills: [{ name: 'A' }, { name: 'a ' }], expectedVersion })).body.error?.field).toBe('skills.1.name')
  })

  it('is written only by the roles that may edit technicians', async () => {
    for (const role of ROLE_IDS.filter((id: RoleId) => !can('technicians', 'e', id))) {
      expect((await save(await h.token(role), { skills: [], expectedVersion: 1 })).status, role).toBe(403)
    }
  })

  it("is a 404 for another branch's technician and another workshop's", async () => {
    const body = { skills: [], expectedVersion: 1 }
    expect((await save(await h.token('manager'), body, elsewhere)).status).toBe(404)
    expect((await save(await h.token('owner', { orgId: ulid(), branchId: null }), body)).status).toBe(404)
    expect((await save(await h.token('manager'), body, ulid())).status).toBe(404)
    expect((await save(await h.token('owner'), body, elsewhere)).status).toBe(200)
  })
})

describe('efficiency target', () => {
  const board = async () =>
    ((await get(`/reports/technician-kpis/${tech}/board`, await h.token('manager'))) as { efficiencyTargetPct: number | null }).efficiencyTargetPct

  async function patch(path: string, value: unknown, role: RoleId = 'owner') {
    const bearer = await h.token(role)
    const { org } = (await get('/org-settings', await h.token('owner'))) as { org: { _version: number } | null }
    const res = await h.app.inject({
      method: 'PATCH',
      url: `/api/v1/org-settings/${path}`,
      headers: { authorization: `Bearer ${bearer}`, ...(org ? { 'if-match-version': String(org._version) } : {}) },
      payload: { technicianEfficiencyTargetPct: value },
    })
    return res.statusCode
  }

  it('is null until the owner sets one, reaches a branch manager, and clears', async () => {
    expect(await board()).toBeNull()
    expect([200, 201]).toContain(await patch('org', 85))
    expect(await board()).toBe(85)
    expect(await patch('org', null)).toBe(200)
    expect(await board()).toBeNull()
  })

  it('is a whole percent from 1 to 200, and the organization’s alone', async () => {
    for (const value of [0, 201, 85.5, '85']) expect(await patch('org', value), String(value)).toBe(400)
    expect(await patch('org', 85, 'manager')).toBe(403)
    expect(await patch(`branches/${SEED.mainBranchId}`, 85)).toBe(400)
    /* The database holds the same line. */
    await expect(
      admin(sql`insert into org_settings (id, org_id, branch_id, technician_efficiency_target_pct) values (${ulid()}, ${SEED.orgId}, ${SEED.mainBranchId}, 85)`),
    ).rejects.toMatchObject({ cause: { constraint_name: 'org_settings_org_only_fields_chk' } })
  })
})
