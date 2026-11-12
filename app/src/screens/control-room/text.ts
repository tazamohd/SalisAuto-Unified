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
