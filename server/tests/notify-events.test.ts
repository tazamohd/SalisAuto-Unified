/** Product events → inbox + push (`notifications/events.ts`).
 *
 *  What is proved here, through the real routes:
 *    - paying an invoice in full files one "Invoice paid in full" row, as the
 *      notifier and in the invoice's branch, and pushes it to the accountant
 *      and nobody outside the event's roles; a partial payment files nothing;
 *    - a stock movement that crosses the reorder point files one stock row and
 *      pushes it to parts staff; the next movement, already below the point,
 *      files nothing;
 *    - an idempotent replay of either call files nothing a second time;
 *    - the person who acted is never notified of their own action;
 *    - the push carries the category template, never the record's reference;
 *    - a notification fault is logged and swallowed, never thrown into the
 *      route that caused it. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { createDb } from '../src/db/client'
import type { Database } from '../src/db/client'
import { notifications, parts, users } from '../src/db/schema'
import { createMockPushTransport, type MockPushTransport } from '../src/notifications/push'
import { createNotifier, crossedReorderPoint, EVENT_TITLES, events, NOTIFIER_USER_ID } from '../src/notifications/events'
import { PUSH_TEMPLATES } from '../src/notifications/templates'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let mock: MockPushTransport

const ACCOUNTANT = '01JEVTACCOUNTANT000000001X'
const PARTS_CLERK = '01JEVTPARTSCLERK000000001X'
const TECHNICIAN = '01JEVTTECHNICIAN000000001X'

const TOKENS = {
  [ACCOUNTANT]: 'fcm-token-events-accountant-000000000000',
  [PARTS_CLERK]: 'fcm-token-events-parts-clerk-00000000000',
  [TECHNICIAN]: 'fcm-token-events-technician-00000000000',
}

function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown, key?: string) {
  return harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(key ? { 'idempotency-key': key } : {}),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

/** Notification rows read past RLS, so the test sees exactly what was filed. */
async function filed(title: string) {
  const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  try {
    return await admin.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      return tx
        .select()
        .from(notifications)
        .where(and(eq(notifications.orgId, SEED.orgId), eq(notifications.title, title)))
    })
  } finally {
    await admin.close()
  }
}

async function asAdmin<T>(fn: (db: Database) => Promise<T>): Promise<T> {
  const admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 1)
  try {
    return await fn(admin.db)
  } finally {
    await admin.close()
  }
}

const pushedTo = () => new Set(mock.outbox.map((m) => m.token))

beforeAll(async () => {
  mock = createMockPushTransport()
  harness = await startHarness({ pushTransport: mock })

  await asAdmin((db) =>
    db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      const base = { status: 'active', orgId: SEED.orgId, branchId: SEED.mainBranchId }
      await tx.insert(users).values([
        { ...base, id: ACCOUNTANT, email: 'evt-acc@test.sa', name: 'Events Accountant', role: 'accountant' },
        { ...base, id: PARTS_CLERK, email: 'evt-parts@test.sa', name: 'Events Parts', role: 'parts' },
        { ...base, id: TECHNICIAN, email: 'evt-tech@test.sa', name: 'Events Tech', role: 'technician' },
      ] as never)
    }),
  )

  /* Each recipient registers their own phone, as the app does. */
  for (const [id, role] of [
    [ACCOUNTANT, 'accountant'],
    [PARTS_CLERK, 'parts'],
    [TECHNICIAN, 'technician'],
  ] as const) {
    const bearer = await harness.token(role, { sub: id })
    const res = await call('POST', '/devices/push-token', bearer, { platform: 'android', token: TOKENS[id], locale: 'ar' })
    expect(res.statusCode, res.body).toBe(201)
  }
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

describe('invoice paid in full', () => {
  async function issuedInvoice(bearer: string) {
    const created = await call('POST', '/invoices', bearer, {
      customerName: 'Events Customer',
      dueDate: '2026-11-01',
      lines: [{ description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 10_000 }],
    })
    expect(created.statusCode, created.body).toBe(201)
    const invoice = created.json() as { _id: string; id: string; totalHalalas: number }
    const issued = await call('POST', `/invoices/${invoice._id}/issue`, bearer, {})
    expect(issued.statusCode, issued.body).toBe(200)
    return invoice
  }

  it('files one row for the payment that settles the balance, and pushes it to the accountant', async () => {
    const actor = await harness.token('accountant')
    const invoice = await issuedInvoice(actor)
    mock.outbox.length = 0

    const partial = await call('POST', `/invoices/${invoice._id}/payments`, actor, { amountHalalas: 1_000, method: 'Mada' }, `evt-pay-${crypto.randomUUID()}`)
    expect(partial.statusCode, partial.body).toBe(201)
    expect(partial.json().invoice.status).toBe('partial')
    expect((await filed(EVENT_TITLES.invoicePaid)).filter((r) => r.message === invoice.id)).toHaveLength(0)

    const key = `evt-pay-${crypto.randomUUID()}`
    const body = { amountHalalas: invoice.totalHalalas - 1_000, method: 'Mada' }
    const paid = await call('POST', `/invoices/${invoice._id}/payments`, actor, body, key)
    expect(paid.statusCode, paid.body).toBe(201)
    expect(paid.json().invoice.status).toBe('paid')

    const rows = (await filed(EVENT_TITLES.invoicePaid)).filter((r) => r.message === invoice.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ category: 'invoice', createdBy: NOTIFIER_USER_ID, branchId: SEED.mainBranchId, link: '/invoices' })

    expect(pushedTo().has(TOKENS[ACCOUNTANT])).toBe(true)
    expect(pushedTo().has(TOKENS[PARTS_CLERK])).toBe(false)
    expect(pushedTo().has(TOKENS[TECHNICIAN])).toBe(false)
    for (const message of mock.outbox) {
      expect(message.title).toBe(PUSH_TEMPLATES.invoice.ar.title)
      expect(JSON.stringify(message)).not.toContain(invoice.id)
    }

    /* A timed-out client retrying with the same key gets the stored answer —
     * and nobody gets a second notification. */
    mock.outbox.length = 0
    const replay = await call('POST', `/invoices/${invoice._id}/payments`, actor, body, key)
    expect(replay.statusCode).toBe(201)
    expect((await filed(EVENT_TITLES.invoicePaid)).filter((r) => r.message === invoice.id)).toHaveLength(1)
    expect(mock.outbox).toHaveLength(0)
  })

  it('does not notify the person who took the payment', async () => {
    const actor = await harness.token('accountant', { sub: ACCOUNTANT })
    const invoice = await issuedInvoice(actor)
    mock.outbox.length = 0

    const paid = await call('POST', `/invoices/${invoice._id}/payments`, actor, { amountHalalas: invoice.totalHalalas, method: 'Mada' }, `evt-pay-${crypto.randomUUID()}`)
    expect(paid.statusCode, paid.body).toBe(201)
    expect((await filed(EVENT_TITLES.invoicePaid)).filter((r) => r.message === invoice.id)).toHaveLength(1)
    expect(pushedTo().has(TOKENS[ACCOUNTANT])).toBe(false)
  })
})

