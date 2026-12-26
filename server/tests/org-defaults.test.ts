/** Audit task 6.2.1 — a new organization opens with default service bays and
 *  default message templates in Arabic and English, seeded from the
 *  org-defaults module by the sign-up path, once, and seeding twice does not
 *  duplicate them.
 *
 *  - POST /auth/register creates the organization and its rows: every default
 *    bay (code, English and Arabic name, kind, active, on the main branch) and
 *    every default message template (SMS, WhatsApp, email × Arabic, English);
 *  - the Arabic bay names use the app's own word for a bay, مسار الخدمة;
 *  - every seeded body (and email subject) passes the contract's placeholder
 *    allowlist for its kind;
 *  - calling seedOrganizationDefaults again on the same organization inserts
 *    nothing and leaves the counts unchanged.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { templateProblem } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import type { Tx } from '../src/db/tenant'
import {
  DEFAULT_MESSAGE_TEMPLATES,
  DEFAULT_SERVICE_BAYS,
} from '../src/modules/org-defaults/org-defaults'
import { seedOrganizationDefaults } from '../src/modules/org-defaults/org-defaults.service'
import { startHarness, type Harness } from './harness'

let h: Harness

const PASSWORD = 'a-perfectly-ordinary-password'

interface BayRow {
  code: string
  name: string
  name_ar: string | null
  kind: string
  status: string
  branch_id: string | null
}

interface TemplateRow {
  name: string
  kind: string
  locale: string
  subject: string | null
  body: string
  status: string
  branch_id: string | null
}

async function platform<T>(run: (tx: Tx) => Promise<T>): Promise<T> {
  return withAuthPlane(h.handle.db, run)
}

async function baysOf(orgId: string): Promise<BayRow[]> {
  return platform(async (tx) =>
    (await tx.execute(sql`
      select code, name, name_ar, kind, status, branch_id
        from service_bays
       where org_id = ${orgId} and deleted_at is null
       order by code
    `)) as unknown as BayRow[],
  )
}

async function templatesOf(orgId: string): Promise<TemplateRow[]> {
  return platform(async (tx) =>
    (await tx.execute(sql`
      select name, kind, locale, subject, body, status, branch_id
        from document_templates
       where org_id = ${orgId} and deleted_at is null
       order by kind, locale, name
    `)) as unknown as TemplateRow[],
  )
}

async function registerOrg(): Promise<{ orgId: string; branchId: string }> {
  const email = `defaults-${ulid()}@example.sa`
  const response = await h.app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    headers: { 'content-type': 'application/json' },
    payload: JSON.stringify({
      name: 'Defaults Founder',
      email,
      password: PASSWORD,
      organizationName: `Defaults Garage ${ulid().slice(-6)}`,
    }),
  })
  expect(response.statusCode, response.body).toBe(201)
  const body = response.json() as { user: { orgId: string; branchId: string } }
  return { orgId: body.user.orgId, branchId: body.user.branchId }
}

beforeAll(async () => {
  h = await startHarness()
}, 120_000)

afterAll(async () => {
  await h?.close()
})

describe('sign-up seeds the default service bays and message templates', () => {
  it('names the default bays with the word the app already uses for a bay', () => {
    /* The app translates "Bay" as مسار الخدمة everywhere; the seeded Arabic
     * names have to read the same way on the bay board and in the picker. */
    for (const bay of DEFAULT_SERVICE_BAYS) {
      expect(bay.nameAr, bay.code).toContain('مسار الخدمة')
      expect(bay.nameAr, bay.code).not.toContain('خليّة')
    }
  })

  it('creates every default bay and message template, in Arabic and English, for a new organization', async () => {
    const { orgId, branchId } = await registerOrg()

    const bays = await baysOf(orgId)
    expect(bays).toHaveLength(DEFAULT_SERVICE_BAYS.length)
    expect(bays.map((bay) => bay.code)).toEqual(DEFAULT_SERVICE_BAYS.map((bay) => bay.code))
    for (const expected of DEFAULT_SERVICE_BAYS) {
      const bay = bays.find((row) => row.code === expected.code)
      expect(bay, expected.code).toBeDefined()
      expect(bay!.name).toBe(expected.name)
      expect(bay!.name_ar).toBe(expected.nameAr)
      expect(bay!.kind).toBe(expected.kind)
      expect(bay!.status).toBe('active')
      expect(bay!.branch_id).toBe(branchId)
    }

    const templates = await templatesOf(orgId)
    expect(templates).toHaveLength(DEFAULT_MESSAGE_TEMPLATES.length)
    for (const kind of ['sms', 'whatsapp', 'email'] as const) {
      for (const locale of ['ar', 'en'] as const) {
        const row = templates.find((template) => template.kind === kind && template.locale === locale)
        expect(row, `${kind}/${locale}`).toBeDefined()
        expect(row!.status).toBe('active')
        expect(row!.branch_id).toBeNull()
        expect(row!.body.length).toBeGreaterThan(0)
        expect(templateProblem(kind, row!.body), `${kind}/${locale} body`).toBeNull()
        if (kind === 'email') {
          expect(row!.subject, `${kind}/${locale} subject`).toBeTruthy()
          expect(templateProblem(kind, row!.subject!), `${kind}/${locale} subject`).toBeNull()
        } else {
          expect(row!.subject).toBeNull()
        }
      }
    }
    const arabicTemplates = templates.filter((template) => template.locale === 'ar')
    expect(arabicTemplates).toHaveLength(3)
    expect(arabicTemplates.every((template) => /[\u0600-\u06FF]/.test(template.name) && /[\u0600-\u06FF]/.test(template.body))).toBe(true)
  })

  async function approversOf(orgId: string): Promise<unknown> {
    const rows = await platform(async (tx) =>
      (await tx.execute(sql`
        select value from org_decisions where org_id = ${orgId} and key = 'inventory.partRequestApproverRoles'
      `)) as unknown as { value: unknown }[],
    )
    return rows[0]?.value
  }

  it('names owner, manager and storekeeper as part-request approvers, and never replaces a list already set', async () => {
    const { orgId, branchId } = await registerOrg()
    expect(await approversOf(orgId)).toEqual(['owner', 'manager', 'parts'])

    await platform((tx) =>
      tx.execute(sql`update org_decisions set value = '["owner"]'::jsonb
                      where org_id = ${orgId} and key = 'inventory.partRequestApproverRoles'`),
    )
    await platform(async (tx) =>
      tx.transaction(async (inner) => seedOrganizationDefaults(inner, { orgId, branchId, actorId: null })),
    )
    expect(await approversOf(orgId)).toEqual(['owner'])
  })

  it('seeding twice does not duplicate the bays or the templates', async () => {
    const { orgId, branchId } = await registerOrg()
    const baysBefore = await baysOf(orgId)
    const templatesBefore = await templatesOf(orgId)

    const second = await platform(async (tx) =>
      tx.transaction(async (inner) => seedOrganizationDefaults(inner, { orgId, branchId, actorId: null })),
    )
    expect(second).toEqual({ baysCreated: 0, templatesCreated: 0, partApproversCreated: 0 })

    const third = await platform(async (tx) =>
      tx.transaction(async (inner) => seedOrganizationDefaults(inner, { orgId, branchId, actorId: null })),
    )
    expect(third).toEqual({ baysCreated: 0, templatesCreated: 0, partApproversCreated: 0 })

    expect(await baysOf(orgId)).toHaveLength(baysBefore.length)
    expect(await templatesOf(orgId)).toHaveLength(templatesBefore.length)
  })
})
