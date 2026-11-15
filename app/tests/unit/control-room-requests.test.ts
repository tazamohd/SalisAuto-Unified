/** The Control Room's requests group: «الطلبات», «مراجعة طلب اشتراك» and the
 *  demo store behind them.
 *
 *  Every action the two screens offer raises a toast with «تراجع», so each
 *  is pinned here to be undone exactly — the store reads the same after the
 *  Undo as before the action, across the requests board, the home page and
 *  the tenant directory. The review's checks are pinned to never claim an
 *  authority's answer: the official checks are not connected (G-05, G-08).
 */
import { describe, expect, it } from 'vitest'
import {
  createDemoControlRoomApi,
  createLiveControlRoomApi,
  nextWeekdayAt,
  type ControlRoomApi,
} from '../../src/data/repository/apis-control-room'
import { seedControlRoom } from '../../src/data/repository/fixtures-control-room'
import { CONTROL_ROOM_ROUTED, crActiveKey, crHref } from '../../src/screens/control-room/nav'
import { SCREEN_MODULE } from '../../src/data/generated/rbac'

const NOW = new Date('2026-11-12T10:00:00+03:00')
const demo = () => createDemoControlRoomApi(() => seedControlRoom(NOW))
const ME = { name: 'Reem' }

/** Everything a requests action can touch, read through the public API. */
async function everything(api: ControlRoomApi) {
  const [board, home, tenants] = await Promise.all([api.requests(), api.home(), api.tenants()])
  /* The SLA clocks and the home date are read at call time; the rest is the
   * store. */
  return { board, home: { ...home, date: '' }, tenants }
}

describe('Control Room requests board', () => {
  it('pairs every tracking record with a request and fills all five tabs', async () => {
    const seed = seedControlRoom(NOW)
    const ids = new Set(seed.requests.map((r) => r.id))
    for (const tracking of seed.requestsGroup.tracking) expect(ids.has(tracking.requestId), tracking.requestId).toBe(true)

    const board = await demo().requests()
    for (const track of ['signup', 'plan', 'customization', 'data', 'partners'] as const) {
      expect(board.counts.byTrack[track], track).toBeGreaterThan(0)
    }
    expect(Object.values(board.counts.byTrack).reduce((a, b) => a + b, 0)).toBe(board.counts.all)
  })

  it('counts open requests only, lists soonest SLA first, and keeps money in whole halalas', async () => {
    const board = await demo().requests()
    const open = board.rows.filter((r) => r.request.status === 'pending' && !r.tracking.outcome)
    expect(board.counts.all).toBe(open.length)
    expect(board.counts.mine).toBe(open.filter((r) => r.tracking.ownerId === board.viewerId).length)
    expect(board.counts.auto).toBe(open.filter((r) => r.request.autoChecksPassed).length)
    const due = board.rows.map((r) => Date.parse(r.tracking.dueAt))
    expect(due).toEqual([...due].sort((a, b) => a - b))
    for (const { request } of board.rows) {
      if (request.amountHalalas !== null) expect(Number.isInteger(request.amountHalalas)).toBe(true)
    }
  })

  it('offers the bulk suggestion over open, eligible requests and points the shortcut at a reviewable sign-up', async () => {
    const api = demo()
    const board = await api.requests()
    expect(board.bulkApprovable.length).toBeGreaterThan(0)
    expect(board.bulkApprovable.every((r) => r.bulkEligible && r.status === 'pending')).toBe(true)
    expect(board.nextSignup?.kind).toBe('signup')
    await expect(api.signupReview(board.nextSignup!.id)).resolves.toBeDefined()
  })
})

