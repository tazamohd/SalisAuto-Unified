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
/* ── Control Room · tickets group: words for CRTickets · CRTicket · CRComms ·
 * CRWhatsApp codes, in the same one-literal-per-case shape as above. ── */
import type {
  CrAnnouncementStatus,
  CrAudienceKey,
  CrCommsChannel,
  CrReplyTemplateKey,
  CrTeamChannelKey,
  CrTicketActionKind,
  CrTicketRuleKey,
  CrTicketStatus,
  CrWaAccount,
  CrWaButton,
  CrWaCategory,
  CrWaStatus,
} from '@/data/repository/rows-control-room'

export function useCrTicketsText() {
  const { t } = usePreferences()

  return useMemo(() => {
    const ticketStatus = (code: CrTicketStatus): string => {
      switch (code) {
        case 'new':
          return t('New')
        case 'open':
          return t('Open')
        case 'pending':
          return t('Waiting on the requester')
        case 'resolved':
          return t('Resolved')
      }
    }

    /** The button a ticket line carries for its next step. */
    const actionLabel = (kind: CrTicketActionKind, what?: 'refund' | 'deploy'): string => {
      switch (kind) {
        case 'link_incident':
          return t('Link to incident')
        case 'take':
          return t('Take')
        case 'route':
          return t('Hand over')
        case 'canned_reply':
          return t('Ready reply')
        case 'refer_tenant':
          return t('Refer to the workshop')
        case 'approve':
          return what === 'deploy' ? t('Approve deployment') : t('Approve')
      }
    }

    /** P1 1 h · P2 4 h · P3 one working day, from `SLA_HOURS`. */
    const slaSpan = (hours: number): string => {
      if (hours === 1) return t('1 hour')
      if (hours === 24) return t('One working day')
      return fill(t('{count} hours'), { count: hours })
    }

    const rule = (key: CrTicketRuleKey): { title: string; caption: string } => {
      switch (key) {
        case 'by_skill':
          return { title: t('By skill'), caption: t('Billing · engineering · support · customer success') }
        case 'enterprise_first':
          return { title: t('Enterprise first'), caption: t('Their priority goes up one step') }
        case 'incident_autoreply':
          return { title: t('Automatic status reply during incidents'), caption: '' }
        case 'auto_close':
          return { title: t('Close after 3 days with no reply'), caption: t('With a message before it') }
      }
    }

    const audience = (key: CrAudienceKey): string => {
      switch (key) {
        case 'all':
          return t('All tenants')
        case 'incident_affected':
          return t('Affected by the incident')
        case 'enterprise':
          return t('Enterprise tenants')
        case 'region_eastern':
          return t('Eastern Province')
        case 'zatca_unlinked':
          return t('Tenants not yet linked to e-invoicing phase two')
      }
    }

    const commsChannel = (key: CrCommsChannel): string => {
      switch (key) {
        case 'in_app':
          return t('In the app')
        case 'whatsapp':
          return t('WhatsApp to owners')
        case 'email':
          return t('Email')
        case 'sms':
          return t('Text message for emergencies only')
      }
    }

    /** The same channels in a line's short form: «داخل التطبيق + واتساب». */
    const commsChannelShort = (key: CrCommsChannel): string => {
      switch (key) {
        case 'in_app':
          return t('In the app')
        case 'whatsapp':
          return t('WhatsApp')
        case 'email':
          return t('Email')
        case 'sms':
          return t('Text message')
      }
    }

    const announcementStatus = (code: CrAnnouncementStatus): string => {
      switch (code) {
        case 'draft':
          return t('Draft')
        case 'scheduled':
          return t('Scheduled')
        case 'queued':
          return t('Queued')
        case 'active':
          return t('Active')
      }
    }

    const teamChannel = (key: CrTeamChannelKey): string => {
      switch (key) {
        case 'on_call':
          return t('#on-call')
        case 'billing':
          return t('#billing')
        case 'success':
          return t('#customer-success')
      }
    }

    const replyTemplate = (key: CrReplyTemplateKey): { title: string; caption: string } => {
      switch (key) {
        case 'received':
          return { title: t('We received your request'), caption: t('An automatic first reply with the ticket number and the SLA') }
        case 'incident_update':
          return { title: t('Incident update'), caption: t('What happened · what we are doing · when the next update is') }
        case 'welcome':
          return { title: t('Welcome a new tenant'), caption: t('Set-up link · support number · a three-minute video') }
        case 'missing_document':
          return { title: t('Missing document'), caption: t('What is missing and why · the upload link') }
      }
    }

    const waCategory = (code: CrWaCategory): string => {
      switch (code) {
        case 'utility':
          return t('Utility')
        case 'marketing':
          return t('Marketing')
        case 'authentication':
          return t('Authentication (code)')
      }
    }

    const waStatus = (code: CrWaStatus): string => {
      switch (code) {
        case 'approved':
          return t('Approved')
        case 'pending':
          return t('Waiting on Meta')
        case 'rejected':
          return t('Rejected')
      }
    }

    const waButton = (code: CrWaButton): string => {
      switch (code) {
        case 'pay_now':
          return t('Pay now')
        case 'location':
          return t('Location')
        case 'review_sign':
          return t('Review and sign')
        case 'download_pdf':
          return t('Download PDF')
        case 'unsubscribe':
          return t('Unsubscribe')
        case 'confirm':
          return t('Confirm')
        case 'copy_code':
          return t('Copy code')
      }
    }

    const waQuality = (code: CrWaAccount['quality']): string => {
      switch (code) {
        case 'high':
          return t('High')
        case 'medium':
          return t('Medium')
        case 'low':
          return t('Low')
      }
    }

    /** «متبقي 22 د» / «متأخرة 0:15» — what CRHome prints for an SLA. */
    const slaClock = (dueAt: string, now = Date.now()): string => {
      const left = remaining(new Date(dueAt).getTime() - now)
      if (left.late) return fill(t('{time} overdue'), { time: left.label })
      return left.minutes < 60 ? fill(t('{minutes} min left'), { minutes: left.minutes }) : fill(t('{time} left'), { time: left.label })
    }

    return {
      ticketStatus,
      actionLabel,
      slaSpan,
      rule,
      audience,
      commsChannel,
      commsChannelShort,
      announcementStatus,
      teamChannel,
      replyTemplate,
      waCategory,
      waStatus,
      waButton,
      waQuality,
      slaClock,
    }
  }, [t])
}
/* ── end tickets group ── */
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

