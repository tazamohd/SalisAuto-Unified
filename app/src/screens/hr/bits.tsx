import type { ReactNode } from 'react'
import { EndpointRef } from '@/components/ui/EndpointRef'
import { Card } from '@/components/ui/Card'
import { KpiCard } from '@/components/ui/KpiCard'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Icon } from '@/components/ui/Icon'
import { Money } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'

/** Shared pieces of the HR / payroll workspace.
 *
 *  Provenance: `HRPayroll` carries a `.dc.html` pixel design and drives the
 *  overview; the six feature-map screens (Staff-Directory, HR-Management,
 *  Payroll-Management, Timesheet-Management, Timeclock-Payroll, Leave-Requests)
 *  carry a spec and a reference screenshot but no `.dc.html`, so their visual
 *  language is the design system — the stat rail, list rows and status pills the
 *  workshop, finance and insurance screens already use. Nothing here is invented
 *  chrome; where the spec is thin the design system is the source, and this note
 *  is the record of that (§ the design-system-screen provenance rule).
 */

/** Status → the design's four tones (MASTER §2): blue for active, approved and
 *  posted, orange for what needs attention (rejected, terminated), and the
 *  neutral chip for in-flight and idle states. The chip text, not its colour
 *  alone, carries the meaning. */
const STATUS_TONE: Record<string, StatusTone> = {
  // employee
  active: 'progress',
  on_leave: 'neutral',
  terminated: 'attention',
  // payroll run
  draft: 'neutral',
  posted: 'done',
  // timesheet / leave
  submitted: 'neutral',
  approved: 'done',
  rejected: 'attention',
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  // performance review (draft / submitted above)
  acknowledged: 'done',
  // shift
  published: 'progress',
  unpublished: 'neutral',
  /* ── end pack U ── */
}

/** The derived reading of a snake_case status, written out so its English
 *  exists as a literal in src — `t('on leave')` otherwise reaches the catalog
 *  through `value.replace(…)` only, and the Arabic entry would be an orphan
 *  against the i18n guards (audit M1: "on leave" showed in English). */
const STATUS_WORDING: Record<string, string> = { on_leave: 'on leave' }

export function StatusPill({ value, label }: { value: string | null | undefined; label?: string }) {
  const { t } = usePreferences()
  /* A just-created row can reach a list before the refetch lands: `useCreate`
   * shows the create input optimistically, and neither `employeeCreate` nor
   * `payrollRunCreate` names a status — the server assigns it. Calling
   * `.replace` on that missing value crashed the whole app right after adding
   * an employee or a payroll run (live audit 22–23 Nov, H1 / ERR-9897C4), so a
   * missing status renders as a neutral dash until the real row arrives. */
  if (typeof value !== 'string' || value.length === 0) {
    return <StatusChip tone="neutral">{label ?? '—'}</StatusChip>
  }
  return <StatusChip tone={STATUS_TONE[value] ?? 'neutral'}>{label ?? t(STATUS_WORDING[value] ?? value.replace(/_/g, ' '))}</StatusChip>
}

/** One figure in the stat rail. A server-computed aggregate or a simple row
 *  count — the caller passes the value already resolved, so this never sums a
 *  money figure. */
export function StatCard({
  icon,
  value,
  label,
}: {
  icon: string
  value: ReactNode
  label: string
}) {
  const { t } = usePreferences()
  return <KpiCard icon={icon} value={value} label={t(label)} labelEn={label} />
}

/** A pay figure, redacted-aware.
 *
 *  Salary and every payroll pay figure arrive `null` for a role the `Employee
 *  salary` field rule hides pay from — the server nulls it on the wire
 *  (`GLOBAL_REDACTIONS`). A hidden value is rendered as the design's em-dash with
 *  a lock affordance, **never** a zero, and **never** reconstructed from another
 *  field. When it carries a value, it is the server's formatted figure shown
 *  through `Money`. */
export function Pay({
  halalas,
  className,
  bare,
}: {
  halalas: number | null | undefined
  className?: string
  bare?: boolean
}) {
  const { t } = usePreferences()
  if (halalas == null) {
    return (
      <span
        className={'inline-flex items-center gap-1 text-muted ' + (className ?? '')}
        title={t('Hidden for your role')}
        aria-label={t('Salary hidden for your role')}
        dir="ltr"
      >
        <Icon name="Lock" size={11} aria-hidden />—
      </span>
    )
  }
  return <Money sar={halalas / 100} bare={bare} className={className} />
}

/** The honest fixture / no-source state.
 *
 *  On the fixture build every HR accessor is empty — the rows are a server
 *  computation over a live tenant, and a mock that invented an employee or a
 *  payroll line would be the fake-completion this seam refuses. Rather than a
 *  blank list, the section names the collection the API must serve and stops. */
export function ConnectApi({
  icon,
  title,
  description,
  collection,
}: {
  icon: string
  title: string
  description: string
  collection: string
}) {
  const { t } = usePreferences()
  return (
    <Card className="p-4">
      <EmptyState icon={icon} title={t(title)} description={t(description)} />
      <p className="mt-1 flex items-start justify-center gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Connect the API — no data source yet:')}{' '}
        <EndpointRef value={collection} />
      </p>
    </Card>
  )
}

/** The provenance banner shown once at the top of a feature-map workspace. */
export function ProvenanceNote() {
  const { t } = usePreferences()
  return (
    <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
      <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0" />
      {t(
        'This screen has a feature-map spec but no pixel design, so its layout follows the design system rather than a prototype.',
      )}
    </p>
  )
}

export { Avatar } from '@/components/ui/Avatar'
