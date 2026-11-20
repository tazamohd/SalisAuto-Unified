/* One slice of the Control Room's data seam (`./apis-control-room.ts`): the
 * tenants group — CRTenants, CRTenant, CRBilling and CRPartners.
 *
 * Its own module so the foundation's client stays readable; the methods are
 * part of `ControlRoomApi` (the interface there extends `CrTenantsGroupApi`)
 * and `createLiveControlRoomApi` / `createDemoControlRoomApi` spread these
 * implementations in. Nothing here is imported by a screen except types and
 * `CR_MAX_COMMISSION_PCT`. */
import type { PlatformApi, PlatformOrganizationRow } from './apis-blk013'
import type { CrDemoData, CrTenantProfileSeed } from './fixtures-control-room'
import type {
  CrBilling,
  CrBillingApprovalRow,
  CrDecisionOutcome,
  CrPartnerDraft,
  CrPartnerRow,
  CrPartners,
  CrTenantControl,
  CrTenantDetail,
  CrTenantDirectory,
  CrTenantDirectoryRow,
  CrTenantEventRow,
  CrTenantFlag,
  CrTenantHealthRow,
  CrTenantItem,
  CrTenantPersonRow,
  CrTenantRow,
  CrUndoable,
} from './rows-control-room'
import { RepositoryError } from './types'

/** The operator acting, as the session names them (`CrActor` in `./apis-control-room`). */
interface Actor {
  name: string
}

const NOT_SERVED = (what: string) =>
  new RepositoryError('unsupported', `The server does not serve ${what} to the Control Room yet.`, { status: 501 })

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function find<T extends { id: string }>(rows: T[], id: string, what: string): T {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new RepositoryError('not_found', `${what} ${id} was not found.`, { status: 404 })
  return row
}

/* Live, the directory, one tenant and its suspend/activate are the platform
 * organization routes that exist today (`server/src/routes/platform.ts`);
 * everything else answers "not served" (`project/handoff/API_ENDPOINTS.md`,
 * "Control Room"). Billing never calls a payment provider or ZATCA: a payment
 * link, a reminder or a refund here is a change to the demo store only, and a
 * live build is told the route does not exist (register rows G-06, G-16). */

/** The tenants group's part of `ControlRoomApi`. */
export interface CrTenantsGroupApi {
  /** «المنشآت». Live: `GET /platform/organizations`. */
  tenantDirectory(query?: { q?: string }): Promise<CrTenantDirectory>
  /** One tenant. Live: `GET /platform/organizations/:id`. */
  tenantDetail(tenantId: string): Promise<CrTenantDetail>
  /** Give at-risk tenants to customer success (one line, or the suggestion). */
  assignTenantSuccess(tenantIds: readonly string[]): Promise<CrUndoable>
  logTenantCall(tenantId: string): Promise<CrUndoable>
  /** Pause or resume a tenant. Live: `POST /platform/organizations/:id/suspend|activate`. */
  setTenantStatus(tenantId: string, input: CrTenantStatusInput, actor: Actor): Promise<CrUndoable>
  setTenantControl(tenantId: string, control: CrTenantControl, on: boolean): Promise<CrUndoable>
  /** Ask the owner for a support session; they grant it on their own phone. */
  requestSupportAccess(tenantId: string, actor: Actor): Promise<CrSupportAccessRequested>
  /** The one action of a line under «الطلبات والتذاكر» or «الاشتراك». */
  decideTenantItem(tenantId: string, itemId: string): Promise<CrUndoable>
  billing(): Promise<CrBilling>
  /** `invoice:<id>` payment link · `dunning:<id>` call or reminder · `approval:<id>`. */
  billingAction(itemId: string): Promise<CrUndoable>
  /** The suggestion: a payment link and a reminder to every overdue tenant. */
  sendPaymentReminders(): Promise<CrUndoable & { tenants: number }>
  partners(): Promise<CrPartners>
  /** Approve a commission, send a franchise offer, or open an application. */
  partnerAction(partnerId: string): Promise<CrUndoable>
  createPartner(draft: CrPartnerDraft): Promise<CrUndoable & { partner: CrPartnerRow }>
}

export interface CrTenantStatusInput {
  status: CrTenantRow['status']
  /** Required to suspend; recorded on the platform audit row. */
  reason: string
  /** The record version read with the tenant, for the server's check. */
  version?: number | null
  /** The reason the tenant was last suspended for, so an Undo of an
   *  activation can suspend it again for the same reason. */
  previousReason?: string | null
}

