/* One slice of the data seam: the Control Room (غرفة التحكم), the platform
 * operator's console. Rows are typed in `./rows-control-room.ts`; the demo
 * content is `./fixtures-control-room.ts`.
 *
 * Two implementations of one interface, chosen by `VITE_API_URL` exactly as
 * `repository` is:
 *
 *  - **live** reads what the server already serves to the platform operator
 *    (`/platform/*`, `server/src/routes/platform.ts`, `requirePlatformOperator`)
 *    and answers `RepositoryError('unsupported')` for everything it does not
 *    serve yet. A screen renders that as "not served by this server yet", never
 *    as fixture rows: the live console must not show an invented tenant,
 *    ticket or incident (the reason `platformApi` has no mock).
 *  - **demo** is an in-memory store over the design's sample content, for the
 *    build with no API, where every shell carries the Demo badge. Its writes
 *    change that store only, and each returns an `undo`.
 *
 * The endpoints the live side will need are listed under "Control Room" in
 * `project/handoff/API_ENDPOINTS.md`, with which of them exist today.
 *
 * Imported directly by the Control Room screens, not through `../repository`:
 * this area is a lazily loaded chunk, and the barrel is in the entry chunk
 * every first paint downloads (the reason `apis-registration.ts` gives). */
import { API_URL } from './active'
import { createPlatformApi, type PlatformOrganizationRow } from './apis-blk013'
import { seedControlRoom, type CrDemoData } from './fixtures-control-room'
import type {
  CrDecision,
  CrDecisionOutcome,
  CrHome,
  CrPriority,
  CrRequestRow,
  CrTenantRow,
  CrTicketDraft,
  CrTicketRow,
  CrUndoable,
} from './rows-control-room'
// Control Room · health group
import type {
  CrAnalytics,
  CrFunnelStep,
  CrHealth,
  CrHealthActed,
  CrIncidentDetail,
  CrIncidentTarget,
  CrIncidentUpdateDraft,
  CrIncidentUpdateSent,
  CrReleaseCreated,
  CrReleaseDraft,
  CrReleaseRuleKey,
  CrReleases,
  CrReleaseTarget,
} from './rows-control-room'
import { demoHealthGroup, liveHealthGroup } from './apis-control-room-health'
import { RepositoryError } from './types'

/** The operator acting, as the session names them. */
export interface CrActor {
  name: string
}

export interface CrTicketCreated extends CrUndoable {
  ticket: CrTicketRow
}

export interface ControlRoomApi {
  /** Which implementation this is, so a screen can say where its rows came
   *  from. */
  readonly mode: 'live' | 'demo'
  /** Everything the home page shows, in one read. */
  home(): Promise<CrHome>
  /** Take the one action a home-queue line offers. */
  decide(decisionId: string, actor: CrActor): Promise<CrUndoable>
  /** Approve several pending requests at once (the bulk suggestion). */
  approveRequests(requestIds: readonly string[]): Promise<CrUndoable>
  createTicket(draft: CrTicketDraft): Promise<CrTicketCreated>
  /** The tenant directory. Live: `GET /platform/organizations`. */
  tenants(query?: { q?: string }): Promise<CrTenantRow[]>
  // Control Room · health group
  /** «صحة المنصة»: every health line, the platform's load, who is on call. */
  health(): Promise<CrHealth>
  /** Take the one action a health line offers. */
  actOnHealthCheck(checkId: string, actor: CrActor): Promise<CrHealthActed>
  /** One incident with its timeline, affected tenants, updates and review.
   *  `id` is the incident's id or its code. */
  incident(id: string): Promise<CrIncidentDetail>
  actOnIncident(incidentId: string, target: CrIncidentTarget, actor: CrActor): Promise<CrUndoable>
  sendIncidentUpdate(incidentId: string, draft: CrIncidentUpdateDraft): Promise<CrIncidentUpdateSent>
  analytics(): Promise<CrAnalytics>
  /** Send the help message to the workshops stopped before `step`. */
  nudgeFunnelStep(step: CrFunnelStep): Promise<CrUndoable>
  releases(): Promise<CrReleases>
  actOnRelease(target: CrReleaseTarget, actor: CrActor): Promise<CrUndoable>
  setReleaseRule(rule: CrReleaseRuleKey, on: boolean): Promise<CrUndoable>
  createRelease(draft: CrReleaseDraft, actor: CrActor): Promise<CrReleaseCreated>
}

/** How long before its SLA runs out a ticket counts as close to it. */
export const SLA_WARNING_MS = 2 * 60 * 60_000

/** The SLA a new ticket gets, by priority. */
export const SLA_HOURS: Readonly<Record<CrPriority, number>> = { P1: 1, P2: 4, P3: 24 }

/* ------------------------------------------------------------------ live */

