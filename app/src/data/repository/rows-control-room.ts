/* One slice of the data seam: the Control Room's row shapes (غرفة التحكم,
 * the platform operator's console).
 *
 * Every Control Room screen reads and writes these types and nothing else, so
 * the twenty screens agree on what a tenant, a ticket or an incident is.
 * Screen agents EXTEND this module — add a field, add a union member, add a
 * row type for their screen at the end under a `── <screen> ──` marker — and
 * never redefine a shape locally.
 *
 * Conventions, the same as the rest of `repository/`:
 *  - money is integer halalas (`…Halalas: number`), formatted at render with
 *    `formatHalalas` / `<Money halalas>`; never riyals, never a float;
 *  - timestamps are ISO 8601 strings, formatted at render with `lib/format`;
 *  - a status, kind or channel is a code (`'whatsapp'`), never display text —
 *    the screen translates it, so the row reads the same in Arabic and English;
 *  - record text a person wrote (a ticket subject, a customization request)
 *    and proper names stay as written; a name carries `name` and `nameAr`.
 *
 * These are restated interfaces, not imports from `@salis/contract`, exactly
 * as the rest of `repository/` does: the app does not depend on zod at
 * runtime. Where a shape mirrors a served route the comment names it. */

/* ------------------------------------------------------------ shared codes */

export type CrPlan = 'starter' | 'growth' | 'enterprise'

/** Where a ticket or a request reached the platform team. */
export type CrChannel = 'phone' | 'whatsapp' | 'email' | 'in_app'

/** Who raised a ticket: a tenant (workshop), an individual car owner, or the
 *  SALIS team itself. */
export type CrRequesterKind = 'tenant' | 'individual' | 'internal'

/** P1 stops a tenant working; P2 is a fault that hurts; P3 is a question. */
export type CrPriority = 'P1' | 'P2' | 'P3'

/** A platform component the health board watches. `zatca` is the platform's
 *  e-invoicing link to the Zakat, Tax and Customs Authority (register row
 *  G-06); the Control Room only reports its state and never calls it. */
export type CrComponentKey = 'apps' | 'zatca' | 'whatsapp' | 'payments'

export type CrComponentStatus = 'operational' | 'degraded' | 'outage'

/** A person on the SALIS platform team (not a tenant user). */
export interface CrStaffRow {
  id: string
  name: string
  nameAr: string
  role: 'lead' | 'support' | 'billing' | 'success' | 'engineering'
  onCall: boolean
}

/* ---------------------------------------------------------------- tenants */

/** One tenant (a workshop organization on the platform).
 *
 *  Live, the directory is `GET /platform/organizations`
 *  (`server/src/routes/platform.ts`, `PlatformOrganizationRow`); the fields
 *  that route does not serve yet (`city`, `mrrHalalas`, `lastActiveAt`) are
 *  `null` there rather than guessed. */
export interface CrTenantRow {
  id: string
  name: string
  nameAr: string | null
  city: string | null
  cityAr: string | null
  plan: CrPlan | string
  status: 'active' | 'suspended'
  branches: number | null
  users: { total: number; active: number }
  mrrHalalas: number | null
  lastActiveAt: string | null
  createdAt: string
}

/* ---------------------------------------------------------------- tickets */

export type CrTicketStatus = 'new' | 'open' | 'pending' | 'resolved'

export type CrTicketCategory = 'invoicing' | 'privacy' | 'reports' | 'access' | 'billing' | 'other'

export interface CrTicketRow {
  id: string
  /** `TCK-26-1842` — the number the requester is told. */
  code: string
  /** As the requester wrote it. */
  subject: string
  requesterKind: CrRequesterKind
  /** Set when the requester is a tenant. */
  tenantId: string | null
  requesterName: string
  requesterNameAr: string | null
  channel: CrChannel
  priority: CrPriority
  category: CrTicketCategory
  status: CrTicketStatus
  /** A platform staff member (`CrStaffRow.id`), or null. */
  assigneeId: string | null
  /** Who holds it, as the server names them — set also when the holder is the
   *  signed-in operator rather than a listed staff member. */
  assigneeName: string | null
  /** The incident this ticket was linked to, once someone links it. */
  incidentId: string | null
  /** When the SLA runs out. */
  slaDueAt: string
  createdAt: string
}

