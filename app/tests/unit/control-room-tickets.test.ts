/** Control Room · tickets group: the demo store behind CRTickets, CRTicket,
 *  CRComms and CRWhatsApp, the live client's refusals, and the nav entries.
 *
 *  Every write in this group raises a toast with «تراجع», so each one is
 *  checked for an exact inverse: the whole read after Undo equals the read
 *  before the write. A step that cannot be taken twice is refused as a
 *  conflict, and a bad draft as validation_failed — never silently accepted.
 */
import { describe, expect, it } from 'vitest'
import { createDemoControlRoomApi, createLiveControlRoomApi } from '../../src/data/repository/apis-control-room'
import { seedControlRoom } from '../../src/data/repository/fixtures-control-room'
import type { CrCommsAction } from '../../src/data/repository/rows-control-room'
import { crActiveKey, crDestinationFor, crHref } from '../../src/screens/control-room/nav'
import { SCREEN_MODULE } from '../../src/data/generated/rbac'

const NOW = new Date('2026-11-12T10:00:00+03:00')
const demo = () => createDemoControlRoomApi(() => seedControlRoom(NOW))
const actor = { name: 'Reem Al-Shahri' }

describe('tickets board', () => {
  it('lists the foundation tickets and the board’s own, with unique codes', async () => {
    const board = await demo().tickets()
    const codes = board.items.map((i) => i.ticket.code)
    expect(new Set(codes).size).toBe(codes.length)
    expect(codes).toEqual(expect.arrayContaining(['TCK-26-1842', 'TCK-26-1841', 'TCK-26-1838', 'TCK-26-1830']))
    expect(board.rules.map((r) => r.key)).toEqual(['by_skill', 'enterprise_first', 'incident_autoreply', 'auto_close'])
    expect(board.activeIncident?.code).toBe('INC-26-031')
  })

  it('has five unowned open tickets, as the design’s suggestion says', async () => {
    const { items } = await demo().tickets()
    const unowned = items.filter((i) => i.ticket.status !== 'resolved' && i.ticket.assigneeId === null && i.ticket.assigneeName === null)
    expect(unowned).toHaveLength(5)
  })

  it('undoes every proposed step exactly, and refuses a step taken twice', async () => {
    const api = demo()
    const before = await api.tickets()
    const steps = before.items.filter((i) => i.next !== null)
    expect(steps.length).toBeGreaterThanOrEqual(8)
    for (const item of steps) {
      const detailBefore = await api.ticket(item.ticket.id)
      const { undo } = await api.ticketAct(item.ticket.id, actor)
      const after = await api.tickets()
      expect(after.items.find((i) => i.ticket.id === item.ticket.id)?.outcome?.kind).toBe(item.next?.kind)
      await expect(api.ticketAct(item.ticket.id, actor)).rejects.toMatchObject({ code: 'conflict' })
      await undo()
      expect(await api.ticket(item.ticket.id)).toEqual(detailBefore)
    }
    expect(await api.tickets()).toEqual(before)
  })

  it('links TCK-26-1842 to the open incident and writes the event into the conversation', async () => {
    const api = demo()
    await api.ticketAct('tck-26-1842', actor)
    const detail = await api.ticket('tck-26-1842')
    expect(detail.ticket.incidentId).toBe('inc-26-031')
    expect(detail.incident?.code).toBe('INC-26-031')
    expect(detail.suggestedIncident).toBeNull()
    expect(detail.messages.at(-1)?.event).toEqual({ kind: 'linked', incidentCode: 'INC-26-031' })
  })

  it('approving the refund ticket approves the refund request, and Undo puts it back to pending', async () => {
    const api = demo()
    const pending = (await api.home()).counts.requestsPending
    const { undo } = await api.ticketAct('tck-26-1838', actor)
    expect((await api.home()).counts.requestsPending).toBe(pending - 1)
    expect((await api.ticket('tck-26-1838')).ticket.status).toBe('resolved')
    await undo()
    expect((await api.home()).counts.requestsPending).toBe(pending)
  })

  it('a ticket the home queue already linked offers no link step', async () => {
    const api = demo()
    await api.decide('ticket:tck-26-1842', actor)
    const item = (await api.tickets()).items.find((i) => i.ticket.id === 'tck-26-1842')
    expect(item?.next).toBeNull()
    await expect(api.ticketAct('tck-26-1842', actor)).rejects.toMatchObject({ code: 'conflict' })
  })

  it('distributes the unowned tickets by skill and undoes it in one go', async () => {
    const api = demo()
    const before = await api.tickets()
    const done = await api.distributeTickets()
    expect(done.assigned.reduce((sum, a) => sum + a.count, 0)).toBe(5)
    const after = await api.tickets()
    const owner = (id: string) => after.items.find((i) => i.ticket.id === id)?.ticket.assigneeId
    /* The cancellation is routed as tagged; the sticker question goes to the
     * least-loaded support agent, Sultan (the staff group's hire, with no
     * open tickets — Reem already holds two). */
    expect(owner('tck-26-1829')).toBe('st-omar')
    expect(owner('tck-26-1841')).toBe('st-sultan')
    await expect(api.distributeTickets()).rejects.toMatchObject({ code: 'conflict' })
    await done.undo()
    expect(await api.tickets()).toEqual(before)
  })

  it('spreads by load across the team when distribution by skill is off', async () => {
    const api = demo()
    await api.setTicketRule('by_skill', false)
    const done = await api.distributeTickets()
    expect(done.assigned.length).toBeGreaterThan(1)
  })

  it('switches a routing rule and Undo switches it back', async () => {
    const api = demo()
    const { undo } = await api.setTicketRule('auto_close', true)
    expect((await api.tickets()).rules.find((r) => r.key === 'auto_close')?.enabled).toBe(true)
    await undo()
    expect((await api.tickets()).rules.find((r) => r.key === 'auto_close')?.enabled).toBe(false)
  })
})

