import { CustomerOwnPortal } from '@/components/shell/CustomerOwnPortal'
import { useState } from 'react'
import { KpiCard } from '@/components/ui/KpiCard'
import { Badge } from '@/components/ui/Badge'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { MobileCardHeader, MobileCardRow, MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { useCollection, type RowOf } from '@/data/useCollection'
import { derived } from '@/screens/registry/writes'
import { todayIso } from '@/screens/portals/portal-data'

/** The customer's bookings, read through the repository seam.
 *
 *  Scope is the server's: this reads `appointments` the way `CustomerPortal`
 *  does and never filters by identity in the browser.
 *
 *  ### Vocabulary and gaps
 *
 *  The collection's booking statuses are `confirmed`, `awaiting` and `no-show` —
 *  the vocabulary `registry/Appointments` already renders. The design's
 *  Confirmed / Pending / Completed / Cancelled set does not exist behind the
 *  API, so the tiles count what the rows actually say rather than four states
 *  the server never returns.
 *
 *  Two of the design's columns have no column behind them: an appointment
 *  carries no business reference code in the projection, and no service-advisor
 *  field (`tech` is the assigned technician, a different person). Both render
 *  the em dash `derived()` uses for "this record does not know" instead of a
 *  fabricated value, and the technician is shown under its own honest label.
 *
 *  The tiles count the rows the server returned for this customer. A count over
 *  the whole tenant would need an aggregate endpoint that does not exist, which
 *  the note beneath them names rather than approximating from one page.
 */
type Appointment = RowOf<'appointments'> & {
  _id?: string
  /** ISO date the API stores; the design fixtures carry only the time label. */
  scheduledDate?: string | null
  /** Not projected by any build today — see the note above. */
  ref?: string | null
  advisor?: string | null
}

const STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  confirmed: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  awaiting: { bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
  'no-show': { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
}

const FALLBACK_STYLE = { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' }

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const style = STATUS_STYLES[value] ?? FALLBACK_STYLE
  const label = value === 'no-show' ? 'No-show' : value.replace(/_/g, ' ')
  return (
    <Badge background={style.bg} color={style.fg}>
      {t(label)}
    </Badge>
  )
}

export function ClientPortalAppointments() {
  return (
    <CustomerOwnPortal>
      <ClientPortalAppointmentsRecords />
    </CustomerOwnPortal>
  )
}

function ClientPortalAppointmentsRecords() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [status, setStatus] = useState('all')
  const { data: appointments = [], isLoading, isError, error, refetch } = useCollection('appointments')
  const rows = appointments as readonly Appointment[]

  const today = todayIso()
  /* A fixture row carries no date, so it cannot be shown to be in the past —
   * it is counted as upcoming, exactly as CustomerPortal treats it. */
  const upcoming = rows.filter((a) => !a.scheduledDate || a.scheduledDate >= today).length
  const countOf = (status: string) => rows.filter((a) => a.status === status).length

  const kpis = [
    { label: t('Upcoming'), labelEn: 'Upcoming', value: String(upcoming), icon: 'CalendarCheck', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Confirmed'), labelEn: 'Confirmed', value: String(countOf('confirmed')), icon: 'CheckCircle', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    { label: t('Awaiting'), labelEn: 'Awaiting', value: String(countOf('awaiting')), icon: 'Clock', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: t('No-show'), labelEn: 'No-show', value: String(countOf('no-show')), icon: 'XCircle', bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
  ]

  const when = (a: Appointment) => (a.scheduledDate ? `${a.scheduledDate} ${t(a.time)}` : a.time)

  const columns: Column<Appointment>[] = [
    { header: t('Ref'), cell: (a) => derived(a.ref), code: true },
    { header: t('Vehicle'), cell: (a) => derived(a.veh) },
    { header: t('Service'), cell: (a) => t(a.svc) },
    { header: t('Date & Time'), cell: (a) => when(a) },
    { header: t('Advisor'), cell: (a) => derived(a.advisor) },
    { header: t('Technician'), cell: (a) => derived(a.tech) },
    { header: t('Status'), cell: (a) => <StatusPill value={a.status} /> },
  ]

  /* On a phone the status filter is the design's pill rail above the cards;
   * the wide table shows every row with its status column instead. */
  const pills = [
    { id: 'all', label: 'All', count: rows.length },
    { id: 'confirmed', label: 'Confirmed', count: countOf('confirmed') },
    { id: 'awaiting', label: 'Awaiting', count: countOf('awaiting') },
    { id: 'no-show', label: 'No-show', count: countOf('no-show') },
  ]
  const shown = isMobile && status !== 'all' ? rows.filter((a) => a.status === status) : rows

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon="Calendar" title={t('Appointments')} subtitle={t('Upcoming and past appointments')} />
      ) : (
        <PageHeader icon="Calendar" title={t('Appointments')} titleEn="Appointments" subtitle={t('Upcoming and past appointments')} />
      )}

      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4'}>
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>
      <p className="flex items-start gap-1.5 text-xs text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Server aggregate:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">GET /appointments/summary</span>
      </p>

      {isMobile && !isError && rows.length > 0 ? (
        <div className="-mx-4">
          <MobileFilterPills pills={pills} active={status} onPick={setStatus} label="Filter by status" />
        </div>
      ) : null}

      {isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          caption="Client appointments"
          columns={columns}
          rows={shown}
          rowKey={(a, index) => a._id ?? `${a.plate}-${index}`}
          loading={isLoading}
          empty={
            <EmptyState
              icon="CalendarX"
              title={t('Nothing booked yet')}
              description={t('Your next visit appears here once you book it.')}
            />
          }
          mobileCard={(a) => (
            <>
              <MobileCardHeader title={t(a.svc)} trailing={<StatusPill value={a.status} />} />
              <MobileCardRow label={t('Vehicle')}>{derived(a.veh)}</MobileCardRow>
              <MobileCardRow label={t('Date')}>{when(a)}</MobileCardRow>
              <MobileCardRow label={t('Technician')}>{derived(a.tech)}</MobileCardRow>
              <MobileCardRow label={t('Advisor')}>{derived(a.advisor)}</MobileCardRow>
            </>
          )}
        />
      )}
    </div>
  )
}