describe('Control Room request actions', () => {
  it('approves a sign-up once — admitting the tenant and closing its home line — and Undo restores everything', async () => {
    const api = demo()
    const before = await everything(api)

    const done = await api.actOnRequest('req-26-0412', ME)
    expect(done.outcome).toMatchObject({ action: 'approve', byName: 'Reem' })

    const after = await everything(api)
    const row = after.board.rows.find((r) => r.request.id === 'req-26-0412')!
    expect(row.request.status).toBe('approved')
    expect(row.tracking.outcome).not.toBeNull()
    expect(after.board.counts.all).toBe(before.board.counts.all - 1)
    expect(after.tenants.some((t) => t.name === 'Al-Nokhba Auto Maintenance Centre')).toBe(true)
    expect(after.home.outcomes['request:req-26-0412']).toBeDefined()
    await expect(api.actOnRequest('req-26-0412', ME)).rejects.toMatchObject({ code: 'conflict' })

    await done.undo()
    expect(await everything(api)).toEqual(before)
  })

  it('refers a downgrade to customer success and Undo hands it back', async () => {
    const api = demo()
    const before = await everything(api)
    const done = await api.actOnRequest('req-26-0417', ME)
    expect(done.outcome.assigneeId).toBe('st-omar')
    const after = await api.requests()
    expect(after.rows.find((r) => r.request.id === 'req-26-0417')?.tracking.ownerId).toBe('st-omar')
    await done.undo()
    expect(await everything(api)).toEqual(before)
  })

  it('imports a file skipping the rows with no mobile, and counts what it took', async () => {
    const api = demo()
    const done = await api.actOnRequest('req-26-0422', ME)
    expect(done.outcome.count).toBe(3_400 - 12)
    await done.undo()
  })

  it('books a migration for Friday 2 am and schedules a translation for Sunday morning', async () => {
    const api = demo()
    const migration = await api.actOnRequest('req-26-0423', ME)
    const friday = new Date(migration.outcome.scheduledFor!)
    expect([friday.getDay(), friday.getHours()]).toEqual([5, 2])
    expect(friday.getTime()).toBeGreaterThan(Date.now())

    const translation = await api.actOnRequest('req-26-0421', ME)
    const sunday = new Date(translation.outcome.scheduledFor!)
    expect([sunday.getDay(), sunday.getHours()]).toEqual([0, 9])
    await migration.undo()
    await translation.undo()
  })

  it('asking for a document keeps the request undecided but takes it off the open count', async () => {
    const api = demo()
    const before = await everything(api)
    const done = await api.actOnRequest('req-26-0414', ME)
    const after = await api.requests()
    const row = after.rows.find((r) => r.request.id === 'req-26-0414')!
    expect(row.request.status).toBe('pending')
    expect(row.tracking.outcome?.action).toBe('request_document')
    expect(after.counts.all).toBe(before.board.counts.all - 1)
    await done.undo()
    expect(await everything(api)).toEqual(before)
  })

  it('refuses an unknown request as not found', async () => {
    await expect(demo().actOnRequest('req-nope', ME)).rejects.toMatchObject({ code: 'not_found' })
  })
})