/** What «تذكرة جديدة» sends. */
export interface CrTicketDraft {
  subject: string
  requesterKind: CrRequesterKind
  /** A tenant name or a mobile number, as typed. */
  requester: string
  priority: CrPriority
  channel: CrChannel
}

/* --------------------------------------------------------------- requests */

/** What a tenant asked the platform for. */
export type CrRequestKind = 'signup' | 'upgrade' | 'customization' | 'refund'

export type CrRequestStatus = 'pending' | 'approved' | 'rejected'

export interface CrRequestRow {
  id: string
  /** `REQ-26-0412`. */
  code: string
  kind: CrRequestKind
  status: CrRequestStatus
  tenantId: string | null
  tenantName: string
  tenantNameAr: string
  cityAr: string | null
  city: string | null
  /** Plan asked for (sign-up, upgrade). */
  plan: CrPlan | null
  branches: number | null
  /** The amount the request moves: the first invoice, the upgraded annual
   *  price, the refund. Halalas. */
  amountHalalas: number | null
  /** A discount that needs a second person's approval. */
  discountPct: number | null
  /** A customization request in the tenant's own words. */
  detail: string | null
  /** The staff member who raised it (a refund raised by billing). */
  requestedById: string | null
  /** The automatic checks (CR number format, VAT number format, duplicate
   *  tenant) all passed — never a government verification. */
  autoChecksPassed: boolean
  /** A second approver is required before it takes effect. */
  needsSecondApproval: boolean
  /** A customization that changes no mandatory invoice field, so it is
   *  eligible for bulk approval. */
  bulkEligible: boolean
  createdAt: string
}

/* -------------------------------------------------------------- incidents */

export type CrIncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved'

export interface CrIncidentRow {
  id: string
  /** `INC-26-031`. */
  code: string
  title: string
  titleAr: string
  component: CrComponentKey
  status: CrIncidentStatus
  severity: 1 | 2 | 3
  affectedTenants: number
  startedAt: string
  leadId: string
  /** Updates sent to the affected tenants so far. */
  updatesSent: number
  lastUpdateAt: string | null
}

/* ----------------------------------------------------------------- health */

export interface CrComponentHealthRow {
  key: CrComponentKey
  status: CrComponentStatus
  /** Rolling 30-day availability, for the components that report one. */
  uptimePct: number | null
  /** Tenants currently affected, while degraded. */
  affectedTenants: number | null
  incidentId: string | null
}

/** «المنصة اليوم» — the platform at a glance. */
export interface CrPlatformToday {
  activeTenants: number
  onlineUsers: number
  invoicesToday: number
  /** Monthly recurring revenue, halalas. */
  mrrHalalas: number
  asOf: string
}

/* ---------------------------------------------------------------- billing */

export interface CrBillingSummary {
  mrrHalalas: number
  /** Subscriptions whose invoice is past due. */
  overdueSubscriptions: number
  overdueHalalas: number
  /** Refunds waiting on an approval. */
  pendingRefunds: number
  pendingRefundsHalalas: number
}

/* ------------------------------------------------------------ the home page */

/** Tenants that look like they are leaving: no sign-in for `inactiveDays`. */
export interface CrChurnRisk {
  tenantIds: string[]
  inactiveDays: number
  /** Who they go to once distributed. */
  ownerId: string
}

/** One line of «يحتاج قرارك» (needs your decision). Each names the record it
 *  is about and the one action it offers; the screen writes the words. */
export type CrDecision =
  | { id: string; kind: 'incident'; action: 'send_update'; incident: CrIncidentRow }
  | { id: string; kind: 'ticket'; action: 'link_incident' | 'take'; ticket: CrTicketRow; incident: CrIncidentRow | null }
  | { id: string; kind: 'request'; action: 'approve' | 'approve_discount' | 'approve_refund'; request: CrRequestRow }
  | { id: string; kind: 'churn'; action: 'distribute'; churn: CrChurnRisk }

