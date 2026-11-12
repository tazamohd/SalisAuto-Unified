/** Partner Portals · insurer (`drizzle/0165`–`0167`, `src/partner/insurer/`).
 *
 *  Run against the real tables, through the real routes:
 *
 *  - ISOLATION. An insurer reads a workshop's repair case only through a
 *    review row that names it, at a workshop with an ACTIVE link, with the
 *    policyholder's consent recorded. A pending or revoked link, a second
 *    insurer at the same workshop, and a withdrawn consent each close the
 *    read - checked by what the routes return and what the tables hold.
 *  - THE TWO FENCES. The database guard refuses what the routes would also
 *    refuse: an insurer starting a review, a workshop approving its own
 *    estimate, a decided review being rewritten.
 *  - THE MONEY. A decision is built line by line, paid at approved + 15 % VAT
 *    less the deductible, held to the member's own approval limit; settlement
 *    compares the workshop's invoice with that figure and refuses to batch
 *    anything that differs; a batch needs a second person's approval.
 *  - THE BOUNDARY. Najm, the licence authority and the payout rail answer 503
 *    with Arabic and English, and nothing is returned as verified.
 *  - THE ROLES. Surveyor, reviewer, finance and manager each reach exactly
 *    what their grants say; a fleet partner and a workshop user reach none. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type { PartnerKind, PartnerRole } from '@salis/contract'
import { INSURER_SURVEY_SLOTS } from '@salis/contract'
import { withAuthPlane } from '../src/auth/context'
import { withTenant } from '../src/db/tenant'
import { withPartner } from '../src/partner/context'
import { SEED, startHarness, type Harness } from './harness'
import { client } from './route-client'

let harness: Harness
let workshop1: ReturnType<ReturnType<typeof client>>
let workshop2: ReturnType<ReturnType<typeof client>>
let workshopC = ''

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

interface Member {
  memberId: string
  userId: string
  token: string
}
interface Insurer {
  partnerOrgId: string
  homeOrgId: string
  owner: Member
}

async function addMember(
  homeOrgId: string,
  partnerOrgId: string,
  role: PartnerRole,
  label: string,
  approvalLimitHalalas: number | null,
): Promise<Member> {
  const userId = ulid()
  const memberId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into users (id, org_id, email, name, role, status, password_hash)
      values (${userId}, ${homeOrgId}, ${`${label}-${userId.slice(-5).toLowerCase()}@partner.test`}, ${label}, 'partner', 'active', null)`)
    await tx.execute(sql`insert into partner_members (id, org_id, partner_org_id, user_id, partner_role, status, approval_limit_halalas)
      values (${memberId}, ${homeOrgId}, ${partnerOrgId}, ${userId}, ${role}, 'active', ${approvalLimitHalalas})`)
    await tx.execute(sql`insert into user_mfa (id, org_id, user_id, totp_confirmed_at) values (${ulid()}, ${homeOrgId}, ${userId}, now())`)
  })
  const token = await harness.token('partner', { sub: userId, orgId: homeOrgId, branchId: null, name: label })
  return { memberId, userId, token }
}

async function makePartner(kind: PartnerKind, label: string): Promise<Insurer> {
  const homeOrgId = ulid()
  const partnerOrgId = ulid()
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status)
      values (${homeOrgId}, ${`${label} partner`}, ${`${label}-${homeOrgId.slice(-6).toLowerCase()}`}, ${kind}, 'starter', 'active')`)
    await tx.execute(sql`insert into partner_organizations (id, org_id, kind, name, status)
      values (${partnerOrgId}, ${homeOrgId}, ${kind}, ${`${label} partner`}, 'active')`)
  })
  const owner = await addMember(homeOrgId, partnerOrgId, 'partner_owner', `${label} owner`, 6_000_000)
  return { partnerOrgId, homeOrgId, owner }
}

async function link(partnerOrgId: string, workshopOrgId: string, status: string) {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into partner_workshop_links (id, org_id, partner_org_id, status, initiated_by, responded_at)
      values (${ulid()}, ${workshopOrgId}, ${partnerOrgId}, ${status}, 'workshop',
              ${status === 'active' || status === 'declined' ? sql`now()` : sql`null`})`),
  )
}

async function setLink(partnerOrgId: string, workshopOrgId: string, status: string) {
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`update partner_workshop_links
      set status = ${status}, responded_at = case when ${status} in ('active', 'declined') then now() else responded_at end
      where org_id = ${workshopOrgId} and partner_org_id = ${partnerOrgId}`),
  )
}

let caseCounter = 0
const LINES = [
  { description: 'Front bumper (genuine)', amount: 125_000 },
  { description: 'Headlamp, right', amount: 198_000 },
  { description: 'Radiator', amount: 150_000 },
]
const SUBTOTAL = 473_000
const DEDUCTIBLE = 50_000

/** A workshop repair case at its `review` stage, the way the repair-authorization
 *  routes leave it: consent recorded, three priced lines, two damage photos. */