describe('ticket detail', () => {
  it('reads the design’s conversation for TCK-26-1842, oldest first', async () => {
    const detail = await demo().ticket('tck-26-1842')
    expect(detail.messages.map((m) => m.author)).toEqual(['requester', 'system', 'staff', 'note', 'requester'])
    expect(detail.tenant?.id).toBe('t-alfahd')
    expect(detail.suggestedIncident?.code).toBe('INC-26-031')
    const times = detail.messages.map((m) => Date.parse(m.at))
    expect([...times].sort((a, b) => a - b)).toEqual(times)
  })

  it('answers a missing ticket as not found', async () => {
    await expect(demo().ticket('tck-nope')).rejects.toMatchObject({ code: 'not_found' })
  })

  it('a reply that resolves adds the reply and the event; Undo removes both and reopens', async () => {
    const api = demo()
    const before = await api.ticket('tck-26-1842')
    const { undo } = await api.replyToTicket('tck-26-1842', { body: 'أُرسلت كل الفواتير الـ 64 للهيئة الآن.', internal: false, resolve: true }, actor)
    const after = await api.ticket('tck-26-1842')
    expect(after.ticket.status).toBe('resolved')
    expect(after.messages.slice(-2).map((m) => m.author)).toEqual(['staff', 'system'])
    await expect(api.replyToTicket('tck-26-1842', { body: 'x', internal: false, resolve: false }, actor)).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect(await api.ticket('tck-26-1842')).toEqual(before)
  })

  it('an internal note leaves a new ticket new; an empty reply is refused', async () => {
    const api = demo()
    await api.replyToTicket('tck-26-1841', { body: 'Checked the stamp setting.', internal: true, resolve: false }, actor)
    const detail = await api.ticket('tck-26-1841')
    expect(detail.ticket.status).toBe('new')
    expect(detail.messages.at(-1)?.author).toBe('note')
    await expect(api.replyToTicket('tck-26-1841', { body: '   ', internal: false, resolve: false }, actor)).rejects.toMatchObject({
      code: 'validation_failed',
      field: 'body',
    })
  })

  it('links a ticket to an incident once', async () => {
    const api = demo()
    const { undo } = await api.linkTicketToIncident('tck-26-1840', 'inc-26-031')
    await expect(api.linkTicketToIncident('tck-26-1840', 'inc-26-031')).rejects.toMatchObject({ code: 'conflict' })
    await undo()
    expect((await api.ticket('tck-26-1840')).ticket.incidentId).toBeNull()
  })
})

