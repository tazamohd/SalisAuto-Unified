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
  /* `review` and `admin`: Control Room · staff group. */
  role: 'lead' | 'support' | 'billing' | 'success' | 'engineering' | 'review' | 'admin'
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

/* ── Control Room · staff group ────────────────────────────────────────────
 * The team (فريق سلس), security (الأمان) and help-centre (مركز المساعدة)
 * screens. A person is named from `CrStaffRow` by id, so a team member reads
 * the same on every screen. */

/* -------------------------------------------------------------- the team */

/** What a team member may do on the platform (the «الصلاحيات» tab, and the
 *  role an invitation grants). `success` is customer success. */
export type CrTeamRole = 'support' | 'billing' | 'engineering' | 'review' | 'success' | 'admin'

/** Where a team member is right now. */
export type CrPresence = 'online' | 'on_call' | 'later' | 'offline'

export interface CrTeamMemberRow {
  /** `CrStaffRow.id`. */
  staffId: string
  role: CrTeamRole
  presence: CrPresence
  /** The work this member holds open now, of the kind their role carries. */
  openWork: { kind: 'tickets' | 'refunds' | 'requests'; count: number } | null
  /** Leads the incident in progress. */
  incidentLead: boolean
  /** When a member shown as `later` starts their on-call. */
  onCallFrom: string | null
}

/** An invitation sent from «دعوة موظف», until it is accepted. */
export interface CrTeamInviteRow {
  id: string
  name: string
  email: string
  role: CrTeamRole
  sentAt: string
}

export interface CrTeamInviteDraft {
  name: string
  email: string
  role: CrTeamRole
}

/** One on-call slot of today's rota. `staffId` null: the line is forwarded
 *  to the on-call phone. */
export interface CrShiftRow {
  id: string
  startsAt: string
  endsAt: string
  staffId: string | null
}

/** Two members asking to swap a day of the rota. */
export interface CrShiftSwapRow {
  id: string
  fromId: string
  toId: string
  /** The day they would swap. */
  day: string
  status: 'pending' | 'approved'
}

/** One thing a role may do. The screen writes the words. */
export type CrPermissionScope =
  | 'tickets'
  | 'support_access_with_consent'
  | 'no_billing'
  | 'invoices'
  | 'refunds'
  | 'health'
  | 'incidents'
  | 'deploys'
  | 'subscriptions'
  | 'customizations'
  | 'everything'
  | 'second_approval'

export interface CrRolePermissionRow {
  role: Exclude<CrTeamRole, 'success'>
  scopes: CrPermissionScope[]
  /** The largest refund this role approves alone, halalas. */
  refundLimitHalalas: number | null
}

/** «سجل التدقيق» — what the team did, newest first. */
export type CrAuditEntry =
  | { id: string; at: string; actorId: string; kind: 'support_access'; tenantName: string; tenantNameAr: string; minutes: number; consentBy: string }
  | { id: string; at: string; actorId: string; kind: 'refund'; amountHalalas: number; awaitingSecondApproval: boolean }
  | { id: string; at: string; actorId: string; kind: 'retry_policy'; everyMinutes: number }
  | { id: string; at: string; actorId: string; kind: 'approval'; tenantName: string; tenantNameAr: string; trial: boolean }

/** The team-wide safeguards. `audit_everything` cannot be switched off. */
export type CrTeamPolicyKey = 'refund_two_approvals' | 'support_access_consent' | 'audit_everything'

export interface CrTeamPolicyRow {
  key: CrTeamPolicyKey
  on: boolean
  locked: boolean
  /** The refund amount above which a second approval is needed, halalas. */
  thresholdHalalas: number | null
}

export interface CrTeam {
  members: CrTeamMemberRow[]
  invites: CrTeamInviteRow[]
  shifts: CrShiftRow[]
  swaps: CrShiftSwapRow[]
  roles: CrRolePermissionRow[]
  audit: CrAuditEntry[]
  policies: CrTeamPolicyRow[]
  today: {
    /** Average first reply to a ticket today, minutes. */
    firstReplyMinutes: number
    /** Customer satisfaction out of 5. */
    satisfaction: number
  }
  /** An invitation must use this domain: sign-in is by company address. */
  companyDomain: string
  staff: CrStaffRow[]
}

/* -------------------------------------------------------------- security */

