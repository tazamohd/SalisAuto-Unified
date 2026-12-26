/** Audit task 6.2.2 — the org-defaults backfill.
 *
 *  It gives existing organizations the default service bays and message
 *  templates only when they have none of that category, skips a category that
 *  already has rows, and is a dry run unless `--apply` is passed:
 *
 *   - dry run reports what each organization would get and writes nothing;
 *   - apply seeds only the empty categories and leaves custom rows alone;
 *   - a second apply finds everything taken and creates nothing;
 *   - soft-deleted organizations are not touched;
 *   - unknown flags are refused.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { backfillOrgDefaults, parseBackfillArgs, type BackfillOrgDefaultsLine } from '../scripts/backfill-org-defaults'
import { createDb, type DbHandle } from '../src/db/client'
import type { Env } from '../src/env'
import { DEFAULT_MESSAGE_TEMPLATES, DEFAULT_SERVICE_BAYS } from '../src/modules/org-defaults/org-defaults'
import { resetDatabase } from './harness'

let env: Env
let admin: DbHandle

interface OrgFixture {
  orgId: string
  branchId: string
  ownerId: string
}

const fixtures: Record<string, OrgFixture> = {}

async function createOrg(name: string, deleted = false): Promise<OrgFixture> {
  const orgId = ulid()
  const branchId = ulid()
  const ownerId = ulid()
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`
      insert into organizations (id, name, slug, kind, plan, status, deleted_at)
      values (${orgId}, ${name}, ${'bo-' + orgId.toLowerCase()}, 'garage', 'starter', 'active', ${deleted ? sql`now()` : null})
    `)
    await tx.execute(sql`
      insert into branches (id, org_id, branch_id, name, is_main)
      values (${branchId}, ${orgId}, ${branchId}, 'Main Branch', true)
    `)
    await tx.execute(sql`
      insert into users (id, org_id, branch_id, email, name, role, status)
      values (${ownerId}, ${orgId}, ${branchId}, ${`owner-${orgId}@fixture.test`}, 'Owner Fixture', 'owner', 'active')
    `)
  })
  return { orgId, branchId, ownerId }
}

async function insertCustomBay(orgId: string, branchId: string, code: string, name: string): Promise<void> {
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`
      insert into service_bays (id, org_id, branch_id, code, name, kind, status)
      values (${ulid()}, ${orgId}, ${branchId}, ${code}, ${name}, 'general', 'active')
    `)
  })
}

async function insertCustomTemplate(orgId: string, name: string, kind: string, locale: string): Promise<void> {
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`
      insert into document_templates (id, org_id, branch_id, name, kind, locale, body, status)
      values (${ulid()}, ${orgId}, null, ${name}, ${kind}, ${locale}, 'Hello {{customer.name}}', 'active')
    `)
  })
}

async function counts(orgId: string): Promise<{ bays: number; templates: number; bayCodes: string[]; templateKinds: string[] }> {
  const bays = (await admin.db.execute(sql`
    select code from service_bays where org_id = ${orgId} and deleted_at is null order by code
  `)) as unknown as { code: string }[]
  const templates = (await admin.db.execute(sql`
    select kind from document_templates where org_id = ${orgId} and deleted_at is null order by kind, locale
  `)) as unknown as { kind: string }[]
  return {
    bays: bays.length,
    templates: templates.length,
    bayCodes: bays.map((row) => row.code),
    templateKinds: templates.map((row) => row.kind),
  }
}

function lineFor(lines: BackfillOrgDefaultsLine[], orgId: string): BackfillOrgDefaultsLine | undefined {
  return lines.find((line) => line.orgId === orgId)
}

function sumOver(lines: BackfillOrgDefaultsLine[], orgIds: string[]) {
  return lines
    .filter((line) => orgIds.includes(line.orgId))
    .reduce(
      (total, line) => ({
        bays: total.bays + line.baysCreated,
        templates: total.templates + line.templatesCreated,
      }),
      { bays: 0, templates: 0 },
    )
}

const FIXTURE_NAMES = ['none', 'baysOnly', 'templatesOnly', 'both', 'deleted'] as const

/** Soft-deletes every bay of the organization; the rows keep their codes. */
async function deleteBays(orgId: string): Promise<void> {
  await admin.db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
    await tx.execute(sql`update service_bays set deleted_at = now() where org_id = ${orgId}`)
  })
}

