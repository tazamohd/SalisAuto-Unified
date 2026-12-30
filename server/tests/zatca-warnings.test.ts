/** WF13 (ZATCA-6): the workshop is warned before a ZATCA time limit is missed
 *  and before the certificate runs out — once each, and nobody else is told.
 *
 *  Documents are issued while the local mock is down, so they wait as they
 *  would in an outage; the worker is then asked what is due at a chosen hour
 *  of the 24. */
import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { runZatcaWarningTick, startZatcaWarningScheduler } from '../src/jobs/zatca-warnings'
import { createMockPushTransport } from '../src/notifications/push'
import { createNotifier, EVENT_TITLES } from '../src/notifications/events'
import { MockFatoora } from '../src/zatca/mock/fatoora'
import { SEED, startHarness, type Harness } from './harness'
import { ORG_A, ORG_B, issueInvoice, mockConfig, onboard, queueRow, rows, type Issued } from './zatca/onboarded'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const CUSTOMER = 'Fahad Warnings-Test'

let harness: Harness
const mock = new MockFatoora()

beforeAll(async () => {
  const base = await mock.start()
  harness = await startHarness({ integrationConfig: mockConfig(base) })
  await onboard(harness, ORG_A)
  await onboard(harness, ORG_B)
  await mock.stop()
}, 120_000)

afterAll(async () => {
  await harness?.close()
  await mock.stop()
})

beforeEach(async () => {
  /* The mock's certificates run for years; each test sets its own. */
  await rows(harness, sql`update zatca_egs_units set certificate_expires_at = now() + interval '2 years', certificate_warned_at = null where status <> 'revoked'`)
})

const tick = (now: Date) =>
  runZatcaWarningTick(
    { db: harness.handle.db, notifier: createNotifier({ db: harness.handle.db, push: createMockPushTransport() }) },
    now,
  )

interface Filed {
  org_id: string
  branch_id: string | null
  title: string
  message: string
  severity: string
  link: string
}

const filed = (message: string) =>
  rows<Filed>(harness, sql`select org_id, branch_id, title, message, severity, link from notifications where message = ${message} order by created_at`)

async function waiting(org: typeof ORG_A): Promise<Issued & { deadline: number }> {
  const invoice = await issueInvoice(harness, org, CUSTOMER)
  await vi.waitFor(async () => expect((await queueRow(harness, invoice.id)).attempts).toBe(1), { timeout: 10_000 })
  const [row] = await rows<{ deadline: string }>(
    harness,
    sql`select deadline_at::text as deadline from zatca_submissions where document_id = ${invoice.id}`,
  )
  return { ...invoice, deadline: new Date(row!.deadline).getTime() }
}

const get = async (org: typeof ORG_A, url: string, role: 'owner' | 'accountant' = 'owner') =>
  (
    await harness.app.inject({
      method: 'GET',
      url: `/api/v1${url}`,
      headers: { authorization: `Bearer ${await harness.token(role, org)}` },
    })
  ).json() as { deadlines: { close: number; passed: number }; data?: { title: string; message: string }[] }

describe('a document still waiting', () => {
  it('warns once after the 18th hour and once after the limit, and never repeats either', async () => {
    const doc = await waiting(ORG_A)

    await tick(new Date(doc.deadline - 6 * HOUR))
    expect(await filed(doc.code)).toHaveLength(0)

    await tick(new Date(doc.deadline - 6 * HOUR + 1000))
    const [close] = await filed(doc.code)
    expect(close).toMatchObject({
      org_id: SEED.orgId,
      branch_id: SEED.mainBranchId,
      title: EVENT_TITLES.zatcaDeadlineClose,
      message: doc.code,
      severity: 'warning',
      link: '/zatca-settings',
    })
    /* A second run, and one from a freshly started API: the mark is stored. */
    await tick(new Date(doc.deadline - HOUR))
    await tick(new Date(doc.deadline - 1000))
    expect(await filed(doc.code)).toHaveLength(1)

    await tick(new Date(doc.deadline))
    await tick(new Date(doc.deadline + DAY))
    const both = await filed(doc.code)
    expect(both.map((n) => [n.title, n.severity])).toEqual([
      [EVENT_TITLES.zatcaDeadlineClose, 'warning'],
      [EVENT_TITLES.zatcaDeadlinePassed, 'critical'],
    ])
    expect(JSON.stringify(both)).not.toContain(CUSTOMER)
  }, 30_000)

  it('is told about once, as past the limit, when first seen after it', async () => {
    const doc = await waiting(ORG_A)
    await tick(new Date(doc.deadline + 1000))
    await tick(new Date(doc.deadline + 2000))
    expect((await filed(doc.code)).map((n) => n.title)).toEqual([EVENT_TITLES.zatcaDeadlinePassed])
  }, 30_000)

  it('two workers at once warn once', async () => {
    const doc = await waiting(ORG_A)
    const at = new Date(doc.deadline - HOUR)
    await Promise.all([tick(at), tick(at)])
    expect(await filed(doc.code)).toHaveLength(1)
  }, 30_000)

  it('never warns once ZATCA has answered', async () => {
    const doc = await waiting(ORG_A)
    await rows(harness, sql`update zatca_submissions set status = 'done' where document_id = ${doc.id}`)
    await tick(new Date(doc.deadline - HOUR))
    await tick(new Date(doc.deadline + HOUR))
    expect(await filed(doc.code)).toHaveLength(0)
  }, 30_000)

  it('no other organization sees the warning or the counts', async () => {
    await rows(harness, sql`update zatca_submissions set status = 'done' where status = 'pending'`)
    const theirs = await waiting(ORG_B)
    const late = await waiting(ORG_B)
    await rows(harness, sql`update zatca_submissions set deadline_at = now() + interval '5 hours' where document_id = ${theirs.id}`)
    await rows(harness, sql`update zatca_submissions set deadline_at = now() - interval '1 minute' where document_id = ${late.id}`)
    const oursBefore = await rows(harness, sql`select id from notifications where org_id = ${ORG_A.orgId}`)
    await tick(new Date())
    /* Two organizations number their documents alike, so the row's owner is
     * what tells them apart. */
    for (const doc of [theirs, late]) {
      expect((await filed(doc.code)).filter((n) => n.org_id === SEED.otherOrgId)).toHaveLength(1)
    }

    for (const url of ['/zatca/status', '/zatca/submissions']) {
      expect((await get(ORG_B, url)).deadlines).toEqual({ close: 1, passed: 1 })
      expect((await get(ORG_A, url)).deadlines).toEqual({ close: 0, passed: 0 })
    }
    /* The accountant cannot read the status, and gets the counts all the same. */
    expect((await get(ORG_B, '/zatca/submissions?status=done', 'accountant')).deadlines).toEqual({ close: 1, passed: 1 })

    const inbox = async (org: typeof ORG_A) => JSON.stringify(await get(org, '/notifications?limit=100'))
    expect(await inbox(ORG_B)).toContain(late.code)
    expect(await rows(harness, sql`select id from notifications where org_id = ${ORG_A.orgId}`)).toEqual(oursBefore)
  }, 60_000)
})