describe('stock crossing its reorder point', () => {
  it('files once, on the movement that crosses, and pushes it to parts staff', async () => {
    const actor = await harness.token('manager')
    const list = await call('GET', '/inventory?q=Oil Filter', actor)
    const listed = (list.json() as { rows: { _id: string }[] }).rows[0]
    expect(listed).toBeDefined()

    /* Put the reorder point just under what is on hand, so a two-unit issue
     * crosses it. */
    const part = await asAdmin((db) =>
      db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        const [row] = await tx.select().from(parts).where(eq(parts.id, listed!._id))
        await tx.update(parts).set({ reorderLevel: row!.onHand - 1 }).where(eq(parts.id, row!.id))
        return row!
      }),
    )
    mock.outbox.length = 0

    const key = `evt-move-${crypto.randomUUID()}`
    const crossed = await call('POST', `/inventory/${part.id}/movement`, actor, { type: 'out', qty: 2, ref: 'EVT-1' }, key)
    expect(crossed.statusCode, crossed.body).toBe(200)

    const rows = (await filed(EVENT_TITLES.stockLow)).filter((r) => r.message === part.sku)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ category: 'stock', severity: 'warning', createdBy: NOTIFIER_USER_ID })
    expect(pushedTo().has(TOKENS[PARTS_CLERK])).toBe(true)
    expect(pushedTo().has(TOKENS[ACCOUNTANT])).toBe(false)
    expect(pushedTo().has(TOKENS[TECHNICIAN])).toBe(false)

    mock.outbox.length = 0
    const replay = await call('POST', `/inventory/${part.id}/movement`, actor, { type: 'out', qty: 2, ref: 'EVT-1' }, key)
    expect(replay.statusCode).toBe(200)
    const stillLow = await call('POST', `/inventory/${part.id}/movement`, actor, { type: 'out', qty: 1, ref: 'EVT-2' }, `evt-move-${crypto.randomUUID()}`)
    expect(stillLow.statusCode, stillLow.body).toBe(200)

    expect((await filed(EVENT_TITLES.stockLow)).filter((r) => r.message === part.sku)).toHaveLength(1)
    expect(mock.outbox).toHaveLength(0)
  })
})

describe('the notifier itself', () => {
  it('crosses only on the way down through the point', () => {
    expect(crossedReorderPoint(10, 5, 5)).toBe(true)
    expect(crossedReorderPoint(10, 6, 5)).toBe(false)
    expect(crossedReorderPoint(5, 3, 5)).toBe(false)
    expect(crossedReorderPoint(3, 10, 5)).toBe(false)
    expect(crossedReorderPoint(1, 0, 0)).toBe(true)
  })

  it('files a customer-caused event as the system, which a customer principal could not', async () => {
    const notifier = createNotifier({ db: harness.handle.db, push: mock })
    mock.outbox.length = 0
    await notifier.emit(
      { orgId: SEED.orgId, branchId: SEED.mainBranchId, actorUserId: '01JUSERCUSTOMERXXXXXXXXXXX' },
      events.estimateSigned('EST-EVT-1'),
    )
    const rows = (await filed(EVENT_TITLES.estimateSigned)).filter((r) => r.message === 'EST-EVT-1')
    expect(rows).toHaveLength(1)
    expect(rows[0]!.createdBy).toBe(NOTIFIER_USER_ID)
    /* advisor and manager only: none of the three test phones belongs to one. */
    expect(mock.outbox).toHaveLength(0)
  })

  it('logs and swallows a fault rather than failing the caller', async () => {
    const warn = vi.fn()
    const broken = { transaction: () => Promise.reject(new Error('database down')) } as unknown as Database
    const notifier = createNotifier({ db: broken, push: mock }, { warn })
    await expect(notifier.emit({ orgId: SEED.orgId, branchId: null }, events.jobReady('JC-EVT'))).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledOnce()
    expect(warn.mock.calls[0]![1]).toBe('a notification event was not filed')
  })
})
