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
  // Control Room · requests group
  CrRequestOutcome,
  CrRequestTrack,
  CrRequestTracking,
  CrRequestsBoard,
  CrReviewDecisionDraft,
  CrSignupReviewView,
} from './rows-control-room'
import { RepositoryError } from './types'
// Control Room · staff group
import type {
  CrHelp,
  CrHelpArticleDraft,
  CrHelpArticleRow,
  CrHelpGapRow,
  CrHelpSettingKey,
  CrSecurity,
  CrSecurityAlertKind,
  CrSecurityPolicyKey,
  CrSecurityResolution,
  CrStaffRow,
  CrTeam,
  CrTeamInviteDraft,
  CrTeamInviteRow,
  CrTeamPolicyKey,
} from './rows-control-room'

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
  // ── Control Room · requests group ──
  /** «الطلبات»: open requests by tab, with their counts. */
  requests(): Promise<CrRequestsBoard>
  /** Take the one action a request line offers. */
  actOnRequest(requestId: string, actor: CrActor): Promise<CrRequestActed>
  /** «مراجعة طلب اشتراك»: one sign-up's checks and request. */
  signupReview(requestId: string): Promise<CrSignupReviewView>
  /** «تأكيد القرار»: approve, ask for information, or reject a sign-up. */
  decideSignup(requestId: string, draft: CrReviewDecisionDraft, actor: CrActor): Promise<CrUndoable>
  /** Book the onboarding session a sign-up's note asks for. */
  bookReviewSession(requestId: string): Promise<CrSessionBooked>
}

// ── Control Room · requests group ──
export interface CrRequestActed extends CrUndoable {
  outcome: CrRequestOutcome
}

export interface CrSessionBooked extends CrUndoable {
  at: string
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
    // Control Room · staff group
    ...staffGroupLive(),
    // ── Control Room · requests group ──
    async requests() {
      throw NOT_SERVED('the requests queue')
    },
    async actOnRequest() {
      throw NOT_SERVED('request actions')
    },
    async signupReview() {
      throw NOT_SERVED('sign-up reviews')
    },
    async decideSignup() {
      throw NOT_SERVED('sign-up decisions')
    },
    async bookReviewSession() {
      throw NOT_SERVED('onboarding sessions')
    },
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
    // Control Room · staff group
    ...staffGroupDemo(store),
    // Control Room · requests group
    ...createDemoRequestsGroup(store),
  }
}

/* ── Control Room · requests group ─────────────────────────────────────────
 * The demo side of «الطلبات» and «مراجعة طلب اشتراك». Every write snapshots
 * the records it touches and its `undo` puts those snapshots back, removes a
 * tenant it admitted and clears the home-queue line it marked — so «تراجع»
 * leaves the store exactly as it found it. Placed above `controlRoomApi`,
 * which calls into it while the module loads. */

/** The SLA each tab's requests get, as «المهل» states it. `workingDays` is
 *  the platform team's working days (Sunday to Thursday). */
export const REQUEST_SLA: Readonly<Record<Exclude<CrRequestTrack, 'partners'>, { hours: number } | { workingDays: number }>> = {
  signup: { hours: 4 },
  plan: { workingDays: 1 },
  customization: { workingDays: 2 },
  data: { hours: 24 },
}

const REQUEST_TRACKS: readonly CrRequestTrack[] = ['signup', 'plan', 'customization', 'data', 'partners']

/** The next `weekday` (0 = Sunday) at `hour`:00 local time, strictly after
 *  `from`. */
export function nextWeekdayAt(from: Date, weekday: number, hour: number): Date {
  const d = new Date(from)
  d.setHours(hour, 0, 0, 0)
  let ahead = (weekday - d.getDay() + 7) % 7
  if (ahead === 0 && d.getTime() <= from.getTime()) ahead = 7
  d.setDate(d.getDate() + ahead)
  return d
}

function endOfDay(now: number): number {
  const d = new Date(now)
  d.setHours(23, 59, 59, 999)
  return d.getTime()
}

/** Not yet acted on: what the counts and the bulk suggestion cover. */
const isOpen = (request: CrRequestRow, tracking: CrRequestTracking) => request.status === 'pending' && !tracking.outcome