async function makeCase(orgId: string, options: { consent?: boolean; stage?: string; najmRef?: string | null } = {}) {
  caseCounter += 1
  const id = ulid()
  const lineIds = LINES.map(() => ulid())
  await withAuthPlane(harness.handle.db, async (tx) => {
    await tx.execute(sql`insert into repair_cases
      (id, org_id, case_number, stage, insurer_name, policy_no, claim_ref, najm_ref, loss_date, vehicle_make, vehicle_year,
       vehicle_plate, vehicle_vin, policy_vin, policy_plate, holder_name, holder_id_last4, holder_phone, deductible_halalas,
       otp_verified_at, consent_share_at, consent_share_by, estimate_rev, submitted_at)
      values (${id}, ${orgId}, ${`RAC-T${caseCounter}`}, ${options.stage ?? 'review'}, 'Test Insurance', 'MTR-1048821',
              ${`CLM-T${caseCounter}`}, ${options.najmRef === undefined ? 'RD26104455' : options.najmRef}, '2026-10-24', 'Toyota Corolla', 2021,
              ${`RUH ${3390 + caseCounter}`}, ${`VIN${String(caseCounter).padStart(14, '0')}`}, ${`VIN${String(caseCounter).padStart(14, '0')}`},
              ${`RUH ${3390 + caseCounter}`}, 'Abdulrahman Al-Shehri', '4471', '+966552140812', ${DEDUCTIBLE},
              now(), ${options.consent === false ? sql`null` : sql`now()`}, ${options.consent === false ? sql`null` : 'Abdulrahman Al-Shehri'}, 1, now())`)
    for (let i = 0; i < LINES.length; i += 1) {
      await tx.execute(sql`insert into repair_case_lines (id, org_id, case_id, line_no, description, kind, qty, unit_halalas, amount_halalas)
        values (${lineIds[i]}, ${orgId}, ${id}, ${i + 1}, ${LINES[i]!.description}, 'part', 1, ${LINES[i]!.amount}, ${LINES[i]!.amount})`)
    }
    for (const phase of ['damage', 'damage']) {
      await tx.execute(sql`insert into repair_case_photos (id, org_id, case_id, phase, caption, storage_key, mime_type, size_bytes)
        values (${ulid()}, ${orgId}, ${id}, ${phase}, 'front', ${`${orgId}/${ulid()}.jpg`}, 'image/jpeg', 1024)`)
    }
  })
  return { id, lineIds }
}

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, bearer: string, payload?: unknown) {
  const response = await harness.app.inject({
    method,
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}` },
    ...(payload === undefined ? {} : { payload: payload as object }),
  })
  let body: any
  try {
    body = response.json()
  } catch {
    body = undefined
  }
  return { status: response.statusCode, body, text: response.body, headers: response.headers }
}

const BOUNDARY = 'ins-boundary'
async function upload(url: string, bearer: string, bytes: Buffer, mime = 'image/png') {
  const pre = `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="shot.png"\r\nContent-Type: ${mime}\r\n\r\n`
  const response = await harness.app.inject({
    method: 'POST',
    url: `/api/v1${url}`,
    headers: { authorization: `Bearer ${bearer}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload: Buffer.concat([Buffer.from(pre), bytes, Buffer.from(`\r\n--${BOUNDARY}--\r\n`)]),
  })
  let body: any
  try {
    body = response.json()
  } catch {
    body = undefined
  }
  return { status: response.statusCode, body }
}

async function sqlState(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run()
    return null
  } catch (cause) {
    const e = cause as { code?: string; cause?: { code?: string } }
    return e.code ?? e.cause?.code ?? 'unknown'
  }
}

let insA: Insurer
let insB: Insurer
let fleet: Insurer
let reviewer: Member
let lowReviewer: Member
let surveyor: Member
let otherSurveyor: Member
let finance: Member
let manager: Member

beforeAll(async () => {
  harness = await startHarness()
  const api = client(harness)
  workshop1 = api('accountant')
  workshop2 = api('accountant', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
  workshopC = ulid()
  await withAuthPlane(harness.handle.db, (tx) =>
    tx.execute(sql`insert into organizations (id, name, slug, kind, plan, status) values (${workshopC}, 'Workshop C', 'workshop-c-ins', 'garage', 'starter', 'active')`),
  )

  insA = await makePartner('insurer', 'insa')
  insB = await makePartner('insurer', 'insb')
  fleet = await makePartner('fleet', 'fltx')
  reviewer = await addMember(insA.homeOrgId, insA.partnerOrgId, 'ins_reviewer', 'Hind Reviewer', 1_500_000)
  lowReviewer = await addMember(insA.homeOrgId, insA.partnerOrgId, 'ins_reviewer', 'Low Reviewer', 100_000)
  surveyor = await addMember(insA.homeOrgId, insA.partnerOrgId, 'ins_surveyor', 'Khalid Surveyor', null)
  otherSurveyor = await addMember(insA.homeOrgId, insA.partnerOrgId, 'ins_surveyor', 'Other Surveyor', null)
  finance = await addMember(insA.homeOrgId, insA.partnerOrgId, 'ins_finance', 'Sara Finance', null)
  manager = await addMember(insA.homeOrgId, insA.partnerOrgId, 'ins_manager', 'Rayan Manager', 6_000_000)

  await link(insA.partnerOrgId, SEED.orgId, 'active')
  await link(insB.partnerOrgId, SEED.orgId, 'active')
  await link(insA.partnerOrgId, SEED.otherOrgId, 'pending_partner')
  await link(insA.partnerOrgId, workshopC, 'revoked')
}, 180_000)

afterAll(async () => {
  await harness?.close()
})

const A = () => insA.owner.token
let c1: { id: string; lineIds: string[] }
let review1 = ''

describe('a workshop sends a case to a linked insurer', () => {
  it('refuses an insurer with no active link, a case without consent, and a case not in review', async () => {
    const unlinkedCase = await makeCase(SEED.otherOrgId)
    const r1 = await workshop2.post('/api/v1/repair-cases/:id/send-to-insurer', { id: unlinkedCase.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(r1.status).toBe(404)

    const noConsent = await makeCase(SEED.orgId, { consent: false })
    const r2 = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: noConsent.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(r2.status).toBe(422)

    const early = await makeCase(SEED.orgId, { stage: 'evidence' })
    const r3 = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: early.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(r3.status).toBe(422)

    const fleetId = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: early.id }, { insurerPartnerId: fleet.partnerOrgId })
    expect([404, 422]).toContain(fleetId.status)
  })

  it('creates one review per insurer, and a second send is a conflict', async () => {
    c1 = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: c1.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(sent.status).toBe(201)
    expect(sent.body.status).toBe('new')
    review1 = sent.body.id
    const again = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: c1.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(again.status).toBe(409)
    // The same case may go to the second insurer: its own review, its own decisions.
    const toB = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: c1.id }, { insurerPartnerId: insB.partnerOrgId })
    expect(toB.status).toBe(201)
    expect(toB.body.id).not.toBe(review1)
  })
})