beforeAll(async () => {
  env = await resetDatabase()
  admin = createDb(env.DATABASE_ADMIN_URL ?? env.DATABASE_URL, 2)

  fixtures.none = await createOrg('Backfill No Defaults Garage')
  fixtures.baysOnly = await createOrg('Backfill Bays Only Garage')
  fixtures.templatesOnly = await createOrg('Backfill Templates Only Garage')
  fixtures.both = await createOrg('Backfill Both Garage')
  fixtures.deleted = await createOrg('Backfill Deleted Garage', true)

  await insertCustomBay(fixtures.baysOnly!.orgId, fixtures.baysOnly!.branchId, 'MY-BAY', 'My Only Bay')
  await insertCustomTemplate(fixtures.templatesOnly!.orgId, 'Custom SMS', 'sms', 'en')
  await insertCustomBay(fixtures.both!.orgId, fixtures.both!.branchId, 'OWN-01', 'Own Bay')
  await insertCustomTemplate(fixtures.both!.orgId, 'Custom Email', 'email', 'ar')
}, 120_000)

afterAll(async () => {
  await admin?.close()
})

describe('backfillOrgDefaults', () => {
  const fixtureOrgIds = () => FIXTURE_NAMES.map((name) => fixtures[name]!.orgId)

  it('is a dry run by default: reports the plan per organization and writes nothing', async () => {
    const before = await Promise.all(fixtureOrgIds().map((orgId) => counts(orgId)))
    const logs: string[] = []
    const summary = await backfillOrgDefaults(admin.db, { log: (line) => logs.push(line) })

    expect(summary.apply).toBe(false)
    expect(summary.failed).toBe(0)
    expect(summary.lines.some((line) => line.orgId === fixtures.deleted!.orgId)).toBe(false)

    expect(lineFor(summary.lines, fixtures.none!.orgId)).toMatchObject({
      existingBays: 0,
      existingMessageTemplates: 0,
      baysCreated: DEFAULT_SERVICE_BAYS.length,
      templatesCreated: DEFAULT_MESSAGE_TEMPLATES.length,
      baysSkipped: false,
      templatesSkipped: false,
    })
    expect(lineFor(summary.lines, fixtures.baysOnly!.orgId)).toMatchObject({
      existingBays: 1,
      existingMessageTemplates: 0,
      baysCreated: 0,
      templatesCreated: DEFAULT_MESSAGE_TEMPLATES.length,
      baysSkipped: true,
      templatesSkipped: false,
    })
    expect(lineFor(summary.lines, fixtures.templatesOnly!.orgId)).toMatchObject({
      existingBays: 0,
      existingMessageTemplates: 1,
      baysCreated: DEFAULT_SERVICE_BAYS.length,
      templatesCreated: 0,
      baysSkipped: false,
      templatesSkipped: true,
    })
    expect(lineFor(summary.lines, fixtures.both!.orgId)).toMatchObject({
      existingBays: 1,
      existingMessageTemplates: 1,
      baysCreated: 0,
      templatesCreated: 0,
      baysSkipped: true,
      templatesSkipped: true,
    })

    /* Summary totals are the sum of the lines, fixture or not. */
    const totals = sumOver(summary.lines, summary.lines.map((line) => line.orgId))
    expect({ bays: summary.baysCreated, templates: summary.templatesCreated }).toEqual({
      bays: totals.bays,
      templates: totals.templates,
    })
    expect(sumOver(summary.lines, fixtureOrgIds())).toEqual({
      bays: DEFAULT_SERVICE_BAYS.length * 2,
      templates: DEFAULT_MESSAGE_TEMPLATES.length * 2,
    })

    const text = logs.join('\n')
    expect(text).toContain('dry run:')
    expect(text).toContain('nothing was written')
    expect(text).toContain(
      `org ${fixtures.none!.orgId} Backfill No Defaults Garage: would create ${DEFAULT_SERVICE_BAYS.length} default bay(s), ${DEFAULT_MESSAGE_TEMPLATES.length} default message template(s)`,
    )
    expect(text).toContain('bays already has 1 — skipped')
    expect(text).toContain('message templates already has 1 — skipped')

    const after = await Promise.all(fixtureOrgIds().map((orgId) => counts(orgId)))
    expect(after).toEqual(before)
    expect(before[0]).toMatchObject({ bays: 0, templates: 0 })
  })

  it('apply seeds only the empty categories and leaves organizations that already have some alone', async () => {
    const logs: string[] = []
    const summary = await backfillOrgDefaults(admin.db, { apply: true, log: (line) => logs.push(line) })
    expect(summary.apply).toBe(true)
    expect(summary.failed).toBe(0)

    const none = lineFor(summary.lines, fixtures.none!.orgId)!
    expect(none).toMatchObject({
      baysCreated: DEFAULT_SERVICE_BAYS.length,
      templatesCreated: DEFAULT_MESSAGE_TEMPLATES.length,
      baysSkipped: false,
      templatesSkipped: false,
    })

    const baysOnly = lineFor(summary.lines, fixtures.baysOnly!.orgId)!
    expect(baysOnly).toMatchObject({
      existingBays: 1,
      baysCreated: 0,
      templatesCreated: DEFAULT_MESSAGE_TEMPLATES.length,
      baysSkipped: true,
      templatesSkipped: false,
    })

    const templatesOnly = lineFor(summary.lines, fixtures.templatesOnly!.orgId)!
    expect(templatesOnly).toMatchObject({
      existingMessageTemplates: 1,
      baysCreated: DEFAULT_SERVICE_BAYS.length,
      templatesCreated: 0,
      baysSkipped: false,
      templatesSkipped: true,
    })

    const both = lineFor(summary.lines, fixtures.both!.orgId)!
    expect(both).toMatchObject({ baysCreated: 0, templatesCreated: 0, baysSkipped: true, templatesSkipped: true })

    const noneCounts = await counts(fixtures.none!.orgId)
    expect(noneCounts.bays).toBe(DEFAULT_SERVICE_BAYS.length)
    expect(noneCounts.bayCodes).toEqual(DEFAULT_SERVICE_BAYS.map((bay) => bay.code).sort())
    expect(noneCounts.templates).toBe(DEFAULT_MESSAGE_TEMPLATES.length)
    expect(noneCounts.templateKinds).toEqual(['email', 'email', 'sms', 'sms', 'whatsapp', 'whatsapp'])

    /* The seeded bays belong to the organization's main branch. */
    const branchRows = (await admin.db.execute(sql`
      select distinct branch_id from service_bays where org_id = ${fixtures.none!.orgId}
    `)) as unknown as { branch_id: string | null }[]
    expect(branchRows).toEqual([{ branch_id: fixtures.none!.branchId }])

    /* A custom bay or template was not replaced or duplicated. */
    const baysOnlyCounts = await counts(fixtures.baysOnly!.orgId)
    expect(baysOnlyCounts.bays).toBe(1)
    expect(baysOnlyCounts.bayCodes).toEqual(['MY-BAY'])
    expect(baysOnlyCounts.templates).toBe(DEFAULT_MESSAGE_TEMPLATES.length)

    const templatesOnlyCounts = await counts(fixtures.templatesOnly!.orgId)
    expect(templatesOnlyCounts.bays).toBe(DEFAULT_SERVICE_BAYS.length)
    expect(templatesOnlyCounts.templates).toBe(1)
    const customNames = (await admin.db.execute(sql`
      select name from document_templates where org_id = ${fixtures.templatesOnly!.orgId}
    `)) as unknown as { name: string }[]
    expect(customNames.map((row) => row.name)).toEqual(['Custom SMS'])

    const bothCounts = await counts(fixtures.both!.orgId)
    expect(bothCounts).toMatchObject({ bays: 1, templates: 1, bayCodes: ['OWN-01'], templateKinds: ['email'] })

    const deletedCounts = await counts(fixtures.deleted!.orgId)
    expect(deletedCounts).toMatchObject({ bays: 0, templates: 0 })

    expect(logs.join('\n')).toContain('applied: created')
  })

  it('a second apply finds every category taken and creates nothing', async () => {
    const snapshot = await Promise.all(fixtureOrgIds().map((orgId) => counts(orgId)))
    const logs: string[] = []
    const summary = await backfillOrgDefaults(admin.db, { apply: true, log: (line) => logs.push(line) })
    expect(summary.failed).toBe(0)
    expect(sumOver(summary.lines, fixtureOrgIds())).toEqual({ bays: 0, templates: 0 })
    for (const name of ['none', 'baysOnly', 'templatesOnly', 'both'] as const) {
      const line = lineFor(summary.lines, fixtures[name]!.orgId)!
      expect(line).toMatchObject({ baysCreated: 0, templatesCreated: 0, baysSkipped: true, templatesSkipped: true })
    }
    const after = await Promise.all(fixtureOrgIds().map((orgId) => counts(orgId)))
    expect(after).toEqual(snapshot)
  })

  it('refuses unknown flags', () => {
    expect(parseBackfillArgs([])).toEqual({ apply: false })
    expect(parseBackfillArgs(['--apply'])).toEqual({ apply: true })
    expect(() => parseBackfillArgs(['--aply'])).toThrow(/unknown argument/)
    expect(() => parseBackfillArgs(['--apply', '--force'])).toThrow(/unknown argument/)
  })
})