export interface CrSupportAccessRequested extends CrUndoable {
  owner: CrTenantPersonRow
  minutes: number
}

const TG_DAY_MS = 24 * 60 * 60_000

/** The highest commission a partner can be created with. */
export const CR_MAX_COMMISSION_PCT = 50

/** The directory chip, most urgent first: a sign-up waiting, a tenant about to
 *  leave, a failing payment, a trial, an incident or P1, then the good news. */
export function tenantFlag(
  tenant: CrTenantRow,
  health: CrTenantHealthRow | null,
  atRisk: boolean,
  openP1: boolean,
  now: number,
): CrTenantFlag | null {
  if (health?.stage === 'pending') return 'pending'
  if (atRisk) return 'at_risk'
  if (health && health.failedPayments > 0) return 'overdue'
  if (health?.stage === 'trial') return 'trial'
  if (health?.incidentId || openP1) return 'affected'
  if (tenant.plan === 'enterprise') return 'enterprise'
  if (health?.healthScore !== null && health?.healthScore !== undefined && health.healthScore >= 85) return 'excellent'
  if (now - Date.parse(tenant.createdAt) < 30 * TG_DAY_MS) return 'new'
  return null
}

/** Tenants per plan over the rows given, in the order of `order`, then any
 *  plan the server names that the app does not know. */
function plansOf(
  rows: readonly CrTenantRow[],
  price: (plan: string) => number | null,
): CrTenantDirectory['plans'] {
  const order = ['starter', 'growth', 'enterprise']
  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.plan, (counts.get(row.plan) ?? 0) + 1)
  return [...counts.keys()]
    .sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
    .map((plan) => ({ plan, monthlyHalalas: price(plan), tenants: counts.get(plan) ?? 0 }))
}

/* ---------------------------------------------------- tenants group · live */