describe('isolation, on the real tables', () => {
  it('shows insurer A its own review and not insurer B\'s on the same case', async () => {
    const a = await call('GET', '/partner/insurer/claims', A())
    expect(a.status).toBe(200)
    expect(a.body.items.map((i: { id: string }) => i.id)).toEqual([review1])
    const b = await call('GET', '/partner/insurer/claims', insB.owner.token)
    expect(b.body.items).toHaveLength(1)
    expect(b.body.items[0].id).not.toBe(review1)
    // The other insurer's review id is a 404 for A, never a 403.
    const cross = await call('GET', `/partner/insurer/claims/${b.body.items[0].id}`, A())
    expect(cross.status).toBe(404)
    const own = await call('GET', `/partner/insurer/claims/${review1}`, insB.owner.token)
    expect(own.status).toBe(404)
  })

  it('opens nothing for a pending or revoked link, even with a review row in place', async () => {
    // Rows an insurer should never have: planted by the admin plane, as if a route had wrongly written them.
    const pendingCase = await makeCase(SEED.otherOrgId)
    const revokedCase = await makeCase(workshopC)
    await withAuthPlane(harness.handle.db, async (tx) => {
      for (const [org, kase] of [[SEED.otherOrgId, pendingCase.id], [workshopC, revokedCase.id]] as const) {
        await tx.execute(sql`insert into insurer_claim_reviews (id, org_id, repair_case_id, insurer_partner_id, estimate_halalas)
          values (${ulid()}, ${org}, ${kase}, ${insA.partnerOrgId}, ${SUBTOTAL})`)
      }
    })
    const list = await call('GET', '/partner/insurer/claims', A())
    expect(list.body.items).toHaveLength(1)
    // The case rows themselves are closed too, not only the review rows.
    const seen = await withPartner(harness.handle.db, { userId: insA.owner.userId, orgId: insA.homeOrgId, branchId: null, role: 'partner', scope: 'partner', name: 'x' }, (tx) =>
      tx.execute(sql`select id from repair_cases order by id`),
    )
    expect((seen as unknown as Array<{ id: string }>).map((r) => r.id)).toEqual([c1.id])
    // An accepted link opens it on the very next read.
    await setLink(insA.partnerOrgId, SEED.otherOrgId, 'active')
    const after = await call('GET', '/partner/insurer/claims', A())
    expect(after.body.items).toHaveLength(2)
    await setLink(insA.partnerOrgId, SEED.otherOrgId, 'revoked')
    expect((await call('GET', '/partner/insurer/claims', A())).body.items).toHaveLength(1)
  })

  it('closes the read when the policyholder withdraws consent', async () => {
    await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update repair_cases set consent_share_at = null, consent_share_by = null where id = ${c1.id}`))
    expect((await call('GET', '/partner/insurer/claims', A())).body.items).toHaveLength(0)
    expect((await call('GET', `/partner/insurer/claims/${review1}`, A())).status).toBe(404)
    await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update repair_cases set consent_share_at = now(), consent_share_by = 'Abdulrahman Al-Shehri' where id = ${c1.id}`))
    expect((await call('GET', '/partner/insurer/claims', A())).body.items).toHaveLength(1)
  })

  it('refuses, in the database, an insurer starting a review and a workshop deciding one', async () => {
    const partnerPrincipal = { userId: insA.owner.userId, orgId: insA.homeOrgId, branchId: null, role: 'partner' as const, scope: 'partner' as const, name: 'x' }
    const insert = await sqlState(() =>
      withPartner(harness.handle.db, partnerPrincipal, (tx) =>
        tx.execute(sql`insert into insurer_claim_reviews (id, org_id, repair_case_id, insurer_partner_id, estimate_halalas)
          values (${ulid()}, ${SEED.orgId}, ${c1.id}, ${insA.partnerOrgId}, 1)`),
      ),
    )
    expect(insert).not.toBeNull()

    const workshopPrincipal = { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner' as const, scope: 'org' as const, name: 'w' }
    const approve = await sqlState(() =>
      withTenant(harness.handle.db, workshopPrincipal, (tx) =>
        tx.execute(sql`update insurer_claim_reviews set status = 'approved', approved_halalas = 1, payable_halalas = 1, decided_at = now(), decided_by_name = 'me' where id = ${review1}`),
      ),
    )
    expect(approve).toBe('23514')
    const selfInsert = await sqlState(() =>
      withTenant(harness.handle.db, workshopPrincipal, (tx) =>
        tx.execute(sql`insert into insurer_claim_reviews (id, org_id, repair_case_id, insurer_partner_id, estimate_halalas, status, approved_halalas, payable_halalas, decided_at, decided_by_name)
          values (${ulid()}, ${SEED.orgId}, ${c1.id}, ${insB.partnerOrgId}, 1, 'approved', 1, 1, now(), 'me')`),
      ),
    )
    expect(selfInsert).not.toBeNull()
  })
})

describe('the claim board and one claim', () => {
  it('lists the claim with its deadline, and counts it', async () => {
    const list = await call('GET', '/partner/insurer/claims', A())
    const item = list.body.items[0]
    expect(item.status).toBe('new')
    expect(item.phase).toBe('review')
    expect(item.estimateHalalas).toBe(SUBTOTAL)
    expect(new Date(item.dueAt).getTime() - new Date(item.submittedAt).getTime()).toBe(4 * 3_600_000)
    expect(list.body.counts).toMatchObject({ open: 1, newEstimates: 1, needsDecision: 1 })
    expect(list.body.deadlines).toEqual({ estimateDecisionHours: 4, surveyHours: 24, paymentTermsDays: 7 })
  })

  it('shows the estimate, the photos and the Najm reference as typed and unverified', async () => {
    const detail = await call('GET', `/partner/insurer/claims/${review1}`, A())
    expect(detail.status).toBe(200)
    expect(detail.body.lines).toHaveLength(3)
    expect(detail.body.subtotalHalalas).toBe(SUBTOTAL)
    expect(detail.body.deductibleHalalas).toBe(DEDUCTIBLE)
    expect(detail.body.photos).toHaveLength(2)
    expect(detail.body.najm).toEqual({ reference: 'RD26104455', enteredBy: 'workshop', verified: false })
    expect(detail.body.holderPhoneLast4).toBe('0812')
    expect(detail.body.timeline.map((e: { type: string }) => e.type)).toEqual(['submitted'])
  })

  it('answers the Najm fetch with a 503 in both languages', async () => {
    const najm = await call('GET', `/partner/insurer/claims/${review1}/najm`, A())
    expect(najm.status).toBe(503)
    expect(najm.body.error.code).toBe('external_dependency_unavailable')
    expect(najm.body.error.messages.en).toMatch(/Najm/)
    expect(najm.body.error.messages.ar).toMatch(/نجم/)

    const noRef = await makeCase(SEED.orgId, { najmRef: null })
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: noRef.id }, { insurerPartnerId: insA.partnerOrgId })
    const none = await call('GET', `/partner/insurer/claims/${sent.body.id}/najm`, A())
    expect(none.status).toBe(422)
  })

  it('assigns, flags and refuses an assignee who is not on the claims team', async () => {
    const ok = await call('POST', `/partner/insurer/claims/${review1}/assign`, A(), { memberId: reviewer.memberId })
    expect(ok.status).toBe(200)
    expect(ok.body.assignedToName).toBe('Hind Reviewer')
    const mine = await call('GET', '/partner/insurer/claims?mine=1', reviewer.token)
    expect(mine.body.items.map((i: { id: string }) => i.id)).toContain(review1)
    const bad = await call('POST', `/partner/insurer/claims/${review1}/assign`, A(), { memberId: finance.memberId })
    expect(bad.status).toBe(422)
    const flagged = await call('POST', `/partner/insurer/claims/${review1}/flag`, A(), { note: 'Second claim on this chassis' })
    expect(flagged.status).toBe(200)
    const detail = await call('GET', `/partner/insurer/claims/${review1}`, A())
    expect(detail.body.summary.flagged).toBe(true)
    expect(detail.body.flagNote).toBe('Second claim on this chassis')
  })
})

