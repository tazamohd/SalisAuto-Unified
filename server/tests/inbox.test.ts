/** The staff inbox (`drizzle/0231`, BOARD-058). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import {
  INBOX_QUICK_REPLIES_LIMIT,
  inspectionPhotosMessage,
  payLinkMessage,
  type InboxConversation,
  type InboxConversations,
  type InboxCustomer,
  type InboxFilter,
} from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { createDb, type DbHandle } from '../src/db/client'
import {
  auditLog, branches, callLogs, customerNotifications, customers, inboxReads, inspectionFindings, inspectionMedia, invoices, jobCards,
  portalContactPrefs, portalMessages, rbacMatrix, users, vehicles,
} from '../src/db/schema'
import { invalidatePermissionMatrix } from '../src/security/permission-matrix'
import { startHarness, SEED, type Harness, type TokenOverrides } from './harness'

type Role = Parameters<Harness['token']>[0]
const id = {
  nora: ulid(), noLogin: ulid(), far: ulid(), foreign: ulid(), otherBranch: ulid(),
  advisorA: ulid(), advisorB: ulid(), noraUser: ulid(), noraCar: ulid(), job: ulid(),
  owed: ulid(), callOpen: ulid(), callDone: ulid(), foreignCall: ulid(),
}

let harness: Harness
let admin: DbHandle
const plane = <T>(fn: Parameters<typeof withAuthPlane<T>>[1]): Promise<T> => withAuthPlane(admin.db, fn)

async function call(method: 'GET' | 'PUT' | 'POST' | 'DELETE' | 'PATCH', url: string, token: string, payload?: unknown) {
  return harness.app.inject({
    method, url: `/api/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload === undefined ? {} : { payload: payload as object }),
  })
}
const as = (role: Role, over?: Partial<TokenOverrides>) => harness.token(role, over)
const advisorA = () => as('advisor', { sub: id.advisorA })
const advisorB = () => as('advisor', { sub: id.advisorB })

/** A message from the customer, as their app writes it. */
async function writes(customerId: string, body: string, minutesAgo = 0): Promise<string> {
  const mid = ulid()
  await plane((tx) =>
    tx.insert(portalMessages).values({
      id: mid, orgId: SEED.orgId, branchId: customerId === id.far ? id.otherBranch : SEED.mainBranchId, customerId,
      authorKind: 'customer', authorUserId: id.noraUser, authorName: 'x', body, createdAt: sql`clock_timestamp() - ${minutesAgo} * interval '1 minute'`,
    } as never),
  )
  return mid
}
async function list(token: string, filter: InboxFilter = 'open'): Promise<InboxConversations> {
  const res = await call('GET', `/inbox/conversations?filter=${filter}`, token)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as InboxConversations
}
const find = (board: InboxConversations, rowId: string) => board.rows.find((row) => row.id === rowId)
const reply = (token: string, customerId: string, body = 'On it') =>
  call('POST', '/crm/portal-messages', token, { customerId, body })
const desk = async (token: string, customerId = id.nora): Promise<InboxCustomer> => {
  const res = await call('GET', `/inbox/customers/${customerId}`, token)
  expect(res.statusCode, res.body).toBe(200)
  return res.json() as InboxCustomer
}

