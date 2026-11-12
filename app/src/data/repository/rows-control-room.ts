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
export type CrRequestKind =
  | 'signup' | 'upgrade' | 'customization' | 'refund'
  // Control Room · requests group: a downgrade, a branch added to a plan, a
  // data job (import, migration, copying set-up), a partner joining.
  | 'downgrade' | 'branch' | 'data' | 'partner'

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

/* ── Control Room · requests group ─────────────────────────────────────────
 * «الطلبات» (Control-Room-Requests) and «مراجعة طلب اشتراك»
 * (Control-Room-Review). A request keeps its `CrRequestRow`; what the queue
 * needs on top of it (which tab, who owns it, when its SLA runs out, what the
 * automatic checks found, the one action it offers) is its tracking record,
 * keyed by the request id. */

/** The tabs across the requests page. */
export type CrRequestTrack = 'signup' | 'plan' | 'customization' | 'data' | 'partners'

/** What exactly was asked for, finer than `CrRequestKind`: it picks the
 *  chip, the line under the title and the action. */
export type CrRequestTopic =
  | 'subscription'
  | 'trial'
  | 'individual'
  | 'plan_upgrade'
  | 'plan_downgrade'
  | 'branch_add'
  | 'refund'
  | 'invoice_template'
  | 'template_import'
  | 'custom_domain'
  | 'custom_field'
  | 'translation'
  | 'customer_import'
  | 'migration'
  | 'setup_copy'
  | 'insurer'
  | 'fleet'
  | 'supplier'

/** «مسار كل طلب» — every request's path. The first two steps are automatic. */
export type CrRequestStep = 'received' | 'auto_check' | 'review' | 'decision' | 'notified'

/** The one action a request line offers. */
export type CrRequestAction =
  | 'approve'
  | 'approve_discount'
  | 'activate_trial'
  | 'request_document'
  | 'reject'
  | 'refer_success'
  | 'review_conversion'
  | 'verify_domain'
  | 'schedule'
  | 'approve_skipping'
  | 'book_session'
  | 'run'

/** What our own checks found on the papers a requester gave us. None of these
 *  is an authority's answer: a CR or VAT number "passes the format check", a
 *  licence is "on file" — the official checks (register rows G-05, G-08) are
 *  not connected, and the screen says so rather than claiming a match. */
export type CrRequestFinding =
  | 'cr_vat_format_ok'
  | 'cr_format_ok'
  | 'vat_format_invalid'
  | 'no_payment_method'
  | 'cr_document_name_mismatch'
  | 'needs_authorization'
  | 'no_cr'
  | 'home_based'
  | 'licence_on_file'
  | 'vat_certificate_mismatch'

/** The action taken on a request this session, and what it did. Kept beside
 *  the request so an Undo restores the line in place. */
export interface CrRequestOutcome {
  action: CrRequestAction
  at: string
  /** The operator who acted, as the session names them. */
  byName: string
  /** The staff member it went to (a referral to customer success). */
  assigneeId: string | null
  /** When a booked session or a scheduled job happens. */
  scheduledFor: string | null
  /** Rows a job processed (an import that skipped the invalid rows). */
  count: number | null
}

export interface CrRequestTracking {
  requestId: string
  track: CrRequestTrack
  topic: CrRequestTopic
  action: CrRequestAction
  /** The platform staff member responsible (`CrStaffRow.id`). */
  ownerId: string | null
  /** When the request's SLA runs out. */
  dueAt: string
  step: CrRequestStep
  findings: CrRequestFinding[]
  /** The plan a plan change starts from. */
  fromPlan: CrPlan | null
  trialDays: number | null
  /** Customers in an import, vehicles in a fleet, users a partner asks for. */
  quantity: number | null
  /** Import rows that cannot be taken as they are. */
  invalidRows: number | null
  /** Workshops on SALIS a fleet already works with. */
  linkedWorkshops: number | null
  outcome: CrRequestOutcome | null
}

export interface CrRequestBoardRow {
  request: CrRequestRow
  tracking: CrRequestTracking
}

/** The four filter cards across the requests page. */
export type CrRequestFilter = 'all' | 'mine' | 'due' | 'auto'

/** Everything the requests page shows, in one read. */
export interface CrRequestsBoard {
  /** The staff member signed in, for «لي» (mine). */
  viewerId: string | null
  /** Open requests and the ones acted on this session, soonest SLA first. */
  rows: CrRequestBoardRow[]
  /** Open requests only. */
  counts: {
    all: number
    mine: number
    due: number
    auto: number
    byTrack: Record<CrRequestTrack, number>
  }
  /** Requests that passed every automatic check and need no person's
   *  decision: the bulk suggestion. */
  bulkApprovable: CrRequestRow[]
  /** The sign-up the «مراجعة مفصلة» shortcut opens. */
  nextSignup: CrRequestRow | null
  staff: CrStaffRow[]
}

/** One line of the review's «التحقق» panel. */
export type CrReviewCheckKey = 'cr' | 'vat' | 'signatory' | 'address' | 'activity' | 'payment' | 'risk' | 'note'

export type CrReviewCheckState =
  /** Our own format check passed; the authority's check is not connected. */
  | 'format_valid'
  | 'format_invalid'
  /** The person confirmed the WhatsApp code we sent. */
  | 'code_confirmed'
  | 'code_pending'
  /** As the applicant declared it; nothing checks it further. */
  | 'as_declared'
  /** An activity SALIS AUTO serves. */
  | 'supported'
  | 'unsupported'
  | 'card_on_file'
  | 'missing'
  /** No match with a cancelled or overdue account on the platform. */
  | 'low'
  | 'high'
  | 'needs_session'
  | 'session_booked'

export interface CrReviewCheck {
  key: CrReviewCheckKey
  state: CrReviewCheckState
  /** The value as the applicant gave it — a number, a name, a sentence. */
  value: string | null
  valueAr: string | null
  /** Set when the official answer belongs to an authority this platform has
   *  no access to: the register row the screen points at. */
  officialCheck: { ref: 'G-05' | 'G-08'; state: 'not_connected' } | null
  /** How many branches the applicant placed on the map (address only). */
  count: number | null
  /** When a booked session happens (`session_booked`). */
  at: string | null
}

export type CrReviewChoice = 'approve' | 'request_info' | 'reject'

/** What «تأكيد القرار» sends. */
export interface CrReviewDecisionDraft {
  choice: CrReviewChoice
  /** The message to the applicant, as the operator left it. */
  message: string
  notifyWhatsApp: boolean
}

export interface CrReviewDecision extends CrReviewDecisionDraft {
  byName: string
  at: string
}

/** A sign-up's review record. */
export interface CrSignupReview {
  requestId: string
  checks: CrReviewCheck[]
  users: number
  startsOn: string
  /** Days of the free start before the first invoice. */
  firstInvoiceAfterDays: number
  /** Who receives the set-up link: the authorized signatory. */
  contact: { name: string; nameAr: string }
  similarTenantId: string | null
  decision: CrReviewDecision | null
}

/** Everything the review page shows, in one read. */
export interface CrSignupReviewView {
  request: CrRequestRow
  tracking: CrRequestTracking | null
  review: CrSignupReview
  similarTenant: CrTenantRow | null
}
/* ── end Control Room · requests group ── */