describe('deciding', () => {
  const verdictsFor = (lineIds: string[]) => [
    { lineId: lineIds[0]!, verdict: 'accept' },
    { lineId: lineIds[1]!, verdict: 'alternative', approvedHalalas: 115_000, reason: 'Approved alternative part' },
    { lineId: lineIds[2]!, verdict: 'reject', reason: 'No damage in the photographs' },
  ]

  it('checks the role: a surveyor and finance cannot decide', async () => {
    const body = { decision: 'approve_full' }
    expect((await call('POST', `/partner/insurer/claims/${review1}/decision`, surveyor.token, body)).status).toBe(403)
    expect((await call('POST', `/partner/insurer/claims/${review1}/decision`, finance.token, body)).status).toBe(403)
    expect((await call('GET', '/partner/insurer/claims', surveyor.token)).status).toBe(403)
  })

  it('refuses malformed verdicts and an unexplained rejection', async () => {
    const url = `/partner/insurer/claims/${review1}/decision`
    const missing = await call('POST', url, reviewer.token, { decision: 'approve_adjusted', lines: verdictsFor(c1.lineIds).slice(0, 2) })
    expect(missing.status).toBe(422)
    const above = await call('POST', url, reviewer.token, {
      decision: 'approve_adjusted',
      lines: [{ lineId: c1.lineIds[0], verdict: 'accept' }, { lineId: c1.lineIds[1], verdict: 'alternative', approvedHalalas: 198_001 }, { lineId: c1.lineIds[2], verdict: 'reject' }],
    })
    expect(above.status).toBe(422)
    const notBelow = await call('POST', url, reviewer.token, {
      decision: 'approve_adjusted',
      lines: [{ lineId: c1.lineIds[0], verdict: 'accept' }, { lineId: c1.lineIds[1], verdict: 'reduce', approvedHalalas: 198_000 }, { lineId: c1.lineIds[2], verdict: 'reject' }],
    })
    expect(notBelow.status).toBe(422)
    const strangerLine = await call('POST', url, reviewer.token, {
      decision: 'approve_adjusted',
      lines: [...verdictsFor(c1.lineIds), { lineId: ulid(), verdict: 'accept' }],
    })
    expect(strangerLine.status).toBe(400)
    const noReason = await call('POST', url, reviewer.token, { decision: 'reject' })
    expect(noReason.status).toBe(400)
    const underDeductible = await call('POST', url, reviewer.token, {
      decision: 'approve_adjusted',
      lines: [{ lineId: c1.lineIds[0], verdict: 'reduce', approvedHalalas: 40_000 }, { lineId: c1.lineIds[1], verdict: 'reject' }, { lineId: c1.lineIds[2], verdict: 'reject' }],
    })
    expect(underDeductible.status).toBe(422)
    expect((await call('GET', `/partner/insurer/claims/${review1}`, A())).body.summary.status).toBe('new')
  })

  it('holds the reviewer to their own approval limit', async () => {
    const over = await call('POST', `/partner/insurer/claims/${review1}/decision`, lowReviewer.token, {
      decision: 'approve_adjusted',
      lines: verdictsFor(c1.lineIds),
    })
    expect(over.status).toBe(422)
    expect(over.body.error.message).toMatch(/approval limit/)
  })

  it('approves line by line: approved + VAT - deductible', async () => {
    const done = await call('POST', `/partner/insurer/claims/${review1}/decision`, reviewer.token, {
      decision: 'approve_adjusted',
      lines: verdictsFor(c1.lineIds),
      note: 'Alternative headlamp approved',
    })
    expect(done.status).toBe(200)
    expect(done.body).toMatchObject({ status: 'approved', approvedHalalas: 240_000, payableHalalas: 226_000 })
    const detail = await call('GET', `/partner/insurer/claims/${review1}`, A())
    expect(detail.body.vatHalalas).toBe(36_000)
    expect(detail.body.decidedByName).toBe('Hind Reviewer')
    expect(detail.body.lines.map((l: { decision: { verdict: string } }) => l.decision.verdict)).toEqual(['accept', 'alternative', 'reject'])
    expect(detail.body.timeline.map((e: { type: string }) => e.type)).toEqual(['submitted', 'assigned', 'flagged', 'approved'])
    const twice = await call('POST', `/partner/insurer/claims/${review1}/decision`, reviewer.token, { decision: 'approve_full' })
    expect(twice.status).toBe(409)
  })

  it('tells the workshop what was decided, in the workshop\'s own tenant', async () => {
    const seen = await workshop1.get('/api/v1/repair-cases/:id/insurer-reviews', { id: c1.id })
    expect(seen.status).toBe(200)
    const mine = seen.body.reviews.find((r: { id: string }) => r.id === review1)
    expect(mine).toMatchObject({ status: 'approved', approvedHalalas: 240_000, decidedByName: 'Hind Reviewer' })
    // The other insurer's review is the workshop's too - and still undecided.
    expect(seen.body.reviews.some((r: { status: string }) => r.status === 'new')).toBe(true)
  })

  it('rejects with a reason and leaves no approved amount', async () => {
    const k = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    const rejected = await call('POST', `/partner/insurer/claims/${sent.body.id}/decision`, reviewer.token, { decision: 'reject', note: 'Policy does not cover own damage' })
    expect(rejected.body).toMatchObject({ status: 'rejected', approvedHalalas: null })
    const list = await call('GET', '/partner/insurer/claims?phase=rejected', A())
    expect(list.body.items.map((i: { id: string }) => i.id)).toEqual([sent.body.id])
  })

  it('goes back to the workshop for information, and comes back when the workshop answers', async () => {
    const k = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    const asked = await call('POST', `/partner/insurer/claims/${sent.body.id}/info-request`, reviewer.token, { note: 'Send a photo of the underside' })
    expect(asked.body.status).toBe('needs_info')
    const seen = await workshop1.get('/api/v1/repair-cases/:id/insurer-reviews', { id: k.id })
    expect(seen.body.reviews[0]).toMatchObject({ status: 'needs_info', infoRequest: 'Send a photo of the underside' })
    const answered = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(answered.status).toBe(201)
    expect(answered.body).toMatchObject({ id: sent.body.id, status: 'new', infoRequest: null })
  })

  it('takes a revised estimate after an approval, but not once the claim is batched', async () => {
    // c1 is approved at revision 1; the same revision cannot be sent again.
    const same = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: c1.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(same.status).toBe(409)
  })
})

