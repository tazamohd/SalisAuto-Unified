/** BOARD-038 — what the inspection found, on the customer's approval link.
 *
 *  The link has no signed-in user and the database refuses it every row of
 *  `inspection_findings` and `job_cards`. The page reads the few it needs
 *  under a context the server sets for itself, so this file pins both sides:
 *  what the customer is shown, and what the same response must never carry.
 */
import { eq } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { approvalLinks, estimateLines, estimates, inspectionFindings, inspectionMedia, jobCards } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { publicPrincipal } from '../src/services/approval-link-service'
import { createLocalMediaStore, type MediaStore } from '../src/storage/media'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let store: MediaStore
let template: typeof estimates.$inferSelect
let job: { id: string; code: string }

const inSeedOrg = <T>(fn: (tx: Tx) => Promise<T>): Promise<T> =>
  withTenant(harness.handle.db, systemPrincipal(harness.env.PUBLIC_LEAD_ORG_ID, 'test'), fn)

beforeAll(async () => {
  harness = await startHarness()
  store = createLocalMediaStore(harness.env.MEDIA_STORAGE_DIR)
  await inSeedOrg(async (tx) => {
    const [estimate] = await tx.select().from(estimates).where(eq(estimates.code, 'EST-0230')).limit(1)
    if (!estimate) throw new Error('seeded EST-0230 not found')
    template = estimate
    const [card] = await tx
      .select({ id: jobCards.id, code: jobCards.code })
      .from(jobCards)
      .where(eq(jobCards.branchId, estimate.branchId as string))
      .limit(1)
    if (!card) throw new Error('no seeded job card in the estimate’s branch')
    job = card
  })
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/** What the database requires of a finding at each review stage. */
const at = new Date()
const checked = { checkRequestedBy: SEED.systemUserId, checkRequestedAt: at }
const decided = { ...checked, supervisorDecidedBy: SEED.systemUserId, supervisorDecidedAt: at }
const released = { ...decided, advisorReleasedBy: SEED.systemUserId, advisorReleasedAt: at, customerPriceHalalas: 10_000 }
const STAMPS: Record<string, object> = {
  recorded: {},
  check_requested: checked,
  supervisor_approved: decided,
  supervisor_declined: { ...decided, supervisorNote: 'HIDDEN reason' },
  advisor_released: released,
}

interface Photo {
  id: string
  stage?: 'before' | 'after'
  kind?: 'photo' | 'video'
  deletedAt?: Date
}
type Finding = Partial<typeof inspectionFindings.$inferInsert> & { photos?: Photo[] }

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)

/** A sent estimate with one line per entry, each line backed by the findings
 *  given for it. */
async function estimateWith(lines: Finding[][], jobCardId: string | null = job.id) {
  const id = ulid()
  const lineIds = lines.map(() => ulid())
  await inSeedOrg(async (tx) => {
    const tenant = { orgId: template.orgId, branchId: template.branchId }
    await tx.insert(estimates).values({
      ...tenant,
      id,
      code: `EST-${id.slice(-10)}`,
      customerId: template.customerId,
      customerName: template.customerName,
      vehicleLabel: template.vehicleLabel,
      jobCardId,
      subtotalHalalas: 10_000 * lines.length,
      taxHalalas: 1_500 * lines.length,
      totalHalalas: 11_500 * lines.length,
      status: 'sent',
      submittedBy: SEED.systemUserId,
    })
    for (const [index, findings] of lines.entries()) {
      const lineId = lineIds[index] as string
      await tx.insert(estimateLines).values({
        ...tenant,
        id: lineId,
        estimateId: id,
        description: `Line ${index}`,
        kind: 'labour',
        qty: 1,
        unitPriceHalalas: 10_000,
        sort: index,
      })
      for (const { photos = [], ...finding } of findings) {
        const findingId = ulid()
        await tx.insert(inspectionFindings).values({
          ...tenant,
          id: findingId,
          jobCardId: job.id,
          category: 'Brakes',
          item: 'Brake Pads',
          reviewStatus: 'advisor_released',
          estimateLineId: lineId,
          ...STAMPS[finding.reviewStatus ?? 'advisor_released'],
          ...finding,
        })
        for (const photo of photos) {
          const { storageKey, sizeBytes } = await store.save({ orgId: template.orgId, mimeType: 'image/png', bytes: PIXEL })
          await tx.insert(inspectionMedia).values({
            ...tenant,
            kind: 'photo',
            ...photo,
            findingId,
            jobCardId: job.id,
            storageKey,
            mimeType: 'image/png',
            sizeBytes,
          })
        }
      }
    }
  })
  return id
}

async function openPage(estimateId: string) {
  const issued = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${estimateId}/issue-approval-link`,
    headers: { authorization: `Bearer ${await harness.token('advisor')}` },
  })
  expect(issued.statusCode, issued.body).toBe(201)
  const { token } = issued.json() as { token: string }
  const page = await harness.app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}` })
  expect(page.statusCode, page.body).toBe(200)
  return {
    token,
    raw: page.body,
    json: page.json() as {
      estimate: { jobCode: string | null }
      lines: Array<{ urgency: string | null; findings: Array<Record<string, unknown>> }>
    },
  }
}