describe('an organization whose bays were all deleted', () => {
  it('gets all five default bays, under codes its deleted bays do not hold', async () => {
    const org = await createOrg('Backfill Deleted Bays Garage')
    for (const code of ['BAY-01', 'BAY-03', 'BAY-06']) await insertCustomBay(org.orgId, org.branchId, code, `Old ${code}`)
    await deleteBays(org.orgId)

    const plan = lineFor((await backfillOrgDefaults(admin.db)).lines, org.orgId)!
    expect(plan.baysCreated).toBe(DEFAULT_SERVICE_BAYS.length)
    const applied = lineFor((await backfillOrgDefaults(admin.db, { apply: true })).lines, org.orgId)!
    /* What the dry run promised is what was written. */
    expect(applied.baysCreated).toBe(plan.baysCreated)
    expect((await counts(org.orgId)).bayCodes).toEqual(['BAY-02', 'BAY-04', 'BAY-05', 'BAY-07', 'BAY-08'])
  })

  it('gives an organization with no approver list the default one, only when applied', async () => {
    const approvers = async () =>
      (await admin.db.execute(sql`
        select value from org_decisions
         where org_id = ${fixtures.none!.orgId} and key = 'inventory.partRequestApproverRoles'
      `)) as unknown as { value: unknown }[]
    await admin.db.execute(sql`delete from org_decisions where org_id = ${fixtures.none!.orgId}`)

    const dry = await backfillOrgDefaults(admin.db)
    expect(lineFor(dry.lines, fixtures.none!.orgId)!.partApproversCreated).toBe(1)
    expect(await approvers()).toEqual([])

    await backfillOrgDefaults(admin.db, { apply: true })
    expect((await approvers()).map((row) => row.value)).toEqual([['owner', 'manager', 'parts']])
    const again = await backfillOrgDefaults(admin.db, { apply: true })
    expect(lineFor(again.lines, fixtures.none!.orgId)!.partApproversCreated).toBe(0)
  })
})