function createDemoRequestsGroup(store: () => DemoState) {
  const group = () => store().data.requestsGroup
  const liveTracking = (requestId: string): CrRequestTracking => {
    const tracking = group().tracking.find((t) => t.requestId === requestId)
    if (!tracking) throw new RepositoryError('not_found', `Request ${requestId} was not found.`, { status: 404 })
    return tracking
  }
  const conflict = () => new RepositoryError('conflict', 'This request has already been acted on.', { status: 409 })

  /** Admits a sign-up as a tenant; returns the inverse. */
  const admit = (request: CrRequestRow, users: number): (() => void) => {
    const { data } = store()
    const tenant: CrTenantRow = {
      id: `t-${request.id}`,
      name: request.tenantName,
      nameAr: request.tenantNameAr,
      city: request.city,
      cityAr: request.cityAr,
      plan: request.plan ?? 'starter',
      status: 'active',
      branches: request.branches,
      users: { total: users, active: 0 },
      mrrHalalas: request.amountHalalas,
      lastActiveAt: null,
      createdAt: new Date().toISOString(),
    }
    data.tenants.push(tenant)
    request.tenantId = tenant.id
    return () => {
      const index = data.tenants.findIndex((t) => t.id === tenant.id)
      if (index >= 0) data.tenants.splice(index, 1)
    }
  }

  /** A decided request also decides its home-queue line, as the bulk
   *  approval does; returns the inverse. */
  const markHomeLine = (requestId: string): (() => void) => {
    const { data, outcomes } = store()
    const line = `request:${requestId}`
    if (!data.queue.includes(line) || outcomes[line]) return () => undefined
    outcomes[line] = { decisionId: line, assigneeId: null, assigneeName: null, at: new Date().toISOString() }
    return () => {
      delete store().outcomes[line]
    }
  }

  /** Snapshots a request and its tracking; the inverse restores both. */
  const snapshot = (request: CrRequestRow, tracking: CrRequestTracking | null) => {
    const before = clone({ request, tracking })
    return () => {
      Object.assign(request, before.request)
      if (tracking && before.tracking) Object.assign(tracking, before.tracking)
    }
  }

  const usersFor = (requestId: string) => group().reviews.find((r) => r.requestId === requestId)?.users ?? 1

  const requests = async (): Promise<CrRequestsBoard> => {
    const { data } = store()
    const now = Date.now()
    const dayEnd = endOfDay(now)
    const g = group()
    const rows = g.tracking
      .map((tracking) => ({ request: find(data.requests, tracking.requestId, 'Request'), tracking }))
      .filter(({ request, tracking }) => request.status === 'pending' || tracking.outcome !== null)
      .sort((a, b) => Date.parse(a.tracking.dueAt) - Date.parse(b.tracking.dueAt))
    const open = rows.filter(({ request, tracking }) => isOpen(request, tracking))
    const byTrack = Object.fromEntries(
      REQUEST_TRACKS.map((key) => [key, open.filter((r) => r.tracking.track === key).length]),
    ) as Record<CrRequestTrack, number>
    const openIds = new Set(open.map((r) => r.request.id))
    const reviewed = new Set(g.reviews.map((r) => r.requestId))
    return clone({
      viewerId: g.viewerId,
      rows,
      counts: {
        all: open.length,
        mine: open.filter((r) => r.tracking.ownerId === g.viewerId).length,
        due: open.filter((r) => Date.parse(r.tracking.dueAt) <= dayEnd).length,
        auto: open.filter((r) => r.request.autoChecksPassed).length,
        byTrack,
      },
      bulkApprovable: data.requests.filter((r) => r.bulkEligible && openIds.has(r.id)),
      nextSignup:
        open.find((r) => r.request.kind === 'signup' && r.request.autoChecksPassed && reviewed.has(r.request.id))?.request ?? null,
      staff: data.staff,
    })
  }

  const actOnRequest = async (requestId: string, actor: CrActor): Promise<CrRequestActed> => {
    const { data } = store()
    const tracking = liveTracking(requestId)
    const request = find(data.requests, requestId, 'Request')
    if (!isOpen(request, tracking)) throw conflict()

    const reverts = [snapshot(request, tracking)]
    const now = new Date()
    const outcome: CrRequestOutcome = {
      action: tracking.action,
      at: now.toISOString(),
      byName: actor.name,
      assigneeId: null,
      scheduledFor: null,
      count: null,
    }
    switch (tracking.action) {
      case 'approve':
      case 'approve_discount':
      case 'activate_trial':
      case 'approve_skipping':
      case 'run':
        request.status = 'approved'
        tracking.step = 'notified'
        if (request.kind === 'signup') reverts.push(admit(request, usersFor(requestId)))
        if (tracking.action === 'approve_skipping' && tracking.quantity !== null) {
          outcome.count = tracking.quantity - (tracking.invalidRows ?? 0)
        }
        reverts.push(markHomeLine(requestId))
        break
      case 'reject':
        request.status = 'rejected'
        tracking.step = 'notified'
        reverts.push(markHomeLine(requestId))
        break
      case 'refer_success': {
        const success = data.staff.find((s) => s.role === 'success') ?? null
        tracking.ownerId = success?.id ?? tracking.ownerId
        outcome.assigneeId = success?.id ?? null
        break
      }
      case 'schedule':
        /* A translation goes into next week's batch, which starts Sunday. */
        outcome.scheduledFor = nextWeekdayAt(now, 0, 9).toISOString()
        break
      case 'book_session':
        /* A migration runs in the quiet hours before the weekend: Friday 2 am. */
        outcome.scheduledFor = nextWeekdayAt(now, 5, 2).toISOString()
        break
      case 'request_document':
      case 'review_conversion':
      case 'verify_domain':
        tracking.step = 'review'
        break
    }
    tracking.outcome = outcome
    return {
      outcome: clone(outcome),
      async undo() {
        for (const revert of [...reverts].reverse()) revert()
      },
    }
  }

  const signupReview = async (requestId: string): Promise<CrSignupReviewView> => {
    const { data } = store()
    const request = find(data.requests, requestId, 'Request')
    const review = group().reviews.find((r) => r.requestId === requestId)
    if (request.kind !== 'signup' || !review) {
      throw new RepositoryError('not_found', `Request ${requestId} has no sign-up review.`, { status: 404 })
    }
    return clone({
      request,
      tracking: group().tracking.find((t) => t.requestId === requestId) ?? null,
      review,
      similarTenant: data.tenants.find((t) => t.id === review.similarTenantId) ?? null,
    })
  }

  const decideSignup = async (requestId: string, draft: CrReviewDecisionDraft, actor: CrActor): Promise<CrUndoable> => {
    const { data } = store()
    const request = find(data.requests, requestId, 'Request')
    const review = group().reviews.find((r) => r.requestId === requestId)
    if (request.kind !== 'signup' || !review) {
      throw new RepositoryError('not_found', `Request ${requestId} has no sign-up review.`, { status: 404 })
    }
    const tracking = group().tracking.find((t) => t.requestId === requestId) ?? null
    if (request.status !== 'pending' || review.decision || tracking?.outcome) throw conflict()
    const message = draft.message.trim()
    if (draft.choice !== 'approve' && !message) {
      throw new RepositoryError('validation_failed', 'Say what is missing, or why the request is refused.', { field: 'message', status: 422 })
    }

    const reviewBefore = clone(review)
    const reverts = [snapshot(request, tracking), () => void Object.assign(review, reviewBefore)]
    const at = new Date().toISOString()
    const action = draft.choice === 'approve' ? 'approve' : draft.choice === 'reject' ? 'reject' : 'request_document'
    if (draft.choice === 'approve') {
      request.status = 'approved'
      reverts.push(admit(request, review.users))
    } else if (draft.choice === 'reject') {
      request.status = 'rejected'
    }
    if (draft.choice !== 'request_info') reverts.push(markHomeLine(requestId))
    if (tracking) {
      tracking.step = draft.choice === 'request_info' ? 'review' : 'notified'
      tracking.outcome = { action, at, byName: actor.name, assigneeId: null, scheduledFor: null, count: null }
    }
    review.decision = { choice: draft.choice, message, notifyWhatsApp: draft.notifyWhatsApp, byName: actor.name, at }
    return {
      async undo() {
        for (const revert of [...reverts].reverse()) revert()
      },
    }
  }

  const bookReviewSession = async (requestId: string): Promise<CrSessionBooked> => {
    const review = group().reviews.find((r) => r.requestId === requestId)
    const note = review?.checks.find((c) => c.key === 'note')
    if (!review || !note) throw new RepositoryError('not_found', `Request ${requestId} asks for no session.`, { status: 404 })
    if (note.state !== 'needs_session') throw new RepositoryError('conflict', 'The session is already booked.', { status: 409 })
    const before = clone(note)
    /* The onboarding team books the first free morning of the week. */
    const at = nextWeekdayAt(new Date(), 0, 10).toISOString()
    note.state = 'session_booked'
    note.at = at
    return {
      at,
      async undo() {
        Object.assign(note, before)
      },
    }
  }

  return { requests, actOnRequest, signupReview, decideSignup, bookReviewSession }
}
/* ── end Control Room · requests group ── */