export type CrSecurityAlertKind = 'unusual_country' | 'bulk_export' | 'failed_logins' | 'stale_api_key' | 'support_access'

/** The chip a security line carries. */
export type CrSecurityLevel = 'high' | 'review' | 'locked' | 'cleanup' | 'normal'

/** What was done about an alert. */
export type CrSecurityResolution = 'locked_and_notified' | 'owner_asked' | 'key_revoked'

export interface CrSecurityAlertRow {
  id: string
  kind: CrSecurityAlertKind
  level: CrSecurityLevel
  tenantId: string
  tenantName: string
  tenantNameAr: string
  /** Whose account: the owner, a manager, a user, or a SALIS staff member. */
  subject: 'owner' | 'manager' | 'user' | 'staff'
  /** The staff member, when `subject` is `staff`. */
  staffId: string | null
  at: string
  /** Attempts (sign-in), records (export) or idle days (an API key). */
  count: number | null
  /** Lock length, or how long a support session lasted. */
  minutes: number | null
  outsideHours: boolean
  resolution: CrSecurityResolution | null
}

export type CrSecurityPolicyKey = 'lockout' | 'owner_mfa' | 'export_alert' | 'session_timeout'

export interface CrSecurityPolicyRow {
  key: CrSecurityPolicyKey
  on: boolean
  /** Attempts (lockout), records (export alert) or hours (session). */
  value: number
  /** Lock length for `lockout`, minutes. */
  minutes: number | null
  /** When a policy takes effect once switched on. */
  effectiveFrom: string | null
}

export interface CrSecurity {
  alerts: CrSecurityAlertRow[]
  policies: CrSecurityPolicyRow[]
  /** Tenant owners who have not turned on two-step verification. */
  ownersWithoutMfa: number
  /** When the activation was sent to them, if it was. */
  mfaInviteSentAt: string | null
  lastChecks: {
    /** `null` when no date is on record: the screen says so, never guesses. */
    penTestAt: string | null
    backupAt: string | null
    restoreTested: boolean
    certificatesExpireAt: string | null
  }
  staff: CrStaffRow[]
}

/* ------------------------------------------------------------ help centre */

export type CrHelpSection = 'invoicing' | 'quotes' | 'cards' | 'identity' | 'data' | 'zatca'

export type CrArticleStatus = 'published' | 'draft' | 'outdated'

export interface CrHelpArticleRow {
  id: string
  /** As its writer wrote it — Arabic first, the platform's working language. */
  title: string
  /** The English version's title, once there is one. */
  titleEn: string | null
  section: CrHelpSection
  status: CrArticleStatus
  /** The article text as its writer wrote it. */
  body: string
  readsThisWeek: number
  /** Tickets the article answered before they were opened. */
  ticketsAvoided: number
  /** Readers who found it helpful, percent; null until it has readers. */
  helpfulPct: number | null
  /** A short video with it, seconds. */
  videoSeconds: number | null
  /** Why an outdated article is outdated. */
  staleReason: 'portal_screenshots' | 'screens_changed' | null
  /** Who updates or reviews it (`CrStaffRow.id`). */
  assigneeId: string | null
  /** Drafted from the team's earlier replies to this recurring question. */
  fromGapId: string | null
  /** An English version was asked for and is still to be written. */
  englishPending: boolean
  createdAt: string
}

/** A question tenants keep asking that no article answers, as asked. */
export interface CrHelpGapRow {
  id: string
  question: string
  /** The section a draft for it belongs in. */
  section: CrHelpSection
  askedThisMonth: number
  /** The team's most recent answer to it in a ticket, as written: the body a
   *  draft starts from. */
  lastReply: string
  draftArticleId: string | null
}

export interface CrHelpArticleDraft {
  title: string
  section: CrHelpSection
  body: string
  /** Ask for an English version to be written beside the Arabic. */
  english: boolean
}

export type CrHelpSettingKey = 'suggest_before_ticket' | 'bilingual' | 'enterprise_only'

export interface CrHelp {
  articles: CrHelpArticleRow[]
  gaps: CrHelpGapRow[]
  settings: Record<CrHelpSettingKey, boolean>
  impact: {
    ticketsAvoidedThisMonth: number
    readerSatisfactionPct: number
  }
  staff: CrStaffRow[]
}
/* ── end Control Room · staff group ── */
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
/* ── tickets group: CRTickets · CRTicket · CRComms · CRWhatsApp ─────────
 * Control Room · tickets group. Append-only block; the shapes above are
 * reused, never restated. */

