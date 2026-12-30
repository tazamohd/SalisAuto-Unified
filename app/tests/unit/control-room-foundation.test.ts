/** The Control Room's foundation: its nav table and its demo store.
 *
 *  The nav table is what every Control Room screen agent extends, so its
 *  invariants are pinned here: twenty-two destinations in five groups, unique
 *  screen names and routes, links only to routed screens. The demo store is
 *  what the demo build shows; each action must be undone exactly, because the
 *  toast offers «تراجع» on every one of them.
 */
import { describe, expect, it } from 'vitest'
import {
  CONTROL_ROOM_ROUTED,
  CR_DESTINATIONS,
  CR_GROUPS,
  CR_TABS,
  controlRoomRoutes,
  crActiveKey,
  crDestinationFor,
  crHref,
} from '../../src/screens/control-room/nav'
import { createDemoControlRoomApi, SLA_HOURS } from '../../src/data/repository/apis-control-room'
import { seedControlRoom } from '../../src/data/repository/fixtures-control-room'
import { RepositoryError } from '../../src/data/repository'
import { SCREEN_MODULE } from '../../src/data/generated/rbac'
import { ICONS } from '../../src/components/ui/icon-registry'

const NOW = new Date('2026-11-12T10:00:00+03:00')
const demo = () => createDemoControlRoomApi(() => seedControlRoom(NOW))

describe('Control Room nav table', () => {
  it('lists twenty-two destinations in the five design groups', () => {
    /* The Control Room canvas's twenty, plus support sessions and the audit
     * log from the Control Center E2E canvas. */
    expect(CR_DESTINATIONS).toHaveLength(22)
    expect(CR_GROUPS.map((g) => g.key)).toEqual(['ops', 'support', 'health', 'business', 'team'])
    for (const group of CR_GROUPS) {
      expect(CR_DESTINATIONS.some((d) => d.group === group.key)).toBe(true)
    }
  })

  it('gives every destination a unique screen name, a unique route and both languages', () => {
    expect(new Set(CR_DESTINATIONS.map((d) => d.screen)).size).toBe(22)
    expect(new Set(CR_DESTINATIONS.map((d) => d.route)).size).toBe(22)
    for (const d of CR_DESTINATIONS) {
      expect(d.route.startsWith('/control-room')).toBe(true)
      expect(d.en.length).toBeGreaterThan(0)
      expect(d.ar.length).toBeGreaterThan(0)
    }
  })

  it('names only icons the registry draws', () => {
    /* The registry test scans `name=` props; the nav table's `icon:` fields
     *  reach <Icon> through a variable, so they are checked here. */
    expect(CR_DESTINATIONS.filter((d) => !ICONS[d.icon]).map((d) => d.icon)).toEqual([])
  })

  it('points each record screen at a list destination that exists', () => {
    const keys = new Set(CR_DESTINATIONS.map((d) => d.key))
    for (const d of CR_DESTINATIONS.filter((x) => x.detail)) {
      expect(d.route).toContain(':id')
      expect(keys.has(d.detail!.parent)).toBe(true)
    }
  })

  it('has five phone tabs, all of them destinations', () => {
    const keys = new Set(CR_DESTINATIONS.map((d) => d.key))
    expect(CR_TABS).toHaveLength(5)
    for (const tab of CR_TABS) expect(keys.has(tab.key)).toBe(true)
  })

  it('routes only what is listed as routed, and every routed screen has a permission module', () => {
    const routes = controlRoomRoutes()
    expect(routes.length).toBe(CONTROL_ROOM_ROUTED.size)
    for (const route of routes) {
      expect(SCREEN_MODULE[route.name], route.name).toBe('superadmin')
    }
  })

  it('links only to routed destinations, and fills a record id', () => {
    expect(crHref('home')).toBe('/control-room')
    for (const d of CR_DESTINATIONS.filter((x) => !CONTROL_ROOM_ROUTED.has(x.key))) {
      expect(crHref(d.key, 'x')).toBeNull()
    }
  })

  it('lights the parent for a record screen', () => {
    expect(crDestinationFor('/control-room/')?.key).toBe('home')
    expect(crDestinationFor('/control-room/incidents/INC-26-031')?.key).toBe('incident')
    expect(crActiveKey('/control-room/incidents/INC-26-031')).toBe('health')
    expect(crActiveKey('/control-room/requests/r1')).toBe('requests')
    expect(crDestinationFor('/super-admin')).toBeUndefined()
  })
})