beforeAll(async () => {
  harness = await startHarness()
  admin = createDb(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, 2)
  await plane(async (tx) => {
    await tx.insert(branches).values({ id: id.otherBranch, orgId: SEED.orgId, name: 'Far branch', city: 'Jeddah' } as never)
    let n = 10_000_000 + Math.floor(Math.random() * 80_000_000)
    const person = (cid: string, name: string, branchId: string = SEED.mainBranchId, orgId: string = SEED.orgId) =>
      ({ id: cid, orgId, branchId, name, phone: `+9665${n++}`, type: 'retail' })
    await tx.insert(customers).values([
      person(id.nora, 'Nora Inbox'), person(id.noLogin, 'No Login'), person(id.far, 'Far Away', id.otherBranch),
      person(id.foreign, 'Foreigner', SEED.otherBranchId, SEED.otherOrgId),
    ] as never)
    const user = (uid: string, name: string, role: string, customerId: string | null = null) =>
      ({ id: uid, orgId: SEED.orgId, branchId: SEED.mainBranchId, email: `${uid.toLowerCase()}@inbox.test`, name, role, customerId })
    await tx.insert(users).values([
      user(id.advisorA, 'Advisor A', 'advisor'), user(id.advisorB, 'Advisor B', 'advisor'), user(id.noraUser, 'Nora', 'customer', id.nora),
    ] as never)
    await tx.insert(portalContactPrefs).values({ id: ulid(), orgId: SEED.orgId, userId: id.noraUser, preferredLanguage: 'en' } as never)
    await tx.insert(vehicles).values({
      id: id.noraCar, orgId: SEED.orgId, branchId: SEED.mainBranchId, customerId: id.nora, plate: 'INB 1001', makeModel: 'Toyota Camry', ownerName: 'x',
    } as never)
    await tx.insert(jobCards).values({
      id: id.job, orgId: SEED.orgId, branchId: SEED.mainBranchId, code: 'INB-1', customerId: id.nora, customerName: 'x', vehicleId: id.noraCar,
      vehicleLabel: 'Camry', service: 'repair', status: 'in_progress', stage: 'repair',
    } as never)
    const logged = (cid: string, status: string, orgId: string = SEED.orgId) =>
      ({ id: cid, code: `CL-${cid.slice(-8)}`, orgId, branchId: orgId === SEED.orgId ? SEED.mainBranchId : SEED.otherBranchId, direction: 'inbound', phone: '+966500000001', disposition: 'no_answer', status, startedAt: new Date(), followUpDue: status === 'follow_up_required' ? '2099-01-01' : null, agentId: id.advisorA, agentName: 'Advisor A' })
    await tx.insert(callLogs).values([logged(id.callOpen, 'follow_up_required'), logged(id.callDone, 'logged'), logged(id.foreignCall, 'follow_up_required', SEED.otherOrgId)] as never)
  })
}, 120_000)

afterAll(async () => {
  await admin?.close()
  await harness?.close()
})

describe('unread, owner, closed', () => {
  it('counts what the customer wrote until this reader looks, and for nobody else', async () => {
    await writes(id.nora, 'First', 5)
    const second = await writes(id.nora, 'Second', 4)
    const a = await advisorA()
    const b = await advisorB()
    expect(find(await list(a), id.nora)).toMatchObject({ channel: 'portal', unread: 2, awaitingReply: true, open: true, ownerId: null, mine: false, preview: 'Second' })

    expect((await call('POST', `/inbox/portal/${id.nora}/read`, a, { messageId: second })).statusCode).toBe(204)
    expect(find(await list(a), id.nora)?.unread).toBe(0)
    expect(find(await list(b), id.nora)?.unread).toBe(2)

    await writes(id.nora, 'Third', 3)
    expect(find(await list(a), id.nora)?.unread).toBe(1)
  })

  it('never moves a read mark back', async () => {
    const early = await writes(id.noLogin, 'Early', 10)
    const late = await writes(id.noLogin, 'Late', 9)
    const a = await advisorA()
    await call('POST', `/inbox/portal/${id.noLogin}/read`, a, { messageId: late })
    await call('POST', `/inbox/portal/${id.noLogin}/read`, a, { messageId: early })
    expect(find(await list(a), id.noLogin)?.unread).toBe(0)
    expect(await plane((tx) => tx.select().from(inboxReads).where(eq(inboxReads.customerId, id.noLogin)))).toHaveLength(1)
  })

  it('belongs to the first to reply until a colleague takes it over', async () => {
    const a = await advisorA()
    const b = await advisorB()
    expect((await reply(a, id.nora)).statusCode).toBe(201)
    expect((await reply(b, id.nora)).statusCode).toBe(201)
    expect(find(await list(b), id.nora)).toMatchObject({ ownerId: id.advisorA, ownerName: 'Advisor A', mine: false, unread: 0, awaitingReply: false })
    expect(find(await list(a, 'mine'), id.nora)).toBeDefined()
    expect(find(await list(b, 'mine'), id.nora)).toBeUndefined()

    const taken = await call('POST', `/inbox/conversations/portal/${id.nora}/take`, b)
    expect(taken.statusCode, taken.body).toBe(200)
    expect(taken.json<InboxConversation>()).toMatchObject({ ownerId: id.advisorB, mine: true })
    expect(find(await list(a, 'mine'), id.nora)).toBeUndefined()
    const audits = await plane((tx) => tx.select().from(auditLog).where(and(eq(auditLog.entity, 'inbox_conversation'), eq(auditLog.entityId, id.nora))))
    expect(audits.at(-1)).toMatchObject({ before: { ownerId: id.advisorA }, after: { ownerId: id.advisorB } })
  })

  it('leaves one owner when two reply at once', async () => {
    const [a, b] = [await advisorA(), await advisorB()]
    const both = await Promise.all([reply(a, id.noLogin), reply(b, id.noLogin)])
    expect(both.map((r) => r.statusCode)).toEqual([201, 201])
    expect([id.advisorA, id.advisorB]).toContain(find(await list(a), id.noLogin)?.ownerId)
  })

  it('closes up to the message that was seen, and the next one reopens it', async () => {
    const a = await advisorA()
    const seen = await writes(id.nora, 'Thank you')
    const closed = await call('POST', `/inbox/portal/${id.nora}/close`, a, { messageId: seen })
    expect(closed.statusCode, closed.body).toBe(200)
    expect(closed.json<InboxConversation>().open).toBe(false)
    expect(find(await list(a), id.nora)).toBeUndefined()
    expect(find(await list(a, 'closed'), id.nora)).toBeDefined()

    const next = await writes(id.nora, 'One more thing')
    expect(find(await list(a), id.nora)).toMatchObject({ open: true, preview: 'One more thing' })
    /* Closing on the strength of the older message leaves the newer one open. */
    expect((await call('POST', `/inbox/portal/${id.nora}/close`, a, { messageId: seen })).json<InboxConversation>().open).toBe(true)
    expect((await call('POST', `/inbox/portal/${id.nora}/close`, a, { messageId: next })).json<InboxConversation>().open).toBe(false)
    expect((await call('POST', `/inbox/portal/${id.nora}/reopen`, a)).json<InboxConversation>().open).toBe(true)
    await call('POST', `/inbox/portal/${id.nora}/close`, a, { messageId: next })
    await reply(a, id.nora, 'Done')
    expect(find(await list(a), id.nora)?.open).toBe(true)
  })

  it('refuses a message of another customer', async () => {
    const other = await writes(id.noLogin, 'Mine')
    const a = await advisorA()
    expect((await call('POST', `/inbox/portal/${id.nora}/read`, a, { messageId: other })).statusCode).toBe(404)
    expect((await call('POST', `/inbox/portal/${id.nora}/close`, a, { messageId: other })).statusCode).toBe(404)
  })
})