describe('communication centre', () => {
  it('counts the incident audience from the incident itself', async () => {
    const comms = await demo().comms()
    expect(comms.audiences.find((a) => a.key === 'incident_affected')?.tenants).toBe(17)
    expect(comms.reach.statusSubscribers).toBe(comms.statusPage.subscribers)
  })

  it('undoes each line’s action exactly, and refuses it a second time', async () => {
    const api = demo()
    const actions: CrCommsAction[] = [
      { kind: 'schedule', announcementId: 'ann-26-119' },
      { kind: 'publish_status', component: 'zatca' },
      { kind: 'mark_read', channel: 'on_call' },
      { kind: 'send_handover' },
    ]
    const before = await api.comms()
    for (const action of actions) {
      const { undo } = await api.commsAct(action)
      if (action.kind !== 'publish_status') await expect(api.commsAct(action)).rejects.toMatchObject({ code: 'conflict' })
      await undo()
      expect(await api.comms()).toEqual(before)
    }
  })

  it('refuses a status update for a component that is working', async () => {
    await expect(demo().commsAct({ kind: 'publish_status', component: 'apps' })).rejects.toMatchObject({ code: 'conflict' })
  })

  it('queues or schedules an announcement, and Undo removes it', async () => {
    const api = demo()
    const before = await api.comms()
    const now = await api.createAnnouncement({ audience: 'incident_affected', channels: ['in_app', 'whatsapp'], message: 'عاد إرسال الفواتير للهيئة طبيعياً.', sendAt: null })
    expect(now.announcement.status).toBe('queued')
    expect(now.tenants).toBe(17)
    const later = await api.createAnnouncement({ audience: 'all', channels: ['email'], message: 'Planned maintenance', sendAt: new Date(Date.now() + 86_400_000).toISOString() })
    expect(later.announcement.status).toBe('scheduled')
    await later.undo()
    await now.undo()
    expect(await api.comms()).toEqual(before)
  })

  it('refuses an empty message, a switched-off channel and a time already past', async () => {
    const api = demo()
    const base = { audience: 'all', channels: ['in_app'], message: 'Hello', sendAt: null } as const
    await expect(api.createAnnouncement({ ...base, message: ' ' })).rejects.toMatchObject({ field: 'message' })
    await expect(api.createAnnouncement({ ...base, channels: ['sms'] })).rejects.toMatchObject({ field: 'channels' })
    await expect(api.createAnnouncement({ ...base, sendAt: new Date(Date.now() - 60_000).toISOString() })).rejects.toMatchObject({ field: 'sendAt' })
    const { undo } = await api.setCommsChannel('whatsapp', false)
    await expect(api.createAnnouncement({ ...base, channels: ['in_app', 'whatsapp'] })).rejects.toMatchObject({ field: 'channels' })
    await undo()
    await expect(api.createAnnouncement({ ...base, channels: ['in_app', 'whatsapp'] })).resolves.toBeDefined()
  })
})

