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

/* ═══════════════════════ Control Room · tenants group ═══════════════════════
 * CRTenants (المنشآت), CRTenant (one tenant), CRBilling (الاشتراكات والفوترة)
 * and CRPartners (الشركاء والوكلاء). A `null` section is one the server does
 * not serve yet: the screen says so in place rather than inventing it. */

/* ── CRTenants ── */

/** Where a tenant is in its life on the platform. */
export type CrTenantStage = 'active' | 'trial' | 'pending'

/** How a tenant is doing: what the directory's chip and line are made of. */
export interface CrTenantHealthRow {
  tenantId: string
  stage: CrTenantStage
  /** 0–100 usage score; null where it is not computed. */
  healthScore: number | null
  /** Set while the tenant is on trial. */
  trialEndsAt: string | null
  jobCardsThisMonth: number
  invoicesThisMonth: number
  /** Consecutive failed subscription payments. */
  failedPayments: number
  /** The open incident this tenant is affected by. */
  incidentId: string | null
  /** The customer-success member who follows the tenant up, once assigned. */
  successOwnerId: string | null
  /** The last call logged with the tenant. */
  lastCallAt: string | null
  /** Region within the Kingdom, for a group that spans cities. */
  region: string | null
  regionAr: string | null
}

/** The one chip a directory line carries, most urgent first. */
export type CrTenantFlag = 'pending' | 'at_risk' | 'overdue' | 'trial' | 'affected' | 'enterprise' | 'excellent' | 'new'

export interface CrTenantDirectoryRow {
  tenant: CrTenantRow
  /** Null on a server that does not compute it. */
  health: CrTenantHealthRow | null
  flag: CrTenantFlag | null
  /** No sign-in for the at-risk window (the home page's churn rule). */
  atRisk: boolean
  /** A P1 ticket from this tenant is open. */
  openP1: boolean
}

export interface CrTenantDirectory {
  rows: CrTenantDirectoryRow[]
  counts: {
    all: number
    /** Null where the server does not know the stage. */
    trial: number | null
    atRisk: number | null
    /** Null where only one page of a longer list was read. */
    enterprise: number | null
  }
  /** Tenants per plan, with the plan's list price per month when known. */
  plans: { plan: CrPlan | string; monthlyHalalas: number | null; tenants: number }[]
  /** This calendar month; null where not served. */
  month: { joined: number; cancelled: number; netMrrChangeHalalas: number } | null
  /** At-risk tenants nobody follows up yet: what the suggestion distributes. */
  atRiskUnassigned: string[]
  /** Who at-risk tenants go to. */
  successOwner: CrStaffRow | null
  staff: CrStaffRow[]
}

/* ── CRTenant ── */

export type CrTenantLinkKey = 'zatca' | 'whatsapp' | 'bank'

export type CrPaymentMethod = 'mada' | 'bank_transfer' | 'card'

export interface CrTenantPersonRow {
  id: string
  name: string
  nameAr: string
  role: 'owner' | 'service_advisor' | 'technician' | 'accountant'
  branch: string | null
  branchAr: string | null
  lastSignInAt: string | null
}

/** A branch a tenant asked to add to its subscription. */
export interface CrBranchRequestRow {
  id: string
  tenantId: string
  branchName: string
  branchNameAr: string
  monthlyHalalas: number
  status: CrRequestStatus
  createdAt: string
}

/** One thing waiting on the platform for this tenant, with its one action. */
export type CrTenantItem =
  | { id: string; kind: 'branch'; branch: CrBranchRequestRow }
  | { id: string; kind: 'request'; request: CrRequestRow }
  | { id: string; kind: 'ticket'; ticket: CrTicketRow; replied: boolean }
  /** A plan change as the live server records it: shown, decided elsewhere. */
  | { id: string; kind: 'plan_change'; fromPlan: string; toPlan: string; status: string; createdAt: string }

export type CrTenantSettingKey = 'invoice_template' | 'booking_page' | 'beta_features'

export interface CrTenantSettingRow {
  key: CrTenantSettingKey
  /** As the tenant set it (a template name, a booking address). */
  value: string
  enabled: boolean
}

export type CrTenantEventKind = 'support_access' | 'support_access_requested' | 'plan_change' | 'zatca_onboarding' | 'status_change'

export interface CrTenantEventRow {
  id: string
  kind: CrTenantEventKind
  actorName: string | null
  at: string
  /** Minutes, for a support session. */
  minutes: number | null
  fromValue: string | null
  toValue: string | null
  reason: string | null
}

export interface CrTenantInvoiceRow {
  id: string
  /** `INV-SA-26-0410`. */
  number: string
  tenantId: string
  tenantName: string
  tenantNameAr: string
  /** The month billed, `YYYY-MM`. */
  period: string
  plan: CrPlan | string
  method: CrPaymentMethod | null
  /** Including VAT, as issued. Halalas. */
  totalHalalas: number
  status: 'paid' | 'overdue'
  failedAttempts: number
  paymentLinkSentAt: string | null
  issuedAt: string
}