/** The one Control Room client the screens use. */
export const controlRoomApi: ControlRoomApi = API_URL ? createLiveControlRoomApi(API_URL) : createDemoControlRoomApi()

/* ── Control Room · staff group ────────────────────────────────────────────
 * The team (CRStaff), security (CRSecurity) and help-centre (CRHelp) reads
 * and writes. `CrStaffGroupApi` joins `ControlRoomApi` through a second
 * declaration of it (TypeScript merges the two), so this group's methods stay
 * in one place. The live server serves
 * none of them yet; the planned routes are under "Control Room" in
 * `project/handoff/API_ENDPOINTS.md`. */

export interface CrInviteSent extends CrUndoable {
  invite: CrTeamInviteRow
}

export interface CrArticleSaved extends CrUndoable {
  article: CrHelpArticleRow
}

export interface CrDraftsCreated extends CrUndoable {
  count: number
}

export interface ControlRoomApi extends CrStaffGroupApi {}

export interface CrStaffGroupApi {
  /** «فريق سلس»: members, rota, roles, audit trail and safeguards. */
  team(): Promise<CrTeam>
  inviteTeamMember(draft: CrTeamInviteDraft): Promise<CrInviteSent>
  approveShiftSwap(swapId: string): Promise<CrUndoable>
  setTeamPolicy(key: CrTeamPolicyKey, on: boolean): Promise<CrUndoable>