describe('GET /public/estimates/:token — the findings behind the lines', () => {
  it('shows the advisor’s words, the reading, the urgency and the job number', async () => {
    const { json } = await openPage(
      await estimateWith([
        [
          {
            severity: 'unsafe',
            itemAr: 'فحمات الفرامل',
            customerNote: 'The rear pads are at their limit.',
            measurements: [{ key: 'pad_thickness', hundredths: 300 }],
          },
        ],
      ])
    )
    expect(json.estimate.jobCode).toBe(job.code)
    expect(json.lines[0]?.urgency).toBe('critical')
    expect(json.lines[0]?.findings).toEqual([
      {
        id: expect.any(String),
        item: 'Brake Pads',
        itemAr: 'فحمات الفرامل',
        note: 'The rear pads are at their limit.',
        measurements: [{ key: 'pad_thickness', hundredths: 300 }],
        photoIds: [],
      },
    ])
  })

  it('takes a line’s urgency from the worst finding behind it, and claims none without one', async () => {
    const { json } = await openPage(
      await estimateWith([
        [{ severity: 'monitor' }, { severity: 'urgent' }],
        [{ severity: 'attention' }, { severity: 'ok' }],
        [{ severity: 'monitor' }],
        [],
      ])
    )
    expect(json.lines.map((line) => line.urgency)).toEqual(['critical', 'due', 'advisory', null])
    expect(json.lines[3]?.findings).toEqual([])
  })

  it('never carries an unreleased finding, a deleted one, or a staff note', async () => {
    const hidden = (['recorded', 'check_requested', 'supervisor_approved', 'supervisor_declined'] as const).map(
      (reviewStatus) => ({ reviewStatus, severity: 'unsafe', customerNote: `HIDDEN ${reviewStatus}` })
    )
    const { raw, json } = await openPage(
      await estimateWith([
        [
          ...hidden,
          { severity: 'unsafe', customerNote: 'HIDDEN deleted', deletedAt: new Date() },
          {
            severity: 'monitor',
            customerNote: 'Shown',
            internalNote: 'HIDDEN internal',
            supervisorNote: 'HIDDEN supervisor',
            recordedBy: SEED.systemUserId,
          },
        ],
      ])
    )
    expect(json.lines[0]?.findings.map((finding) => finding.note)).toEqual(['Shown'])
    expect(json.lines[0]?.urgency).toBe('advisory')
    expect(raw).not.toContain('HIDDEN')
    expect(raw).not.toContain(SEED.systemUserId)
  })

  it('shows nothing from another estimate of the same job', async () => {
    await estimateWith([[{ severity: 'unsafe', customerNote: 'OTHER estimate' }]])
    const { raw, json } = await openPage(await estimateWith([[]]))
    expect(json.lines[0]?.findings).toEqual([])
    expect(raw).not.toContain('OTHER estimate')
  })

  it('opens for an estimate with no job card', async () => {
    const { json } = await openPage(await estimateWith([[]], null))
    expect(json.estimate.jobCode).toBeNull()
  })

  it('leaves the link itself unable to read a finding or a job card', async () => {
    await estimateWith([[{ severity: 'unsafe' }]])
    const seen = await withTenant(
      harness.handle.db,
      publicPrincipal(template.orgId, template.branchId),
      async (tx) => [
        ...(await tx.select({ id: inspectionFindings.id }).from(inspectionFindings)),
        ...(await tx.select({ id: jobCards.id }).from(jobCards)),
      ]
    )
    expect(seen).toEqual([])
  })
})