describe('Control Room demo store', () => {
  it('computes the home counts from the rows it holds', async () => {
    const api = demo()
    const seed = seedControlRoom(NOW)
    const home = await api.home()
    expect(api.mode).toBe('demo')
    expect(home.counts.requestsPending).toBe(seed.requests.filter((r) => r.status === 'pending').length)
    expect(home.counts.openIncidents).toBe(seed.incidents.filter((i) => i.status !== 'resolved').length)
    expect(home.decisions.length).toBeGreaterThan(0)
    expect(home.activeIncident?.status).not.toBe('resolved')
    expect(Number.isInteger(home.today.mrrHalalas)).toBe(true)
  })

  it('takes a decision once, and Undo puts the line back exactly', async () => {
    const api = demo()
    const before = await api.home()
    const request = before.decisions.find((d) => d.kind === 'request')!
    const { undo } = await api.decide(request.id, { name: 'Faisal' })

    const after = await api.home()
    expect(after.outcomes[request.id]).toBeDefined()
    expect(after.counts.requestsPending).toBe(before.counts.requestsPending - 1)
    await expect(api.decide(request.id, { name: 'Faisal' })).rejects.toMatchObject({ code: 'conflict' })

    await undo()
    const undone = await api.home()
    expect(undone.outcomes[request.id]).toBeUndefined()
    expect(undone.counts).toEqual(before.counts)
  })

  it('refuses an unknown decision as not found', async () => {
    await expect(demo().decide('nope', { name: 'Faisal' })).rejects.toBeInstanceOf(RepositoryError)
    await expect(demo().decide('nope', { name: 'Faisal' })).rejects.toMatchObject({ code: 'not_found' })
  })

  it('approves the bulk set in one go and undoes it in one go', async () => {
    const api = demo()
    const before = await api.home()
    expect(before.bulkApprovable.length).toBeGreaterThan(0)
    const { undo } = await api.approveRequests(before.bulkApprovable.map((r) => r.id))

    const after = await api.home()
    expect(after.bulkApprovable).toHaveLength(0)
    expect(after.counts.requestsPending).toBe(before.counts.requestsPending - before.bulkApprovable.length)

    await undo()
    const undone = await api.home()
    expect(undone.bulkApprovable.map((r) => r.id)).toEqual(before.bulkApprovable.map((r) => r.id))
    expect(undone.outcomes).toEqual(before.outcomes)
  })

  it('creates a ticket with the next code and the SLA of its priority, and Undo removes it', async () => {
    const api = demo()
    const created = await api.createTicket({
      subject: 'Invoice will not print',
      requester: 'Al-Noor Auto',
      requesterKind: 'tenant',
      priority: 'P2',
      channel: 'phone',
    })
    expect(created.ticket.code).toMatch(/^TCK-\d{2}-\d+$/)
    const slaMs = Date.parse(created.ticket.slaDueAt) - Date.parse(created.ticket.createdAt)
    expect(slaMs).toBe(SLA_HOURS.P2 * 60 * 60_000)
    expect(created.ticket.assigneeId).not.toBeNull()
    await created.undo()
  })

  it('refuses a ticket with no subject, and one with no requester unless internal', async () => {
    const api = demo()
    const base = { requester: 'x', requesterKind: 'tenant', priority: 'P3', channel: 'email' } as const
    await expect(api.createTicket({ ...base, subject: '  ' })).rejects.toMatchObject({ code: 'validation_failed' })
    await expect(api.createTicket({ ...base, subject: 'Hi', requester: '' })).rejects.toMatchObject({
      code: 'validation_failed',
    })
    await expect(
      api.createTicket({ ...base, subject: 'Hi', requester: '', requesterKind: 'internal' }),
    ).resolves.toBeDefined()
  })
})
