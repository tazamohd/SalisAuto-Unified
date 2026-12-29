/** The customer approves by text message, end to end (WF10, WF1).
 *
 *  The advisor opens a card and an estimate with two lines and sends the
 *  approval link by SMS. The customer opens it, declines one line, asks for a
 *  code, and signs. The shop approves; the card moves to repair and the
 *  declined line is on the declined work list. The server is wired as it is
 *  live (`live-sms-fixture.ts`), and every text is compared whole, as this
 *  file's own copy of the registered wording.
 *
 *  Then the refusals: a wrong code, an expired link, a second use of the same
 *  link, and the hourly limit of texts to one number.
 */
import { randomBytes } from 'node:crypto'
import { eq, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { approvalLinks } from '../src/db/schema'
import { hashToken } from '../src/services/approval-link-service'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { runApprovalReminderTick } from '../src/jobs/approval-link-reminders'
import { SEED } from './harness'
import { APPROVAL_BASE, startLiveSms, type LiveSms } from './live-sms-fixture'
import { recordBefore } from './stage-records'
import { testPlate } from './plates'

let sms: LiveSms
let advisor: string
let manager: string
let workshop: string
/** One number per estimate, all on the server's list of test recipients. */
const PHONES = Array.from({ length: 30 }, (_, i) => `+9665${String(Date.now()).slice(-5)}${String(i + 1).padStart(3, '0')}`)
let phones = 0

const PADS = { description: 'Brake pads', kind: 'part', qty: 1, unitPriceHalalas: 120_000 }
const WIPERS = { description: 'Wiper blades', kind: 'part', qty: 2, unitPriceHalalas: 9_000 }

beforeAll(async () => {
  sms = await startLiveSms(PHONES)
  advisor = await sms.harness.token('advisor')
  manager = await sms.harness.token('manager')
  const [org] = await inOrg((tx) => tx.execute(sql`select name from organizations where id = ${SEED.orgId}`)) as unknown as { name: string }[]
  workshop = org!.name
  expect(workshop.length).toBeLessThanOrEqual(30)
}, 120_000)

afterAll(async () => {
  await sms?.close()
})

function inOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(sms.harness.handle.db, systemPrincipal(SEED.orgId, 'test'), fn)
}

function send(method: 'GET' | 'POST' | 'PATCH', url: string, body?: unknown, bearer?: string) {
  return sms.harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
}

async function ok<T>(response: ReturnType<typeof send>, status = 200): Promise<T> {
  const answer = await response
  expect(answer.statusCode, answer.body).toBe(status)
  return answer.json() as T
}

interface Quote {
  phone: string
  customerId: string
  jobId: string
  estimateId: string
  estimateCode: string
  lineIds: { pads: string; wipers: string }
}

/** A card at the estimate stage with a two-line draft, each on its own phone. */
async function quoted(): Promise<Quote> {
  const phone = PHONES[phones++]
  if (!phone) throw new Error('PHONES has no number left for another estimate')
  const customerName = `Text flow ${ulid()}`
  const customer = await ok<{ _id: string }>(send('POST', '/customers', { name: customerName, phone }, advisor), 201)
  const card = { customerId: customer._id, customerName, vehicleLabel: 'Toyota Camry 2022' }
  const job = await ok<{ _id: string }>(send('POST', '/jobs', { ...card, vehiclePlate: testPlate(), service: 'repair' }, advisor), 201)
  // Each stage's own records are made first: the intake, then a result on every inspection point.
  for (const to of ['inspection', 'estimate']) {
    const records = await recordBefore(sms.harness.app, advisor, job._id, to)
    await ok(send('POST', `/jobs/${job._id}/transition`, { to, ...records }, advisor))
  }
  const estimate = await ok<{ _id: string }>(
    send('POST', '/estimates', { jobCardId: job._id, ...card, lines: [PADS, WIPERS] }, advisor),
    201,
  )
  const lines = (await inOrg((tx) =>
    tx.execute(sql`select id, description from estimate_lines where estimate_id = ${estimate._id}`),
  )) as unknown as { id: string; description: string }[]
  const [row] = (await inOrg((tx) =>
    tx.execute(sql`select code from estimates where id = ${estimate._id}`),
  )) as unknown as { code: string }[]
  const line = (description: string) => lines.find((row) => row.description === description)!.id
  return {
    phone,
    customerId: customer._id,
    jobId: job._id,
    estimateId: estimate._id,
    estimateCode: row!.code,
    lineIds: { pads: line(PADS.description), wipers: line(WIPERS.description) },
  }
}

async function sendLink(quote: Quote): Promise<string> {
  const issued = await ok<{ token: string; delivery: unknown }>(
    send('POST', `/estimates/${quote.estimateId}/issue-approval-link`, { deliver: { channel: 'sms' } }, advisor),
    201,
  )
  expect(issued.delivery).toEqual({ channel: 'sms', outcome: 'accepted' })
  return issued.token
}