/** The four filter cards across the top of the home page. */
export type CrHomeFilter = 'all' | 'requests' | 'sla' | 'incidents'

/** A decision already taken this session, and what it did. */
export interface CrDecisionOutcome {
  decisionId: string
  /** The staff member it went to, when the action assigned it. */
  assigneeId: string | null
  /** Who now holds it, when that is the operator who acted. */
  assigneeName: string | null
  at: string
}

/** What a reversible action hands back: the toast's Undo calls `undo`. */
export interface CrUndoable {
  undo: () => Promise<void>
}

export interface CrHome {
  /** The day the queue is for (the operator's local date). */
  date: string
  onCall: CrStaffRow | null
  decisions: CrDecision[]
  /** Decisions taken, keyed by decision id. Lives beside the queue so an
   *  Undo restores the row in place rather than re-fetching. */
  outcomes: Record<string, CrDecisionOutcome>
  counts: {
    requestsPending: number
    ticketsNearSla: number
    openIncidents: number
  }
  /** Customization requests a bulk approval would cover. */
  bulkApprovable: CrRequestRow[]
  components: CrComponentHealthRow[]
  today: CrPlatformToday
  /** The incident the header chip and the shortcut open. */
  activeIncident: CrIncidentRow | null
  /** The newest sign-up waiting for review, for the shortcut. */
  nextSignup: CrRequestRow | null
  staff: CrStaffRow[]
}

/* ═══════════════════════════════════════ Control Room · health group ═══
 * CRHealth, CRIncident, CRAnalytics, CRReleases (design: CRHealth.*,
 * CRIncident.*, CRAnalytics.*, CRReleases.*). One block, appended. */

/** Text the platform team wrote once in each language — an incident note, a
 *  release's title, an insight. Rendered in the reader's language. */
export interface CrBilingualText {
  text: string
  textAr: string
}

/* ── CRHealth ── */

/** The four tabs of «صحة المنصة». */
export type CrHealthTab = 'services' | 'integrations' | 'performance' | 'alerts'

/** The filter cards: every service, the working ones, the affected ones, and
 *  the lines that carry an open alert. */
export type CrHealthFilter = 'all' | 'ok' | 'affected' | 'alerts'

/** `delayed` works but is behind; `affected` fails for some tenants; `slow`
 *  is below its performance target; `critical` and `warning` are an alert's
 *  severity. */
export type CrHealthState = 'ok' | 'delayed' | 'affected' | 'slow' | 'critical' | 'warning'

/** What a line is: a platform component or outside link, a region's
 *  latency, the slowest screen, or an alert rule. */
export type CrHealthCheckKind = 'component' | 'region' | 'screen' | 'alert'

/** The one action a health line offers. */
export type CrHealthAction = 'add_workers' | 'escalate' | 'renew_certificate'

/** The alert rules the board watches. */
export type CrAlertRule = 'invoice_rejections' | 'queue_depth' | 'certificate_expiry'

/** One figure under a health line. The screen writes the words. */
export type CrHealthMetric =
  | { kind: 'response_ms' | 'p95_ms'; value: number }
  | { kind: 'error_pct' | 'crash_pct' | 'load_pct' | 'delivery_pct' | 'rejection_pct'; value: number }
  | { kind: 'queued' | 'items'; value: number }
  | { kind: 'backup_at' | 'since' | 'expires_at'; at: string }
  | { kind: 'timeouts' }
  | { kind: 'owner'; staffId: string }
  | { kind: 'ticket'; code: string }
  /** Proper names as written: «iOS · Android», «salis.app», bank names;
   *  `textAr` when the Arabic differs. */
  | { kind: 'label'; text: string; textAr: string | null }

export interface CrHealthCheckRow {
  id: string
  tab: CrHealthTab
  kind: CrHealthCheckKind
  /** The component, region or screen. For an alert, its subject. */
  name: string
  nameAr: string
  /** Null for a line that only reports (a region's latency). */
  state: CrHealthState | null
  /** Rolling 30-day availability, for a component that reports one. */
  uptimePct: number | null
  /** Tenants a region line covers. */
  tenants: number | null
  alertRule: { rule: CrAlertRule; threshold: number } | null
  metrics: CrHealthMetric[]
  /** This line carries an open alert (the «تنبيهات» filter). */
  alert: boolean
  incidentId: string | null
  action: CrHealthAction | null
  /** Set once the action is taken; cleared by its Undo. */
  done: { action: CrHealthAction; at: string; byName: string; assigneeId: string | null; count: number | null } | null
}

