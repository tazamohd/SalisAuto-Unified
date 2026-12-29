/** Customer-approval link — review findings on PR #72, pinned.
 *
 *  Each `describe` is one finding, and each fails against the code as it was
 *  reviewed:
 *
 *   1. A partial line selection governs what proceeds: the deselected lines
 *      are declined (`declined_jobs`), retired from the estimate, and the
 *      totals recomputed — and only lines of *this* estimate may be named.
 *   2. The public OTP is an `approval` row bound to the estimate, verified by
 *      challenge id + binding: a login code cannot sign, and the approval code
 *      cannot log in.
 *   3. A customer `approve` records the customer's acceptance; it does not set
 *      `status = 'approved'`. Staff `/approve` still runs (and succeeds), and
 *      invoicing waits for it.
 *   4. Revocation evidence carries the link's real estimate version.
 *   5. The link's `customer_id` is the estimate's customer, not the issuer.
 *   7. The reminder worker discovers due links despite forced RLS.
 *   8. The reminder SMS carries a working token (rotated), not a row id.
 *   9. The first reminder waits one interval from link creation.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { memoryTransport, type MemoryTransport } from '../src/auth/otp'
import { withAuthPlane } from '../src/auth/context'
import { approvalEvidence, approvalLinks, customers, declinedJobs, estimateLines, estimates } from '../src/db/schema'
import { systemPrincipal, withTenant, type Tx } from '../src/db/tenant'
import { issueLink, revokeLink } from '../src/services/approval-link-service'
import { runApprovalReminderTick } from '../src/jobs/approval-link-reminders'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness
let transport: MemoryTransport
let template: { orgId: string; branchId: string | null; customerId: string; customerName: string; vehicleLabel: string }
let phoneSeq = 0

const URL_BASE = 'https://approve.salisauto.test/estimate-approval'

beforeAll(async () => {
  process.env.LOGIN_RATE_LIMIT_PER_MINUTE = '10000'
  process.env.AUTH_RATE_LIMIT_PER_MINUTE = '10000'
  transport = memoryTransport()
  harness = await startHarness({ otpTransport: transport })
  const row = await inSeedOrg(async (tx) => {
    const [found] = await tx
      .select({
        orgId: estimates.orgId,
        branchId: estimates.branchId,
        customerId: estimates.customerId,
        customerName: estimates.customerName,
        vehicleLabel: estimates.vehicleLabel,
      })
      .from(estimates)
      .where(eq(estimates.code, 'EST-0230'))
      .limit(1)
    return found
  })
  if (!row?.customerId) throw new Error('seeded EST-0230 not found, or it names no customer')
  template = { ...row, customerId: row.customerId }
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

function inSeedOrg<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withTenant(harness.handle.db, systemPrincipal(harness.env.PUBLIC_LEAD_ORG_ID, 'test'), fn)
}

/** A new phone on the template customer, so no test trips the 60s resend
 *  throttle another test set. */
async function freshPhone(): Promise<string> {
  phoneSeq += 1
  const phone = `+9665${String(Date.now() % 1e6).padStart(6, '0')}${String(phoneSeq).padStart(2, '0')}`
  await inSeedOrg((tx) => tx.update(customers).set({ phone }).where(eq(customers.id, template.customerId)))
  return phone
}

type SeedLine = { description: string; qty: number; unitPriceHalalas: number }

/** A `sent` estimate with real lines and totals computed the way the server
 *  computes them. */
async function freshEstimate(lines: SeedLine[] = [{ description: 'Oil change', qty: 1, unitPriceHalalas: 20_000 }]) {
  const id = ulid()
  const code = `EST-${id.slice(-10)}`
  const totals = computeInvoiceTotals(lines)
  const lineIds = lines.map(() => ulid())
  await inSeedOrg(async (tx) => {
    await tx.insert(estimates).values({
      id,
      orgId: template.orgId,
      branchId: template.branchId,
      code,
      customerId: template.customerId,
      customerName: template.customerName,
      vehicleLabel: template.vehicleLabel,
      ...totals,
      status: 'sent',
      submittedBy: SEED.systemUserId,
    })
    await tx.insert(estimateLines).values(
      lines.map((line, index) => ({
        id: lineIds[index] as string,
        orgId: template.orgId,
        branchId: template.branchId,
        estimateId: id,
        description: line.description,
        kind: 'labour',
        qty: line.qty,
        unitPriceHalalas: line.unitPriceHalalas,
        sort: index,
      })),
    )
  })
  return { id, code, lineIds, totals }
}

