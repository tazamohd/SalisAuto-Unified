/* Split out of rows-control-room.ts for the 1,000-line ratchet; the main
 * file re-exports everything, so import sites keep using
 * `@/data/repository/rows-control-room`. */
import type {
  CrIncidentRow,
  CrPlan,
  CrStaffRow,
  CrUndoable,
} from './rows-control-room'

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