describe('Control Room sign-up review', () => {
  it('reads a sign-up with its checks, and refuses a request that is not a sign-up', async () => {
    const api = demo()
    const view = await api.signupReview('req-26-0412')
    expect(view.request.kind).toBe('signup')
    expect(view.review.checks.map((c) => c.key)).toEqual(['cr', 'vat', 'signatory', 'address', 'activity', 'payment', 'risk', 'note'])
    expect(view.similarTenant?.id).toBe('t-alwisam')
    await expect(api.signupReview('req-26-0409')).rejects.toMatchObject({ code: 'not_found' })
  })

  it('never claims an authority matched a number: the CR and the activity point at their unconnected register rows', () => {
    for (const review of seedControlRoom(NOW).requestsGroup.reviews) {
      const cr = review.checks.find((c) => c.key === 'cr')!
      const activity = review.checks.find((c) => c.key === 'activity')!
      expect(cr.officialCheck).toEqual({ ref: 'G-05', state: 'not_connected' })
      expect(activity.officialCheck).toEqual({ ref: 'G-08', state: 'not_connected' })
    }
  })

  it('approves and activates once, and Undo restores the request, the review and the directory', async () => {
    const api = demo()
    const before = await everything(api)
    const reviewBefore = await api.signupReview('req-26-0412')

    const done = await api.decideSignup('req-26-0412', { choice: 'approve', message: 'Welcome', notifyWhatsApp: true }, ME)
    const decided = await api.signupReview('req-26-0412')
    expect(decided.request.status).toBe('approved')
    expect(decided.review.decision).toMatchObject({ choice: 'approve', byName: 'Reem', notifyWhatsApp: true })
    expect(decided.tracking?.outcome?.action).toBe('approve')
    await expect(
      api.decideSignup('req-26-0412', { choice: 'reject', message: 'x', notifyWhatsApp: false }, ME),
    ).rejects.toMatchObject({ code: 'conflict' })
    await expect(api.actOnRequest('req-26-0412', ME)).rejects.toMatchObject({ code: 'conflict' })

    await done.undo()
    expect(await api.signupReview('req-26-0412')).toEqual(reviewBefore)
    expect(await everything(api)).toEqual(before)
  })

  it('will not ask for information or reject without saying what or why', async () => {
    const api = demo()
    for (const choice of ['request_info', 'reject'] as const) {
      await expect(
        api.decideSignup('req-26-0414', { choice, message: '   ', notifyWhatsApp: true }, ME),
      ).rejects.toMatchObject({ code: 'validation_failed', field: 'message' })
    }
    const rejected = await api.decideSignup('req-26-0415', { choice: 'reject', message: 'No commercial registration', notifyWhatsApp: false }, ME)
    expect((await api.signupReview('req-26-0415')).request.status).toBe('rejected')
    await rejected.undo()
    expect((await api.signupReview('req-26-0415')).request.status).toBe('pending')
  })

  it('books the onboarding session for a Sunday at 10, once, and Undo frees it', async () => {
    const api = demo()
    const booked = await api.bookReviewSession('req-26-0412')
    const at = new Date(booked.at)
    expect([at.getDay(), at.getHours()]).toEqual([0, 10])
    const note = (await api.signupReview('req-26-0412')).review.checks.find((c) => c.key === 'note')!
    expect(note).toMatchObject({ state: 'session_booked', at: booked.at })
    await expect(api.bookReviewSession('req-26-0412')).rejects.toMatchObject({ code: 'conflict' })

    await booked.undo()
    const freed = (await api.signupReview('req-26-0412')).review.checks.find((c) => c.key === 'note')!
    expect(freed).toMatchObject({ state: 'needs_session', at: null })
    await expect(api.bookReviewSession('req-26-0413')).rejects.toMatchObject({ code: 'not_found' })
  })
})

describe('Control Room requests group, live and routed', () => {
  it('says the live server does not serve these yet, rather than inventing rows', async () => {
    const live = createLiveControlRoomApi('https://api.invalid')
    await expect(live.requests()).rejects.toMatchObject({ code: 'unsupported', status: 501 })
    await expect(live.actOnRequest('req-26-0412', ME)).rejects.toMatchObject({ code: 'unsupported' })
    await expect(live.signupReview('req-26-0412')).rejects.toMatchObject({ code: 'unsupported' })
    await expect(
      live.decideSignup('req-26-0412', { choice: 'approve', message: '', notifyWhatsApp: true }, ME),
    ).rejects.toMatchObject({ code: 'unsupported' })
    await expect(live.bookReviewSession('req-26-0412')).rejects.toMatchObject({ code: 'unsupported' })
  })

  it('routes the three screens under the superadmin module, the review lighting «الطلبات»', () => {
    for (const key of ['requests', 'review', 'states'] as const) expect(CONTROL_ROOM_ROUTED.has(key)).toBe(true)
    for (const name of ['Control-Room-Requests', 'Control-Room-Review', 'Control-Room-States']) {
      expect(SCREEN_MODULE[name], name).toBe('superadmin')
    }
    expect(crHref('requests')).toBe('/control-room/requests')
    expect(crHref('review', 'req-26-0412')).toBe('/control-room/requests/req-26-0412')
    expect(crHref('states')).toBe('/control-room/states')
    expect(crActiveKey('/control-room/requests/req-26-0412')).toBe('requests')
  })

  it('finds the next weekday strictly after now', () => {
    const thursday = new Date(2026, 10, 12, 10, 0)
    expect(nextWeekdayAt(thursday, 0, 10)).toEqual(new Date(2026, 10, 15, 10, 0))
    expect(nextWeekdayAt(thursday, 4, 9)).toEqual(new Date(2026, 10, 19, 9, 0))
    expect(nextWeekdayAt(thursday, 4, 11)).toEqual(new Date(2026, 10, 12, 11, 0))
  })
})