describe('stopping', () => {
  it('waits for a tick in flight, and starts no other', async () => {
    const doc = await waiting(ORG_A)
    await rows(harness, sql`update zatca_submissions set deadline_at = now() + interval '5 hours' where document_id = ${doc.id}`)
    const real = createNotifier({ db: harness.handle.db, push: createMockPushTransport() })
    let deliveries = 0
    let release = (): void => undefined
    const held = new Promise<void>((resolve) => {
      release = resolve
    })
    const worker = startZatcaWarningScheduler(
      {
        db: harness.handle.db,
        notifier: {
          ...real,
          async deliver(entry) {
            deliveries += 1
            await held
            await real.deliver(entry)
          },
        },
      },
      20,
    )
    await vi.waitFor(() => expect(deliveries).toBe(1), { timeout: 10_000 })

    let stopped = false
    const stopping = worker.stop().then(() => {
      stopped = true
    })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(stopped).toBe(false)
    release()
    await stopping

    const late = await waiting(ORG_A)
    await rows(harness, sql`update zatca_submissions set deadline_at = now() + interval '5 hours' where document_id = ${late.id}`)
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(await filed(late.code)).toHaveLength(0)
    expect(await filed(doc.code)).toHaveLength(1)
  }, 30_000)
})

describe('the certificate', () => {
  const expireIn = (org: typeof ORG_A, days: number, extraSeconds = 0) =>
    rows(
      harness,
      sql`update zatca_egs_units set certificate_expires_at = now() + make_interval(days => ${days}, secs => ${extraSeconds})
           where org_id = ${org.orgId} and status <> 'revoked'`,
    )
  const certificateWarnings = (orgId: string) =>
    rows<Filed>(
      harness,
      sql`select org_id, branch_id, title, message, severity, link from notifications
           where org_id = ${orgId} and title = ${EVENT_TITLES.zatcaCertificateExpiring}`,
    )

  it('warns once under thirty days, naming the unit and the workshop’s day', async () => {
    await expireIn(ORG_A, 30, 60)
    await tick(new Date())
    expect(await certificateWarnings(ORG_A.orgId)).toHaveLength(0)

    await expireIn(ORG_A, 30, -60)
    await tick(new Date())
    await tick(new Date())
    await tick(new Date(Date.now() + 40 * DAY))
    const [warning, ...more] = await certificateWarnings(ORG_A.orgId)
    expect(more).toEqual([])
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(Date.now() + 30 * DAY - 60_000))
    expect(warning).toMatchObject({ branch_id: null, message: `EGS-1 · ${day}`, severity: 'warning', link: '/zatca-settings' })
    expect(await certificateWarnings(ORG_B.orgId)).toHaveLength(0)
  }, 30_000)

  it('never warns for a revoked unit', async () => {
    await expireIn(ORG_B, 5)
    await rows(harness, sql`update zatca_egs_units set status = 'revoked' where org_id = ${ORG_B.orgId} and status <> 'revoked'`)
    await tick(new Date())
    expect(await certificateWarnings(ORG_B.orgId)).toHaveLength(0)
  }, 30_000)
})