const linkText = (quote: Quote, token: string) =>
  `عرض السعر رقم ${quote.estimateCode} من سلس اوتو جاهز. راجعه ووقّعه من هنا: ${APPROVAL_BASE}?token=${token} قبل انتهاء صلاحيته.\n` +
  `SALIS AUTO estimate ${quote.estimateCode} is ready. Review and sign it here: ${APPROVAL_BASE}?token=${token} before it expires.`

const approvalText = (amount: string, code: string) =>
  `رمز موافقتك على عرض سعر بمبلغ ${amount} ر.س من ${workshop} عبر سلس اوتو: ${code}\n` +
  'إدخال الرمز يعني موافقتك على الأعمال. صالح لمدة 10 دقائق.\n' +
  `Your SALIS AUTO code to approve the SAR ${amount} estimate from ${workshop}: ${code}\n` +
  'Entering it approves the work. Valid for 10 minutes.'

const requestCode = (token: string, body?: unknown) => send('POST', `/public/estimates/${token}/request-otp`, body)
const sign = (token: string, challengeId: string, acceptedLineIds?: string[]) =>
  send('POST', `/public/estimates/${token}/sign`, {
    action: 'approve',
    signatureShape: 'typed',
    fullName: 'Text flow customer',
    consent: true,
    challengeId,
    ...(acceptedLineIds ? { acceptedLineIds } : {}),
  })
const verify = (token: string, challengeId: string, code: string) =>
  send('POST', `/public/estimates/${token}/verify-otp`, { challengeId, code })
const stageOf = async (quote: Quote) => (await ok<{ stage: string }>(send('GET', `/jobs/${quote.jobId}`, undefined, manager))).stage

describe('the customer approves by text', () => {
  it('sends the link, takes a declined line and a signature, and the card moves to repair', async () => {
    const quote = await quoted()
    const token = await sendLink(quote)
    expect(sms.to(quote.phone)).toEqual([linkText(quote, token)])

    const page = await ok<{ lines: unknown[] }>(send('GET', `/public/estimates/${token}`))
    expect(page.lines).toHaveLength(2)

    /* Only the pads: 1,200.00 and 15% VAT. */
    const kept = [quote.lineIds.pads]
    const { challengeId } = await ok<{ challengeId: string }>(requestCode(token, { acceptedLineIds: kept }), 202)
    const code = sms.codeTo(quote.phone)
    expect(sms.to(quote.phone)).toEqual([linkText(quote, token), approvalText('1,380.00', code)])

    await ok(verify(token, challengeId, code))
    await ok(sign(token, challengeId, kept))
    expect(await stageOf(quote)).toBe('estimate')

    const approved = await ok<{ totalHalalas: number }>(send('POST', `/estimates/${quote.estimateId}/approve`, {}, manager))
    expect(approved.totalHalalas).toBe(138_000)
    expect(await stageOf(quote)).toBe('repair')

    const declined = await ok<{ rows: { description: string; estimateLineId: string; status: string }[] }>(
      send('GET', `/declined-jobs?q=${encodeURIComponent(WIPERS.description)}&pageSize=100`, undefined, advisor),
    )
    expect(declined.rows.filter((row) => row.estimateLineId === quote.lineIds.wipers)).toMatchObject([
      { description: WIPERS.description, status: 'declined' },
    ])

    /* Nothing went out after the code. */
    expect(sms.to(quote.phone)).toHaveLength(2)
  })

  it('names the whole total when every line is kept, or none is named', async () => {
    const quote = await quoted()
    const token = await sendLink(quote)
    await ok(requestCode(token), 202)
    expect(sms.to(quote.phone).at(-1)).toBe(approvalText('1,587.00', sms.codeTo(quote.phone)))
    await sms.coolDown(quote.phone)
    await ok(requestCode(token, { acceptedLineIds: [quote.lineIds.wipers, quote.lineIds.pads] }), 202)
    expect(sms.to(quote.phone).at(-1)).toBe(approvalText('1,587.00', sms.codeTo(quote.phone)))
  })

  it('names the whole total when staff send the code from the estimate', async () => {
    const quote = await quoted()
    await ok(send('PATCH', `/estimates/${quote.estimateId}`, { status: 'sent' }, advisor))
    await ok(send('POST', `/estimates/${quote.estimateId}/request-approval-otp`, {}, advisor), 202)
    expect(sms.to(quote.phone)).toEqual([approvalText('1,587.00', sms.codeTo(quote.phone))])
  })

  it('reminds in the registered words, with the hours left', async () => {
    const quote = await quoted()
    await sendLink(quote)
    await inOrg((tx) =>
      tx.execute(sql`update approval_links set created_at = now() - interval '9 hours', expires_at = now() + interval '15 hours 30 minutes'
                      where estimate_id = ${quote.estimateId}`),
    )
    await runApprovalReminderTick({
      db: sms.harness.handle.db,
      transport: sms.harness.app.auth.transport,
      log: sms.harness.app.log,
      publicUrlBase: APPROVAL_BASE,
    })
    const text = sms.to(quote.phone).at(-1)!
    const token = /token=(\S+)/.exec(text)?.[1]
    expect(token).toMatch(/^[A-Za-z0-9]{22}$/)
    expect(text).toBe(
      `عرض السعر من سلس اوتو ما زال بانتظار موافقتك. وقّعه من هنا: ${APPROVAL_BASE}?token=${token} خلال 15 ساعة.\n` +
        `Your SALIS AUTO estimate still awaits your approval. Sign it here: ${APPROVAL_BASE}?token=${token} within 15 hours.`,
    )
    await ok(send('GET', `/public/estimates/${token}`))
  })
})