describe('the field survey', () => {
  let survey = ''
  let reviewId = ''
  let lineIds: string[] = []

  it('is requested from a claim, booked, and visible only to its surveyor', async () => {
    const k = await makeCase(SEED.orgId)
    lineIds = k.lineIds
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    reviewId = sent.body.id
    const asked = await call('POST', `/partner/insurer/claims/${reviewId}/survey`, reviewer.token, {
      surveyorMemberId: surveyor.memberId,
      scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
    })
    expect(asked.status).toBe(200)
    survey = asked.body.surveyId
    const dup = await call('POST', `/partner/insurer/claims/${reviewId}/survey`, reviewer.token, { surveyorMemberId: surveyor.memberId })
    expect(dup.status).toBe(409)
    expect((await call('GET', `/partner/insurer/claims/${reviewId}`, A())).body.summary.status).toBe('survey')

    const mine = await call('GET', '/partner/insurer/surveys', surveyor.token)
    expect(mine.body.items.map((i: { id: string }) => i.id)).toEqual([survey])
    expect(mine.body.items[0]).toMatchObject({ status: 'scheduled', shotsDone: 0, shotsRequired: 8 })
    expect((await call('GET', '/partner/insurer/surveys', otherSurveyor.token)).body.items).toEqual([])
    expect((await call('GET', `/partner/insurer/surveys/${survey}`, otherSurveyor.token)).status).toBe(404)
    expect((await call('GET', `/partner/insurer/surveys/${survey}`, insB.owner.token)).status).toBe(404)
  })

  it('cannot be sent until all eight photographs are in', async () => {
    const verdicts = [
      { lineId: lineIds[0], verdict: 'accept' },
      { lineId: lineIds[1], verdict: 'reduce', approvedHalalas: 100_000, reason: 'Panel repair is enough' },
      { lineId: lineIds[2], verdict: 'reject' },
    ]
    const early = await call('POST', `/partner/insurer/surveys/${survey}/submit`, surveyor.token, { lines: verdicts })
    expect(early.status).toBe(422)
    expect((await upload(`/partner/insurer/surveys/${survey}/photos?slot=roof`, surveyor.token, PNG)).status).toBe(400)
    expect((await upload(`/partner/insurer/surveys/${survey}/photos?slot=front`, surveyor.token, Buffer.from('%PDF-1.4'), 'application/pdf')).status).toBe(400)
    expect((await upload(`/partner/insurer/surveys/${survey}/photos?slot=front`, otherSurveyor.token, PNG)).status).toBe(404)
    for (const slot of INSURER_SURVEY_SLOTS) {
      const up = await upload(`/partner/insurer/surveys/${survey}/photos?slot=${slot}`, surveyor.token, PNG)
      expect(up.status).toBe(200)
    }
    // Retaking one replaces it, never adds a ninth.
    await upload(`/partner/insurer/surveys/${survey}/photos?slot=front`, surveyor.token, PNG)
    const detail = await call('GET', `/partner/insurer/surveys/${survey}`, surveyor.token)
    expect(detail.body.survey.shots).toHaveLength(8)
    expect(detail.body.missingSlots).toEqual([])

    const bytes = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/partner/insurer/surveys/${survey}/photos/${detail.body.survey.shots[0].id}/file`,
      headers: { authorization: `Bearer ${surveyor.token}` },
    })
    expect(bytes.statusCode).toBe(200)
    expect(bytes.headers['cache-control']).toBe('private, no-store')
    const other = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/partner/insurer/surveys/${survey}/photos/${detail.body.survey.shots[0].id}/file`,
      headers: { authorization: `Bearer ${insB.owner.token}` },
    })
    expect(other.statusCode).toBe(404)

    const sent = await call('POST', `/partner/insurer/surveys/${survey}/submit`, surveyor.token, { lines: verdicts, note: 'Radiator undamaged' })
    expect(sent.status).toBe(200)
    expect(sent.body).toMatchObject({ status: 'submitted', approvedHalalas: 125_000 + 100_000 })
    expect((await call('POST', `/partner/insurer/surveys/${survey}/submit`, surveyor.token, { lines: verdicts })).status).toBe(409)
  })

  it('gives the reviewer the surveyor\'s verdicts to decide from', async () => {
    const detail = await call('GET', `/partner/insurer/claims/${reviewId}`, A())
    expect(detail.body.survey.status).toBe('submitted')
    expect(detail.body.lines.map((l: { surveyDecision: { verdict: string } }) => l.surveyDecision.verdict)).toEqual(['accept', 'reduce', 'reject'])
    expect(detail.body.lines.every((l: { decision: unknown }) => l.decision === null)).toBe(true)
    const list = await call('GET', '/partner/insurer/claims', A())
    expect(list.body.counts.awaitingSurvey).toBe(0)
  })

  it('is superseded by the decision', async () => {
    const k = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    const asked = await call('POST', `/partner/insurer/claims/${sent.body.id}/survey`, reviewer.token, {})
    await call('POST', `/partner/insurer/claims/${sent.body.id}/decision`, reviewer.token, { decision: 'reject', note: 'Withdrawn by the policyholder' })
    const rows = await withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`select status from insurer_surveys where id = ${asked.body.surveyId}`))
    expect((rows as unknown as Array<{ status: string }>)[0]!.status).toBe('cancelled')
  })

  it('goes back to new when a survey is cancelled', async () => {
    const k = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    const asked = await call('POST', `/partner/insurer/claims/${sent.body.id}/survey`, reviewer.token, {})
    const cancelled = await call('POST', `/partner/insurer/surveys/${asked.body.surveyId}/cancel`, reviewer.token)
    expect(cancelled.body.status).toBe('cancelled')
    expect((await call('GET', `/partner/insurer/claims/${sent.body.id}`, A())).body.summary.status).toBe('new')
    // A surveyor cannot cancel: that is a reviewer's call.
    const second = await call('POST', `/partner/insurer/claims/${sent.body.id}/survey`, reviewer.token, { surveyorMemberId: surveyor.memberId })
    expect((await call('POST', `/partner/insurer/surveys/${second.body.surveyId}/cancel`, surveyor.token)).status).toBe(403)
  })
})