export function createLiveTenantsGroup(platform: PlatformApi): CrTenantsGroupApi {
  /* The organization row as a tenant row. The fields the route does not serve
   * (city, MRR, last activity) are null rather than guessed. */
  const organizationTenant = (row: PlatformOrganizationRow): CrTenantRow => ({
    id: row.id,
    name: row.name,
    nameAr: row.nameAr,
    city: null,
    cityAr: null,
    plan: row.plan,
    status: row.status,
    branches: row.branches,
    users: row.users,
    mrrHalalas: null,
    lastActiveAt: null,
    createdAt: row.createdAt,
  })

  const tenantDirectory = async (query: { q?: string } = {}): Promise<CrTenantDirectory> => {
    const list = await platform.listOrganizations({ q: query.q, pageSize: 100, sort: 'name', dir: 'asc' })
    const now = Date.now()
    const tenants = list.rows.map(organizationTenant)
    /* A per-plan count over one page of a longer list would be wrong, so it is
     * given only when the whole list came back. */
    const whole = list.page.totalPages <= 1
    return {
      rows: tenants.map((tenant) => ({ tenant, health: null, atRisk: false, openP1: false, flag: tenantFlag(tenant, null, false, false, now) })),
      counts: {
        all: list.page.total,
        trial: null,
        atRisk: null,
        enterprise: whole ? tenants.filter((t) => t.plan === 'enterprise').length : null,
      },
      plans: whole ? plansOf(tenants, () => null) : [],
      month: null,
      atRiskUnassigned: [],
      successOwner: null,
      staff: [],
    }
  }

  const tenantDetail = async (tenantId: string): Promise<CrTenantDetail> => {
    const detail = await platform.getOrganization(tenantId)
    const org = detail.organization
    return {
      tenant: organizationTenant(org),
      health: null,
      crNumber: org.crNumber,
      vatNumber: org.vatNumber,
      statusReason: org.statusReason,
      version: org.version,
      owner: null,
      ownerMobile: null,
      links: null,
      incident: null,
      subscription: { plan: org.subscription.plan, branches: org.branches, monthlyHalalas: null, renewsAt: null, method: null },
      invoices: null,
      people: null,
      seats: null,
      items: detail.subscriptionRequests.map((r) => ({
        id: `plan_change:${r.id}`,
        kind: 'plan_change' as const,
        fromPlan: r.fromPlan,
        toPlan: r.toPlan,
        status: r.status,
        createdAt: r.createdAt,
      })),
      settings: null,
      history: detail.platformActivity.map((a) => ({
        id: a.id,
        kind: 'status_change' as const,
        actorName: a.actorName,
        /* The live route serves one name; no Arabic form to show. */
        actorNameAr: null,
        at: a.at,
        minutes: null,
        fromValue: a.from,
        toValue: a.to,
        reason: a.reason,
      })),
      controls: { supportAccess: null, betaFeatures: null, suspended: org.status === 'suspended' },
      supportSessionMinutes: null,
    }
  }

  /** Suspend or activate, and an Undo that moves it back with the version the
   *  server just returned. */
  const move = async (
    tenantId: string,
    status: CrTenantRow['status'],
    reason: string,
    version: number | null | undefined,
  ): Promise<number> => {
    const body = { reason, version: version ?? undefined }
    const row =
      status === 'suspended'
        ? await platform.suspendOrganization(tenantId, body)
        : await platform.activateOrganization(tenantId, { ...body, reason: reason || undefined })
    return row.version
  }

  const setTenantStatus = async (tenantId: string, input: CrTenantStatusInput): Promise<CrUndoable> => {
    const reason = input.reason.trim()
    if (input.status === 'suspended' && !reason) {
      throw new RepositoryError('validation_failed', 'A reason is required.', { field: 'reason', status: 422 })
    }
    const version = await move(tenantId, input.status, reason, input.version)
    return {
      async undo() {
        if (input.status === 'suspended') {
          await move(tenantId, 'active', '', version)
          return
        }
        const again = (input.previousReason ?? reason).trim()
        if (!again) throw new RepositoryError('validation_failed', 'A reason is required.', { field: 'reason', status: 422 })
        await move(tenantId, 'suspended', again, version)
      },
    }
  }

  return {
    tenantDirectory,
    tenantDetail,
    async assignTenantSuccess(): Promise<CrUndoable> {
      throw NOT_SERVED('customer-success assignment')
    },
    async logTenantCall(): Promise<CrUndoable> {
      throw NOT_SERVED('tenant call logs')
    },
    setTenantStatus,
    async setTenantControl(): Promise<CrUndoable> {
      throw NOT_SERVED('tenant controls')
    },
    async requestSupportAccess(): Promise<CrSupportAccessRequested> {
      throw NOT_SERVED('support-access requests')
    },
    async decideTenantItem(): Promise<CrUndoable> {
      throw NOT_SERVED('tenant requests')
    },
    async billing(): Promise<CrBilling> {
      throw NOT_SERVED('platform billing')
    },
    async billingAction(): Promise<CrUndoable> {
      throw NOT_SERVED('billing actions')
    },
    async sendPaymentReminders(): Promise<CrUndoable & { tenants: number }> {
      throw NOT_SERVED('payment reminders')
    },
    async partners(): Promise<CrPartners> {
      throw NOT_SERVED('partners')
    },
    async partnerAction(): Promise<CrUndoable> {
      throw NOT_SERVED('partner actions')
    },
    async createPartner(): Promise<CrUndoable & { partner: CrPartnerRow }> {
      throw NOT_SERVED('partner creation')
    },
  }
}

/* ---------------------------------------------------- tenants group · demo */

/** What the demo client lends the group: its store, and its own ways of
 *  deciding a home-queue line and approving requests, so a decision taken here
 *  shows on the home page the same as one taken there. */
interface TenantsGroupDemoContext {
  store: () => { data: CrDemoData; outcomes: Record<string, CrDecisionOutcome> }
  markDone: (decisionId: string, outcome: Partial<CrDecisionOutcome>) => void
  approveRequests: (requestIds: readonly string[]) => Promise<CrUndoable>
}

const conflict = (message: string) => new RepositoryError('conflict', message, { status: 409 })

/** An Undo that runs a list of inverses, last change first. */
function undoAll(reverts: (() => void)[]): CrUndoable {
  return {
    async undo() {
      for (const revert of [...reverts].reverse()) revert()
    },
  }
}