export interface CrTenantDetail {
  tenant: CrTenantRow
  health: CrTenantHealthRow | null
  crNumber: string | null
  vatNumber: string | null
  /** The suspension or activation reason the server holds. */
  statusReason: string | null
  /** The record version the server checks on a status change. */
  version: number | null
  owner: CrTenantPersonRow | null
  ownerMobile: string | null
  /** Connections the tenant has switched on — shown, never called here. */
  links: CrTenantLinkKey[] | null
  /** The open incident and the tenant's invoices it holds back. */
  incident: { id: string; code: string; heldInvoices: number } | null
  subscription: {
    plan: CrPlan | string
    branches: number | null
    monthlyHalalas: number | null
    renewsAt: string | null
    method: CrPaymentMethod | null
  }
  invoices: CrTenantInvoiceRow[] | null
  people: CrTenantPersonRow[] | null
  /** Users the plan allows. */
  seats: number | null
  items: CrTenantItem[]
  settings: CrTenantSettingRow[] | null
  history: CrTenantEventRow[]
  controls: {
    /** Support may ask the owner for access, each time. Null: not served. */
    supportAccess: boolean | null
    betaFeatures: boolean | null
    suspended: boolean
  }
  /** Minutes a granted support session lasts; null where not served. */
  supportSessionMinutes: number | null
}

export type CrTenantControl = 'support_access' | 'beta_features'

/* ── CRBilling ── */

/** A collection line: one tenant's failing payment, or the rest grouped. */
export interface CrDunningRow {
  id: string
  /** Null for the grouped line. */
  tenantId: string | null
  tenantName: string | null
  tenantNameAr: string | null
  tenantCount: number
  attempt: number
  maxAttempts: number
  /** Days until the account is paused, on the last attempt. */
  pausesInDays: number | null
  amountHalalas: number
  action: 'call' | 'remind'
  assigneeId: string | null
  remindedAt: string | null
}

export type CrBillingApprovalKind = 'refund' | 'discount' | 'credit_note' | 'trial_extension'

export interface CrBillingApprovalRow {
  id: string
  kind: CrBillingApprovalKind
  /** The request behind a refund or a discount (`CrRequestRow.id`). */
  requestId: string | null
  tenantId: string | null
  tenantName: string
  tenantNameAr: string
  /** Negative for what the platform gives back. Null for a trial extension. */
  amountHalalas: number | null
  discountPct: number | null
  days: number | null
  reason: 'downgrade_difference' | 'annual_contract' | 'incident_compensation' | 'trial_extension'
  branches: number | null
  requestedById: string | null
  needsSecondApproval: boolean
  status: CrRequestStatus
}

export interface CrPlanRow {
  plan: CrPlan
  /** Per month; null for a contract price. */
  monthlyHalalas: number | null
  /** The price is per branch rather than per tenant. */
  perBranch: boolean
  branches: number | null
  users: number | null
  scope: 'billing_and_cards' | 'all_modules' | 'contract'
  tenants: number
}

export interface CrBilling {
  summary: CrBillingSummary & { approvalsPending: number; trialsEndingThisWeek: number }
  invoices: CrTenantInvoiceRow[]
  dunning: CrDunningRow[]
  approvals: CrBillingApprovalRow[]
  plans: CrPlanRow[]
  addOns: { branchHalalas: number; userHalalas: number }
  revenueByPlan: { plan: CrPlan; mrrHalalas: number }[]
  collection: { ratePct: number; autoRetries: number; retryWindowDays: number; secondApprovalAboveHalalas: number }
  /** Trials that end within seven days. */
  endingTrials: { tenantId: string; name: string; nameAr: string | null; trialEndsAt: string }[]
  /** Overdue lines no payment link or reminder has gone to yet. */
  unremindedOverdue: number
  staff: CrStaffRow[]
}

/* ── CRPartners ── */

export type CrPartnerKind = 'agent' | 'franchise' | 'technology'

export type CrPartnerStatus = 'active' | 'negotiating' | 'applied' | 'under_review' | 'invited'

export interface CrPartnerRow {
  id: string
  name: string
  nameAr: string
  kind: CrPartnerKind
  status: CrPartnerStatus
  region: string | null
  regionAr: string | null
  /** Workshops signed through an agent. */
  workshops: number | null
  /** Branches of a franchise group. */
  branches: number | null
  commissionPct: number | null
  /** Commission earned and not yet approved. Halalas. */
  commissionDueHalalas: number | null
  commissionApprovedAt: string | null
  /** A franchise group's monthly contract value. Halalas. */
  contractHalalas: number | null
  /** The tenant a franchise group runs as. */
  tenantId: string | null
  offerSentAt: string | null
  /** The automatic checks (CR number format, duplicates) passed on an
   *  application — never a government verification. */
  autoChecksPassed: boolean
  referralCode: string | null
  createdAt: string
}

export interface CrPartnerProgram {
  firstYearPct: number
  laterPct: number
  minimumWorkshops: number
  minimumMonths: number
  /** The referral link before a partner's own code. */
  referralBase: string
  /** When approved commissions are paid out. */
  nextPayoutAt: string
}

export interface CrPartners {
  rows: CrPartnerRow[]
  program: CrPartnerProgram
  counts: { all: number; agents: number; franchises: number; commissionsDue: number }
}

/** What «شريك جديد» sends. */
export interface CrPartnerDraft {
  name: string
  kind: CrPartnerKind
  commissionPct: number
  region: string
}
/* ═════════════════════ end Control Room · tenants group ═════════════════════ */