describe('chats and calls', () => {
  it('gives a chat to whoever opens it, and keeps its own status', async () => {
    const agent = await as('callcenter')
    const opened = await call('POST', '/support/chat/threads', agent, { customerId: id.nora, subject: 'Quote', body: 'Hello' })
    expect(opened.statusCode, opened.body).toBe(201)
    const threadId = opened.json<{ id: string }>().id
    expect(find(await list(agent, 'mine'), threadId)).toMatchObject({ channel: 'chat', mine: true, open: true, unread: 0, preview: 'Quote' })
    await plane((tx) => tx.execute(sql`update chat_threads set status = 'closed' where id = ${threadId}`))
    expect(find(await list(agent), threadId)).toBeUndefined()
    expect(find(await list(agent, 'closed'), threadId)).toBeDefined()
  })

  it('reads a call as open while its log needs a follow-up', async () => {
    const agent = await as('callcenter')
    const open = await list(agent)
    expect(find(open, id.callOpen)).toMatchObject({ channel: 'call', ownerId: id.advisorA, ownerName: 'Advisor A', call: { disposition: 'no_answer', status: 'follow_up_required' } })
    expect(find(open, id.callDone)).toBeUndefined()
    expect(find(await list(agent, 'closed'), id.callDone)).toBeDefined()
    expect((await call('POST', `/inbox/conversations/call/${id.callOpen}/take`, agent)).statusCode).toBe(404)
  })

  it('counts what the list holds', async () => {
    const a = await advisorA()
    const [open, mine] = [await list(a), await list(a, 'mine')]
    expect(open.counts).toEqual({ open: open.rows.length, mine: mine.rows.length })
    expect(open.truncated).toBe(false)
  })
})