export function createDemoTenantsGroup({ store, markDone, approveRequests }: TenantsGroupDemoContext): CrTenantsGroupApi {
  const group = () => store().data.tenantsGroup
  const healthOf = (tenantId: string) => group().health.find((h) => h.tenantId === tenantId) ?? null
  const staffById = (id: string | null) => store().data.staff.find((s) => s.id === id) ?? null

  const isAtRisk = (tenant: CrTenantRow, health: CrTenantHealthRow | null, now: number) => {
    const windowMs = store().data.churn.inactiveDays * TG_DAY_MS
    return health?.stage !== 'pending' && tenant.lastActiveAt !== null && now - Date.parse(tenant.lastActiveAt) >= windowMs
  }

  const directoryRow = (tenant: CrTenantRow, now: number): CrTenantDirectoryRow => {
    const health = healthOf(tenant.id)
    const atRisk = isAtRisk(tenant, health, now)
    const openP1 = store().data.tickets.some((k) => k.tenantId === tenant.id && k.priority === 'P1' && k.status !== 'resolved')
    return { tenant, health, atRisk, openP1, flag: tenantFlag(tenant, health, atRisk, openP1, now) }
  }

  const planPrice = (plan: string) => group().plans.find((p) => p.plan === plan)?.monthlyHalalas ?? null

  const tenantDirectory = async (query: { q?: string } = {}): Promise<CrTenantDirectory> => {
    const { data } = store()
    const now = Date.now()
    const q = query.q?.trim().toLowerCase()
    const tenants = data.tenants.filter(
      (t) => !q || t.name.toLowerCase().includes(q) || (t.nameAr ?? '').includes(q) || t.id === q || group().profiles[t.id]?.crNumber === q,
    )
    const rows = tenants.map((t) => directoryRow(t, now))
    return clone({
      rows,
      counts: {
        all: rows.length,
        trial: rows.filter((r) => r.health?.stage === 'trial').length,
        atRisk: rows.filter((r) => r.atRisk).length,
        enterprise: rows.filter((r) => r.tenant.plan === 'enterprise').length,
      },
      plans: plansOf(tenants, planPrice),
      month: group().month,
      atRiskUnassigned: rows.filter((r) => r.atRisk && !r.health?.successOwnerId).map((r) => r.tenant.id),
      successOwner: staffById(data.churn.ownerId),
      staff: data.staff,
    })
  }

  const assignTenantSuccess = async (tenantIds: readonly string[]): Promise<CrUndoable> => {
    const { data, outcomes } = store()
    const reverts: (() => void)[] = []
    for (const id of tenantIds) {
      find(data.tenants, id, 'Tenant')
      const health = healthOf(id)
      if (!health || health.successOwnerId) continue
      health.successOwnerId = data.churn.ownerId
      reverts.push(() => {
        health.successOwnerId = null
      })
    }
    if (!reverts.length) throw conflict('These tenants are already followed up.')
    /* Once nobody at risk is left unassigned, the home page's churn line is
     * decided by the same act. */
    const now = Date.now()
    const line = 'churn:at-risk'
    const left = data.tenants.some((t) => isAtRisk(t, healthOf(t.id), now) && !healthOf(t.id)?.successOwnerId)
    if (!left && data.queue.includes(line) && !outcomes[line]) {
      markDone(line, { assigneeId: data.churn.ownerId })
      reverts.push(() => {
        delete store().outcomes[line]
      })
    }
    return undoAll(reverts)
  }

  const logTenantCall = async (tenantId: string): Promise<CrUndoable> => {
    find(store().data.tenants, tenantId, 'Tenant')
    const health = healthOf(tenantId)
    if (!health) throw new RepositoryError('not_found', `Tenant ${tenantId} has no follow-up record.`, { status: 404 })
    const before = health.lastCallAt
    health.lastCallAt = new Date().toISOString()
    return undoAll([() => (health.lastCallAt = before)])
  }

  /** The tenant's profile, created empty the first time something is set on
   *  it; the returned revert removes one it created. */
  const profileOf = (tenantId: string): { profile: CrTenantProfileSeed; created: boolean } => {
    const existing = group().profiles[tenantId]
    if (existing) return { profile: existing, created: false }
    const profile: CrTenantProfileSeed = {
      crNumber: null,
      vatNumber: null,
      owner: null,
      ownerMobile: null,
      people: [],
      links: [],
      settings: [],
      history: [],
      supportAccess: false,
      betaFeatures: false,
      renewsAt: null,
      method: null,
      heldInvoices: 0,
    }
    return { profile, created: true }
  }

  const tenantItems = (tenantId: string): CrTenantItem[] => {
    const { data } = store()
    const branches: CrTenantItem[] = group()
      .branchRequests.filter((b) => b.tenantId === tenantId && b.status !== 'rejected')
      .map((branch) => ({ id: `branch:${branch.id}`, kind: 'branch', branch }))
    /* A branch ask appears here as its `branchRequests` row (with the branch's
     * own name and monthly price), so the same ask's requests-board row
     * (e.g. REQ-26-0416 for `br-alwisam-narjis`) is not listed a second time. */
    const requests: CrTenantItem[] = data.requests
      .filter((r) => r.tenantId === tenantId && r.kind !== 'signup' && r.kind !== 'branch' && r.status !== 'rejected')
      .map((request) => ({ id: `request:${request.id}`, kind: 'request', request }))
    const tickets: CrTenantItem[] = data.tickets
      .filter((k) => k.tenantId === tenantId && k.status !== 'resolved')
      .map((ticket) => ({ id: `ticket:${ticket.id}`, kind: 'ticket', ticket, replied: group().repliedTicketIds.includes(ticket.id) }))
    return [...branches, ...requests, ...tickets]
  }

  const tenantDetail = async (tenantId: string): Promise<CrTenantDetail> => {
    const { data } = store()
    const tenant = find(data.tenants, tenantId, 'Tenant')
    const health = healthOf(tenantId)
    const { profile } = profileOf(tenantId)
    const incident = health?.incidentId ? data.incidents.find((i) => i.id === health.incidentId && i.status !== 'resolved') : undefined
    const lastStatus = profile.history.find((e) => e.kind === 'status_change')
    return clone({
      tenant,
      health,
      crNumber: profile.crNumber,
      vatNumber: profile.vatNumber,
      statusReason: lastStatus?.reason ?? null,
      version: null,
      owner: profile.owner,
      ownerMobile: profile.ownerMobile,
      links: profile.links,
      incident: incident ? { id: incident.id, code: incident.code, heldInvoices: profile.heldInvoices } : null,
      subscription: {
        plan: tenant.plan,
        branches: tenant.branches,
        /* A trial or a pending sign-up pays nothing yet. */
        monthlyHalalas: health && health.stage !== 'active' ? null : tenant.mrrHalalas,
        renewsAt: profile.renewsAt,
        method: profile.method,
      },
      invoices: group().invoices.filter((i) => i.tenantId === tenantId),
      people: profile.people,
      seats: group().plans.find((p) => p.plan === tenant.plan)?.users ?? null,
      items: tenantItems(tenantId),
      settings: profile.settings,
      history: [...profile.history].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
      controls: { supportAccess: profile.supportAccess, betaFeatures: profile.betaFeatures, suspended: tenant.status === 'suspended' },
      supportSessionMinutes: group().supportSessionMinutes,
    })
  }

  /** Stores a profile created on first write, and reverts the store. */
  const keepProfile = (tenantId: string, profile: CrTenantProfileSeed, created: boolean) => {
    if (!created) return () => undefined
    group().profiles[tenantId] = profile
    return () => {
      delete group().profiles[tenantId]
    }
  }

  const setTenantStatus = async (tenantId: string, input: CrTenantStatusInput, actor: Actor): Promise<CrUndoable> => {
    const tenant = find(store().data.tenants, tenantId, 'Tenant')
    const reason = input.reason.trim()
    if (input.status === 'suspended' && !reason) {
      throw new RepositoryError('validation_failed', 'A reason is required.', { field: 'reason', status: 422 })
    }
    if (tenant.status === input.status) throw conflict(`The tenant is already ${input.status}.`)
    const { profile, created } = profileOf(tenantId)
    const before = tenant.status
    const event: CrTenantEventRow = {
      id: `ev-${tenantId}-${Date.now()}`,
      kind: 'status_change',
      actorName: actor.name,
      actorNameAr: null,
      at: new Date().toISOString(),
      minutes: null,
      fromValue: before,
      toValue: input.status,
      reason: reason || null,
    }
    tenant.status = input.status
    profile.history.unshift(event)
    const dropProfile = keepProfile(tenantId, profile, created)
    return undoAll([
      () => {
        tenant.status = before
        const index = profile.history.indexOf(event)
        if (index >= 0) profile.history.splice(index, 1)
      },
      dropProfile,
    ])
  }

  const setTenantControl = async (tenantId: string, control: CrTenantControl, on: boolean): Promise<CrUndoable> => {
    find(store().data.tenants, tenantId, 'Tenant')
    const { profile, created } = profileOf(tenantId)
    const key = control === 'support_access' ? 'supportAccess' : 'betaFeatures'
    const before = profile[key]
    profile[key] = on
    const dropProfile = keepProfile(tenantId, profile, created)
    return undoAll([() => (profile[key] = before), dropProfile])
  }

  const requestSupportAccess = async (tenantId: string, actor: Actor): Promise<CrSupportAccessRequested> => {
    find(store().data.tenants, tenantId, 'Tenant')
    const profile = group().profiles[tenantId]
    if (!profile?.supportAccess) throw conflict('Support access is switched off for this tenant.')
    if (!profile.owner) throw new RepositoryError('validation_failed', 'The tenant has no owner on record to ask.', { status: 422 })
    const minutes = group().supportSessionMinutes
    const event: CrTenantEventRow = {
      id: `ev-${tenantId}-${Date.now()}`,
      kind: 'support_access_requested',
      actorName: actor.name,
      actorNameAr: null,
      at: new Date().toISOString(),
      minutes,
      fromValue: null,
      toValue: null,
      reason: null,
    }
    profile.history.unshift(event)
    return {
      owner: clone(profile.owner),
      minutes,
      ...undoAll([
        () => {
          const index = profile.history.indexOf(event)
          if (index >= 0) profile.history.splice(index, 1)
        },
      ]),
    }
  }

  const decideTenantItem = async (tenantId: string, itemId: string): Promise<CrUndoable> => {
    const { data } = store()
    const tenant = find(data.tenants, tenantId, 'Tenant')
    const item = tenantItems(tenantId).find((i) => i.id === itemId)
    if (!item) throw new RepositoryError('not_found', `${itemId} was not found for tenant ${tenantId}.`, { status: 404 })
    switch (item.kind) {
      case 'branch': {
        const branch = find(group().branchRequests, item.branch.id, 'Branch request')
        if (branch.status !== 'pending') throw conflict('This branch request has already been decided.')
        const before = { branches: tenant.branches, mrrHalalas: tenant.mrrHalalas }
        branch.status = 'approved'
        tenant.branches = (tenant.branches ?? 0) + 1
        if (tenant.mrrHalalas !== null) tenant.mrrHalalas += branch.monthlyHalalas
        return undoAll([
          () => {
            branch.status = 'pending'
            Object.assign(tenant, before)
          },
        ])
      }
      case 'request': {
        if (item.request.status !== 'pending') throw conflict('This request has already been decided.')
        return approveRequests([item.request.id])
      }
      case 'ticket': {
        if (item.replied) throw conflict('A reply has already gone to this ticket.')
        const ticket = find(data.tickets, item.ticket.id, 'Ticket')
        const before = ticket.status
        ticket.status = 'pending'
        group().repliedTicketIds.push(ticket.id)
        return undoAll([
          () => {
            ticket.status = before
            const index = group().repliedTicketIds.indexOf(ticket.id)
            if (index >= 0) group().repliedTicketIds.splice(index, 1)
          },
        ])
      }
      case 'plan_change':
        throw conflict('A plan change is decided on the request itself.')
    }
  }

  /* -------------------------------------------------------------- billing */

  /** Refunds and discounts are the requests the home page lists; credit
   *  notes and trial extensions are billing's own. */
  const approvalsOf = (): CrBillingApprovalRow[] => {
    const { data } = store()
    const fromRequests = data.requests
      .filter((r) => r.status !== 'rejected' && (r.kind === 'refund' || (r.kind === 'upgrade' && r.discountPct)))
      .map(
        (r): CrBillingApprovalRow => ({
          id: `ap-${r.id}`,
          kind: r.kind === 'refund' ? 'refund' : 'discount',
          requestId: r.id,
          tenantId: r.tenantId,
          tenantName: r.tenantName,
          tenantNameAr: r.tenantNameAr,
          amountHalalas:
            r.kind === 'refund'
              ? r.amountHalalas
              : r.amountHalalas !== null && r.discountPct
                ? -Math.round((r.amountHalalas * r.discountPct) / 100)
                : null,
          discountPct: r.discountPct,
          days: null,
          reason: r.kind === 'refund' ? 'downgrade_difference' : 'annual_contract',
          branches: r.branches,
          requestedById: r.requestedById,
          needsSecondApproval: r.needsSecondApproval,
          status: r.status,
        }),
      )
    return [...fromRequests, ...group().approvals]
  }

  const overdueInvoices = () => group().invoices.filter((i) => i.status === 'overdue')
  const unreminded = () =>
    overdueInvoices().filter((i) => !i.paymentLinkSentAt).length +
    group().dunning.filter((d) => d.action === 'remind' && !d.remindedAt).length

  const billing = async (): Promise<CrBilling> => {
    const { data } = store()
    const now = Date.now()
    const approvals = approvalsOf()
    const refunds = approvals.filter((a) => a.kind === 'refund' && a.status === 'pending')
    const endingTrials = group()
      .health.filter((h) => h.stage === 'trial' && h.trialEndsAt)
      .filter((h) => {
        const ends = Date.parse(h.trialEndsAt as string)
        return ends >= now && ends - now <= 7 * TG_DAY_MS
      })
      .map((h) => {
        const tenant = find(data.tenants, h.tenantId, 'Tenant')
        return { tenantId: tenant.id, name: tenant.name, nameAr: tenant.nameAr, trialEndsAt: h.trialEndsAt as string }
      })
    return clone({
      summary: {
        mrrHalalas: data.billing.mrrHalalas,
        overdueSubscriptions: group().dunning.reduce((n, d) => n + d.tenantCount, 0),
        overdueHalalas: group().dunning.reduce((n, d) => n + d.amountHalalas, 0),
        pendingRefunds: refunds.length,
        pendingRefundsHalalas: refunds.reduce((n, a) => n + (a.amountHalalas ?? 0), 0),
        approvalsPending: approvals.filter((a) => a.status === 'pending').length,
        trialsEndingThisWeek: endingTrials.length,
      },
      invoices: group().invoices,
      dunning: group().dunning,
      approvals,
      plans: group().plans.map((p) => ({ ...p, tenants: data.tenants.filter((t) => t.plan === p.plan).length })),
      addOns: group().addOns,
      revenueByPlan: group().revenueByPlan,
      collection: group().collection,
      endingTrials,
      unremindedOverdue: unreminded(),
      staff: data.staff,
    })
  }

  const billingAction = async (itemId: string): Promise<CrUndoable> => {
    const { data } = store()
    const [kind, id] = [itemId.slice(0, itemId.indexOf(':')), itemId.slice(itemId.indexOf(':') + 1)]
    if (kind === 'invoice') {
      const invoice = find(group().invoices, id, 'Invoice')
      if (invoice.status !== 'overdue') throw conflict('This invoice is not overdue.')
      if (invoice.paymentLinkSentAt) throw conflict('A payment link has already gone to this invoice.')
      invoice.paymentLinkSentAt = new Date().toISOString()
      return undoAll([() => (invoice.paymentLinkSentAt = null)])
    }
    if (kind === 'dunning') {
      const line = find(group().dunning, id, 'Collection line')
      if (line.action === 'call') {
        if (line.assigneeId) throw conflict('Someone already holds this call.')
        line.assigneeId = data.staff.find((s) => s.role === 'billing')?.id ?? null
        return undoAll([() => (line.assigneeId = null)])
      }
      if (line.remindedAt) throw conflict('A reminder has already gone to these tenants.')
      line.remindedAt = new Date().toISOString()
      return undoAll([() => (line.remindedAt = null)])
    }
    if (kind === 'approval') {
      const approval = approvalsOf().find((a) => a.id === id)
      if (!approval) throw new RepositoryError('not_found', `Approval ${id} was not found.`, { status: 404 })
      if (approval.status !== 'pending') throw conflict('This has already been approved.')
      if (approval.requestId) return approveRequests([approval.requestId])
      const own = find(group().approvals, id, 'Approval')
      own.status = 'approved'
      const reverts: (() => void)[] = [() => (own.status = 'pending')]
      if (own.kind === 'trial_extension' && own.tenantId && own.days) {
        const health = healthOf(own.tenantId)
        if (health?.trialEndsAt) {
          const before = health.trialEndsAt
          health.trialEndsAt = new Date(Date.parse(before) + own.days * TG_DAY_MS).toISOString()
          reverts.push(() => (health.trialEndsAt = before))
        }
      }
      return undoAll(reverts)
    }
    throw new RepositoryError('not_found', `Billing item ${itemId} was not found.`, { status: 404 })
  }

  const sendPaymentReminders = async (): Promise<CrUndoable & { tenants: number }> => {
    if (!unreminded()) throw conflict('Every overdue tenant has already been sent a payment link.')
    const at = new Date().toISOString()
    const reverts: (() => void)[] = []
    let tenants = 0
    for (const invoice of overdueInvoices().filter((i) => !i.paymentLinkSentAt)) {
      invoice.paymentLinkSentAt = at
      tenants += 1
      reverts.push(() => (invoice.paymentLinkSentAt = null))
    }
    for (const line of group().dunning.filter((d) => d.action === 'remind' && !d.remindedAt)) {
      line.remindedAt = at
      tenants += line.tenantCount
      reverts.push(() => (line.remindedAt = null))
    }
    return { tenants, ...undoAll(reverts) }
  }

  /* ------------------------------------------------------------- partners */

  const partners = async (): Promise<CrPartners> => {
    const rows = group().partners
    return clone({
      rows,
      program: group().program,
      counts: {
        all: rows.length,
        agents: rows.filter((p) => p.kind === 'agent').length,
        franchises: rows.filter((p) => p.kind === 'franchise').length,
        commissionsDue: rows.filter((p) => (p.commissionDueHalalas ?? 0) > 0 && !p.commissionApprovedAt).length,
      },
    })
  }

  const partnerAction = async (partnerId: string): Promise<CrUndoable> => {
    const partner = find(group().partners, partnerId, 'Partner')
    if ((partner.commissionDueHalalas ?? 0) > 0 && !partner.commissionApprovedAt) {
      partner.commissionApprovedAt = new Date().toISOString()
      return undoAll([() => (partner.commissionApprovedAt = null)])
    }
    if (partner.status === 'negotiating' && !partner.offerSentAt) {
      partner.offerSentAt = new Date().toISOString()
      return undoAll([() => (partner.offerSentAt = null)])
    }
    if (partner.status === 'applied') {
      partner.status = 'under_review'
      return undoAll([() => (partner.status = 'applied')])
    }
    throw conflict('Nothing is waiting on this partner.')
  }

  const createPartner = async (draft: CrPartnerDraft): Promise<CrUndoable & { partner: CrPartnerRow }> => {
    const name = draft.name.trim()
    const region = draft.region.trim()
    if (!name) throw new RepositoryError('validation_failed', 'A partner needs a name.', { field: 'name', status: 422 })
    if (!Number.isInteger(draft.commissionPct) || draft.commissionPct < 0 || draft.commissionPct > CR_MAX_COMMISSION_PCT) {
      throw new RepositoryError('validation_failed', `The commission is a whole percentage from 0 to ${CR_MAX_COMMISSION_PCT}.`, {
        field: 'commissionPct',
        status: 422,
      })
    }
    if (!region) throw new RepositoryError('validation_failed', 'Name the region the partner covers.', { field: 'region', status: 422 })
    const now = Date.now()
    /* The drawer takes the name and region once, in whichever language they
     * were typed, so both fields carry them as typed. */
    const partner: CrPartnerRow = {
      id: `pt-${now}`,
      name,
      nameAr: name,
      kind: draft.kind,
      status: 'invited',
      region,
      regionAr: region,
      workshops: draft.kind === 'agent' ? 0 : null,
      branches: draft.kind === 'franchise' ? 0 : null,
      commissionPct: draft.commissionPct,
      commissionDueHalalas: null,
      commissionApprovedAt: null,
      contractHalalas: null,
      tenantId: null,
      tenantPlan: null,
      note: null,
      offerSentAt: null,
      autoChecksPassed: false,
      referralCode: now.toString(36),
      createdAt: new Date(now).toISOString(),
    }
    group().partners.unshift(partner)
    return {
      partner: clone(partner),
      ...undoAll([
        () => {
          const index = group().partners.findIndex((p) => p.id === partner.id)
          if (index >= 0) group().partners.splice(index, 1)
        },
      ]),
    }
  }

  return {
    tenantDirectory,
    tenantDetail,
    assignTenantSuccess,
    logTenantCall,
    setTenantStatus,
    setTenantControl,
    requestSupportAccess,
    decideTenantItem,
    billing,
    billingAction,
    sendPaymentReminders,
    partners,
    partnerAction,
    createPartner,
  }
}

