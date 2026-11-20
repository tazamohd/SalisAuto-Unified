/* Split out of rows-control-room.ts for the 1,000-line ratchet; the main
 * file re-exports everything, so import sites keep using
 * `@/data/repository/rows-control-room`. */
import type {
  CrBillingSummary,
  CrPlan,
  CrRequestRow,
  CrRequestStatus,
  CrStaffRow,
  CrTenantRow,
  CrTicketRow,
} from './rows-control-room'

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
  /** The actor's Arabic name where it is known, so the history reads
   *  «ريم الشهري» in the Arabic UI; null where the server serves none. */
  actorNameAr: string | null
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
  /** That tenant's plan, where known — an enterprise-plan partner's line
   *  carries the plan chip («مؤسسات») instead of a status chip. */
  tenantPlan: CrPlan | null
  /** What the deal gives, in the partner's line: «لوحة موحدة · عقد سنوي». */
  note: { text: string; textAr: string } | null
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