describe('who may see what', () => {
  it('shows the front desk chats and calls, and no portal message', async () => {
    const desk = await as('frontdesk')
    const open = await list(desk)
    expect(open.rows.some((row) => row.channel === 'portal')).toBe(false)
    expect(find(open, id.callOpen)).toBeDefined()
    expect((await call('GET', `/inbox/conversations/portal/${id.nora}`, desk)).statusCode).toBe(403)
    expect((await call('POST', `/inbox/portal/${id.nora}/read`, desk, { messageId: ulid() })).statusCode).toBe(403)
  })

  it('keeps another branch from a branch advisor, and another workshop from everyone', async () => {
    await writes(id.far, 'From Jeddah')
    const a = await advisorA()
    const owner = await as('owner')
    expect(find(await list(a), id.far)).toBeUndefined()
    expect((await call('GET', `/inbox/customers/${id.far}`, a)).statusCode).toBe(404)
    expect((await call('POST', `/inbox/conversations/portal/${id.far}/take`, a)).statusCode).toBe(404)
    expect(find(await list(owner), id.far)).toBeDefined()
    expect(find(await list(owner), id.foreignCall)).toBeUndefined()
    expect((await call('GET', `/inbox/customers/${id.foreign}`, owner)).statusCode).toBe(404)
    expect((await call('GET', `/inbox/conversations/call/${id.foreignCall}`, owner)).statusCode).toBe(404)
    expect((await call('POST', `/inbox/customers/${id.foreign}/pay-link`, owner)).statusCode).toBe(404)
  })

  it('refuses a customer, and hides the three tables from them', async () => {
    const customer = await as('customer', { sub: id.noraUser, customerId: id.nora })
    for (const url of ['/inbox/conversations', '/inbox/quick-replies', `/inbox/customers/${id.nora}`]) {
      expect((await call('GET', url, customer)).statusCode, url).toBe(403)
    }
  })

  it('shows a technician none of it', async () => {
    expect((await call('GET', '/inbox/conversations', await as('technician'))).statusCode).toBe(403)
  })
})

describe('quick replies', () => {
  const text = { textAr: 'سيارتك جاهزة', textEn: 'Your car is ready' }

  it('are written by a manager and read by whoever replies', async () => {
    const owner = await as('owner')
    const a = await advisorA()
    expect((await call('GET', '/inbox/quick-replies', a)).json()).toEqual({ rows: [] })
    expect((await call('POST', '/inbox/quick-replies', a, text)).statusCode).toBe(403)
    const added = await call('POST', '/inbox/quick-replies', owner, text)
    expect(added.statusCode, added.body).toBe(201)
    const [row] = (await call('GET', '/inbox/quick-replies', a)).json<{ rows: { id: string }[] }>().rows
    expect(row).toMatchObject(text)

    const changed = await call('PUT', `/inbox/quick-replies/${row!.id}`, owner, { ...text, textEn: 'Ready now' })
    expect(changed.json()).toMatchObject({ rows: [{ id: row!.id, textEn: 'Ready now' }] })
    expect((await call('POST', '/inbox/quick-replies', owner, { textAr: ' ', textEn: 'x' })).statusCode).toBe(400)
    expect((await call('DELETE', `/inbox/quick-replies/${row!.id}`, owner)).json()).toEqual({ rows: [] })
    expect((await call('PUT', `/inbox/quick-replies/${row!.id}`, owner, text)).statusCode).toBe(404)
  })

  it('stop at the limit, also when several are added at once', async () => {
    const owner = await as('owner')
    for (let i = 0; i < INBOX_QUICK_REPLIES_LIMIT - 1; i += 1) await call('POST', '/inbox/quick-replies', owner, text)
    const last = await Promise.all([1, 2, 3].map(() => call('POST', '/inbox/quick-replies', owner, text)))
    expect(last.map((r) => r.statusCode).sort()).toEqual([201, 422, 422])
  })
})

