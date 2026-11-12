/** Words for the Control Room's codes.
 *
 *  Rows carry codes (`'whatsapp'`, `'P1'`, `'zatca'`); this turns each into the
 *  reader's language. Every label is a literal string passed to `t`, one per
 *  case, so the Arabic-completeness gate (`scripts/check-i18n.mjs`) checks
 *  each of them — a lookup table of English strings passed to `t` would be dynamic
 *  and slip past it.
 *
 *  Screen agents add the codes their screen introduces here, in the same
 *  shape, and the Arabic beside them in the dictionary. */
import { useCallback, useMemo } from 'react'
import { formatTime } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import type {
  CrChannel,
  CrComponentKey,
  CrComponentHealthRow,
  CrPlan,
  CrPriority,
  CrRequesterKind,
  CrStaffRow,
} from '@/data/repository/rows-control-room'
// Control Room · tenants group
import type { StatusTone } from '@/components/ui/StatusChip'
import type {
  CrBillingApprovalKind,
  CrBillingApprovalRow,
  CrPartnerKind,
  CrPartnerStatus,
  CrPaymentMethod,
  CrPlanRow,
  CrTenantFlag,
  CrTenantLinkKey,
  CrTenantPersonRow,
  CrTenantSettingKey,
} from '@/data/repository/rows-control-room'

/** `fill('{count} tenants', { count: 17 })` → `17 tenants`. The template is
 *  the translated string, so Arabic word order survives. */
export function fill(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole))
}

/** «22 د» / «1:40» — minutes under an hour, h:mm above it. Negative is late. */
export function remaining(ms: number): { late: boolean; minutes: number; label: string } {
  const late = ms < 0
  const minutes = Math.round(Math.abs(ms) / 60_000)
  const label = minutes < 60 ? `${minutes}` : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
  return { late, minutes, label }
}

export function useCrText() {
  const { t, rtl, language } = usePreferences()

  const component = useCallback(
    (key: CrComponentKey, form: 'full' | 'short' = 'full'): string => {
      switch (key) {
        case 'apps':
          return t('Apps')
        case 'zatca':
          return form === 'short' ? t('ZATCA') : t('ZATCA link')
        case 'whatsapp':
          return t('WhatsApp')
        case 'payments':
          return t('Payments')
      }
    },
    [t],
  )

  const componentState = useCallback(
    (row: CrComponentHealthRow): string => {
      if (row.status === 'operational') return t('Operational')
      const word = row.status === 'degraded' ? t('Delayed') : t('Down')
      return row.affectedTenants ? `${word} · ${fill(t('{count} tenants'), { count: row.affectedTenants })}` : word
    },
    [t],
  )

  const channel = useCallback(
    (code: CrChannel): string => {
      switch (code) {
        case 'phone':
          return t('Phone')
        case 'whatsapp':
          return t('WhatsApp')
        case 'email':
          return t('Email')
        case 'in_app':
          return t('In the app')
      }
    },
    [t],
  )

  const priority = useCallback(
    (code: CrPriority): string => {
      switch (code) {
        case 'P1':
          return `P1 · ${t('Work stopped')}`
        case 'P2':
          return `P2 · ${t('Fault that hurts')}`
        case 'P3':
          return `P3 · ${t('Question')}`
      }
    },
    [t],
  )

  const requester = useCallback(
    (code: CrRequesterKind): string => {
      switch (code) {
        case 'tenant':
          return t('Tenant')
        case 'individual':
          return t('Individual')
        case 'internal':
          return t('Internal')
      }
    },
    [t],
  )

  const plan = useCallback(
    (code: CrPlan | string): string => {
      switch (code) {
        case 'starter':
          return t('Starter')
        case 'growth':
          return t('Growth')
        case 'enterprise':
          return t('Enterprise')
        default:
          return code
      }
    },
    [t],
  )

  /** A record's own name in the reader's language, falling back to the one
   *  it has. */
  const name = useCallback(
    (row: { name: string; nameAr: string | null }): string => (rtl ? row.nameAr || row.name : row.name),
    [rtl],
  )

  const firstName = useCallback((row: CrStaffRow): string => name(row).split(/\s+/)[0] ?? name(row), [name])

  const clock = useCallback((iso: string): string => formatTime(iso, language), [language])

  return useMemo(
    () => ({ component, componentState, channel, priority, requester, plan, name, firstName, clock }),
    [component, componentState, channel, priority, requester, plan, name, firstName, clock],
  )
}

/* ═══════════════════════ Control Room · tenants group ═══════════════════════
 * The codes CRTenants, CRTenant, CRBilling and CRPartners introduce. */

