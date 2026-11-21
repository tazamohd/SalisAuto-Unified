/* Words for the Control Room tenants group's codes (CRTenants, CRTenant,
 * CRBilling, CRPartners). Split from `./text.ts` for the 1,000-line ratchet;
 * `./text.ts` re-exports everything here. */
import { useCallback, useMemo } from 'react'
import { usePreferences } from '@/providers/PreferencesProvider'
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
    /* The board's «خطر» chip is the solid-orange hot chip. */
    case 'at_risk':
      return 'hot'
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
      /* A tenant is a منشأة, so the board's chips are feminine: «معلقة»,
       * «متأثرة», «جديدة». The app-wide 'Pending', 'Affected' and 'New'
       * belong to other screens, so each gets its own literal here. */
      switch (code) {
        case 'pending':
          return t('On hold')
        case 'at_risk':
          return t('At risk')
        case 'overdue':
          return t('Payment overdue')
        case 'trial':
          return t('Trial')
        case 'affected':
          return t('Impacted')
        case 'enterprise':
          return t('Enterprises')
        case 'excellent':
          return t('Excellent')
        case 'new':
          return t('New tenant')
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

  /** The short kind the board writes in a partner line: «وكيل», «امتياز».
   *  The drawer's chips keep the full `partnerKind` names. */
  const partnerKindShort = useCallback(
    (code: CrPartnerKind): string => {
      switch (code) {
        case 'agent':
          /* Not the call-centre's 'Agent' («الوكيل»): the line reads «وكيل». */
          return t('Reseller')
        case 'franchise':
          /* Not the app-wide 'Franchise' / 'Franchisee': the line reads «امتياز». */
          return t('Franchise chain')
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
    () => ({ flag, link, method, personRole, setting, partnerKind, partnerKindShort, partnerStatus, approvalKind, approvalReason, planScope, requestStatus }),
    [flag, link, method, personRole, setting, partnerKind, partnerKindShort, partnerStatus, approvalKind, approvalReason, planScope, requestStatus],
  )
}
/* ═════════════════════ end Control Room · tenants group ═════════════════════ */
