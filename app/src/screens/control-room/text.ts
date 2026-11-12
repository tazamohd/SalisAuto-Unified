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
// Control Room · health group
import { formatDate } from '@/lib/format'
import type {
  CrAlertRule,
  CrAnnouncementRow,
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

    const announceChannel = (code: CrAnnouncementRow['channels'][number]): string => {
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