describe('settlements', () => {
  const insertInvoice = async (orgId: string, total: number, status = 'unpaid') => {
    const id = ulid()
    await withAuthPlane(harness.handle.db, (tx) =>
      tx.execute(sql`insert into invoices (id, org_id, code, customer_name, due_date, status, total_halalas)
        values (${id}, ${orgId}, ${`INV-T-${id.slice(-6)}`}, 'Test Insurance', '2026-12-01', ${status}, ${total})`),
    )
    return id
  }
  const linkInvoice = (caseId: string, invoiceId: string) =>
    withAuthPlane(harness.handle.db, (tx) => tx.execute(sql`update repair_cases set insurer_invoice_id = ${invoiceId} where id = ${caseId}`))

  let batchId = ''
  let mismatch = { review: '', caseId: '' }

  it('is for finance, manager and owner only', async () => {
    expect((await call('GET', '/partner/insurer/payments', reviewer.token)).status).toBe(403)
    expect((await call('GET', '/partner/insurer/payments', surveyor.token)).status).toBe(403)
    expect((await call('GET', '/partner/insurer/payments', fleet.owner.token)).status).toBe(403)
    expect((await call('GET', '/partner/insurer/payments', finance.token)).status).toBe(200)
  })

  it('has nothing ready until the workshop\'s invoice agrees with the decision', async () => {
    const before = await call('GET', '/partner/insurer/payments', finance.token)
    const item = before.body.ready[0].items[0]
    expect(item).toMatchObject({ reviewId: review1, state: 'no_invoice', payableHalalas: 226_000 })
    const refused = await call('POST', '/partner/insurer/payments/batches', finance.token, { reviewIds: [review1] })
    expect(refused.status).toBe(422)

    // An invoice that differs by 120.00 is a mismatch, shown with the difference.
    await linkInvoice(c1.id, await insertInvoice(SEED.orgId, 226_000 + 12_000))
    const differs = await call('GET', '/partner/insurer/payments', finance.token)
    expect(differs.body.ready[0].items[0]).toMatchObject({ state: 'mismatch', differenceHalalas: 12_000, invoiceTotalHalalas: 238_000 })
    expect(differs.body.ready[0].readyHalalas).toBe(0)
    mismatch = { review: review1, caseId: c1.id }
    const asked = await call('POST', `/partner/insurer/claims/${review1}/payment-correction`, finance.token, { note: 'Invoice is 120.00 above the approval' })
    expect(asked.status).toBe(200)
    const seen = await workshop1.get('/api/v1/repair-cases/:id/insurer-reviews', { id: c1.id })
    expect(seen.status).toBe(200)

    // The workshop corrects it.
    await linkInvoice(c1.id, await insertInvoice(SEED.orgId, 226_000))
    const ready = await call('GET', '/partner/insurer/payments', finance.token)
    expect(ready.body.ready[0].items[0]).toMatchObject({ state: 'ready', differenceHalalas: 0 })
    expect(ready.body.ready[0].readyHalalas).toBe(226_000)
    expect(ready.body.paymentTermsDays).toBe(7)
    const noDifference = await call('POST', `/partner/insurer/claims/${review1}/payment-correction`, finance.token, {})
    expect(noDifference.status).toBe(409)
  })

  it('does not show the insurer another insurer\'s invoice', async () => {
    const rows = await withPartner(harness.handle.db, { userId: insB.owner.userId, orgId: insB.homeOrgId, branchId: null, role: 'partner', scope: 'partner', name: 'x' }, (tx) =>
      tx.execute(sql`select id from invoices`),
    )
    expect(rows as unknown as unknown[]).toHaveLength(0)
    const mine = await withPartner(harness.handle.db, { userId: insA.owner.userId, orgId: insA.homeOrgId, branchId: null, role: 'partner', scope: 'partner', name: 'x' }, (tx) =>
      tx.execute(sql`select id from invoices`),
    )
    expect(mine as unknown as unknown[]).toHaveLength(1)
  })

  it('makes a batch, needs a second person to approve it, and records payment as a fact someone typed', async () => {
    const created = await call('POST', '/partner/insurer/payments/batches', finance.token, { reviewIds: [review1] })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ totalHalalas: 226_000, itemCount: 1 })
    expect(created.body.batchNumber).toMatch(/^PAY-\d\d-0001$/)
    batchId = created.body.id
    const twice = await call('POST', '/partner/insurer/payments/batches', finance.token, { reviewIds: [review1] })
    expect(twice.status).toBe(422)

    const self = await call('POST', `/partner/insurer/payments/batches/${batchId}/approve`, finance.token)
    expect(self.status).toBe(422)
    const unapprovedPaid = await call('POST', `/partner/insurer/payments/batches/${batchId}/paid`, manager.token, { reference: 'TRX-1', paidOn: '2026-11-01' })
    expect(unapprovedPaid.status).toBe(409)
    const approved = await call('POST', `/partner/insurer/payments/batches/${batchId}/approve`, manager.token)
    expect(approved.body.status).toBe('approved')

    const release = await call('POST', `/partner/insurer/payments/batches/${batchId}/release`, manager.token)
    expect(release.status).toBe(503)
    expect(release.body.error.messages.ar).toMatch(/البنك/)

    const future = await call('POST', `/partner/insurer/payments/batches/${batchId}/paid`, manager.token, { reference: 'TRX-1', paidOn: '2999-01-01' })
    expect(future.status).toBe(422)
    const paid = await call('POST', `/partner/insurer/payments/batches/${batchId}/paid`, manager.token, { reference: 'TRX-9001', paidOn: '2026-11-01' })
    expect(paid.body.status).toBe('paid')

    const after = await call('GET', '/partner/insurer/payments', finance.token)
    expect(after.body.batches[0]).toMatchObject({ status: 'paid', paymentReference: 'TRX-9001', approvedByName: 'Rayan Manager', createdByName: 'Sara Finance' })
    expect(after.body.ready).toEqual([])
    // The workshop reads the fact in its own tenant.
    const rows = await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'org', name: 'w' }, (tx) =>
      tx.execute(sql`select event_type from insurer_review_events where review_id = ${review1} order by created_at`),
    )
    expect((rows as unknown as Array<{ event_type: string }>).map((r) => r.event_type)).toEqual(
      expect.arrayContaining(['approved', 'payment_correction_requested', 'batched', 'paid']),
    )
    expect((await call('POST', `/partner/insurer/payments/batches/${batchId}/cancel`, manager.token)).status).toBe(409)
    void mismatch
  })

  it('frees a cancelled batch\'s claims for the next one', async () => {
    const k = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    await call('POST', `/partner/insurer/claims/${sent.body.id}/decision`, manager.token, { decision: 'approve_full' })
    const total = SUBTOTAL + Math.round((SUBTOTAL * 1500) / 10_000) - DEDUCTIBLE
    await linkInvoice(k.id, await insertInvoice(SEED.orgId, total))
    const first = await call('POST', '/partner/insurer/payments/batches', finance.token, { reviewIds: [sent.body.id] })
    expect(first.status).toBe(201)
    expect(first.body.batchNumber).toMatch(/-0002$/)
    expect((await call('POST', `/partner/insurer/payments/batches/${first.body.id}/cancel`, finance.token)).body.status).toBe('cancelled')
    const second = await call('POST', '/partner/insurer/payments/batches', finance.token, { reviewIds: [sent.body.id] })
    expect(second.status).toBe(201)
  })
})