/* ---------------------------------------------------------- tickets board */

/** The one next step the triage proposes for a ticket (the button on its
 *  line in «التذاكر»). Codes only; the screen writes the words. */
export type CrTicketNextAction =
  | { kind: 'link_incident'; incidentId: string; incidentCode: string }
  | { kind: 'take' }
  | { kind: 'route'; staffId: string }
  /** A prepared answer, as the support team wrote it. */
  | { kind: 'canned_reply'; body: string }
  /** A complaint about a workshop goes to that workshop, with a copy kept. */
  | { kind: 'refer_tenant'; tenantId: string; tenantName: string; tenantNameAr: string | null }
  /** An internal ticket waiting on a sign-off: a refund (the request it is
   *  about) or a deployment. */
  | { kind: 'approve'; what: 'refund' | 'deploy'; requestId: string | null; amountHalalas: number | null }

export type CrTicketActionKind = CrTicketNextAction['kind']

/** A next step already taken this session; Undo clears it. */
export interface CrTicketOutcome {
  ticketId: string
  kind: CrTicketActionKind
  /** Who now holds the ticket, when the step assigned it. */
  assigneeId: string | null
  assigneeName: string | null
  at: string
}

export interface CrTicketListItem {
  ticket: CrTicketRow
  next: CrTicketNextAction | null
  outcome: CrTicketOutcome | null
}

/** «التوزيع التلقائي» — the routing switches. */
export type CrTicketRuleKey = 'by_skill' | 'enterprise_first' | 'incident_autoreply' | 'auto_close'

export interface CrTicketRule {
  key: CrTicketRuleKey
  enabled: boolean
}

export interface CrTicketBoard {
  items: CrTicketListItem[]
  rules: CrTicketRule[]
  staff: CrStaffRow[]
  activeIncident: CrIncidentRow | null
}

/** What «توزيع» did: how many went to whom. */
export interface CrTicketsDistributed extends CrUndoable {
  assigned: { staffId: string; count: number }[]
}

/* --------------------------------------------------------- ticket detail */

/** A line the system writes into a conversation; the screen words it. */
export type CrTicketEvent =
  | { kind: 'created'; priority: CrPriority; assigneeId: string | null }
  | { kind: 'linked'; incidentCode: string }
  | { kind: 'routed'; staffId: string }
  | { kind: 'referred'; tenantName: string; tenantNameAr: string | null }
  | { kind: 'approved' }
  | { kind: 'resolved' }

export interface CrTicketMessage {
  id: string
  ticketId: string
  /** `requester` wrote in; `staff` answered them; `note` is internal and
   *  never shown to the requester; `system` is an event. */
  author: 'requester' | 'staff' | 'note' | 'system'
  name: string | null
  nameAr: string | null
  /** As written. Null for a system line. */
  body: string | null
  event: CrTicketEvent | null
  at: string
}

export interface CrTicketDetail {
  ticket: CrTicketRow
  messages: CrTicketMessage[]
  tenant: CrTenantRow | null
  /** The incident the ticket is linked to. */
  incident: CrIncidentRow | null
  /** An open incident this ticket looks like part of, while it is not linked
   *  yet — the suggestion card offers the link. */
  suggestedIncident: CrIncidentRow | null
  next: CrTicketNextAction | null
  outcome: CrTicketOutcome | null
  staff: CrStaffRow[]
}

/** «الرد»: an answer to the requester or an internal note. */
export interface CrTicketReply {
  body: string
  internal: boolean
  /** Resolve the ticket with this reply («إرسال وحل»). */
  resolve: boolean
}

/* ------------------------------------------------------------------ comms */

export type CrAudienceKey = 'all' | 'incident_affected' | 'enterprise' | 'region_eastern' | 'zatca_unlinked'

export interface CrAudience {
  key: CrAudienceKey
  tenants: number
}

/** A channel an announcement can go out on. */
export type CrCommsChannel = 'in_app' | 'whatsapp' | 'email' | 'sms'

export type CrAnnouncementStatus = 'draft' | 'scheduled' | 'queued' | 'active'