/** «الموارد» — the platform's own load right now. */
export interface CrHealthResources {
  cpuPct: number
  memoryPct: number
  storagePct: number
  queueDepth: number
  /** The depth the queue alert fires at. */
  queueAlertAt: number
}

/** A health action taken: the line as it now stands, and its Undo. */
export interface CrHealthActed extends CrUndoable {
  check: CrHealthCheckRow
}

export interface CrHealth {
  checkedAt: string
  checks: CrHealthCheckRow[]
  resources: CrHealthResources
  onCall: { now: CrStaffRow | null; next: { staff: CrStaffRow; from: string } | null }
  activeIncident: CrIncidentRow | null
  staff: CrStaffRow[]
}

/* ── CRIncident ── */

/** The five stages an incident moves through. */
export type CrIncidentStage = 'detect' | 'assess' | 'contain' | 'fix' | 'review'

/** One line of the incident's timeline. A `planned` line is a step still to
 *  come; one that needs an approval carries `approval`. */
export interface CrIncidentEvent extends CrBilingualText {
  id: string
  at: string
  planned: boolean
  /** A count the line reports (invoices sent). */
  figure: number | null
  approval: { approvedAt: string | null; approvedBy: string | null } | null
}

export interface CrIncidentAffectedRow {
  tenantId: string
  name: string
  nameAr: string | null
  branches: number | null
  pendingInvoices: number
  ticketCode: string | null
}

/** Who an incident update goes to: WhatsApp, in the app and the status
 *  page; or in the app only. */
export type CrUpdateChannels = 'all' | 'in_app'

export interface CrIncidentUpdate {
  id: string
  /** The update's number, as tenants are told it. */
  n: number
  at: string
  message: string
  channels: CrUpdateChannels
  tenants: number
  readBy: number
  attachedToTickets: number
}

/** A follow-up from the post-incident review. */
export interface CrIncidentFollowUp extends CrBilingualText {
  id: string
  ownerId: string | null
  taskCreatedAt: string | null
}

export interface CrIncidentDetail {
  incident: CrIncidentRow
  stage: CrIncidentStage
  lead: CrStaffRow | null
  /** Who speaks to the affected tenants. */
  comms: CrStaffRow | null
  linkedTickets: number
  events: CrIncidentEvent[]
  affected: CrIncidentAffectedRow[]
  /** The tail of the affected list, summed. */
  othersAffected: { tenants: number; pendingInvoices: number; maxEach: number } | null
  updates: CrIncidentUpdate[]
  statusPage: { subscribers: number; updatedAt: string | null }
  nextUpdateDueAt: string | null
  /** The message the update drawer opens with. */
  draft: CrBilingualText
  rootCause: CrBilingualText | null
  whatWorked: CrBilingualText | null
  followUps: CrIncidentFollowUp[]
  /** The reassurance panel (CRIncident: «لا فاتورة تضيع»). */
  assurance: { title: CrBilingualText; body: CrBilingualText } | null
}

/** A line on the incident page with its own action. */
export type CrIncidentTarget = { kind: 'approve_step' | 'create_task'; id: string }

export interface CrIncidentUpdateDraft {
  message: string
  channels: CrUpdateChannels
  attachToTickets: boolean
}

export interface CrIncidentUpdateSent extends CrUndoable {
  update: CrIncidentUpdate
}

/* ── CRAnalytics ── */

/** The onboarding path a new workshop walks, in order. */
export type CrFunnelStep =
  | 'signed_up'
  | 'profile_completed'
  | 'logo_uploaded'
  | 'first_job_card'
  | 'first_invoice'
  | 'subscribed'

export interface CrFunnelRow {
  step: CrFunnelStep
  /** Workshops of the window that reached this step. */
  tenants: number
  /** The help message sent to the workshops stopped before this step. */
  nudge: { at: string; tenants: number } | null
}

