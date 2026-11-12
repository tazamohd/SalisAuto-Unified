/** The Control Room health group's data seam: CRHealth, CRIncident,
 *  CRAnalytics and CRReleases.
 *
 *  Every action the four boards offer raises the toast with «تراجع», so each
 *  demo-store write is checked against its exact inverse: after Undo the read
 *  is equal to the read before. The live client is checked to refuse every
 *  read and write as "not served" rather than show anything.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDemoControlRoomApi, createLiveControlRoomApi } from '../../src/data/repository/apis-control-room'
import { RELEASE_EXPAND_PCT, releaseTime } from '../../src/data/repository/apis-control-room-health'
import { seedControlRoom } from '../../src/data/repository/fixtures-control-room'
import { CONTROL_ROOM_ROUTED, crHref } from '../../src/screens/control-room/nav'
import { SCREEN_MODULE } from '../../src/data/generated/rbac'

const NOW = new Date('2026-11-12T10:00:00+03:00')
const demo = () => createDemoControlRoomApi(() => seedControlRoom(NOW))
const actor = { name: 'Faisal' }

afterEach(() => {
  vi.useRealTimers()
})

describe('Control Room health group · routing', () => {
  it('routes its four screens under the superadmin module', () => {
    for (const key of ['health', 'incident', 'releases', 'analytics'] as const) {
      expect(CONTROL_ROOM_ROUTED.has(key)).toBe(true)
    }
    for (const screen of ['Control-Room-Health', 'Control-Room-Incident', 'Control-Room-Releases', 'Control-Room-Analytics']) {
      expect(SCREEN_MODULE[screen], screen).toBe('superadmin')
    }
    expect(crHref('incident', 'inc-26-031')).toBe('/control-room/incidents/inc-26-031')
    expect(crHref('incident')).toBeNull()
  })
})

describe('Control Room health group · health', () => {
  it('reads every line, the load and the on-call rota', async () => {
    const health = await demo().health()
    const components = health.checks.filter((c) => c.kind === 'component')
    expect(components).toHaveLength(14)
    expect(components.filter((c) => c.state === 'affected').map((c) => c.id)).toEqual(['hc-zatca'])
    expect(health.checks.filter((c) => c.kind === 'alert' && c.alert)).toHaveLength(3)
    expect(health.checks.find((c) => c.id === 'hc-zatca')?.incidentId).toBe('inc-26-031')
    expect(health.onCall.now?.id).toBe('st-faisal')
    expect(health.onCall.next?.staff.role).toBe('engineering')
    expect(health.activeIncident?.code).toBe('INC-26-031')
  })

  it('renews the certificate once, closing its alert, and Undo puts the line back exactly', async () => {
    const api = demo()
    const before = await api.health()
    const acted = await api.actOnHealthCheck('al-certificate', actor)
    expect(acted.check.state).toBe('ok')
    expect(acted.check.alert).toBe(false)
    expect(acted.check.done).toMatchObject({ action: 'renew_certificate', byName: 'Faisal' })
    const expires = acted.check.metrics.find((m) => m.kind === 'expires_at')
    expect(expires && 'at' in expires && Date.parse(expires.at) - Date.now()).toBeGreaterThan(360 * 24 * 60 * 60_000)
    await expect(api.actOnHealthCheck('al-certificate', actor)).rejects.toMatchObject({ code: 'conflict' })

    await acted.undo()
    expect((await api.health()).checks).toEqual(before.checks)
  })

  it('sends the slowest screen to the engineer on call, and adds two queue workers', async () => {
    const api = demo()
    const escalated = await api.actOnHealthCheck('hc-slowest', actor)
    expect(escalated.check.done?.assigneeId).toBe('st-faisal')
    const workers = await api.actOnHealthCheck('hc-queue', actor)
    expect(workers.check.done?.count).toBe(2)
  })

  it('refuses an action on a line that offers none, and an unknown line', async () => {
    await expect(demo().actOnHealthCheck('hc-web', actor)).rejects.toMatchObject({ code: 'validation_failed' })
    await expect(demo().actOnHealthCheck('nope', actor)).rejects.toMatchObject({ code: 'not_found' })
  })
})

describe('Control Room health group · incident', () => {
  it('reads an incident by id or by code, with its tenants and people resolved', async () => {
    const api = demo()
    const byId = await api.incident('inc-26-031')
    const byCode = await api.incident('INC-26-031')
    expect(byCode).toEqual(byId)
    expect(byId.lead?.id).toBe('st-faisal')
    expect(byId.comms?.id).toBe('st-reem')
    expect(byId.affected.map((a) => a.nameAr)).toEqual(['مجموعة الإتقان', 'ورشة الفهد لصيانة السيارات', 'ورشة الوسام للسيارات'])
    expect(byId.affected.length + (byId.othersAffected?.tenants ?? 0)).toBe(byId.incident.affectedTenants)
    expect(byId.updates.map((u) => u.n)).toEqual([1, 2])
    expect(byId.incident.updatesSent).toBe(2)
    await expect(api.incident('INC-00-000')).rejects.toMatchObject({ code: 'not_found' })
  })

  it('counts a ticket linked from the home queue among the linked tickets', async () => {
    const api = demo()
    const before = (await api.incident('inc-26-031')).linkedTickets
    const home = await api.home()
    const link = home.decisions.find((d) => d.kind === 'ticket' && d.action === 'link_incident')!
    const { undo } = await api.decide(link.id, actor)
    expect((await api.incident('inc-26-031')).linkedTickets).toBe(before + 1)
    await undo()
    expect((await api.incident('inc-26-031')).linkedTickets).toBe(before)
  })

  it('approves the planned deploy once, and Undo leaves it waiting again', async () => {
    const api = demo()
    const before = await api.incident('inc-26-031')
    const step = before.events.find((e) => e.approval && !e.approval.approvedAt)!
    const { undo } = await api.actOnIncident('inc-26-031', { kind: 'approve_step', id: step.id }, actor)
    const after = await api.incident('inc-26-031')
    expect(after.events.find((e) => e.id === step.id)?.approval).toMatchObject({ approvedBy: 'Faisal' })
    await expect(api.actOnIncident('inc-26-031', { kind: 'approve_step', id: step.id }, actor)).rejects.toMatchObject({ code: 'conflict' })
    await expect(api.actOnIncident('inc-26-031', { kind: 'approve_step', id: 'ev-1' }, actor)).rejects.toMatchObject({ code: 'validation_failed' })
    await undo()
    expect(await api.incident('inc-26-031')).toEqual(before)
  })

  it('creates a follow-up task, and Undo removes it', async () => {
    const api = demo()
    const before = await api.incident('inc-26-031')
    const { undo } = await api.actOnIncident('inc-26-031', { kind: 'create_task', id: 'fu-1' }, actor)
    expect((await api.incident('inc-26-031')).followUps[0].taskCreatedAt).not.toBeNull()
    await undo()
    expect(await api.incident('inc-26-031')).toEqual(before)
  })

  it('sends update 3 to every channel, and Undo restores the incident and the home figures exactly', async () => {
    const api = demo()
    const before = await api.incident('inc-26-031')
    const homeBefore = await api.home()
    const sent = await api.sendIncidentUpdate('inc-26-031', { message: '  Update 3: all sent.  ', channels: 'all', attachToTickets: true })
    expect(sent.update).toMatchObject({ n: 3, message: 'Update 3: all sent.', tenants: 17, attachedToTickets: before.linkedTickets })

    const after = await api.incident('inc-26-031')
    expect(after.incident.updatesSent).toBe(3)
    expect(after.statusPage.updatedAt).toBe(sent.update.at)
    expect(Date.parse(after.nextUpdateDueAt!)).toBeGreaterThan(Date.parse(sent.update.at))

    await sent.undo()
    expect(await api.incident('inc-26-031')).toEqual(before)
    expect((await api.home()).activeIncident).toEqual(homeBefore.activeIncident)
  })

  it('leaves the status page alone for an in-app update, and attaches nothing when asked not to', async () => {
    const api = demo()
    const before = await api.incident('inc-26-031')
    const sent = await api.sendIncidentUpdate('inc-26-031', { message: 'In the app only', channels: 'in_app', attachToTickets: false })
    expect(sent.update.attachedToTickets).toBe(0)
    expect((await api.incident('inc-26-031')).statusPage).toEqual(before.statusPage)
  })

  it('refuses an empty update, and any update to a resolved incident', async () => {
    const api = demo()
    await expect(api.sendIncidentUpdate('inc-26-031', { message: '   ', channels: 'all', attachToTickets: true })).rejects.toMatchObject({
      code: 'validation_failed',
      field: 'message',
    })
    await expect(api.sendIncidentUpdate('inc-26-030', { message: 'Hi', channels: 'all', attachToTickets: false })).rejects.toMatchObject({
      code: 'conflict',
    })
  })
})

describe('Control Room health group · analytics', () => {
  it('sends the help message to exactly the workshops stopped before a step, and Undo clears it', async () => {
    const api = demo()
    const before = await api.analytics()
    const index = before.funnel.findIndex((r) => r.step === 'first_job_card')
    const stopped = before.funnel[index - 1].tenants - before.funnel[index].tenants
    const { undo } = await api.nudgeFunnelStep('first_job_card')
    expect((await api.analytics()).funnel[index].nudge?.tenants).toBe(stopped)
    expect(stopped).toBe(11)
    await expect(api.nudgeFunnelStep('first_job_card')).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.analytics()).toEqual(before)
  })

  it('refuses the first step, where nobody is stopped', async () => {
    await expect(demo().nudgeFunnelStep('signed_up')).rejects.toMatchObject({ code: 'validation_failed' })
  })
})

describe('Control Room health group · releases', () => {
  it('reports the newest publication as the last deploy', async () => {
    const releases = await demo().releases()
    const newest = releases.releases.map((r) => r.publishedAt).filter(Boolean).sort().at(-1)
    expect(releases.deploy.lastDeployAt).toBe(newest)
    expect(releases.rules.every((r) => r.on)).toBe(true)
  })

  it('approves a scheduled release, refuses a published one, and Undo puts it back', async () => {
    const api = demo()
    const before = await api.releases()
    const { undo } = await api.actOnRelease({ kind: 'approve_release', id: 'rel-2-14' }, actor)
    expect((await api.releases()).releases.find((r) => r.id === 'rel-2-14')).toMatchObject({ status: 'approved', approvedBy: 'Faisal' })
    await expect(api.actOnRelease({ kind: 'approve_release', id: 'rel-2-13' }, actor)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.releases()).toEqual(before)
  })

  it('widens a pilot rollout to half the active tenants, once', async () => {
    const api = demo()
    const before = await api.releases()
    const { activeTenants } = (await api.home()).today
    const { undo } = await api.actOnRelease({ kind: 'expand_release', id: 'rel-2-12' }, actor)
    const widened = (await api.releases()).releases.find((r) => r.id === 'rel-2-12')!
    expect(widened.reachPct).toBe(RELEASE_EXPAND_PCT)
    expect(widened.reachTenants).toBe(Math.round((activeTenants * RELEASE_EXPAND_PCT) / 100))
    await expect(api.actOnRelease({ kind: 'expand_release', id: 'rel-2-12' }, actor)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.releases()).toEqual(before)
  })

  it("takes a feature flag's next step, and Undo restores the flag exactly", async () => {
    const api = demo()
    const before = await api.releases()
    const added = await api.actOnRelease({ kind: 'advance_flag', id: 'ff-esign' }, actor)
    const enabled = await api.actOnRelease({ kind: 'advance_flag', id: 'ff-instalments' }, actor)
    const after = await api.releases()
    expect(after.flags.find((f) => f.id === 'ff-esign')).toMatchObject({ tenants: 30, next: null, done: { kind: 'add_tenants', tenants: 10 } })
    expect(after.flags.find((f) => f.id === 'ff-instalments')).toMatchObject({ state: 'pilot', tenants: 5 })
    await expect(api.actOnRelease({ kind: 'advance_flag', id: 'ff-assistant' }, actor)).rejects.toMatchObject({ code: 'conflict' })
    await enabled.undo()
    await added.undo()
    expect(await api.releases()).toEqual(before)
  })

  it('switches a rule and Undo switches it back', async () => {
    const api = demo()
    const { undo } = await api.setReleaseRule('no_peak_hours', false)
    expect((await api.releases()).rules.find((r) => r.key === 'no_peak_hours')?.on).toBe(false)
    await undo()
    expect((await api.releases()).rules.find((r) => r.key === 'no_peak_hours')?.on).toBe(true)
  })

  it('schedules a new release for 11 pm, and Undo removes it', async () => {
    const api = demo()
    const before = await api.releases()
    const created = await api.createRelease({ version: '2.15', notes: 'Faster inventory screen', rollout: 'gradual', when: 'tonight' }, actor)
    expect(created.release).toMatchObject({ version: '2.15', status: 'scheduled', ownerName: 'Faisal', publishedAt: null })
    expect(new Date(created.release.scheduledAt!).getHours()).toBe(23)
    expect((await api.releases()).releases[0].id).toBe(created.release.id)
    await created.undo()
    expect(await api.releases()).toEqual(before)
  })

  it('refuses a release the rules forbid, naming the field', async () => {
    const api = demo()
    const base = { version: '2.15', notes: 'x', rollout: 'gradual', when: 'tonight' } as const
    await expect(api.createRelease({ ...base, version: 'v2' }, actor)).rejects.toMatchObject({ field: 'version' })
    await expect(api.createRelease({ ...base, version: '2.14' }, actor)).rejects.toMatchObject({ field: 'version' })
    await expect(api.createRelease({ ...base, notes: '  ' }, actor)).rejects.toMatchObject({ field: 'notes' })
    await expect(api.createRelease({ ...base, rollout: 'everyone' }, actor)).rejects.toMatchObject({ field: 'rollout' })

    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 12, 17, 30))
    await expect(api.createRelease({ ...base, when: 'now' }, actor)).rejects.toMatchObject({ field: 'when' })
    vi.setSystemTime(new Date(2026, 10, 12, 10, 0))
    const live = await api.createRelease({ ...base, when: 'now' }, actor)
    expect(live.release).toMatchObject({ status: 'rolling_out', reachPct: 10, scheduledAt: null })
    await live.undo()
  })

  it('lets everyone have it at once when gradual rollout is switched off', async () => {
    const api = demo()
    await api.setReleaseRule('gradual_required', false)
    await expect(api.createRelease({ version: '2.15', notes: 'x', rollout: 'everyone', when: 'tomorrow' }, actor)).resolves.toBeDefined()
  })

  it('times tonight and tomorrow at 11 pm, and tonight after 11 pm rolls to the next day', () => {
    const morning = new Date(2026, 10, 12, 9, 0)
    expect(releaseTime('tonight', morning)).toEqual(new Date(2026, 10, 12, 23, 0))
    expect(releaseTime('tomorrow', morning)).toEqual(new Date(2026, 10, 13, 23, 0))
    expect(releaseTime('tonight', new Date(2026, 10, 12, 23, 30))).toEqual(new Date(2026, 10, 13, 23, 0))
    expect(releaseTime('now', morning)).toEqual(morning)
  })
})

describe('Control Room health group · live client', () => {
  it('answers every read and write as not served, before any request', async () => {
    const api = createLiveControlRoomApi('https://api.invalid')
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const calls = [
      api.health(),
      api.actOnHealthCheck('hc-queue', actor),
      api.incident('inc-26-031'),
      api.actOnIncident('inc-26-031', { kind: 'create_task', id: 'fu-1' }, actor),
      api.sendIncidentUpdate('inc-26-031', { message: 'x', channels: 'all', attachToTickets: true }),
      api.analytics(),
      api.nudgeFunnelStep('first_job_card'),
      api.releases(),
      api.actOnRelease({ kind: 'approve_release', id: 'rel-2-14' }, actor),
      api.setReleaseRule('no_peak_hours', false),
      api.createRelease({ version: '2.15', notes: 'x', rollout: 'gradual', when: 'tonight' }, actor),
    ]
    for (const call of calls) {
      await expect(call).rejects.toMatchObject({ code: 'unsupported', status: 501 })
    }
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})