/** The directory chip's tone: blue for good news, orange for what needs a
 *  look, grey for waiting. */
export function tenantFlagTone(flag: CrTenantFlag): StatusTone {
  switch (flag) {
    case 'excellent':
    case 'enterprise':
      return 'done'
    case 'new':
      return 'progress'
    case 'pending':
      return 'neutral'
    case 'at_risk':
    case 'overdue':
    case 'trial':
    case 'affected':
      return 'attention'
  }
}

export function useCrTenantsText() {
  const { t } = usePreferences()

  const flag = useCallback(
    (code: CrTenantFlag): string => {
      switch (code) {
        case 'pending':
          return t('Pending')
        case 'at_risk':
          return t('At risk')
        case 'overdue':
          return t('Payment overdue')
        case 'trial':
          return t('Trial')
        case 'affected':
          return t('Affected')
        case 'enterprise':
          return t('Enterprise')
        case 'excellent':
          return t('Excellent')
        case 'new':
          return t('New')
      }
    },
    [t],
  )

  const link = useCallback(
    (code: CrTenantLinkKey): string => {
      switch (code) {
        case 'zatca':
          return t('ZATCA')
        case 'whatsapp':
          return t('WhatsApp')
        case 'bank':
          return t('Bank')
      }
    },
    [t],
  )

  const method = useCallback(
    (code: CrPaymentMethod): string => {
      switch (code) {
        case 'mada':
          return t('Mada')
        case 'bank_transfer':
          return t('Bank transfer')
        case 'card':
          return t('Card')
      }
    },
    [t],
  )

  const personRole = useCallback(
    (code: CrTenantPersonRow['role']): string => {
      switch (code) {
        case 'owner':
          return t('Owner')
        case 'service_advisor':
          return t('Service advisor')
        case 'technician':
          return t('Technician')
        case 'accountant':
          return t('Accountant')
      }
    },
    [t],
  )

  const setting = useCallback(
    (code: CrTenantSettingKey): string => {
      switch (code) {
        case 'invoice_template':
          return t('Invoice template')
        case 'booking_page':
          return t('Booking page')
        case 'beta_features':
          return t('Beta features')
      }
    },
    [t],
  )

  const partnerKind = useCallback(
    (code: CrPartnerKind): string => {
      switch (code) {
        case 'agent':
          return t('Sales agent')
        case 'franchise':
          return t('Franchise group')
        case 'technology':
          return t('Technology partner')
      }
    },
    [t],
  )

  const partnerStatus = useCallback(
    (code: CrPartnerStatus): string => {
      switch (code) {
        case 'active':
          return t('Active')
        case 'negotiating':
          return t('Negotiating')
        case 'applied':
          return t('Application')
        case 'under_review':
          return t('Under review')
        case 'invited':
          return t('Invited')
      }
    },
    [t],
  )

  const approvalKind = useCallback(
    (code: CrBillingApprovalKind): string => {
      switch (code) {
        case 'refund':
          return t('Refund')
        case 'discount':
          return t('Discount')
        case 'credit_note':
          return t('Credit note')
        case 'trial_extension':
          return t('Trial extension')
      }
    },
    [t],
  )

  const approvalReason = useCallback(
    (code: CrBillingApprovalRow['reason']): string => {
      switch (code) {
        case 'downgrade_difference':
          return t('Downgrade difference')
        case 'annual_contract':
          return t('Annual contract')
        case 'incident_compensation':
          return t('Incident compensation')
        case 'trial_extension':
          return t('Extra trial days')
      }
    },
    [t],
  )

  const planScope = useCallback(
    (code: CrPlanRow['scope']): string => {
      switch (code) {
        case 'billing_and_cards':
          return t('Invoicing and job cards')
        case 'all_modules':
          return t('Every module')
        case 'contract':
          return t('By contract')
      }
    },
    [t],
  )

  /** A subscription request's status as the server names it; one the app
   *  does not know is shown as the server wrote it. */
  const requestStatus = useCallback(
    (code: string): string => {
      switch (code) {
        case 'pending':
          return t('Pending')
        case 'approved':
          return t('Approved')
        case 'rejected':
          return t('Rejected')
        case 'cancelled':
          return t('Cancelled')
        default:
          return code
      }
    },
    [t],
  )

  return useMemo(
    () => ({ flag, link, method, personRole, setting, partnerKind, partnerStatus, approvalKind, approvalReason, planScope, requestStatus }),
    [flag, link, method, personRole, setting, partnerKind, partnerStatus, approvalKind, approvalReason, planScope, requestStatus],
  )
}
/* ═════════════════════ end Control Room · tenants group ═════════════════════ */