/** A product feature, as the usage and feature-flag boards name it. */
export type CrFeatureKey =
  | 'job_cards'
  | 'quotes'
  | 'e_signature'
  | 'inventory'
  | 'assistant'
  | 'connected_workshop'
  | 'instalments'

export interface CrFeatureUsageRow {
  feature: CrFeatureKey
  /** Share of active workshops using it in the window. */
  adoptionPct: number
  isNew: boolean
  /** Lower than it should be. */
  attention: boolean
  note: CrBilingualText | null
}

export interface CrRetentionRow {
  months: number
  retainedPct: number
  cohort: CrBilingualText | null
}

export interface CrAnalytics {
  windowDays: number
  funnel: CrFunnelRow[]
  features: CrFeatureUsageRow[]
  retention: CrRetentionRow[]
  topCancellation: { reason: CrBilingualText; count: number; of: number } | null
  insight: CrBilingualText | null
}

/* ── CRReleases ── */

export type CrReleaseStatus = 'scheduled' | 'approved' | 'rolling_out' | 'published'

/** 10 % then 50 % then 100 %; chosen workshops; everyone at once. */
export type CrRollout = 'gradual' | 'selected' | 'everyone'

/** The new-release drawer's schedule choices. */
export type CrReleaseWhen = 'tonight' | 'tomorrow' | 'now'

export interface CrReleaseRow {
  id: string
  /** `2.14`. */
  version: string
  title: string
  titleAr: string
  status: CrReleaseStatus
  rollout: CrRollout
  scheduledAt: string | null
  publishedAt: string | null
  ownerId: string | null
  /** Set when the owner is not a listed staff member. */
  ownerName: string | null
  testsPassPct: number | null
  /** Workshops it reaches while rolling out. */
  reachTenants: number | null
  /** Share of workshops it reaches. */
  reachPct: number | null
  errorsSinceRelease: number | null
  approvedBy: string | null
}

export type CrFlagState = 'pilot' | 'on' | 'off'

export interface CrFeatureFlagRow {
  id: string
  feature: CrFeatureKey
  state: CrFlagState
  /** Workshops it is on for, when not by plan. */
  tenants: number | null
  /** Plans it is on for. */
  plans: CrPlan[] | null
  note: CrBilingualText | null
  /** The next step this flag is ready for, and for how many workshops. */
  next: { kind: 'add_tenants' | 'enable'; tenants: number } | null
  /** The last step taken, so the line can say what it did. */
  done: { kind: 'add_tenants' | 'enable'; tenants: number; at: string } | null
}

export interface CrAnnouncementRow extends CrBilingualText {
  id: string
  /** The message body the preview shows. */
  body: CrBilingualText
  status: 'scheduled' | 'draft'
  scheduledAt: string | null
  channels: ('in_app' | 'email' | 'whatsapp')[]
  /** What it waits on before it can be scheduled. */
  blockedBy: CrBilingualText | null
}

export type CrReleaseRuleKey = 'gradual_required' | 'no_peak_hours' | 'second_approval_major'

export interface CrReleaseRule {
  key: CrReleaseRuleKey
  on: boolean
}

export interface CrReleases {
  releases: CrReleaseRow[]
  flags: CrFeatureFlagRow[]
  announcements: CrAnnouncementRow[]
  deploy: { lastDeployAt: string | null; errorRateAfterPct: number | null; rollbackMinutes: number }
  rules: CrReleaseRule[]
  /** Peak hours, local, `[from, to)`: no release goes out between them while
   *  `no_peak_hours` is on. */
  peakHours: { from: number; to: number }
  staff: CrStaffRow[]
}

export type CrReleaseTarget = { kind: 'approve_release' | 'expand_release' | 'advance_flag'; id: string }

export interface CrReleaseDraft {
  version: string
  notes: string
  rollout: CrRollout
  when: CrReleaseWhen
}

export interface CrReleaseCreated extends CrUndoable {
  release: CrReleaseRow
}
/* ═══════════════════════════════════ end Control Room · health group ═══ */