describe('GET /public/estimates/:token/photos/:photoId', () => {
  const photo = (token: string, id: string) =>
    harness.app.inject({ method: 'GET', url: `/api/v1/public/estimates/${encodeURIComponent(token)}/photos/${id}` })

  it('lists and serves a released finding’s photos, uncached', async () => {
    /* A millisecond apart: two ids made in the same one sort at random. */
    const now = Date.now()
    const [first, second] = [ulid(now - 1), ulid(now)]
    const { token, raw, json } = await openPage(
      await estimateWith([[{ severity: 'unsafe', photos: [{ id: first }, { id: second }] }]])
    )
    expect(json.lines[0]?.findings[0]?.photoIds).toEqual([first, second])
    expect(raw).not.toMatch(/storageKey|\.png/)
    const served = await photo(token, first)
    expect(served.statusCode).toBe(200)
    expect(served.headers['content-type']).toBe('image/png')
    expect(served.headers['cache-control']).toBe('no-store')
    expect(served.rawPayload.equals(PIXEL)).toBe(true)
  })

  it('answers 404 for every photo that is not this customer’s to see', async () => {
    const ids = { unreleased: ulid(), after: ulid(), video: ulid(), deleted: ulid(), gone: ulid(), other: ulid() }
    await estimateWith([[{ severity: 'unsafe', photos: [{ id: ids.other }] }]])
    const { token, raw } = await openPage(
      await estimateWith([
        [
          { severity: 'unsafe', reviewStatus: 'supervisor_approved', photos: [{ id: ids.unreleased }] },
          { severity: 'unsafe', deletedAt: new Date(), photos: [{ id: ids.gone }] },
          {
            severity: 'unsafe',
            photos: [
              { id: ids.after, stage: 'after' },
              { id: ids.video, kind: 'video' },
              { id: ids.deleted, deletedAt: new Date() },
            ],
          },
        ],
      ])
    )
    for (const [why, id] of Object.entries(ids)) {
      expect(raw, why).not.toContain(id)
      expect((await photo(token, id)).statusCode, why).toBe(404)
    }
    expect((await photo(token, ulid())).statusCode).toBe(404)
    expect((await photo(token, 'not-an-id')).statusCode).toBe(400)
    expect((await photo('x'.repeat(43), ids.other)).statusCode).toBe(404)
  })

  it.each([
    ['used', { usedAt: new Date() }],
    ['expired', { expiresAt: new Date(Date.now() - 1000) }],
  ])('stops serving once the link is %s', async (_, change) => {
    const id = ulid()
    const estimateId = await estimateWith([[{ severity: 'unsafe', photos: [{ id }] }]])
    const { token } = await openPage(estimateId)
    expect((await photo(token, id)).statusCode).toBe(200)
    await inSeedOrg((tx) => tx.update(approvalLinks).set(change).where(eq(approvalLinks.estimateId, estimateId)))
    expect((await photo(token, id)).statusCode).toBe(410)
  })
})