describe('the customer’s work and what can be sent', () => {
  it('has nothing to send before anything is owed or released', async () => {
    const a = await advisorA()
    expect(await desk(a)).toMatchObject({
      name: 'Nora Inbox', hasLogin: true, language: 'en', payLink: null, photos: null,
      jobs: [{ code: 'INB-1', stage: 'repair', plate: 'INB 1001' }],
    })
    expect((await call('POST', `/inbox/customers/${id.nora}/pay-link`, a)).statusCode).toBe(422)
    expect((await call('POST', `/inbox/customers/${id.nora}/photos`, a)).statusCode).toBe(422)
  })

  it('sends one pay notice, in the customer’s language, opening the one invoice', async () => {
    const invoice = (iid: string, code: string, total: number, paid: number, status = 'unpaid', customerId = id.nora) =>
      ({ id: iid, orgId: SEED.orgId, branchId: SEED.mainBranchId, code, customerId, customerName: 'x', status, dueDate: '2099-01-01', issuedAt: new Date(), subtotalHalalas: total, totalHalalas: total, paidHalalas: paid })
    await plane((tx) => tx.insert(invoices).values([
      invoice(id.owed, 'INB-I1', 100_000, 30_000), invoice(ulid(), 'INB-I2', 90_000, 0, 'draft'), invoice(ulid(), 'INB-I3', 40_000, 0, 'unpaid', id.noLogin),
    ] as never))
    const a = await advisorA()
    const text = payLinkMessage('en', { invoiceCode: 'INB-I1', invoices: 1, totalHalalas: 70_000 })
    const link = `/customer-app-payments?invoice=${id.owed}`
    expect((await desk(a)).payLink).toEqual({ ...text, link, sentAt: null, invoices: 1, totalHalalas: 70_000 })

    const both = await Promise.all([1, 2].map(() => call('POST', `/inbox/customers/${id.nora}/pay-link`, a)))
    expect(both.map((r) => r.statusCode).sort()).toEqual([200, 409])
    const notices = await plane((tx) => tx.select().from(customerNotifications).where(eq(customerNotifications.customerId, id.nora)))
    expect(notices).toHaveLength(1)
    expect(notices[0]).toMatchObject({ ...text, link, category: 'invoice' })
    expect((await desk(a)).payLink?.sentAt).not.toBeNull()

    expect((await call('POST', `/inbox/customers/${id.noLogin}/pay-link`, a)).statusCode).toBe(422)
    expect((await desk(a, id.noLogin)).payLink?.title).toBe(payLinkMessage('ar', { invoiceCode: null, invoices: 1, totalHalalas: 1 }).title)
  })

  it('sends only photos released to the customer', async () => {
    const finding = (fid: string, reviewStatus: string) =>
      ({ id: fid, orgId: SEED.orgId, branchId: SEED.mainBranchId, jobCardId: id.job, category: 'brakes', item: 'Pads', severity: 'critical', reviewStatus,
        checkRequestedBy: id.advisorA, checkRequestedAt: new Date(), supervisorDecidedBy: id.advisorA, supervisorDecidedAt: new Date(),
        advisorReleasedBy: id.advisorA, advisorReleasedAt: new Date(), customerPriceHalalas: 100, estimateLineId: ulid() })
    const media = (findingId: string) =>
      ({ id: ulid(), orgId: SEED.orgId, branchId: SEED.mainBranchId, findingId, jobCardId: id.job, kind: 'photo', stage: 'before', storageKey: ulid(), mimeType: 'image/jpeg', sizeBytes: 10 })
    const [held, released] = [ulid(), ulid()]
    await plane(async (tx) => {
      await tx.insert(inspectionFindings).values(finding(held, 'recorded') as never)
      await tx.insert(inspectionMedia).values(media(held) as never)
    })
    const a = await advisorA()
    expect((await desk(a)).photos).toBeNull()
    await plane(async (tx) => {
      await tx.insert(inspectionFindings).values(finding(released, 'advisor_released') as never)
      await tx.insert(inspectionMedia).values([media(released), media(released)] as never)
    })
    const link = '/customer-app/service-tracking?job=INB-1'
    expect((await desk(a)).photos).toMatchObject({ ...inspectionPhotosMessage('en', { jobCode: 'INB-1', photos: 2 }), link, photos: 2, sentAt: null })
    const sent = await call('POST', `/inbox/customers/${id.nora}/photos`, a)
    expect(sent.statusCode, sent.body).toBe(200)
    expect(sent.json<InboxCustomer>().photos?.sentAt).not.toBeNull()
  })

  it('leaves out what the role may not see', async () => {
    const found = await desk(await as('callcenter'))
    expect(found.jobs === null || Array.isArray(found.jobs)).toBe(true)
    expect((await call('POST', `/inbox/customers/${id.nora}/pay-link`, await as('frontdesk'))).statusCode).toBe(403)
  })

  it('sends nothing for a role that may no longer read customers', async () => {
    const cell = ulid()
    await plane((tx) => tx.insert(rbacMatrix).values({ id: cell, orgId: SEED.orgId, module: 'customers', role: 'advisor', actions: '', updatedBy: id.advisorA } as never))
    invalidatePermissionMatrix(SEED.orgId)
    try {
      const a = await advisorA()
      expect((await call('GET', `/inbox/customers/${id.nora}`, a)).statusCode).toBe(403)
      for (const kind of ['pay-link', 'photos']) {
        const refused = await call('POST', `/inbox/customers/${id.nora}/${kind}`, a)
        expect(refused.statusCode, refused.body).toBe(403)
        expect(refused.body).not.toContain('Nora')
      }
    } finally {
      await plane((tx) => tx.delete(rbacMatrix).where(eq(rbacMatrix.id, cell)))
      invalidatePermissionMatrix(SEED.orgId)
    }
  })
})
