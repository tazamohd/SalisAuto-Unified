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