export interface CrAnnouncementRow {
  id: string
  /** As the team wrote it. */
  title: string
  audience: CrAudienceKey
  channels: CrCommsChannel[]
  status: CrAnnouncementStatus
  /** When it goes out, for a scheduled or queued one. */
  sendAt: string | null
  /** The time a draft proposes, for «جدولة». */
  proposedAt: string | null
  createdAt: string
}

export type CrTeamChannelKey = 'on_call' | 'billing' | 'success'

export interface CrTeamChannelRow {
  key: CrTeamChannelKey
  /** Who wrote the newest message (`CrStaffRow.id`), and what — as written. */
  lastAuthorId: string
  lastMessage: string
  unread: number
}

/** The end-of-shift handover, summarised from the board. */
export interface CrHandover {
  at: string
  toId: string
  incidents: number
  p2Tickets: number
  deploysTonight: number
  sentAt: string | null
}

/** A reply template the support team uses (the «القوالب» tab). */
export type CrReplyTemplateKey = 'received' | 'incident_update' | 'welcome' | 'missing_document'

export interface CrStatusPage {
  subscribers: number
  updatesPublished: number
  lastPublishedAt: string | null
}

export interface CrComms {
  announcements: CrAnnouncementRow[]
  components: CrComponentHealthRow[]
  statusPage: CrStatusPage
  activeIncident: CrIncidentRow | null
  team: CrTeamChannelRow[]
  handover: CrHandover
  templates: CrReplyTemplateKey[]
  audiences: CrAudience[]
  channels: { key: CrCommsChannel; enabled: boolean }[]
  reach: { owners: number; users: number; statusSubscribers: number }
  staff: CrStaffRow[]
}

/** One action a comms line offers. */
export type CrCommsAction =
  | { kind: 'schedule'; announcementId: string }
  | { kind: 'publish_status'; component: CrComponentKey }
  | { kind: 'mark_read'; channel: CrTeamChannelKey }
  | { kind: 'send_handover' }

export interface CrAnnouncementDraft {
  audience: CrAudienceKey
  channels: CrCommsChannel[]
  message: string
  /** Null sends now; an ISO time schedules it. */
  sendAt: string | null
}

export interface CrAnnouncementCreated extends CrUndoable {
  announcement: CrAnnouncementRow
  tenants: number
}

/* --------------------------------------------------------------- WhatsApp */

export type CrWaCategory = 'utility' | 'marketing' | 'authentication'

/** Meta's review state of a template, as the provider reports it. */
export type CrWaStatus = 'approved' | 'pending' | 'rejected'

export type CrWaButton = 'pay_now' | 'location' | 'review_sign' | 'download_pdf' | 'unsubscribe' | 'confirm' | 'copy_code'

export interface CrWaTemplateRow {
  id: string
  /** Meta's template name: lowercase letters, digits and underscores. */
  name: string
  /** The display title, as written. */
  title: string
  category: CrWaCategory
  status: CrWaStatus
  /** The body as written, with `{variable}` tokens. */
  body: string
  buttons: CrWaButton[]
  sentThisMonth: number | null
  readRatePct: number | null
  /** A marketing template that goes only to customers who agreed to it. */
  optInOnly: boolean
  /** The reviewer's reason, as Meta gave it. */
  rejectionReason: string | null
  submittedAt: string
}

export interface CrWaAccount {
  verified: boolean
  dailyLimit: number
  quality: 'high' | 'medium' | 'low'
  /** A text message follows a WhatsApp message unread for this long. */
  smsFallbackMinutes: number | null
}

/** The sample a preview fills the variables with. */
export interface CrWaPreviewSample {
  senderName: string
  senderNameAr: string
  /** Keyed by the variable token as written in the body. */
  values: Record<string, string>
  /** The token that carries money; filled from `amountHalalas`. */
  amountToken: string
  amountHalalas: number
  at: string
}

export interface CrWaBoard {
  templates: CrWaTemplateRow[]
  account: CrWaAccount
  sample: CrWaPreviewSample
}

export interface CrWaTemplateDraft {
  name: string
  category: CrWaCategory
  body: string
  button: 'download_pdf' | 'none'
}

export interface CrWaTemplateSubmitted extends CrUndoable {
  template: CrWaTemplateRow
}

/* ── end tickets group ── */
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

export interface CrReleaseAnnouncementRow extends CrBilingualText {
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
  announcements: CrReleaseAnnouncementRow[]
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
