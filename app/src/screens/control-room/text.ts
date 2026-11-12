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
// Control Room · staff group
import type {
  CrArticleStatus,
  CrHelpArticleRow,
  CrHelpSection,
  CrHelpSettingKey,
  CrPermissionScope,
  CrPresence,
  CrSecurityAlertRow,
  CrSecurityLevel,
  CrSecurityPolicyRow,
  CrSecurityResolution,
  CrTeamPolicyKey,
  CrTeamRole,
} from '@/data/repository/rows-control-room'
import type { CrKey } from './nav'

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

/* ── Control Room · staff group ── team · security · help · more ── */

/** The team, security, help-centre and More words, in the same one-literal-
 *  per-case shape as `useCrText`. */
export function useCrStaffText() {
  const { t } = usePreferences()

  return useMemo(() => {
    const teamRole = (role: CrTeamRole): string => {
      switch (role) {
        case 'support':
          return t('Support')
        case 'billing':
          return t('Billing')
        case 'engineering':
          return t('Engineering')
        case 'review':
          return t('Request review')
        case 'success':
          return t('Customer success')
        case 'admin':
          return t('General manager')
      }
    }

    const presence = (code: CrPresence): string => {
      switch (code) {
        case 'online':
          return t('Online')
        case 'on_call':
          return t('On call')
        case 'later':
          return t('Later')
        case 'offline':
          return t('Away')
      }
    }

    const openWork = (kind: 'tickets' | 'refunds' | 'requests', count: number): string => {
      switch (kind) {
        case 'tickets':
          return fill(t('{count} open tickets'), { count })
        case 'refunds':
          return fill(t('{count} refunds'), { count })
        case 'requests':
          return fill(t('{count} requests'), { count })
      }
    }

    const scope = (code: CrPermissionScope, refundLimit: string | null): string => {
      switch (code) {
        case 'tickets':
          return t('Tickets')
        case 'support_access_with_consent':
          return t('Support access with consent')
        case 'no_billing':
          return t('No billing')
        case 'invoices':
          return t('Invoices')
        case 'refunds':
          return refundLimit ? fill(t('Refunds up to {amount}'), { amount: refundLimit }) : t('Refunds')
        case 'health':
          return t('Health')
        case 'incidents':
          return t('Incidents')
        case 'deploys':
          return t('Deployments')
        case 'subscriptions':
          return t('Subscriptions')
        case 'customizations':
          return t('Customizations')
        case 'everything':
          return t('Everything')
        case 'second_approval':
          return t('Second approval')
      }
    }

    const teamPolicy = (key: CrTeamPolicyKey, threshold: string | null): { label: string; caption: string } => {
      switch (key) {
        case 'refund_two_approvals':
          return {
            label: threshold ? fill(t('Two approvals for any refund over {amount}'), { amount: threshold }) : t('Two approvals for any refund'),
            caption: '',
          }
        case 'support_access_consent':
          return { label: t("Support access needs the tenant's consent"), caption: '' }
        case 'audit_everything':
          return { label: t('Record every action'), caption: t('Cannot be switched off') }
      }
    }

    const securityLevel = (level: CrSecurityLevel): string => {
      switch (level) {
        case 'high':
          return t('High')
        case 'review':
          return t('Review')
        case 'locked':
          return t('Locked')
        case 'cleanup':
          return t('Clean-up')
        case 'normal':
          return t('Normal')
      }
    }

    const securityActionLabel = (resolution: CrSecurityResolution): string => {
      switch (resolution) {
        case 'locked_and_notified':
          return t('Lock and tell the owner')
        case 'owner_asked':
          return t('Check with the owner')
        case 'key_revoked':
          return t('Revoke the key')
      }
    }

    const securityResolution = (resolution: CrSecurityResolution): string => {
      switch (resolution) {
        case 'locked_and_notified':
          return t('Account locked · recovery link sent')
        case 'owner_asked':
          return t('Question sent to the owner')
        case 'key_revoked':
          return t('Key revoked')
      }
    }

    const accountHolder = (subject: CrSecurityAlertRow['subject']): string => {
      switch (subject) {
        case 'owner':
          return t('Owner')
        case 'manager':
          return t('Manager')
        case 'user':
          return t('A user')
        case 'staff':
          return t('SALIS team')
      }
    }

    const securityPolicy = (row: CrSecurityPolicyRow, date: string | null): { label: string; caption: string } => {
      switch (row.key) {
        case 'lockout':
          return {
            label: fill(t('Lock after {count} attempts'), { count: row.value }),
            caption: row.minutes ? fill(t('{minutes} minutes'), { minutes: row.minutes }) : '',
          }
        case 'owner_mfa':
          return { label: t('Two-step verification required for owners'), caption: date ? fill(t('From {date}'), { date }) : '' }
        case 'export_alert':
          return { label: fill(t('Alert when more than {count} records are exported'), { count: row.value.toLocaleString('en-US') }), caption: '' }
        case 'session_timeout':
          return { label: fill(t('Sign out after {hours} hours'), { hours: row.value }), caption: '' }
      }
    }

    const helpSection = (code: CrHelpSection): string => {
      switch (code) {
        case 'invoicing':
          return t('Invoicing')
        case 'quotes':
          return t('Quotes')
        case 'cards':
          return t('Job cards')
        case 'identity':
          return t('Identity & templates')
        case 'data':
          return t('Data')
        case 'zatca':
          return t('ZATCA')
      }
    }

    const articleStatus = (code: CrArticleStatus): string => {
      switch (code) {
        case 'published':
          return t('Published')
        case 'draft':
          return t('Draft')
        case 'outdated':
          return t('Outdated')
      }
    }

    const staleReason = (code: NonNullable<CrHelpArticleRow['staleReason']>): string => {
      switch (code) {
        case 'portal_screenshots':
          return t('Screenshots are out of date since the Fatoora portal update')
        case 'screens_changed':
          return t('The screens changed in a release')
      }
    }

    const helpSetting = (key: CrHelpSettingKey): { label: string; caption: string } => {
      switch (key) {
        case 'suggest_before_ticket':
          return { label: t('Suggest an article before a ticket is opened'), caption: t("On the workshop's support screen") }
        case 'bilingual':
          return { label: t('In Arabic and English'), caption: '' }
        case 'enterprise_only':
          return { label: t('Enterprise-only articles'), caption: t('For features only that plan has') }
      }
    }

    /** What the More hub says under each destination. */
    const destinationCaption = (key: CrKey): string => {
      switch (key) {
        case 'home':
          return t('Everything that needs a decision today')
        case 'requests':
          return t('Sign-ups, upgrades, customizations and refunds')
        case 'review':
          return t('One subscription request')
        case 'tickets':
          return t('Tenant and car-owner tickets')
        case 'ticket':
          return t('One ticket')
        case 'comms':
          return t('Announcements, the status page and the team')
        case 'help':
          return t('Articles the workshops read for themselves')
        case 'whatsapp':
          return t('Message templates and their Meta approval')
        case 'health':
          return t('Systems, uptime and incidents')
        case 'incident':
          return t('One incident')
        case 'releases':
          return t('Releases, feature flags and deployments')
        case 'security':
          return t('Suspicious sign-ins, exports and policies')
        case 'analytics':
          return t('The onboarding funnel and feature use')
        case 'tenants':
          return t('Every workshop on the platform')
        case 'tenant':
          return t('One tenant')
        case 'billing':
          return t('Recurring revenue, invoices and refunds')
        case 'partners':
          return t('Partners, resellers and their commissions')
        case 'staff':
          return t('On-call, permissions and the audit trail')
        case 'more':
          return t('Every section of the Control Room')
        case 'states':
          return t('Empty, error and permission states')
      }
    }

    return {
      teamRole,
      presence,
      openWork,
      scope,
      teamPolicy,
      securityLevel,
      securityActionLabel,
      securityResolution,
      accountHolder,
      securityPolicy,
      helpSection,
      articleStatus,
      staleReason,
      helpSetting,
      destinationCaption,
    }
  }, [t])
}
/* ── end Control Room · staff group ── */
/* ── Control Room · requests group ─────────────────────────────────────────
 * Words for «الطلبات» and «مراجعة طلب اشتراك»: tabs, actions, what the checks
 * found. One literal per case, as above. The imports sit here, not at the
 * top, so this block stays self-contained for the merge. */
