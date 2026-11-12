/** The Control Room's tenants group in the demo store — CRTenants, CRTenant,
 *  CRBilling, CRPartners — and what the live client does with it.
 *
 *  Every action the four screens offer raises a toast with «تراجع», so each is
 *  checked to come back exactly: the read after Undo equals the read before.
 *  The figures the screens show side by side (overdue total, refunds, MRR by
 *  plan) are checked to agree with the foundation's own summary.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoControlRoomApi, createLiveControlRoomApi } from '../../src/data/repository/apis-control-room'
import { tenantFlag } from '../../src/data/repository/apis-control-room-tenants'
import { seedControlRoom } from '../../src/data/repository/fixtures-control-room'
import { CONTROL_ROOM_ROUTED, crActiveKey, crHref } from '../../src/screens/control-room/nav'
import { SCREEN_MODULE } from '../../src/data/generated/rbac'

const NOW = new Date('2026-11-12T10:00:00+03:00')
const demo = () => createDemoControlRoomApi(() => seedControlRoom(NOW))
const actor = { name: 'Faisal' }

/* The demo store seeds its times relative to the moment it is created and
 * reads them against the clock, so the clock is the seed's: Al-Rukn's last
 * sign-in is exactly the seven-day at-risk window before NOW. Only `Date` is
 * faked, so promises and fetch run as they do. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Control Room tenants group · routing', () => {
  it('routes the four screens, behind the platform module', () => {
    for (const key of ['tenants', 'tenant', 'billing', 'partners'] as const) expect(CONTROL_ROOM_ROUTED.has(key)).toBe(true)
    for (const name of ['Control-Room-Tenants', 'Control-Room-Tenant', 'Control-Room-Billing', 'Control-Room-Partners']) {
      expect(SCREEN_MODULE[name], name).toBe('superadmin')
    }
  })

  it('links a tenant by id and lights the directory for it', () => {
    expect(crHref('tenant', 't-alwisam')).toBe('/control-room/tenants/t-alwisam')
    expect(crHref('tenant')).toBeNull()
    expect(crActiveKey('/control-room/tenants/t-alwisam')).toBe('tenants')
  })
})

describe('Control Room tenants group · directory', () => {
  it('counts what it lists, and at-risk is the home page churn list', async () => {
    const api = demo()
    const dir = await api.tenantDirectory()
    const seed = seedControlRoom(NOW)
    expect(dir.counts.all).toBe(dir.rows.length)
    expect(dir.counts.trial).toBe(dir.rows.filter((r) => r.health?.stage === 'trial').length)
    expect(dir.counts.enterprise).toBe(dir.rows.filter((r) => r.tenant.plan === 'enterprise').length)
    expect(dir.rows.filter((r) => r.atRisk).map((r) => r.tenant.id).sort()).toEqual([...seed.churn.tenantIds].sort())
    expect(dir.atRiskUnassigned.sort()).toEqual([...seed.churn.tenantIds].sort())
    expect(dir.plans.reduce((n, p) => n + p.tenants, 0)).toBe(dir.rows.length)
  })

  it('puts the most urgent chip on each line', async () => {
    const dir = await demo().tenantDirectory()
    const flag = (id: string) => dir.rows.find((r) => r.tenant.id === id)?.flag
    expect(flag('t-alkhaleej')).toBe('pending')
    expect(flag('t-alsahm')).toBe('at_risk')
    expect(flag('t-alnajm')).toBe('overdue')
    expect(flag('t-alrayyan')).toBe('trial')
    expect(flag('t-alfahd')).toBe('affected')
    expect(flag('t-aldiqqa')).toBe('enterprise')
    expect(flag('t-alitqan')).toBe('excellent')
  })

  it('searches by name in either language and by CR number', async () => {
    const api = demo()
    expect((await api.tenantDirectory({ q: 'wisam' })).rows.map((r) => r.tenant.id)).toEqual(['t-alwisam'])
    expect((await api.tenantDirectory({ q: 'الوسام' })).rows.map((r) => r.tenant.id)).toEqual(['t-alwisam'])
    expect((await api.tenantDirectory({ q: '1010998877' })).rows.map((r) => r.tenant.id)).toEqual(['t-alwisam'])
    expect((await api.tenantDirectory({ q: 'no such workshop' })).rows).toEqual([])
  })

  it('distributes every at-risk tenant, decides the home churn line, and Undo puts both back', async () => {
    const api = demo()
    const before = await api.tenantDirectory()
    const homeBefore = await api.home()
    const { undo } = await api.assignTenantSuccess(before.atRiskUnassigned)

    const after = await api.tenantDirectory()
    expect(after.atRiskUnassigned).toEqual([])
    expect(after.rows.filter((r) => r.atRisk).every((r) => r.health?.successOwnerId === 'st-omar')).toBe(true)
    expect((await api.home()).outcomes['churn:at-risk']).toBeDefined()
    await expect(api.assignTenantSuccess(before.atRiskUnassigned)).rejects.toMatchObject({ code: 'conflict' })

    await undo()
    expect(await api.tenantDirectory()).toEqual(before)
    expect((await api.home()).outcomes).toEqual(homeBefore.outcomes)
  })

  it('assigns one tenant without deciding the churn line while others are left', async () => {
    const api = demo()
    const before = await api.tenantDirectory()
    const { undo } = await api.assignTenantSuccess(['t-alsahm'])
    expect((await api.home()).outcomes['churn:at-risk']).toBeUndefined()
    expect((await api.tenantDirectory()).atRiskUnassigned).not.toContain('t-alsahm')
    await undo()
    expect(await api.tenantDirectory()).toEqual(before)
  })

  it('logs a call to a trial and undoes it', async () => {
    const api = demo()
    const before = await api.tenantDirectory()
    const { undo } = await api.logTenantCall('t-alrayyan')
    const row = (await api.tenantDirectory()).rows.find((r) => r.tenant.id === 't-alrayyan')
    expect(row?.health?.lastCallAt).not.toBeNull()
    await undo()
    expect(await api.tenantDirectory()).toEqual(before)
  })

  it('refuses an unknown tenant as not found', async () => {
    await expect(demo().assignTenantSuccess(['nope'])).rejects.toMatchObject({ code: 'not_found' })
    await expect(demo().tenantDetail('nope')).rejects.toMatchObject({ code: 'not_found' })
  })

  it('flags without a health record from what the row alone says', () => {
    const now = NOW.getTime()
    const base = { id: 'x', name: 'X', nameAr: null, city: null, cityAr: null, status: 'active' as const, branches: 1, users: { total: 1, active: 1 }, mrrHalalas: null, lastActiveAt: null }
    expect(tenantFlag({ ...base, plan: 'enterprise', createdAt: '2025-01-01T00:00:00Z' }, null, false, false, now)).toBe('enterprise')
    expect(tenantFlag({ ...base, plan: 'growth', createdAt: new Date(now - 86_400_000).toISOString() }, null, false, false, now)).toBe('new')
    expect(tenantFlag({ ...base, plan: 'growth', createdAt: '2025-01-01T00:00:00Z' }, null, false, true, now)).toBe('affected')
    expect(tenantFlag({ ...base, plan: 'growth', createdAt: '2025-01-01T00:00:00Z' }, null, false, false, now)).toBeNull()
  })
})

describe('Control Room tenants group · one tenant', () => {
  it('reads Al-Wisam with what waits on it', async () => {
    const t = await demo().tenantDetail('t-alwisam')
    expect(t.crNumber).toBe('1010998877')
    expect(t.owner?.role).toBe('owner')
    expect(t.items.map((i) => i.id)).toEqual(['branch:br-alwisam-narjis', 'request:req-26-0411', 'ticket:tck-26-1841'])
    expect(t.incident?.code).toBe('INC-26-031')
    expect(t.invoices?.every((i) => Number.isInteger(i.totalHalalas))).toBe(true)
    expect(t.controls).toEqual({ supportAccess: true, betaFeatures: true, suspended: false })
    expect(t.history.map((e) => Date.parse(e.at))).toEqual([...t.history.map((e) => Date.parse(e.at))].sort((a, b) => b - a))
  })

  it('approves an extra branch: one more branch, the add-on on the MRR, and Undo exactly', async () => {
    const api = demo()
    const before = await api.tenantDetail('t-alwisam')
    const { undo } = await api.decideTenantItem('t-alwisam', 'branch:br-alwisam-narjis')
    const after = await api.tenantDetail('t-alwisam')
    expect(after.tenant.branches).toBe((before.tenant.branches ?? 0) + 1)
    expect(after.tenant.mrrHalalas).toBe((before.tenant.mrrHalalas ?? 0) + 49_000)
    await expect(api.decideTenantItem('t-alwisam', 'branch:br-alwisam-narjis')).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.tenantDetail('t-alwisam')).toEqual(before)
  })

  it('approves a customization as the home queue would, and Undo restores both', async () => {
    const api = demo()
    const before = await api.tenantDetail('t-alwisam')
    const homeBefore = await api.home()
    const { undo } = await api.decideTenantItem('t-alwisam', 'request:req-26-0411')
    expect((await api.home()).outcomes['request:req-26-0411']).toBeDefined()
    await undo()
    expect(await api.tenantDetail('t-alwisam')).toEqual(before)
    expect((await api.home()).counts).toEqual(homeBefore.counts)
  })

  it('sends a ready reply once, and Undo reopens the ticket', async () => {
    const api = demo()
    const before = await api.tenantDetail('t-alwisam')
    const { undo } = await api.decideTenantItem('t-alwisam', 'ticket:tck-26-1841')
    const item = (await api.tenantDetail('t-alwisam')).items.find((i) => i.id === 'ticket:tck-26-1841')
    expect(item?.kind === 'ticket' && item.replied).toBe(true)
    await expect(api.decideTenantItem('t-alwisam', 'ticket:tck-26-1841')).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.tenantDetail('t-alwisam')).toEqual(before)
  })

  it('pauses only with a reason, records it, and Undo resumes', async () => {
    const api = demo()
    const before = await api.tenantDetail('t-alnajm')
    await expect(api.setTenantStatus('t-alnajm', { status: 'suspended', reason: '  ' }, actor)).rejects.toMatchObject({
      code: 'validation_failed',
    })
    const { undo } = await api.setTenantStatus('t-alnajm', { status: 'suspended', reason: 'Three failed payments' }, actor)
    const after = await api.tenantDetail('t-alnajm')
    expect(after.controls.suspended).toBe(true)
    expect(after.statusReason).toBe('Three failed payments')
    expect(after.history[0]).toMatchObject({ kind: 'status_change', toValue: 'suspended', actorName: 'Faisal' })
    await expect(api.setTenantStatus('t-alnajm', { status: 'suspended', reason: 'again' }, actor)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.tenantDetail('t-alnajm')).toEqual(before)
  })

  it('switches a control on a tenant with no profile yet, and Undo leaves no profile behind', async () => {
    const api = demo()
    const before = await api.tenantDetail('t-alsaqr')
    const { undo } = await api.setTenantControl('t-alsaqr', 'beta_features', true)
    expect((await api.tenantDetail('t-alsaqr')).controls.betaFeatures).toBe(true)
    await undo()
    expect(await api.tenantDetail('t-alsaqr')).toEqual(before)
  })

  it('asks the owner for support access only where the tenant allows it', async () => {
    const api = demo()
    const before = await api.tenantDetail('t-alwisam')
    const asked = await api.requestSupportAccess('t-alwisam', actor)
    expect(asked.owner.nameAr).toBe('خالد العمري')
    expect(asked.minutes).toBe(30)
    expect((await api.tenantDetail('t-alwisam')).history[0].kind).toBe('support_access_requested')
    await asked.undo()
    expect(await api.tenantDetail('t-alwisam')).toEqual(before)
    await expect(api.requestSupportAccess('t-alnajm', actor)).rejects.toMatchObject({ code: 'conflict' })
  })
})

describe('Control Room tenants group · billing', () => {
  it('agrees with the foundation summary and the home MRR', async () => {
    const api = demo()
    const billing = await api.billing()
    const seed = seedControlRoom(NOW)
    expect(billing.summary.overdueSubscriptions).toBe(seed.billing.overdueSubscriptions)
    expect(billing.summary.overdueHalalas).toBe(seed.billing.overdueHalalas)
    expect(billing.summary.pendingRefunds).toBe(seed.billing.pendingRefunds)
    expect(billing.summary.pendingRefundsHalalas).toBe(seed.billing.pendingRefundsHalalas)
    expect(billing.revenueByPlan.reduce((n, r) => n + r.mrrHalalas, 0)).toBe((await api.home()).today.mrrHalalas)
    for (const a of billing.approvals) if (a.amountHalalas !== null) expect(Number.isInteger(a.amountHalalas)).toBe(true)
    expect(billing.endingTrials.map((t) => t.tenantId).sort()).toEqual(['t-almajd', 't-alrayyan'])
  })

  it('sends a payment link to an overdue invoice once, and Undo clears it', async () => {
    const api = demo()
    const before = await api.billing()
    const { undo } = await api.billingAction('invoice:pinv-26-0405')
    expect((await api.billing()).invoices.find((i) => i.id === 'pinv-26-0405')?.paymentLinkSentAt).not.toBeNull()
    await expect(api.billingAction('invoice:pinv-26-0405')).rejects.toMatchObject({ code: 'conflict' })
    await expect(api.billingAction('invoice:pinv-26-0410')).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.billing()).toEqual(before)
  })

  it('gives the failing tenant to billing and reminds the rest', async () => {
    const api = demo()
    const before = await api.billing()
    const call = await api.billingAction('dunning:dn-alnajm')
    const remind = await api.billingAction('dunning:dn-others')
    const after = await api.billing()
    expect(after.dunning.find((d) => d.id === 'dn-alnajm')?.assigneeId).toBe('st-noura')
    expect(after.dunning.find((d) => d.id === 'dn-others')?.remindedAt).not.toBeNull()
    await remind.undo()
    await call.undo()
    expect(await api.billing()).toEqual(before)
  })

  it('approves a refund through its request, so the home queue sees it', async () => {
    const api = demo()
    const before = await api.billing()
    const homeBefore = await api.home()
    const { undo } = await api.billingAction('approval:ap-req-26-0405')
    expect((await api.billing()).summary.pendingRefunds).toBe(before.summary.pendingRefunds - 1)
    expect((await api.home()).counts.requestsPending).toBe(homeBefore.counts.requestsPending - 1)
    await undo()
    expect(await api.billing()).toEqual(before)
    expect((await api.home()).counts).toEqual(homeBefore.counts)
  })

  it('extends a trial by its days, and Undo restores the end date', async () => {
    const api = demo()
    const before = await api.billing()
    const dirBefore = await api.tenantDirectory()
    const ends = (d: typeof dirBefore) => Date.parse(d.rows.find((r) => r.tenant.id === 't-alrayyan')?.health?.trialEndsAt ?? '')
    const { undo } = await api.billingAction('approval:ap-trial-alrayyan')
    expect(ends(await api.tenantDirectory()) - ends(dirBefore)).toBe(7 * 24 * 60 * 60_000)
    await undo()
    expect(await api.billing()).toEqual(before)
    expect(await api.tenantDirectory()).toEqual(dirBefore)
  })

  it('reminds every overdue tenant in one go, once', async () => {
    const api = demo()
    const before = await api.billing()
    expect(before.unremindedOverdue).toBeGreaterThan(0)
    const sent = await api.sendPaymentReminders()
    expect(sent.tenants).toBe(before.summary.overdueSubscriptions)
    expect((await api.billing()).unremindedOverdue).toBe(0)
    await expect(api.sendPaymentReminders()).rejects.toMatchObject({ code: 'conflict' })
    await sent.undo()
    expect(await api.billing()).toEqual(before)
  })

  it('refuses an unknown billing line as not found', async () => {
    await expect(demo().billingAction('approval:nope')).rejects.toMatchObject({ code: 'not_found' })
    await expect(demo().billingAction('nonsense')).rejects.toMatchObject({ code: 'not_found' })
  })
})

describe('Control Room tenants group · partners', () => {
  it('counts what it lists', async () => {
    const p = await demo().partners()
    expect(p.counts.all).toBe(p.rows.length)
    expect(p.counts.agents).toBe(p.rows.filter((r) => r.kind === 'agent').length)
    expect(p.counts.commissionsDue).toBe(2)
  })

  it('takes the one action each partner waits on, and Undo puts each back', async () => {
    const api = demo()
    const before = await api.partners()
    const undos = [
      await api.partnerAction('pt-almasar'),
      await api.partnerAction('pt-gulfnet'),
      await api.partnerAction('pt-albunyan'),
    ]
    const after = await api.partners()
    const row = (id: string) => after.rows.find((r) => r.id === id)
    expect(row('pt-almasar')?.commissionApprovedAt).not.toBeNull()
    expect(row('pt-gulfnet')?.offerSentAt).not.toBeNull()
    expect(row('pt-albunyan')?.status).toBe('under_review')
    expect(after.counts.commissionsDue).toBe(before.counts.commissionsDue - 1)
    await expect(api.partnerAction('pt-alwaha')).rejects.toMatchObject({ code: 'conflict' })
    for (const u of undos.reverse()) await u.undo()
    expect(await api.partners()).toEqual(before)
  })

  it('creates a partner with a referral code, validates the draft, and Undo removes it', async () => {
    const api = demo()
    const before = await api.partners()
    const draft = { name: 'Al-Riyada Est.', kind: 'agent' as const, commissionPct: 15, region: 'Qassim' }
    await expect(api.createPartner({ ...draft, name: ' ' })).rejects.toMatchObject({ field: 'name' })
    await expect(api.createPartner({ ...draft, commissionPct: 51 })).rejects.toMatchObject({ field: 'commissionPct' })
    await expect(api.createPartner({ ...draft, commissionPct: 2.5 })).rejects.toMatchObject({ field: 'commissionPct' })
    await expect(api.createPartner({ ...draft, region: '' })).rejects.toMatchObject({ field: 'region' })
    const created = await api.createPartner(draft)
    expect(created.partner).toMatchObject({ status: 'invited', commissionPct: 15, workshops: 0 })
    expect(created.partner.referralCode).toBeTruthy()
    expect((await api.partners()).rows[0].id).toBe(created.partner.id)
    await created.undo()
    expect(await api.partners()).toEqual(before)
  })
})

describe('Control Room tenants group · live client', () => {
  afterEach(() => vi.unstubAllGlobals())

  const respond = (body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }))

  it('reads the directory from the organizations route and invents nothing it does not serve', async () => {
    const organization = {
      id: 'org-1',
      name: 'Al-Noor Auto',
      nameAr: 'النور للسيارات',
      slug: 'alnoor',
      plan: 'enterprise',
      status: 'active',
      active: true,
      createdAt: '2025-03-01T00:00:00Z',
      statusChangedAt: null,
      statusReason: null,
      version: 3,
      users: { total: 12, active: 9 },
      branches: 3,
      subscription: { plan: 'enterprise', pendingRequest: null, lastDecision: null },
    }
    const fetchMock = vi.fn(() =>
      respond({
        rows: [organization],
        page: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
        summary: { organizations: 1, active: 1, suspended: 0, users: 12, activeUsers: 9 },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)
    const dir = await createLiveControlRoomApi('https://api.test/api/v1').tenantDirectory({ q: 'noor' })
    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toContain('/platform/organizations?')
    expect(url).toContain('q=noor')
    expect(dir.rows[0].tenant).toMatchObject({ id: 'org-1', branches: 3, mrrHalalas: null, city: null })
    expect(dir.rows[0].health).toBeNull()
    expect(dir.counts).toEqual({ all: 1, trial: null, atRisk: null, enterprise: 1 })
    expect(dir.month).toBeNull()
    expect(dir.atRiskUnassigned).toEqual([])
  })

  it('answers not served for what the server has no route for', async () => {
    const api = createLiveControlRoomApi('https://api.test/api/v1')
    for (const call of [
      () => api.billing(),
      () => api.partners(),
      () => api.billingAction('invoice:x'),
      () => api.sendPaymentReminders(),
      () => api.assignTenantSuccess(['x']),
      () => api.requestSupportAccess('x', actor),
      () => api.createPartner({ name: 'x', kind: 'agent', commissionPct: 1, region: 'x' }),
    ]) {
      await expect(call()).rejects.toMatchObject({ code: 'unsupported' })
    }
  })

  it('suspends through the platform route and Undo activates with the new version', async () => {
    const fetchMock = vi.fn((url: string) => respond({ id: 'org-1', version: url.endsWith('/suspend') ? 4 : 5, status: 'suspended' }))
    vi.stubGlobal('fetch', fetchMock)
    const api = createLiveControlRoomApi('https://api.test/api/v1')
    await expect(api.setTenantStatus('org-1', { status: 'suspended', reason: '' }, actor)).rejects.toMatchObject({ code: 'validation_failed' })
    const { undo } = await api.setTenantStatus('org-1', { status: 'suspended', reason: 'Non-payment', version: 3 }, actor)
    await undo()
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit][]
    expect(calls[0][0]).toBe('https://api.test/api/v1/platform/organizations/org-1/suspend')
    expect(JSON.parse(String(calls[0][1].body))).toEqual({ reason: 'Non-payment', version: 3 })
    expect(calls[1][0]).toBe('https://api.test/api/v1/platform/organizations/org-1/activate')
    expect(JSON.parse(String(calls[1][1].body))).toEqual({ version: 4 })
  })
})