  /** «الأمان»: today's alerts, the sign-in policies and the last checks. */
  security(): Promise<CrSecurity>
  /** Take the one action an alert offers (lock, ask the owner, revoke). */
  resolveSecurityAlert(alertId: string): Promise<CrUndoable>
  /** Send every owner without two-step verification the activation. */
  sendMfaActivation(): Promise<CrUndoable>
  setSecurityPolicy(key: CrSecurityPolicyKey, on: boolean): Promise<CrUndoable>

  /** «مركز المساعدة»: articles, unanswered questions, display settings. */
  help(): Promise<CrHelp>
  createHelpArticle(draft: CrHelpArticleDraft): Promise<CrArticleSaved>
  publishHelpArticle(articleId: string): Promise<CrUndoable>
  /** Give an outdated article to the reviewer to update. */
  assignHelpUpdate(articleId: string): Promise<CrUndoable>
  /** Draft an article for an unanswered question from the team's last reply. */
  draftFromGap(gapId: string): Promise<CrArticleSaved>
  /** The same, for every unanswered question that has no draft yet. */
  draftAllGaps(): Promise<CrDraftsCreated>
  setHelpSetting(key: CrHelpSettingKey, on: boolean): Promise<CrUndoable>
}

function staffGroupLive(): CrStaffGroupApi {
  return {
    async team() {
      throw NOT_SERVED('the team')
    },
    async inviteTeamMember() {
      throw NOT_SERVED('team invitations')
    },
    async approveShiftSwap() {
      throw NOT_SERVED('the on-call rota')
    },
    async setTeamPolicy() {
      throw NOT_SERVED('team safeguards')
    },
    async security() {
      throw NOT_SERVED('security alerts')
    },
    async resolveSecurityAlert() {
      throw NOT_SERVED('security actions')
    },
    async sendMfaActivation() {
      throw NOT_SERVED('two-step verification invitations')
    },
    async setSecurityPolicy() {
      throw NOT_SERVED('security policies')
    },
    async help() {
      throw NOT_SERVED('the help centre')
    },
    async createHelpArticle() {
      throw NOT_SERVED('help articles')
    },
    async publishHelpArticle() {
      throw NOT_SERVED('help articles')
    },
    async assignHelpUpdate() {
      throw NOT_SERVED('help articles')
    },
    async draftFromGap() {
      throw NOT_SERVED('help articles')
    },
    async draftAllGaps() {
      throw NOT_SERVED('help articles')
    },
    async setHelpSetting() {
      throw NOT_SERVED('help-centre settings')
    },
  }
}

const EMAIL = /^[^\s@]+@([^\s@]+\.[^\s@]+)$/