// Control Room · health group
import { formatDate } from '@/lib/format'
import type {
  CrAlertRule,
  CrReleaseAnnouncementRow,
  CrBilingualText,
  CrFeatureKey,
  CrFlagState,
  CrFunnelStep,
  CrHealthAction,
  CrHealthMetric,
  CrHealthState,
  CrHealthTab,
  CrIncidentStage,
  CrIncidentStatus,
  CrReleaseRuleKey,
  CrReleaseStatus,
  CrReleaseWhen,
  CrRollout,
  CrUpdateChannels,
} from '@/data/repository/rows-control-room'

/* ═══════════════════════════════════════ Control Room · health group ═══
 * Words for the codes CRHealth, CRIncident, CRAnalytics and CRReleases
 * introduce, in the same shape: one literal per case. */

const DAY_MS = 24 * 60 * 60_000

/** Whole local days from `now` to `iso`: 0 today, 1 tomorrow, -1 yesterday. */
function dayOffset(iso: string, now: Date = new Date()): number {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  return Math.round((day(new Date(iso)) - day(now)) / DAY_MS)
}

/** `2:48` — hours and minutes since `iso`. */
export function elapsed(iso: string, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

export function useCrHealthText() {
  const { t, rtl, language } = usePreferences()

  return useMemo(() => {
    const num = (n: number) => n.toLocaleString('en-US')
    const pct = (n: number) => `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`
    const clock = (iso: string) => formatTime(iso, language)
    const bi = (row: CrBilingualText) => (rtl ? row.textAr || row.text : row.text)

    const healthTab = (tab: CrHealthTab): string => {
      switch (tab) {
        case 'services':
          return t('Services')
        case 'integrations':
          return t('External links')
        case 'performance':
          return t('Performance')
        case 'alerts':
          return t('Alerts')
      }
    }

    const healthState = (state: CrHealthState): string => {
      switch (state) {
        case 'ok':
          return t('Operational')
        case 'delayed':
          return t('Delayed')
        case 'affected':
          return t('Affected')
        case 'slow':
          return t('Slow')
        case 'critical':
          return t('Critical')
        case 'warning':
          return t('Warning')
      }
    }

    const role = (code: CrStaffRow['role']): string => {
      switch (code) {
        case 'lead':
          return t('Platform lead')
        case 'support':
          return t('Support')
        case 'billing':
          return t('Billing')
        case 'success':
          return t('Customer success')
        case 'engineering':
          return t('Engineering')
        case 'review':
          return t('Request review')
        case 'admin':
          return t('General manager')
      }
    }

    /** A day and a time: «الليلة 11:00 م», «غداً 11:00 م», «الأحد 9:00 ص». */
    const when = (iso: string): string => {
      const offset = dayOffset(iso)
      const time = clock(iso)
      if (offset === 0) return new Date(iso).getHours() >= 18 ? fill(t('Tonight {time}'), { time }) : fill(t('Today {time}'), { time })
      if (offset === 1) return fill(t('Tomorrow {time}'), { time })
      if (offset > 1 && offset < 7) return `${formatDate(iso, language, { weekday: 'long' })} ${time}`
      return formatDate(iso, language, { day: 'numeric', month: 'short' })
    }

    /** «اليوم», «أمس», «قبل 3 أيام». */
    const ago = (iso: string): string => {
      const days = -dayOffset(iso)
      if (days <= 0) return t('Today')
      if (days === 1) return t('Yesterday')
      return fill(t('{days} days ago'), { days })
    }

    const metric = (m: CrHealthMetric, staff: readonly CrStaffRow[]): string => {
      switch (m.kind) {
        case 'response_ms':
          return fill(t('Response {ms} ms'), { ms: num(m.value) })
        case 'p95_ms':
          return m.value >= 1000
            ? fill(t('p95 {s} s'), { s: (m.value / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }) })
            : fill(t('p95 {ms} ms'), { ms: num(m.value) })
        case 'error_pct':
          return fill(t('Errors {pct}'), { pct: pct(m.value) })
        case 'crash_pct':
          return fill(t('Crashes {pct}'), { pct: pct(m.value) })
        case 'load_pct':
          return fill(t('Load {pct}'), { pct: pct(m.value) })
        case 'delivery_pct':
          return fill(t('Delivery {pct}'), { pct: pct(m.value) })
        case 'rejection_pct':
          return fill(t('Rejected {pct}'), { pct: pct(m.value) })
        case 'queued':
          return fill(t('{count} messages delayed by retries'), { count: num(m.value) })
        case 'items':
          return fill(t('{count} items'), { count: num(m.value) })
        case 'backup_at':
          return fill(t('Last backup {time}'), { time: clock(m.at) })
        case 'since':
          return fill(t('since {time}'), { time: clock(m.at) })
        case 'expires_at':
          return fill(t('Expires {date}'), { date: formatDate(m.at, language) })
        case 'timeouts':
          return t('Response timeouts')
        case 'owner': {
          const who = staff.find((s) => s.id === m.staffId)
          return who ? (rtl ? who.nameAr : who.name).split(/\s+/)[0] : ''
        }
        case 'ticket':
          return m.code
        case 'label':
          return rtl ? m.textAr || m.text : m.text
      }
    }

    const alertTitle = (rule: CrAlertRule, threshold: number, expiresAt: string | null): string => {
      switch (rule) {
        case 'invoice_rejections':
          return fill(t('Invoice rejections above {pct}'), { pct: pct(threshold) })
        case 'queue_depth':
          return fill(t('Message queue above {count}'), { count: num(threshold) })
        case 'certificate_expiry': {
          const days = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / DAY_MS)) : threshold
          return fill(t('Security certificate expires in {days} days'), { days })
        }
      }
    }

    const healthAction = (action: CrHealthAction): string => {
      switch (action) {
        case 'add_workers':
          return t('Add workers')
        case 'escalate':
          return t('Send to engineering')
        case 'renew_certificate':
          return t('Renew')
      }
    }

    const stage = (code: CrIncidentStage): string => {
      switch (code) {
        case 'detect':
          return t('Detect')
        case 'assess':
          return t('Assess')
        case 'contain':
          return t('Contain')
        case 'fix':
          return t('Fix')
        case 'review':
          return t('Review')
      }
    }

    const incidentStatus = (code: CrIncidentStatus): string => {
      switch (code) {
        case 'investigating':
          return t('Investigating')
        case 'identified':
          return t('Cause identified')
        case 'monitoring':
          return t('Monitoring')
        case 'resolved':
          return t('Resolved')
      }
    }

    const updateChannels = (code: CrUpdateChannels): string => {
      switch (code) {
        case 'all':
          return t('WhatsApp + in the app + status page')
        case 'in_app':
          return t('In the app only')
      }
    }

    const funnelStep = (code: CrFunnelStep): string => {
      switch (code) {
        case 'signed_up':
          return t('Signed up')
        case 'profile_completed':
          return t('Completed the business details')
        case 'logo_uploaded':
          return t('Uploaded the logo')
        case 'first_job_card':
          return t('Created a first job card')
        case 'first_invoice':
          return t('Issued a first invoice')
        case 'subscribed':
          return t('Subscribed after the trial')
      }
    }

    /** The side panel's short forms of the same steps. */
    const funnelShort = (code: CrFunnelStep): string => {
      switch (code) {
        case 'signed_up':
          return t('Signed up')
        case 'profile_completed':
          return t('Business details')
        case 'logo_uploaded':
          return t('Logo')
        case 'first_job_card':
          return t('First job card')
        case 'first_invoice':
          return t('First invoice')
        case 'subscribed':
          return t('Subscribed')
      }
    }

    const feature = (code: CrFeatureKey): string => {
      switch (code) {
        case 'job_cards':
          return t('Job cards')
        case 'quotes':
          return t('Quotes')
        case 'e_signature':
          return t('E-signature')
        case 'inventory':
          return t('Inventory')
        case 'assistant':
          return t('The assistant')
        case 'connected_workshop':
          return t('Connected workshop')
        case 'instalments':
          return t('Pay in instalments')
      }
    }

    const releaseStatus = (code: CrReleaseStatus): string => {
      switch (code) {
        case 'scheduled':
          return t('Scheduled')
        case 'approved':
          return t('Approved')
        case 'rolling_out':
          return t('Gradual')
        case 'published':
          return t('Published')
      }
    }

    const flagState = (code: CrFlagState): string => {
      switch (code) {
        case 'pilot':
          return t('Pilot')
        case 'on':
          return t('On')
        case 'off':
          return t('Paused')
      }
    }

    const rollout = (code: CrRollout): string => {
      switch (code) {
        case 'gradual':
          return t('10% first')
        case 'selected':
          return t('Chosen workshops')
        case 'everyone':
          return t('Everyone')
      }
    }

    const releaseWhen = (code: CrReleaseWhen): string => {
      switch (code) {
        case 'tonight':
          return t('Tonight 11 pm')
        case 'tomorrow':
          return t('Tomorrow 11 pm')
        case 'now':
          return t('Now')
      }
    }

    const rule = (code: CrReleaseRuleKey): { title: string; caption: string } => {
      switch (code) {
        case 'gradual_required':
          return { title: t('Gradual rollout is required'), caption: t('10% then 50% then 100%') }
        case 'no_peak_hours':
          return { title: t('No release in peak hours'), caption: t('4 pm – 9 pm') }
        case 'second_approval_major':
          return { title: t('A second approval for major releases'), caption: '' }
      }
    }

    const announceChannel = (code: CrReleaseAnnouncementRow['channels'][number]): string => {
      switch (code) {
        case 'in_app':
          return t('In the app')
        case 'email':
          return t('Email')
        case 'whatsapp':
          return t('WhatsApp')
      }
    }

    return {
      num,
      pct,
      clock,
      bi,
      when,
      ago,
      healthTab,
      healthState,
      role,
      metric,
      alertTitle,
      healthAction,
      stage,
      incidentStatus,
      updateChannels,
      funnelStep,
      funnelShort,
      feature,
      releaseStatus,
      flagState,
      rollout,
      releaseWhen,
      rule,
      announceChannel,
    }
  }, [t, rtl, language])
}
/* ═══════════════════════════════════ end Control Room · health group ═══ */