describe('a link sent with the old, longer code', () => {
  it('still opens, takes a code and signs until it expires', async () => {
    const quote = await quoted()
    const short = await sendLink(quote)
    const long = randomBytes(32).toString('base64url')
    expect(long).toHaveLength(43)
    await inOrg((tx) => tx.update(approvalLinks).set({ tokenHash: hashToken(long) }).where(eq(approvalLinks.tokenHash, hashToken(short))))

    await ok(send('GET', `/public/estimates/${long}`))
    const { challengeId } = await ok<{ challengeId: string }>(requestCode(long), 202)
    await ok(verify(long, challengeId, sms.codeTo(quote.phone)))
    await ok(sign(long, challengeId))
  })
})

describe('what is refused', () => {
  it('a wrong code does not sign', async () => {
    const quote = await quoted()
    const token = await sendLink(quote)
    const { challengeId } = await ok<{ challengeId: string }>(requestCode(token), 202)
    const wrong = sms.codeTo(quote.phone) === '000000' ? '111111' : '000000'
    expect(await ok(verify(token, challengeId, wrong), 401)).toMatchObject({ verified: false, reason: 'wrong_code' })
    expect((await sign(token, challengeId)).statusCode).toBeGreaterThanOrEqual(400)
    const [row] = (await inOrg((tx) =>
      tx.execute(sql`select customer_signed_at from estimates where id = ${quote.estimateId}`),
    )) as unknown as { customer_signed_at: string | null }[]
    expect(row!.customer_signed_at).toBeNull()
  })

  it('an expired link opens nothing and sends no code', async () => {
    const quote = await quoted()
    const token = await sendLink(quote)
    await inOrg((tx) =>
      tx.execute(sql`update approval_links set created_at = now() - interval '25 hours', expires_at = now() - interval '1 hour'
                      where estimate_id = ${quote.estimateId}`),
    )
    expect((await send('GET', `/public/estimates/${token}`)).statusCode).toBe(410)
    expect((await requestCode(token)).statusCode).toBe(410)
    expect(sms.to(quote.phone)).toHaveLength(1)
  })

  it('the same link cannot be used twice', async () => {
    const quote = await quoted()
    const token = await sendLink(quote)
    const { challengeId } = await ok<{ challengeId: string }>(requestCode(token), 202)
    await ok(verify(token, challengeId, sms.codeTo(quote.phone)))
    const first = await ok<{ evidenceId: string }>(sign(token, challengeId))
    /* The same answer again is told what is on record, and records nothing. */
    expect(await ok(sign(token, challengeId))).toEqual({ action: 'approve', evidenceId: first.evidenceId })
    const other = await sign(token, challengeId, [quote.lineIds.pads])
    expect(other.statusCode, other.body).toBe(410)
    expect((await requestCode(token)).statusCode).toBe(410)
  })

  it('a code for another estimate’s line is never sent', async () => {
    const quote = await quoted()
    const other = await quoted()
    const token = await sendLink(quote)
    expect((await requestCode(token, { acceptedLineIds: [other.lineIds.pads] })).statusCode).toBe(400)
    expect((await requestCode(token, { acceptedLineIds: [] })).statusCode).toBe(400)
    expect(sms.to(quote.phone)).toHaveLength(1)
  })

  it('a number gets five messages an hour, links and codes together', async () => {
    const quote = await quoted()
    const token = await sendLink(quote)
    for (let i = 0; i < 4; i += 1) {
      await ok(requestCode(token), 202)
      await sms.coolDown(quote.phone)
    }
    const refused = await requestCode(token)
    expect(refused.statusCode, refused.body).toBe(429)
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0)
    expect(sms.to(quote.phone)).toHaveLength(5)
  })
})