function staffGroupDemo(store: () => DemoState): CrStaffGroupApi {
  const team = async (): Promise<CrTeam> => {
    const { data } = store()
    return clone({ ...data.team, staff: data.staff })
  }

  const inviteTeamMember = async (draft: CrTeamInviteDraft): Promise<CrInviteSent> => {
    const { data } = store()
    const name = draft.name.trim()
    const email = draft.email.trim().toLowerCase()
    if (!name) throw new RepositoryError('validation_failed', 'An invitation needs a name.', { field: 'name', status: 422 })
    const domain = EMAIL.exec(email)?.[1]
    if (!domain) throw new RepositoryError('validation_failed', 'That is not an email address.', { field: 'email', status: 422 })
    if (domain !== data.team.companyDomain) {
      throw new RepositoryError('validation_failed', `Use a company address (@${data.team.companyDomain}).`, { field: 'email', status: 422 })
    }
    if (data.team.invites.some((i) => i.email === email)) {
      throw new RepositoryError('conflict', 'That address has already been invited.', { field: 'email', status: 409 })
    }
    const invite: CrTeamInviteRow = { id: `inv-${Date.now()}`, name, email, role: draft.role, sentAt: new Date().toISOString() }
    data.team.invites.unshift(invite)
    return {
      invite: clone(invite),
      async undo() {
        const list = store().data.team.invites
        const index = list.findIndex((i) => i.id === invite.id)
        if (index >= 0) list.splice(index, 1)
      },
    }
  }

  const approveShiftSwap = async (swapId: string): Promise<CrUndoable> => {
    const swap = find(store().data.team.swaps, swapId, 'Shift swap')
    if (swap.status !== 'pending') throw new RepositoryError('conflict', 'This swap has already been decided.', { status: 409 })
    swap.status = 'approved'
    return {
      async undo() {
        swap.status = 'pending'
      },
    }
  }

  const setTeamPolicy = async (key: CrTeamPolicyKey, on: boolean): Promise<CrUndoable> => {
    const policy = store().data.team.policies.find((p) => p.key === key)
    if (!policy) throw new RepositoryError('not_found', `Policy ${key} was not found.`, { status: 404 })
    if (policy.locked) throw new RepositoryError('forbidden', 'This safeguard cannot be switched off.', { status: 403 })
    const before = policy.on
    policy.on = on
    return {
      async undo() {
        policy.on = before
      },
    }
  }

  const security = async (): Promise<CrSecurity> => {
    const { data } = store()
    return clone({ ...data.security, staff: data.staff })
  }

  const resolveSecurityAlert = async (alertId: string): Promise<CrUndoable> => {
    const alert = find(store().data.security.alerts, alertId, 'Security alert')
    if (alert.resolution) throw new RepositoryError('conflict', 'This alert has already been acted on.', { status: 409 })
    const resolution = securityAction(alert.kind)
    if (!resolution) throw new RepositoryError('conflict', 'This alert has no action to take.', { status: 409 })
    alert.resolution = resolution
    return {
      async undo() {
        alert.resolution = null
      },
    }
  }

  const sendMfaActivation = async (): Promise<CrUndoable> => {
    const sec = store().data.security
    if (sec.mfaInviteSentAt) throw new RepositoryError('conflict', 'The activation has already been sent.', { status: 409 })
    if (sec.ownersWithoutMfa === 0) throw new RepositoryError('conflict', 'Every owner already uses two-step verification.', { status: 409 })
    sec.mfaInviteSentAt = new Date().toISOString()
    return {
      async undo() {
        sec.mfaInviteSentAt = null
      },
    }
  }

  const setSecurityPolicy = async (key: CrSecurityPolicyKey, on: boolean): Promise<CrUndoable> => {
    const policy = store().data.security.policies.find((p) => p.key === key)
    if (!policy) throw new RepositoryError('not_found', `Policy ${key} was not found.`, { status: 404 })
    const before = policy.on
    policy.on = on
    return {
      async undo() {
        policy.on = before
      },
    }
  }

  const help = async (): Promise<CrHelp> => {
    const { data } = store()
    return clone({ ...data.help, staff: data.staff })
  }

  /** Who reviews drafts and updates outdated articles: the requests reviewer. */
  const reviewer = (): CrStaffRow | null => store().data.staff.find((s) => s.role === 'review') ?? null

  const addArticle = (row: Omit<CrHelpArticleRow, 'id' | 'createdAt' | 'readsThisWeek' | 'ticketsAvoided' | 'helpfulPct' | 'videoSeconds' | 'staleReason'>) => {
    const now = Date.now()
    const articles = store().data.help.articles
    const article: CrHelpArticleRow = {
      id: `kb-${now}-${articles.length}`,
      createdAt: new Date(now).toISOString(),
      readsThisWeek: 0,
      ticketsAvoided: 0,
      helpfulPct: null,
      videoSeconds: null,
      staleReason: null,
      ...row,
    }
    articles.unshift(article)
    const remove = () => {
      const list = store().data.help.articles
      const index = list.findIndex((a) => a.id === article.id)
      if (index >= 0) list.splice(index, 1)
    }
    return { article, remove }
  }

  const createHelpArticle = async (draft: CrHelpArticleDraft): Promise<CrArticleSaved> => {
    const title = draft.title.trim()
    const body = draft.body.trim()
    if (!title) throw new RepositoryError('validation_failed', 'An article needs a title.', { field: 'title', status: 422 })
    if (!body) throw new RepositoryError('validation_failed', 'An article needs its text.', { field: 'body', status: 422 })
    const { article, remove } = addArticle({
      title,
      titleEn: null,
      section: draft.section,
      status: 'draft',
      body,
      assigneeId: reviewer()?.id ?? null,
      fromGapId: null,
      englishPending: draft.english,
    })
    return { article: clone(article), async undo() { remove() } }
  }

  const publishHelpArticle = async (articleId: string): Promise<CrUndoable> => {
    const article = find(store().data.help.articles, articleId, 'Article')
    if (article.status !== 'draft') throw new RepositoryError('conflict', 'Only a draft can be published.', { status: 409 })
    article.status = 'published'
    return {
      async undo() {
        article.status = 'draft'
      },
    }
  }

  const assignHelpUpdate = async (articleId: string): Promise<CrUndoable> => {
    const article = find(store().data.help.articles, articleId, 'Article')
    if (article.status !== 'outdated') throw new RepositoryError('conflict', 'Only an outdated article is given out for updating.', { status: 409 })
    const holder = reviewer()
    if (!holder) throw new RepositoryError('conflict', 'Nobody on the team reviews articles.', { status: 409 })
    if (article.assigneeId === holder.id) throw new RepositoryError('conflict', 'This update is already assigned.', { status: 409 })
    const before = article.assigneeId
    article.assigneeId = holder.id
    return {
      async undo() {
        article.assigneeId = before
      },
    }
  }

  const draftGap = (gap: CrHelpGapRow) => {
    const { article, remove } = addArticle({
      title: gap.question,
      titleEn: null,
      section: gap.section,
      status: 'draft',
      body: gap.lastReply,
      assigneeId: reviewer()?.id ?? null,
      fromGapId: gap.id,
      englishPending: store().data.help.settings.bilingual,
    })
    gap.draftArticleId = article.id
    return {
      article,
      revert: () => {
        remove()
        gap.draftArticleId = null
      },
    }
  }

  const draftFromGap = async (gapId: string): Promise<CrArticleSaved> => {
    const gap = find(store().data.help.gaps, gapId, 'Question')
    if (gap.draftArticleId) throw new RepositoryError('conflict', 'This question already has a draft.', { status: 409 })
    const { article, revert } = draftGap(gap)
    return { article: clone(article), async undo() { revert() } }
  }

  const draftAllGaps = async (): Promise<CrDraftsCreated> => {
    const open = store().data.help.gaps.filter((g) => !g.draftArticleId)
    const reverts = open.map((gap) => draftGap(gap).revert)
    return {
      count: reverts.length,
      async undo() {
        for (const revert of reverts.reverse()) revert()
      },
    }
  }

  const setHelpSetting = async (key: CrHelpSettingKey, on: boolean): Promise<CrUndoable> => {
    const settings = store().data.help.settings
    const before = settings[key]
    settings[key] = on
    return {
      async undo() {
        settings[key] = before
      },
    }
  }

  return {
    team,
    inviteTeamMember,
    approveShiftSwap,
    setTeamPolicy,
    security,
    resolveSecurityAlert,
    sendMfaActivation,
    setSecurityPolicy,
    help,
    createHelpArticle,
    publishHelpArticle,
    assignHelpUpdate,
    draftFromGap,
    draftAllGaps,
    setHelpSetting,
  }
}

/** The one action an alert of this kind offers, as the resolution it records;
 *  `null` for a line that only informs (an automatic lock, a consented
 *  support session). */
export function securityAction(kind: CrSecurityAlertKind): CrSecurityResolution | null {
  switch (kind) {
    case 'unusual_country':
      return 'locked_and_notified'
    case 'bulk_export':
      return 'owner_asked'
    case 'stale_api_key':
      return 'key_revoked'
    case 'failed_logins':
    case 'support_access':
      return null
  }
}
/* ── end Control Room · staff group ── */