import type {
  CrRequestAction,
  CrRequestFinding,
  CrRequestTrack,
  CrReviewCheckKey,
  CrReviewCheckState,
} from '@/data/repository/rows-control-room'
import type { StatusTone } from '@/components/ui/StatusChip'

export function useCrRequestText() {
  const { t } = usePreferences()

  const track = useCallback(
    (code: CrRequestTrack): string => {
      switch (code) {
        case 'signup':
          return t('New subscription')
        case 'plan':
          return t('Plan change')
        case 'customization':
          return t('Customization')
        case 'data':
          return t('Data & branches')
        case 'partners':
          return t('Partners')
      }
    },
    [t],
  )

  const action = useCallback(
    (code: CrRequestAction): string => {
      switch (code) {
        case 'approve':
          return t('Approve')
        case 'approve_discount':
          return t('Approve discount')
        case 'activate_trial':
          return t('Activate the trial')
        case 'request_document':
          return t('Request a document')
        case 'reject':
          return t('Reject with the reason')
        case 'refer_success':
          return t('Refer to customer success')
        case 'review_conversion':
          return t('Review the conversion')
        case 'verify_domain':
          return t('Verify the domain')
        case 'schedule':
          return t('Put on the schedule')
        case 'approve_skipping':
          return t('Approve, skipping those rows')
        case 'book_session':
          return t('Book a session')
        case 'run':
          return t('Run it')
      }
    },
    [t],
  )

  const finding = useCallback(
    (code: CrRequestFinding): string => {
      switch (code) {
        case 'cr_vat_format_ok':
          return t('CR and VAT numbers pass the format checks')
        case 'cr_format_ok':
          return t('CR number passes the format check')
        case 'vat_format_invalid':
          return t('VAT number fails the format check')
        case 'no_payment_method':
          return t('No payment method entered')
        case 'cr_document_name_mismatch':
          return t('The name on the CR document differs from the request')
        case 'needs_authorization':
          return t('Needs a letter of authorization')
        case 'no_cr':
          return t('No commercial registration')
        case 'home_based':
          return t('Home-based, with no workshop premises')
        case 'licence_on_file':
          return t('Licence number on file · official check not connected')
        case 'vat_certificate_mismatch':
          return t('VAT certificate does not match the trade name')
      }
    },
    [t],
  )

  const checkKey = useCallback(
    (code: CrReviewCheckKey): string => {
      switch (code) {
        case 'cr':
          return t('Commercial registration')
        case 'vat':
          return t('VAT number')
        case 'signatory':
          return t('Authorized signatory')
        case 'address':
          return t('National address')
        case 'activity':
          return t('Activity')
        case 'payment':
          return t('Payment method')
        case 'risk':
          return t('Risk check')
        case 'note':
          return t('Note')
      }
    },
    [t],
  )

  /** The chip a check line carries: blue for what stands, orange for what
   *  needs a person. */
  const checkState = useCallback(
    (code: CrReviewCheckState): { label: string; tone: StatusTone } => {
      switch (code) {
        case 'format_valid':
          return { label: t('Format valid'), tone: 'progress' }
        case 'format_invalid':
          return { label: t('Format invalid'), tone: 'attention' }
        case 'code_confirmed':
          return { label: t('Code confirmed'), tone: 'done' }
        case 'code_pending':
          return { label: t('Code not confirmed'), tone: 'attention' }
        case 'as_declared':
          return { label: t('As declared'), tone: 'neutral' }
        case 'supported':
          return { label: t('Allowed'), tone: 'done' }
        case 'unsupported':
          return { label: t('Outside what SALIS serves'), tone: 'attention' }
        case 'card_on_file':
          return { label: t('Card on file'), tone: 'done' }
        case 'missing':
          return { label: t('Not provided'), tone: 'attention' }
        case 'low':
          return { label: t('Low risk'), tone: 'progress' }
        case 'high':
          return { label: t('High risk'), tone: 'attention' }
        case 'needs_session':
          return { label: t('Needs a session'), tone: 'attention' }
        case 'session_booked':
          return { label: t('Session booked'), tone: 'done' }
      }
    },
    [t],
  )

  return useMemo(() => ({ track, action, finding, checkKey, checkState }), [track, action, finding, checkKey, checkState])
}
/* ── end Control Room · requests group ── */
