/* One slice of the Control Room's data seam (`./apis-control-room.ts`): the
 * tickets group — CRTickets, CRTicket, CRComms and CRWhatsApp. Its own module
 * for the 1,000-line ratchet; the methods are part of `ControlRoomApi` (the
 * interface there extends `CrTicketsGroupApi`) and both clients spread these
 * implementations in. */
import type { CrDemoData } from './fixtures-control-room'
import type {
  CrDecisionOutcome,
  CrTicketRow,
  CrUndoable,
} from './rows-control-room'
import type { CrActor } from './apis-control-room'
import { RepositoryError } from './types'

const NOT_SERVED = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the Control Room yet.`, { status: 501 })

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new RepositoryError('not_found', `${what} ${id} was not found.`, { status: 404 })
  return row
}

/** The demo store's shape (`DemoState` in `./apis-control-room`). */
interface DemoState {
  data: CrDemoData
  outcomes: Record<string, CrDecisionOutcome>
}

/* ── Control Room · tickets group ────────────────────────────────────────
 * CRTickets, CRTicket, CRComms, CRWhatsApp. Append-only: the interface
 * below merges into `ControlRoomApi`, and both clients spread their half in.
 *
 * Only function declarations live here: `controlRoomApi` above is built
 * while this module is still evaluating, so a `const` in this block would
 * not exist yet when the factories run.
 *
 * Nothing here talks to a messaging provider. A WhatsApp template is
 * reviewed by Meta, an announcement goes out over WhatsApp, e-mail or text —
 * the demo store only records the row and its state; the live client answers
 * "not served" until a server route exists, and that route must sit behind a
 * port (docs/gov-access/REGISTER.md, the tickets-group note). */
import type {
  CrAnnouncementCreated,
  CrAnnouncementDraft,
  CrComms,
  CrCommsAction,
  CrCommsChannel,
  CrTicketBoard,
  CrTicketDetail,
  CrTicketEvent,
  CrTicketMessage,
  CrTicketNextAction,
  CrTicketOutcome,
  CrTicketReply,
  CrTicketRuleKey,
  CrTicketsDistributed,
  CrWaBoard,
  CrWaTemplateDraft,
  CrWaTemplateRow,
  CrWaTemplateSubmitted,
} from './rows-control-room'

/** Merged into `ControlRoomApi`. A named interface rather than a bare merge,
 *  so the two halves below are typed against this group's methods only. */

export interface CrTicketsGroupApi {
  /** «التذاكر»: every ticket with its proposed next step. */
  tickets(): Promise<CrTicketBoard>
  /** One ticket, its conversation and the records around it. */
  ticket(id: string): Promise<CrTicketDetail>
  /** Take the next step a ticket's line offers. */
  ticketAct(ticketId: string, actor: CrActor): Promise<CrUndoable>
  /** Give every unowned ticket an owner, by skill and current load. */
  distributeTickets(): Promise<CrTicketsDistributed>
  setTicketRule(key: CrTicketRuleKey, enabled: boolean): Promise<CrUndoable>
  linkTicketToIncident(ticketId: string, incidentId: string): Promise<CrUndoable>
  replyToTicket(ticketId: string, reply: CrTicketReply, actor: CrActor): Promise<CrUndoable>
  /** «مركز التواصل». */
  comms(): Promise<CrComms>
  commsAct(action: CrCommsAction): Promise<CrUndoable>
  createAnnouncement(draft: CrAnnouncementDraft): Promise<CrAnnouncementCreated>
  setCommsChannel(key: CrCommsChannel, enabled: boolean): Promise<CrUndoable>
  /** «قوالب واتساب». */
  whatsappTemplates(): Promise<CrWaBoard>
  /** Add a template for review, or resubmit a rejected one (`replacesId`). */
  submitWhatsAppTemplate(draft: CrWaTemplateDraft, replacesId?: string): Promise<CrWaTemplateSubmitted>
}

/** Meta's rule for a template name. */
export function isWaTemplateName(name: string): boolean {
  return /^[a-z][a-z0-9_]{0,511}$/.test(name)
}

export function liveTicketsGroup(): CrTicketsGroupApi {
  return {
    async tickets() {
      throw NOT_SERVED('platform tickets')
    },
    async ticket() {
      throw NOT_SERVED('platform tickets')
    },
    async ticketAct() {
      throw NOT_SERVED('ticket steps')
    },
    async distributeTickets() {
      throw NOT_SERVED('ticket distribution')
    },
    async setTicketRule() {
      throw NOT_SERVED('ticket routing rules')
    },
    async linkTicketToIncident() {
      throw NOT_SERVED('incident links')
    },
    async replyToTicket() {
      throw NOT_SERVED('ticket replies')
    },
    async comms() {
      throw NOT_SERVED('the communication centre')
    },
    async commsAct() {
      throw NOT_SERVED('the communication centre')
    },
    async createAnnouncement() {
      throw NOT_SERVED('announcements')
    },
    async setCommsChannel() {
      throw NOT_SERVED('announcement channels')
    },
    async whatsappTemplates() {
      throw NOT_SERVED('WhatsApp templates')
    },
    async submitWhatsAppTemplate() {
      throw NOT_SERVED('WhatsApp template review')
    },
  }
}

export function demoTicketsGroup(store: () => DemoState): CrTicketsGroupApi {
  /** Next steps taken this session, by ticket id. */
  const outcomes: Record<string, CrTicketOutcome> = {}
  const data = () => store().data
  const group = () => store().data.ticketsGroup
  const activeIncident = () => data().incidents.find((i) => i.status !== 'resolved') ?? null
  const conflict = (message: string) => new RepositoryError('conflict', message, { status: 409 })
  const invalid = (message: string, field: string) => new RepositoryError('validation_failed', message, { field, status: 422 })

  /** Restores every field of a row as it is now. */
  const snapshot = <T extends object>(row: T) => {
    const before = clone(row)
    return () => {
      for (const key of Object.keys(row)) if (!(key in before)) delete (row as Record<string, unknown>)[key]
      Object.assign(row, before)
    }
  }

  let sequence = 0
  const addMessage = (message: Omit<CrTicketMessage, 'id' | 'at'>) => {
    const row: CrTicketMessage = { ...message, id: `msg-${Date.now()}-${++sequence}`, at: new Date().toISOString() }
    group().messages.push(row)
    return () => {
      const index = group().messages.findIndex((m) => m.id === row.id)
      if (index >= 0) group().messages.splice(index, 1)
    }
  }
  const addEvent = (ticketId: string, event: CrTicketEvent) =>
    addMessage({ ticketId, author: 'system', name: null, nameAr: null, body: null, event })

  const nextFor = (ticket: CrTicketRow): CrTicketNextAction | null => {
    const next = group().nextActions[ticket.id] ?? null
    if (!next || outcomes[ticket.id]) return next
    if (ticket.status === 'resolved') return null
    if (next.kind === 'link_incident' && ticket.incidentId) return null
    return next
  }

  const isUnowned = (t: CrTicketRow) => t.status !== 'resolved' && t.assigneeId === null && t.assigneeName === null

  const tickets = async (): Promise<CrTicketBoard> =>
    clone({
      items: data().tickets.map((ticket) => ({ ticket, next: nextFor(ticket), outcome: outcomes[ticket.id] ?? null })),
      rules: group().rules,
      staff: data().staff,
      activeIncident: activeIncident(),
    })

  const ticket = async (id: string): Promise<CrTicketDetail> => {
    const row = find(data().tickets, id, 'Ticket')
    const active = activeIncident()
    let messages = group().messages.filter((m) => m.ticketId === id)
    if (!messages.length) {
      /* A ticket opened this session through «تذكرة جديدة». */
      messages = [
        { id: `msg-${id}-1`, ticketId: id, author: 'requester', name: row.requesterName, nameAr: row.requesterNameAr, body: row.subject, event: null, at: row.createdAt },
        { id: `msg-${id}-2`, ticketId: id, author: 'system', name: null, nameAr: null, body: null, event: { kind: 'created', priority: row.priority, assigneeId: row.assigneeId }, at: row.createdAt },
      ]
    }
    return clone({
      ticket: row,
      /* In the order written: the store only appends, so that is oldest
       * first without trusting two clocks to agree. */
      messages,
      tenant: data().tenants.find((t) => t.id === row.tenantId) ?? null,
      incident: row.incidentId ? (data().incidents.find((i) => i.id === row.incidentId) ?? null) : null,
      suggestedIncident:
        active && !row.incidentId && row.status !== 'resolved' && row.category === 'invoicing' && active.component === 'zatca' ? active : null,
      next: nextFor(row),
      outcome: outcomes[id] ?? null,
      staff: data().staff,
    })
  }

  const link = (row: CrTicketRow, incidentId: string) => {
    const incident = find(data().incidents, incidentId, 'Incident')
    row.incidentId = incident.id
    if (row.status === 'new') row.status = 'open'
    return addEvent(row.id, { kind: 'linked', incidentCode: incident.code })
  }

  const ticketAct = async (ticketId: string, actor: CrActor): Promise<CrUndoable> => {
    const row = find(data().tickets, ticketId, 'Ticket')
    if (outcomes[ticketId]) throw conflict('This step has already been taken.')
    const next = nextFor(row)
    if (!next) throw conflict('This ticket has no step to take.')
    const reverts: (() => void)[] = [snapshot(row)]
    const outcome: CrTicketOutcome = { ticketId, kind: next.kind, assigneeId: null, assigneeName: null, at: new Date().toISOString() }
    switch (next.kind) {
      case 'link_incident':
        reverts.push(link(row, next.incidentId))
        break
      case 'take':
        row.assigneeId = null
        row.assigneeName = actor.name
        if (row.status === 'new') row.status = 'open'
        outcome.assigneeName = actor.name
        break
      case 'route':
        find(data().staff, next.staffId, 'Staff member')
        row.assigneeId = next.staffId
        row.assigneeName = null
        outcome.assigneeId = next.staffId
        reverts.push(addEvent(ticketId, { kind: 'routed', staffId: next.staffId }))
        break
      case 'canned_reply':
        row.status = 'pending'
        reverts.push(addMessage({ ticketId, author: 'staff', name: actor.name, nameAr: actor.name, body: next.body, event: null }))
        break
      case 'refer_tenant':
        row.status = 'pending'
        reverts.push(addEvent(ticketId, { kind: 'referred', tenantName: next.tenantName, tenantNameAr: next.tenantNameAr }))
        break
      case 'approve': {
        /* A refund ticket signs off the refund request it is about. */
        if (next.requestId) {
          const request = find(data().requests, next.requestId, 'Request')
          reverts.push(snapshot(request))
          request.status = 'approved'
        }
        row.status = 'resolved'
        reverts.push(addEvent(ticketId, { kind: 'approved' }))
        break
      }
    }
    outcomes[ticketId] = outcome
    return {
      async undo() {
        for (const revert of reverts.reverse()) revert()
        delete outcomes[ticketId]
      },
    }
  }

  const distributeTickets = async (): Promise<CrTicketsDistributed> => {
    const { tickets: rows, staff } = data()
    const unowned = rows.filter(isUnowned)
    if (!unowned.length) throw conflict('Every open ticket already has an owner.')
    const bySkill = group().rules.find((r) => r.key === 'by_skill')?.enabled ?? false
    const load = new Map(staff.map((s) => [s.id, rows.filter((t) => t.assigneeId === s.id && t.status !== 'resolved').length]))
    const leastLoaded = (roles: readonly string[]) =>
      staff.filter((s) => roles.includes(s.role)).sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0] ?? null
    const reverts: (() => void)[] = []
    const counts = new Map<string, number>()
    for (const row of unowned) {
      const next = group().nextActions[row.id]
      const owner = !bySkill
        ? leastLoaded(['support', 'billing', 'success'])
        : next?.kind === 'route'
          ? (staff.find((s) => s.id === next.staffId) ?? null)
          : row.category === 'billing'
            ? leastLoaded(['billing'])
            : leastLoaded(['support'])
      if (!owner) continue
      reverts.push(snapshot(row))
      row.assigneeId = owner.id
      load.set(owner.id, (load.get(owner.id) ?? 0) + 1)
      counts.set(owner.id, (counts.get(owner.id) ?? 0) + 1)
    }
    return {
      assigned: [...counts].map(([staffId, count]) => ({ staffId, count })),
      async undo() {
        for (const revert of reverts.reverse()) revert()
      },
    }
  }

  const setTicketRule = async (key: CrTicketRuleKey, enabled: boolean): Promise<CrUndoable> => {
    const rule = group().rules.find((r) => r.key === key)
    if (!rule) throw new RepositoryError('not_found', `Rule ${key} was not found.`, { status: 404 })
    const before = rule.enabled
    rule.enabled = enabled
    return {
      async undo() {
        rule.enabled = before
      },
    }
  }

  const linkTicketToIncident = async (ticketId: string, incidentId: string): Promise<CrUndoable> => {
    const row = find(data().tickets, ticketId, 'Ticket')
    if (row.incidentId === incidentId) throw conflict('This ticket is already linked to that incident.')
    const revertRow = snapshot(row)
    const revertEvent = link(row, incidentId)
    return {
      async undo() {
        revertEvent()
        revertRow()
      },
    }
  }

  const replyToTicket = async (ticketId: string, reply: CrTicketReply, actor: CrActor): Promise<CrUndoable> => {
    const row = find(data().tickets, ticketId, 'Ticket')
    const body = reply.body.trim()
    if (!body) throw invalid('A reply needs some text.', 'body')
    if (row.status === 'resolved') throw conflict('This ticket is already resolved.')
    const reverts: (() => void)[] = [snapshot(row)]
    reverts.push(addMessage({ ticketId, author: reply.internal ? 'note' : 'staff', name: actor.name, nameAr: actor.name, body, event: null }))
    if (reply.resolve) {
      row.status = 'resolved'
      reverts.push(addEvent(ticketId, { kind: 'resolved' }))
    } else if (!reply.internal && row.status === 'new') {
      row.status = 'open'
    }
    return {
      async undo() {
        for (const revert of reverts.reverse()) revert()
      },
    }
  }

  const comms = async (): Promise<CrComms> => {
    const g = group()
    const active = activeIncident()
    return clone({
      announcements: g.announcements,
      components: data().components,
      statusPage: g.statusPage,
      activeIncident: active,
      team: g.team,
      handover: g.handover,
      templates: g.replyTemplates,
      /* Who the incident touches is the incident's own figure. */
      audiences: g.audiences.map((a) => (a.key === 'incident_affected' ? { ...a, tenants: active?.affectedTenants ?? 0 } : a)),
      channels: g.channels,
      reach: { ...g.reach, statusSubscribers: g.statusPage.subscribers },
      staff: data().staff,
    })
  }

  const commsAct = async (action: CrCommsAction): Promise<CrUndoable> => {
    const g = group()
    let revert: () => void
    switch (action.kind) {
      case 'schedule': {
        const row = find(g.announcements, action.announcementId, 'Announcement')
        if (row.status !== 'draft') throw conflict('Only a draft can be scheduled.')
        revert = snapshot(row)
        row.status = 'scheduled'
        row.sendAt = row.proposedAt ?? new Date(Date.now() + 60 * 60_000).toISOString()
        break
      }
      case 'publish_status': {
        const component = data().components.find((c) => c.key === action.component)
        if (!component || component.status === 'operational') throw conflict('There is nothing to report for this component.')
        revert = snapshot(g.statusPage)
        g.statusPage.updatesPublished += 1
        g.statusPage.lastPublishedAt = new Date().toISOString()
        break
      }
      case 'mark_read': {
        const channel = g.team.find((c) => c.key === action.channel)
        if (!channel) throw new RepositoryError('not_found', `Channel ${action.channel} was not found.`, { status: 404 })
        if (!channel.unread) throw conflict('Nothing unread in this channel.')
        revert = snapshot(channel)
        channel.unread = 0
        break
      }
      case 'send_handover': {
        if (g.handover.sentAt) throw conflict('The handover has already been sent.')
        revert = snapshot(g.handover)
        g.handover.sentAt = new Date().toISOString()
        break
      }
    }
    return {
      async undo() {
        revert()
      },
    }
  }

  const createAnnouncement = async (draft: CrAnnouncementDraft): Promise<CrAnnouncementCreated> => {
    const g = group()
    const message = draft.message.trim()
    if (!message) throw invalid('An announcement needs a message.', 'message')
    if (!draft.channels.length) throw invalid('Choose at least one channel.', 'channels')
    const off = draft.channels.filter((key) => !g.channels.find((c) => c.key === key)?.enabled)
    if (off.length) throw invalid(`The ${off.join(', ')} channel is switched off.`, 'channels')
    if (draft.sendAt !== null && !(Date.parse(draft.sendAt) > Date.now())) throw invalid('Schedule it for a time still to come.', 'sendAt')
    const audience = (await comms()).audiences.find((a) => a.key === draft.audience)
    if (!audience) throw invalid(`Unknown audience ${draft.audience}.`, 'audience')
    const now = new Date().toISOString()
    const row = {
      id: `ann-${Date.now()}-${++sequence}`,
      title: message.split('\n')[0].slice(0, 120),
      audience: draft.audience,
      channels: [...draft.channels],
      status: draft.sendAt ? ('scheduled' as const) : ('queued' as const),
      sendAt: draft.sendAt ?? now,
      proposedAt: null,
      createdAt: now,
    }
    g.announcements.unshift(row)
    return {
      announcement: clone(row),
      tenants: audience.tenants,
      async undo() {
        const index = group().announcements.findIndex((a) => a.id === row.id)
        if (index >= 0) group().announcements.splice(index, 1)
      },
    }
  }

  const setCommsChannel = async (key: CrCommsChannel, enabled: boolean): Promise<CrUndoable> => {
    const channel = group().channels.find((c) => c.key === key)
    if (!channel) throw new RepositoryError('not_found', `Channel ${key} was not found.`, { status: 404 })
    const before = channel.enabled
    channel.enabled = enabled
    return {
      async undo() {
        channel.enabled = before
      },
    }
  }

  const whatsappTemplates = async (): Promise<CrWaBoard> =>
    clone({ templates: group().waTemplates, account: group().waAccount, sample: group().waSample })

  const submitWhatsAppTemplate = async (draft: CrWaTemplateDraft, replacesId?: string): Promise<CrWaTemplateSubmitted> => {
    const list = group().waTemplates
    const name = draft.name.trim()
    const body = draft.body.trim()
    if (!isWaTemplateName(name)) throw invalid('Use lowercase letters, digits and underscores, starting with a letter.', 'name')
    if (!body) throw invalid('A template needs a body.', 'body')
    if (list.some((t) => t.name === name && t.id !== replacesId)) throw conflict(`A template named ${name} already exists.`)
    const fields = {
      name,
      category: draft.category,
      body,
      buttons: draft.button === 'download_pdf' ? (['download_pdf'] as CrWaTemplateRow['buttons']) : [],
      status: 'pending' as const,
      rejectionReason: null,
      submittedAt: new Date().toISOString(),
    }
    if (replacesId) {
      const row = find(list, replacesId, 'Template')
      if (row.status !== 'rejected') throw conflict('Only a rejected template is resubmitted.')
      const revert = snapshot(row)
      Object.assign(row, fields)
      return {
        template: clone(row),
        async undo() {
          revert()
        },
      }
    }
    const row: CrWaTemplateRow = {
      id: `wa-${Date.now()}-${++sequence}`,
      title: name,
      optInOnly: draft.category === 'marketing',
      sentThisMonth: null,
      readRatePct: null,
      ...fields,
    }
    list.unshift(row)
    return {
      template: clone(row),
      async undo() {
        const index = group().waTemplates.findIndex((t) => t.id === row.id)
        if (index >= 0) group().waTemplates.splice(index, 1)
      },
    }
  }

  return {
    tickets,
    ticket,
    ticketAct,
    distributeTickets,
    setTicketRule,
    linkTicketToIncident,
    replyToTicket,
    comms,
    commsAct,
    createAnnouncement,
    setCommsChannel,
    whatsappTemplates,
    submitWhatsAppTemplate,
  }
}
/* ── end tickets group ── */