async function issue(estimateId: string): Promise<{ id: string; token: string }> {
  const advisor = await harness.token('advisor')
  const res = await harness.app.inject({
    method: 'POST',
    url: `/api/v1/estimates/${encodeURIComponent(estimateId)}/issue-approval-link`,
    headers: { authorization: `Bearer ${advisor}` },
  })
  expect(res.statusCode, res.body).toBe(201)
  return res.json() as { id: string; token: string }
}

function pub(method: 'GET' | 'POST', token: string, path = '', payload?: Record<string, unknown>) {
  return harness.app.inject({
    method,
    url: `/api/v1/public/estimates/${encodeURIComponent(token)}${path}`,
    ...(payload ? { payload } : {}),
  })
}

/** Request + verify the OTP through the public route; returns the verified
 *  challenge id `/sign` must echo. */
async function verifiedChallenge(token: string, phone: string): Promise<string> {
  const requested = await pub('POST', token, '/request-otp')
  expect(requested.statusCode, requested.body).toBe(202)
  const { challengeId } = requested.json() as { challengeId: string }
  const code = transport.codeFor(phone) as string
  const verified = await pub('POST', token, '/verify-otp', { challengeId, code })
  expect(verified.statusCode, verified.body).toBe(200)
  return (verified.json() as { challengeId: string }).challengeId
}

function approveBody(challengeId: string, extra: Record<string, unknown> = {}) {
  return { action: 'approve', signatureShape: 'typed', fullName: 'Mohammed Hassan', consent: true, challengeId, ...extra }
}

async function estimateRow(id: string) {
  const [row] = await inSeedOrg((tx) => tx.select().from(estimates).where(eq(estimates.id, id)))
  if (!row) throw new Error(`estimate ${id} missing`)
  return row
}

/** The evidence rows a link's signature wrote (FIX-012). */
async function evidenceFor(linkId: string) {
  return inSeedOrg((tx) =>
    tx
      .select({ action: approvalEvidence.action, acceptedLineIds: approvalEvidence.acceptedLineIds })
      .from(approvalEvidence)
      .where(eq(approvalEvidence.approvalLinkId, linkId)),
  )
}

async function linkRow(id: string) {
  const [row] = await inSeedOrg((tx) => tx.select().from(approvalLinks).where(eq(approvalLinks.id, id)))
  if (!row) throw new Error(`link ${id} missing`)
  return row
}

/* ------------------------------------------------------------- finding 1 */