const NOT_SERVED = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the Control Room yet.`, { status: 501 })

function tenantFromOrganization(row: PlatformOrganizationRow): CrTenantRow {
  return {
    id: row.id,
    name: row.name,
    nameAr: row.nameAr,
    city: null,
    cityAr: null,
    plan: row.plan,
    status: row.status,
    branches: null,
    users: row.users,
    mrrHalalas: null,
    lastActiveAt: null,
    createdAt: row.createdAt,
  }
}

export function createLiveControlRoomApi(baseUrl: string): ControlRoomApi {
  const platform = createPlatformApi(baseUrl)
  return {
    mode: 'live',
    async home() {
      throw NOT_SERVED('the home queue')
    },
    async decide() {
      throw NOT_SERVED('decisions')
    },
    async approveRequests() {
      throw NOT_SERVED('request approvals')
    },
    async createTicket() {
      throw NOT_SERVED('platform tickets')
    },
    async tenants(query = {}) {
      const list = await platform.listOrganizations({ q: query.q, pageSize: 100, sort: 'name', dir: 'asc' })
      return list.rows.map(tenantFromOrganization)
    },
    // Control Room · health group
    ...liveHealthGroup(),
  }
}

/* ------------------------------------------------------------------ demo */

interface DemoState {
  data: CrDemoData
  outcomes: Record<string, CrDecisionOutcome>
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new RepositoryError('not_found', `${what} ${id} was not found.`, { status: 404 })
  return row
}

function nearSla(ticket: CrTicketRow, now: number): boolean {
  return ticket.status !== 'resolved' && new Date(ticket.slaDueAt).getTime() - now <= SLA_WARNING_MS
}

function nextTicketCode(tickets: readonly CrTicketRow[]): string {
  const numbers = tickets.map((t) => Number(t.code.split('-').pop())).filter(Number.isFinite)
  const prefix = tickets[0]?.code.split('-').slice(0, 2).join('-') ?? 'TCK-26'
  return `${prefix}-${Math.max(0, ...numbers) + 1}`
}

/** The decisions the queue lists, resolved to the records they are about. */
function resolveQueue(data: CrDemoData): CrDecision[] {
  const active = data.incidents.find((i) => i.status !== 'resolved') ?? null
  const decisions: CrDecision[] = []
  for (const ref of data.queue) {
    const [kind, id] = ref.split(':')
    if (kind === 'incident') {
      decisions.push({ id: ref, kind: 'incident', action: 'send_update', incident: find(data.incidents, id, 'Incident') })
    } else if (kind === 'ticket') {
      const ticket = find(data.tickets, id, 'Ticket')
      /* An invoicing fault while an e-invoicing incident is open is that
       * incident until someone says otherwise; anything else is taken. */
      const linkable = active !== null && ticket.category === 'invoicing' && active.component === 'zatca'
      decisions.push({
        id: ref,
        kind: 'ticket',
        action: linkable ? 'link_incident' : 'take',
        ticket,
        incident: linkable ? active : null,
      })
    } else if (kind === 'request') {
      const request = find(data.requests, id, 'Request')
      const action = request.kind === 'refund' ? 'approve_refund' : request.discountPct ? 'approve_discount' : 'approve'
      decisions.push({ id: ref, kind: 'request', action, request })
    } else if (kind === 'churn') {
      decisions.push({ id: ref, kind: 'churn', action: 'distribute', churn: data.churn })
    }
  }
  return decisions
}

export function createDemoControlRoomApi(seed: () => CrDemoData = () => seedControlRoom()): ControlRoomApi {
  let state: DemoState | null = null
  const store = (): DemoState => (state ??= { data: seed(), outcomes: {} })

  const markDone = (decisionId: string, outcome: Partial<CrDecisionOutcome>) => {
    store().outcomes[decisionId] = {
      decisionId,
      assigneeId: null,
      assigneeName: null,
      at: new Date().toISOString(),
      ...outcome,
    }
  }

  const home = async (): Promise<CrHome> => {
    const { data, outcomes } = store()
    const now = Date.now()
    const active = data.incidents.find((i) => i.status !== 'resolved') ?? null
    return clone({
      date: new Date(now).toISOString(),
      onCall: data.staff.find((s) => s.onCall) ?? null,
      decisions: resolveQueue(data),
      outcomes,
      counts: {
        requestsPending: data.requests.filter((r) => r.status === 'pending').length,
        ticketsNearSla: data.tickets.filter((t) => nearSla(t, now)).length,
        openIncidents: data.incidents.filter((i) => i.status !== 'resolved').length,
      },
      bulkApprovable: data.requests.filter((r) => r.bulkEligible && r.status === 'pending'),
      components: data.components,
      today: data.today,
      activeIncident: active,
      nextSignup: data.requests.find((r) => r.kind === 'signup' && r.status === 'pending' && r.autoChecksPassed) ?? null,
      staff: data.staff,
    })
  }

  /** Sets a request's status and returns the inverse. */
  const setRequestStatus = (request: CrRequestRow, status: CrRequestRow['status']) => {
    const before = request.status
    request.status = status
    return () => {
      request.status = before
    }
  }

  const decide = async (decisionId: string, actor: CrActor): Promise<CrUndoable> => {
    const { data, outcomes } = store()
    if (outcomes[decisionId]) {
      throw new RepositoryError('conflict', 'This decision has already been taken.', { status: 409 })
    }
    const decision = resolveQueue(data).find((d) => d.id === decisionId)
    if (!decision) throw new RepositoryError('not_found', `Decision ${decisionId} was not found.`, { status: 404 })

    let revert: () => void
    switch (decision.kind) {
      case 'incident': {
        const incident = find(data.incidents, decision.incident.id, 'Incident')
        const before = { updatesSent: incident.updatesSent, lastUpdateAt: incident.lastUpdateAt }
        incident.updatesSent += 1
        incident.lastUpdateAt = new Date().toISOString()
        markDone(decisionId, {})
        revert = () => Object.assign(incident, before)
        break
      }
      case 'ticket': {
        const ticket = find(data.tickets, decision.ticket.id, 'Ticket')
        const before = { incidentId: ticket.incidentId, assigneeName: ticket.assigneeName, status: ticket.status }
        if (decision.action === 'link_incident' && decision.incident) {
          ticket.incidentId = decision.incident.id
          markDone(decisionId, {})
        } else {
          ticket.assigneeName = actor.name
          markDone(decisionId, { assigneeName: actor.name })
        }
        ticket.status = 'open'
        revert = () => Object.assign(ticket, before)
        break
      }
      case 'request': {
        revert = setRequestStatus(find(data.requests, decision.request.id, 'Request'), 'approved')
        markDone(decisionId, {})
        break
      }
      case 'churn': {
        markDone(decisionId, { assigneeId: data.churn.ownerId })
        revert = () => undefined
        break
      }
    }
    return {
      async undo() {
        revert()
        delete store().outcomes[decisionId]
      },
    }
  }

  const approveRequests = async (requestIds: readonly string[]): Promise<CrUndoable> => {
    const { data, outcomes } = store()
    const reverts: (() => void)[] = []
    const marked: string[] = []
    for (const id of requestIds) {
      const request = find(data.requests, id, 'Request')
      if (request.status !== 'pending') continue
      reverts.push(setRequestStatus(request, 'approved'))
      /* A queue line about one of these is decided by the same approval. */
      const line = `request:${id}`
      if (data.queue.includes(line) && !outcomes[line]) {
        markDone(line, {})
        marked.push(line)
      }
    }
    return {
      async undo() {
        for (const revert of reverts) revert()
        for (const line of marked) delete store().outcomes[line]
      },
    }
  }

  const createTicket = async (draft: CrTicketDraft): Promise<CrTicketCreated> => {
    const { data } = store()
    const subject = draft.subject.trim()
    const requester = draft.requester.trim()
    if (!subject) throw new RepositoryError('validation_failed', 'A ticket needs a subject.', { field: 'subject', status: 422 })
    if (!requester && draft.requesterKind !== 'internal') {
      throw new RepositoryError('validation_failed', 'Name the tenant or the mobile number.', { field: 'requester', status: 422 })
    }
    /* The support member holding the fewest open tickets takes it. */
    const support = data.staff.filter((s) => s.role === 'support')
    const load = (id: string) => data.tickets.filter((t) => t.assigneeId === id && t.status !== 'resolved').length
    const assignee = support.sort((a, b) => load(a.id) - load(b.id))[0] ?? null
    const tenant = data.tenants.find((t) => t.nameAr === requester || t.name === requester) ?? null
    const now = Date.now()
    const ticket: CrTicketRow = {
      id: `tck-${now}`,
      code: nextTicketCode(data.tickets),
      subject,
      requesterKind: draft.requesterKind,
      tenantId: tenant?.id ?? null,
      requesterName: tenant?.name ?? requester,
      requesterNameAr: tenant?.nameAr ?? null,
      channel: draft.channel,
      priority: draft.priority,
      category: 'other',
      status: 'new',
      assigneeId: assignee?.id ?? null,
      assigneeName: null,
      incidentId: null,
      slaDueAt: new Date(now + SLA_HOURS[draft.priority] * 60 * 60_000).toISOString(),
      createdAt: new Date(now).toISOString(),
    }
    data.tickets.unshift(ticket)
    return {
      ticket: clone(ticket),
      async undo() {
        const index = store().data.tickets.findIndex((t) => t.id === ticket.id)
        if (index >= 0) store().data.tickets.splice(index, 1)
      },
    }
  }

  const tenants = async (query: { q?: string } = {}) => {
    const q = query.q?.trim().toLowerCase()
    const rows = store().data.tenants.filter(
      (t) => !q || t.name.toLowerCase().includes(q) || (t.nameAr ?? '').includes(q) || t.id === q,
    )
    return clone(rows)
  }

  return {
    mode: 'demo',
    home,
    decide,
    approveRequests,
    createTicket,
    tenants,
    // Control Room · health group
    ...demoHealthGroup(() => store().data),
  }
}

/** The one Control Room client the screens use. */
export const controlRoomApi: ControlRoomApi = API_URL ? createLiveControlRoomApi(API_URL) : createDemoControlRoomApi()