describe('WhatsApp templates', () => {
  it('holds fourteen templates: eleven approved, two waiting on Meta, one rejected', async () => {
    const { templates, account } = await demo().whatsappTemplates()
    const count = (s: string) => templates.filter((t) => t.status === s).length
    expect([templates.length, count('approved'), count('pending'), count('rejected')]).toEqual([14, 11, 2, 1])
    expect(account.dailyLimit).toBe(100_000)
  })

  it('adds a new template as waiting on Meta, refuses a bad or taken name, and Undo removes it', async () => {
    const api = demo()
    const before = await api.whatsappTemplates()
    const draft = { name: 'signed_quote_copy', category: 'utility', body: 'أهلاً {الاسم}، هذه نسختك الموقّعة من عرض السعر {رقم_العرض}.', button: 'download_pdf' } as const
    const added = await api.submitWhatsAppTemplate(draft)
    expect(added.template).toMatchObject({ status: 'pending', buttons: ['download_pdf'] })
    await expect(api.submitWhatsAppTemplate(draft)).rejects.toMatchObject({ code: 'conflict' })
    await expect(api.submitWhatsAppTemplate({ ...draft, name: 'Signed Copy' })).rejects.toMatchObject({ field: 'name' })
    await added.undo()
    expect(await api.whatsappTemplates()).toEqual(before)
  })

  it('resubmits only a rejected template, and Undo restores the rejection', async () => {
    const api = demo()
    const before = await api.whatsappTemplates()
    const rejected = before.templates.find((t) => t.status === 'rejected')!
    const done = await api.submitWhatsAppTemplate({ name: rejected.name, category: 'marketing', body: 'عرض الصيف لعملائنا المشتركين.', button: 'none' }, rejected.id)
    expect(done.template).toMatchObject({ status: 'pending', rejectionReason: null })
    const approved = before.templates.find((t) => t.status === 'approved')!
    await expect(
      api.submitWhatsAppTemplate({ name: approved.name, category: approved.category, body: approved.body, button: 'none' }, approved.id),
    ).rejects.toMatchObject({ code: 'conflict' })
    await done.undo()
    expect(await api.whatsappTemplates()).toEqual(before)
  })
})

describe('live client', () => {
  it('answers every tickets-group read and write as not served, with a 501', async () => {
    const live = createLiveControlRoomApi('https://api.invalid')
    const calls: Promise<unknown>[] = [
      live.tickets(),
      live.ticket('x'),
      live.ticketAct('x', actor),
      live.distributeTickets(),
      live.setTicketRule('by_skill', false),
      live.linkTicketToIncident('x', 'y'),
      live.replyToTicket('x', { body: 'x', internal: false, resolve: false }, actor),
      live.comms(),
      live.commsAct({ kind: 'send_handover' }),
      live.createAnnouncement({ audience: 'all', channels: ['in_app'], message: 'x', sendAt: null }),
      live.setCommsChannel('sms', true),
      live.whatsappTemplates(),
      live.submitWhatsAppTemplate({ name: 'x', category: 'utility', body: 'x', button: 'none' }),
    ]
    for (const call of calls) await expect(call).rejects.toMatchObject({ code: 'unsupported', status: 501 })
  })
})

describe('tickets group routes', () => {
  it('routes the four screens under the superadmin module', () => {
    for (const name of ['Control-Room-Tickets', 'Control-Room-Ticket', 'Control-Room-Comms', 'Control-Room-WhatsApp']) {
      expect(SCREEN_MODULE[name], name).toBe('superadmin')
    }
    expect(crHref('tickets')).toBe('/control-room/tickets')
    expect(crHref('comms')).toBe('/control-room/comms')
    expect(crHref('whatsapp')).toBe('/control-room/whatsapp-templates')
  })

  it('links a ticket by its id and lights the list for it', () => {
    expect(crHref('ticket')).toBeNull()
    expect(crHref('ticket', 'tck-26-1842')).toBe('/control-room/tickets/tck-26-1842')
    expect(crDestinationFor('/control-room/tickets/tck-26-1842')?.key).toBe('ticket')
    expect(crActiveKey('/control-room/tickets/tck-26-1842')).toBe('tickets')
  })
})