describe('finding 1: the accepted line set governs what proceeds', () => {
  it('declines, retires and re-totals the lines the customer deselected', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate([
      { description: 'Brake pads', qty: 1, unitPriceHalalas: 50_000 },
      { description: 'Wiper blades', qty: 2, unitPriceHalalas: 4_000 },
      { description: 'Cabin filter', qty: 1, unitPriceHalalas: 9_000 },
    ])
    const [keep, dropA, dropB] = est.lineIds as [string, string, string]
    const link = await issue(est.id)
    const challengeId = await verifiedChallenge(link.token, phone)

    const sign = await pub('POST', link.token, '/sign', approveBody(challengeId, { acceptedLineIds: [keep] }))
    expect(sign.statusCode, sign.body).toBe(200)

    const expected = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: 50_000 }])
    expect((sign.json() as { totalHalalas: number }).totalHalalas).toBe(expected.totalHalalas)

    const after = await estimateRow(est.id)
    expect(after.subtotalHalalas).toBe(expected.subtotalHalalas)
    expect(after.taxHalalas).toBe(expected.taxHalalas)
    expect(after.totalHalalas).toBe(expected.totalHalalas)

    const live = await inSeedOrg((tx) =>
      tx
        .select({ id: estimateLines.id })
        .from(estimateLines)
        .where(and(eq(estimateLines.estimateId, est.id), isNull(estimateLines.deletedAt))),
    )
    expect(live.map((l) => l.id)).toEqual([keep])

    const declined = await inSeedOrg((tx) =>
      tx
        .select({ lineId: declinedJobs.estimateLineId, value: declinedJobs.valueHalalas, status: declinedJobs.status })
        .from(declinedJobs)
        .where(eq(declinedJobs.estimateId, est.id)),
    )
    expect(declined.map((d) => d.lineId).sort()).toEqual([dropA, dropB].sort())
    expect(declined.every((d) => d.status === 'declined')).toBe(true)
    expect(declined.find((d) => d.lineId === dropA)?.value).toBe(8_000)

    /* FIX-012: the selection persists on the signature's evidence row,
     * exactly as the customer sent it. */
    const evidence = await evidenceFor(link.id)
    expect(evidence.filter((row) => row.action === 'approve').map((row) => row.acceptedLineIds)).toEqual([[keep]])

    /* And the shop's approval then runs on the accepted scope: it approves
     * the re-totalled estimate, not the original three lines. */
    const owner = await harness.token('owner')
    const approve = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${est.id}/approve`,
      headers: { authorization: `Bearer ${owner}` },
      payload: {},
    })
    expect(approve.statusCode, approve.body).toBe(200)
    const approved = await estimateRow(est.id)
    expect(approved.status).toBe('approved')
    expect(approved.totalHalalas).toBe(expected.totalHalalas)
  })

  it('refuses a line id that is not on this estimate, without consuming the link', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const other = await freshEstimate()
    const link = await issue(est.id)
    const challengeId = await verifiedChallenge(link.token, phone)

    const foreign = await pub(
      'POST',
      link.token,
      '/sign',
      approveBody(challengeId, { acceptedLineIds: [est.lineIds[0], other.lineIds[0]] }),
    )
    expect(foreign.statusCode, foreign.body).toBe(400)
    expect((foreign.json() as { error: { field?: string } }).error.field).toBe('acceptedLineIds')

    const empty = await pub('POST', link.token, '/sign', approveBody(challengeId, { acceptedLineIds: [] }))
    expect(empty.statusCode, empty.body).toBe(400)

    /* Nothing moved, and the link is still live for a correct sign. */
    expect((await linkRow(link.id)).usedAt).toBeNull()
    expect((await estimateRow(est.id)).totalHalalas).toBe(est.totals.totalHalalas)
    const ok = await pub('POST', link.token, '/sign', approveBody(challengeId, { acceptedLineIds: est.lineIds }))
    expect(ok.statusCode, ok.body).toBe(200)
  })
})

/* ------------------------------------------------------------- finding 2 */

describe('finding 2: approval OTPs are bound to their estimate', () => {
  it('issues an approval-channel challenge bound to the estimate', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    const requested = await pub('POST', link.token, '/request-otp')
    expect(requested.statusCode, requested.body).toBe(202)
    const { challengeId } = requested.json() as { challengeId: string }
    /* otp_challenges is auth-plane material (0166): an org-scoped tenant
     * context reads zero rows there, so the fixture reads it the way the
     * auth module does. */
    const [row] = (await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`select channel, purpose, subject_id from otp_challenges where id = ${challengeId}`),
    )) as unknown as { channel: string; purpose: string | null; subject_id: string | null }[]
    expect(row).toEqual({ channel: 'approval', purpose: 'estimate_approval', subject_id: est.id })
    void phone
  })

  it('requires the challenge id on verify', async () => {
    await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    const res = await pub('POST', link.token, '/verify-otp', { code: '123456' })
    expect(res.statusCode, res.body).toBe(400)
  })

  it('never lets a login code verify an approval link', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    const login = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/request-otp',
      payload: { channel: 'sms', destination: phone },
    })
    expect(login.statusCode, login.body).toBe(202)
    const code = transport.codeFor(phone) as string
    const [loginRow] = (await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`select id from otp_challenges where destination = ${phone} order by created_at desc limit 1`),
    )) as unknown as { id: string }[]

    const crossed = await pub('POST', link.token, '/verify-otp', { challengeId: loginRow?.id, code })
    expect(crossed.statusCode, crossed.body).toBe(410)
    expect((crossed.json() as { reason: string }).reason).toBe('no_challenge')
    expect((await linkRow(link.id)).signatureChallengeId).toBeNull()
  })

  it('never lets an approval-link code log in', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    const requested = await pub('POST', link.token, '/request-otp')
    expect(requested.statusCode, requested.body).toBe(202)
    const code = transport.codeFor(phone) as string
    const res = await harness.app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-otp',
      payload: { destination: phone, otp: code },
    })
    expect(res.statusCode, res.body).toBe(401)
  })
})

/* ------------------------------------------------------------- finding 3 */

describe("finding 3: the customer's acceptance is not the shop's approval", () => {
  it('records the signature, leaves status for staff, and staff approval still runs', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    const challengeId = await verifiedChallenge(link.token, phone)

    const sign = await pub('POST', link.token, '/sign', approveBody(challengeId))
    expect(sign.statusCode, sign.body).toBe(200)
    expect((sign.json() as { estimateStatus: string }).estimateStatus).toBe('sent')

    const signed = await estimateRow(est.id)
    expect(signed.status).toBe('sent')
    expect(signed.approvedBy).toBeNull()
    expect(signed.approvedAt).toBeNull()
    expect(signed.customerSignedAt).not.toBeNull()
    expect(signed.customerSignatureChallengeId).toBe(challengeId)
    /* No selection sent means every line: the evidence records null, the
     * contract's "approve all" (FIX-012). */
    expect((await evidenceFor(link.id)).map((row) => row.acceptedLineIds)).toEqual([null])

    const owner = await harness.token('owner')
    /* Invoicing waits for the shop's approval. */
    const early = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${est.id}/invoice`,
      headers: { authorization: `Bearer ${owner}` },
      payload: { dueDate: '2030-01-31' },
    })
    expect(early.statusCode, early.body).toBe(422)

    /* And staff approval is open, not refused as "already approved". */
    const approve = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${est.id}/approve`,
      headers: { authorization: `Bearer ${owner}` },
      payload: {},
    })
    expect(approve.statusCode, approve.body).toBe(200)
    expect((await estimateRow(est.id)).status).toBe('approved')
  })
})

describe('FIX-012: staff approval takes no line selection', () => {
  it('refuses acceptedLineIds rather than dropping it and approving every line', async () => {
    const est = await freshEstimate([
      { description: 'Brake pads', qty: 1, unitPriceHalalas: 50_000 },
      { description: 'Wiper blades', qty: 1, unitPriceHalalas: 4_000 },
    ])
    const owner = await harness.token('owner')
    const res = await harness.app.inject({
      method: 'POST',
      url: `/api/v1/estimates/${est.id}/approve`,
      headers: { authorization: `Bearer ${owner}` },
      payload: { acceptedLineIds: [est.lineIds[0]] },
    })
    expect(res.statusCode, res.body).toBe(400)
    expect((res.json() as { error: { field?: string } }).error.field).toBe('acceptedLineIds')

    const after = await estimateRow(est.id)
    expect(after.status).toBe('sent')
    expect(after.approvedBy).toBeNull()
    expect(after.totalHalalas).toBe(est.totals.totalHalalas)
  })
})

/* -------------------------------------------------------- findings 4 + 5 */

describe('findings 4 and 5: the link row and its revocation evidence', () => {
  it("binds the link to the estimate's customer and revocation evidence to its version", async () => {
    const est = await freshEstimate()
    /* Bump the estimate past v1 so a hard-coded 0 (or 1) cannot pass. */
    await inSeedOrg((tx) => tx.update(estimates).set({ notes: 'revised' }).where(eq(estimates.id, est.id)))
    await inSeedOrg((tx) => tx.update(estimates).set({ notes: 'revised again' }).where(eq(estimates.id, est.id)))
    const version = (await estimateRow(est.id)).version
    expect(version).toBeGreaterThan(1)

    const issuer = { ...systemPrincipal(template.orgId, SEED.systemUserId), branchId: template.branchId }
    const issued = await inSeedOrg((tx) => issueLink(tx, issuer, est.id))
    const row = await linkRow(issued.id)
    expect(row.customerId).toBe(template.customerId)
    expect(row.customerId).not.toBe(SEED.systemUserId)
    expect(row.estimateVersion).toBe(version)

    await inSeedOrg((tx) => revokeLink(tx, issuer, est.id, 'withdrawn'))
    const [evidence] = (await inSeedOrg((tx) =>
      tx.execute(sql`select estimate_version from approval_evidence where approval_link_id = ${issued.id}`),
    )) as unknown as { estimate_version: number }[]
    expect(evidence?.estimate_version).toBe(version)
  })
})

/* ---------------------------------------------------- findings 7, 8 and 9 */

describe('findings 7, 8 and 9: the reminder worker', () => {
  const tick = () =>
    runApprovalReminderTick({ db: harness.handle.db, transport, log: harness.app.log, publicUrlBase: URL_BASE })

  async function backdate(linkId: string, hours: number) {
    await inSeedOrg((tx) =>
      tx.execute(sql`update approval_links set created_at = now() - make_interval(hours => ${hours}) where id = ${linkId}`),
    )
  }

  it('does not remind a fresh link on the next tick', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    await tick()
    expect(transport.messagesFor(phone)).toEqual([])
    expect((await linkRow(link.id)).reminderCount).toBe(0)
  })

  it('finds a due link under forced RLS and sends a link that actually opens it', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    await backdate(link.id, 9)

    const result = await tick()
    expect(result.sent).toBeGreaterThanOrEqual(1)
    const messages = transport.messagesFor(phone)
    expect(messages).toHaveLength(1)

    const match = /\?token=([^\s]+)/.exec(messages[0] as string)
    expect(match, messages[0]).not.toBeNull()
    expect(messages[0]).not.toContain(`id=${link.id}`)
    const rotated = decodeURIComponent(match?.[1] as string)

    /* The reminder's token opens the page; the superseded one no longer does. */
    const opened = await pub('GET', rotated)
    expect(opened.statusCode, opened.body).toBe(200)
    expect((opened.json() as { estimate: { id: string } }).estimate.id).toBe(est.id)
    expect((await pub('GET', link.token)).statusCode).toBe(404)

    const row = await linkRow(link.id)
    expect(row.reminderCount).toBe(1)
    expect(row.lastReminderAt).not.toBeNull()

    /* The next one waits a full interval from this reminder. */
    await tick()
    expect(transport.messagesFor(phone)).toHaveLength(1)
  })

  it('says nothing to a customer who turned estimate texts off, and leaves the link alone', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    await backdate(link.id, 9)
    const preference = (enabled: boolean) =>
      inSeedOrg((tx) =>
        tx.execute(sql`
          insert into customer_notification_preferences (id, org_id, customer_id, channel, event, enabled)
          values (${ulid()}, ${template.orgId}, ${template.customerId}, 'sms', 'estimate', ${enabled})
          on conflict (org_id, customer_id, channel, event) where deleted_at is null do update set enabled = excluded.enabled`),
      )
    await preference(false)
    try {
      await tick()
      expect(transport.messagesFor(phone)).toEqual([])
      expect((await linkRow(link.id)).reminderCount).toBe(0)
      expect((await pub('GET', link.token)).statusCode).toBe(200)
    } finally {
      await preference(true)
    }
    await tick()
    expect(transport.messagesFor(phone)).toHaveLength(1)
  })

  it('sends no reminder in the last hour, whose text would have to say 0 hours', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    await backdate(link.id, 9)
    const expireIn = (minutes: number) =>
      inSeedOrg((tx) =>
        tx.execute(sql`update approval_links set expires_at = now() + make_interval(mins => ${minutes}) where id = ${link.id}`),
      )
    await expireIn(59)
    await tick()
    expect(transport.messagesFor(phone)).toEqual([])
    await expireIn(119)
    await tick()
    expect(transport.messagesFor(phone)[0]).toMatch(/ within 1 hours\.$/)
  })

  it('sends nothing once the customer signed at the counter, or the estimate changed since the link', async () => {
    const phone = await freshPhone()
    const signed = await freshEstimate()
    const changed = await freshEstimate()
    const links = [await issue(signed.id), await issue(changed.id)]
    for (const link of links) await backdate(link.id, 9)
    await inSeedOrg((tx) => tx.execute(sql`update estimates set customer_signed_at = now(), customer_signature_channel = 'sms' where id = ${signed.id}`))
    await inSeedOrg((tx) => tx.execute(sql`update estimates set version = version + 1 where id = ${changed.id}`))

    await tick()
    expect(transport.messagesFor(phone)).toEqual([])
    for (const link of links) expect((await linkRow(link.id)).reminderCount).toBe(0)
  })

  it('leaves the old token live when the provider refuses the reminder', async () => {
    const phone = await freshPhone()
    const est = await freshEstimate()
    const link = await issue(est.id)
    await backdate(link.id, 9)
    const { TransportUnavailable } = await import('../src/auth/otp')
    const refusing = {
      ...transport,
      async notify() {
        throw new TransportUnavailable('test: provider down')
      },
    }
    const result = await runApprovalReminderTick({
      db: harness.handle.db,
      transport: refusing,
      log: harness.app.log,
      publicUrlBase: URL_BASE,
    })
    expect(result.failed).toBeGreaterThanOrEqual(1)
    expect((await pub('GET', link.token)).statusCode).toBe(200)
    expect((await linkRow(link.id)).reminderCount).toBe(0)
    void phone
  })
})