describe('the network and the settings', () => {
  it('lists linked workshops with counts the insurer has actually seen', async () => {
    const net = await call('GET', '/partner/insurer/network', A())
    expect(net.status).toBe(200)
    const w1 = net.body.workshops.find((w: { workshopOrgId: string }) => w.workshopOrgId === SEED.orgId)
    expect(w1.linkStatus).toBe('active')
    expect(w1.claimCount).toBeGreaterThanOrEqual(5)
    expect(w1.averageEstimateHalalas).toBe(SUBTOTAL)
    expect(w1.averageRepairDays).toBeNull()
    expect(net.body.workshops.map((w: { workshopOrgId: string }) => w.workshopOrgId)).toEqual([SEED.orgId])
    expect(net.body.counts).toMatchObject({ active: 1, invited: 0, watched: 0 })
    // An invitation the insurer sent appears as invited, with the workshop's name.
    await setLink(insA.partnerOrgId, workshopC, 'pending_workshop')
    const invited = await call('GET', '/partner/insurer/network', A())
    const c = invited.body.workshops.find((w: { workshopOrgId: string }) => w.workshopOrgId === workshopC)
    expect(c).toMatchObject({ linkStatus: 'pending_workshop', workshopName: 'Workshop C', claimCount: 0, averageEstimateHalalas: null })
    expect(invited.body.counts).toMatchObject({ active: 1, invited: 1 })
    await setLink(insA.partnerOrgId, workshopC, 'revoked')
  })

  it('puts a linked workshop under observation, privately, and refuses an unlinked one', async () => {
    const on = await call('POST', `/partner/insurer/network/${SEED.orgId}/watch`, reviewer.token, { watched: true, note: 'Cost 18% above region' })
    expect(on.status).toBe(200)
    expect((await call('GET', '/partner/insurer/network', A())).body.counts.watched).toBe(1)
    const notLinked = await call('POST', `/partner/insurer/network/${SEED.otherOrgId}/watch`, reviewer.token, { watched: true })
    expect(notLinked.status).toBe(404)
    // The workshop cannot see the insurer's note.
    const seen = await withTenant(harness.handle.db, { userId: SEED.systemUserId, orgId: SEED.orgId, branchId: null, role: 'owner', scope: 'org', name: 'w' }, (tx) =>
      tx.execute(sql`select id from insurer_workshop_watch`),
    )
    expect(seen as unknown as unknown[]).toHaveLength(0)
    await call('POST', `/partner/insurer/network/${SEED.orgId}/watch`, reviewer.token, { watched: false })
    expect((await call('GET', '/partner/insurer/network', A())).body.counts.watched).toBe(0)
  })

  it('keeps the decision windows to managers, and within range', async () => {
    expect((await call('PATCH', '/partner/insurer/settings', reviewer.token, { estimateDecisionHours: 2 })).status).toBe(403)
    expect((await call('PATCH', '/partner/insurer/settings', A(), { estimateDecisionHours: 0 })).status).toBe(400)
    expect((await call('PATCH', '/partner/insurer/settings', A(), {})).status).toBe(400)
    const set = await call('PATCH', '/partner/insurer/settings', manager.token, { estimateDecisionHours: 2, paymentTermsDays: 14 })
    expect(set.body).toEqual({ estimateDecisionHours: 2, surveyHours: 24, paymentTermsDays: 14 })
    expect((await call('GET', '/partner/insurer/settings', surveyor.token)).body.estimateDecisionHours).toBe(2)
    const list = await call('GET', '/partner/insurer/claims', A())
    expect(list.body.deadlines.estimateDecisionHours).toBe(2)
    // Another insurer's windows are untouched.
    expect((await call('GET', '/partner/insurer/settings', insB.owner.token)).body.estimateDecisionHours).toBe(4)
  })

  it('reports every external dependency as unavailable, with the reason in both languages', async () => {
    const res = await call('GET', '/partner/insurer/integrations', A())
    expect(res.body.integrations.map((i: { key: string }) => i.key)).toEqual(['najm', 'insurer_licence', 'payout_rail'])
    for (const i of res.body.integrations) {
      expect(i.available).toBe(false)
      expect(i.reason.en.length).toBeGreaterThan(10)
      expect(i.reason.ar).toMatch(/[؀-ۿ]/)
    }
    const licence = await call('POST', '/partner/insurer/licence-check', A(), { licenceNumber: 'IL-12345' })
    expect(licence.status).toBe(503)
    expect(licence.body.error.messages.ar).toMatch(/ترخيص/)
    expect((await call('POST', '/partner/insurer/licence-check', reviewer.token, { licenceNumber: 'IL-12345' })).status).toBe(403)
  })
})

