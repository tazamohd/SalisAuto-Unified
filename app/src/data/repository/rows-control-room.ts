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