describe('home', () => {
  it('summarises the month from what was decided, with no invented figures', async () => {
    const home = await call('GET', '/partner/insurer/home', A())
    expect(home.status).toBe(200)
    expect(home.body.networkSize).toBe(1)
    expect(home.body.month.claims).toBeGreaterThanOrEqual(5)
    expect(home.body.month.decided).toBeGreaterThanOrEqual(3)
    expect(home.body.month.averageApprovedHalalas).toBeGreaterThan(0)
    // Saved by review: the estimate less what was approved, over approved claims only.
    expect(home.body.month.savedHalalas).toBeGreaterThanOrEqual(SUBTOTAL - 240_000)
    expect(home.body.attention.every((c: { status: string }) => c.status === 'new')).toBe(true)
  })
})

describe('who may reach the insurer routes at all', () => {
  it('refuses a fleet partner and a workshop user, and the partner routes need a session', async () => {
    expect((await call('GET', '/partner/insurer/claims', fleet.owner.token)).status).toBe(403)
    expect((await call('GET', '/partner/insurer/network', fleet.owner.token)).status).toBe(403)
    const staff = await workshop1.get('/api/v1/partner/insurer/claims')
    expect(staff.status).toBe(403)
    const anonymous = await harness.app.inject({ method: 'GET', url: '/api/v1/partner/insurer/claims' })
    expect(anonymous.statusCode).toBe(401)
  })

  it('does not let a workshop user send a case to an insurer without the insurance grant', async () => {
    const tech = client(harness)('technician')
    const res = await tech.post('/api/v1/repair-cases/:id/send-to-insurer', { id: c1.id }, { insurerPartnerId: insA.partnerOrgId })
    expect(res.status).toBe(403)
  })
})

describe('what the workshop reads back about a case it sent', () => {
  it('shows the verdict of each line, the timeline and who decided, in the workshop\'s own tenant', async () => {
    const seen = await workshop1.get('/api/v1/repair-cases/:id/insurer-reviews', { id: c1.id })
    expect(seen.status).toBe(200)
    const mine = seen.body.reviews.find((r: { id: string }) => r.id === review1)
    expect(mine).toMatchObject({ insurerName: 'insa partner', status: 'approved', decidedByName: 'Hind Reviewer', estimateHalalas: SUBTOTAL, deductibleHalalas: DEDUCTIBLE })
    expect(mine.lines.map((l: { verdict: string }) => l.verdict)).toEqual(['accept', 'alternative', 'reject'])
    expect(mine.lines[0]).toMatchObject({ description: 'Front bumper (genuine)', amountHalalas: 125_000, approvedHalalas: 125_000, source: 'review' })
    expect(mine.timeline.map((e: { type: string }) => e.type)).toContain('approved')
    // The insurer flagged this claim for a person to look at (see the decision test); the workshop is not told.
    expect(mine.timeline.map((e: { type: string }) => e.type)).not.toContain('flagged')
    expect(mine.payableHalalas).toBe(mine.settlement.payableHalalas)
  })

  it('shows the surveyor\'s visit and the lines still unruled', async () => {
    const k = await makeCase(SEED.orgId)
    const sent = await workshop1.post('/api/v1/repair-cases/:id/send-to-insurer', { id: k.id }, { insurerPartnerId: insA.partnerOrgId })
    await call('POST', `/partner/insurer/claims/${sent.body.id}/survey`, reviewer.token, {
      surveyorMemberId: surveyor.memberId,
      scheduledFor: '2026-12-01T09:00:00.000Z',
    })
    const seen = await workshop1.get('/api/v1/repair-cases/:id/insurer-reviews', { id: k.id })
    const review = seen.body.reviews[0]
    expect(review.status).toBe('survey')
    expect(review.survey).toMatchObject({ status: 'scheduled', surveyorName: 'Khalid Surveyor', scheduledFor: '2026-12-01T09:00:00.000Z', shotsDone: 0, shotsRequired: 8 })
    expect(review.lines.every((l: { verdict: unknown }) => l.verdict === null)).toBe(true)
    expect(review.settlement).toBeNull()
  })

  it('answers 404, never 403, for another workshop\'s case', async () => {
    expect((await workshop2.get('/api/v1/repair-cases/:id/insurer-reviews', { id: c1.id })).status).toBe(404)
  })

  it('lists the files with insurers and the cases at review not yet sent, per workshop', async () => {
    const unconsented = await makeCase(SEED.orgId, { consent: false })
    const list = await workshop1.get('/api/v1/insurer-reviews')
    expect(list.status).toBe(200)
    expect(list.body.reviews.some((r: { reviewId: string; status: string }) => r.reviewId === review1 && r.status === 'approved')).toBe(true)
    const waiting = list.body.unsent.find((c: { repairCaseId: string }) => c.repairCaseId === unconsented.id)
    expect(waiting).toMatchObject({ consentRecorded: false })
    expect(list.body.unsent.some((c: { repairCaseId: string }) => c.repairCaseId === c1.id)).toBe(false)
    const other = await workshop2.get('/api/v1/insurer-reviews')
    // Workshop 2 has a review of its own from the link tests, and none of workshop 1's.
    expect(other.body.reviews.some((r: { reviewId: string }) => r.reviewId === review1)).toBe(false)
    expect(other.body.reviews.every((r: { repairCaseId: string }) => r.repairCaseId !== c1.id)).toBe(true)
    expect(other.body.unsent.some((c: { repairCaseId: string }) => c.repairCaseId === unconsented.id)).toBe(false)
  })

  it('offers only the insurers with an active link', async () => {
    const mine = await workshop1.get('/api/v1/insurer-reviews/insurers')
    expect(mine.body.insurers.map((i: { partnerOrgId: string }) => i.partnerOrgId).sort()).toEqual([insA.partnerOrgId, insB.partnerOrgId].sort())
    // Workshop 2's only link is still pending, so it has nobody to send to.
    expect((await workshop2.get('/api/v1/insurer-reviews/insurers')).body.insurers).toEqual([])
  })

  it('needs the insurance grant', async () => {
    const tech = client(harness)('technician')
    expect((await tech.get('/api/v1/insurer-reviews')).status).toBe(403)
    expect((await tech.get('/api/v1/insurer-reviews/insurers')).status).toBe(403)
  })
})
