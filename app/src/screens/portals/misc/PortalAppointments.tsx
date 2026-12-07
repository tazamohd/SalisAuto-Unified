import { useState } from 'react'
import { Link } from 'react-router'
import { KpiCard } from '@/components/ui/KpiCard'
import { Badge } from '@/components/ui/Badge'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Icon } from '@/components/ui/Icon'
import { MobileCardHeader, MobileCardRow, MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { Pagination } from '@/components/ui/Pagination'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { derived, UNKNOWN } from '@/screens/registry/writes'

/** The portal's booking list, read through the repository seam.
 *
 *  A staff-side view — it names the customer and the assigned technician — so it
 *  reads the collection unfiltered and lets the API decide what the signed-in
 *  principal may see: `GET /appointments` is gated on the `appointments` module,
 *  narrowed by row-level security per organization and branch, and narrowed
 *  again to the caller's own rows for an own-scoped role. Nothing is trimmed in
 *  the browser.
 *
 *  Statuses are the collection's — `confirmed`, `awaiting`, `no-show`,
 *  `cancelled`, `completed` — so the tiles count those rather than the
 *  design's five-state set, which no build returns. An appointment carries no
 *  business reference code in the projection, so that column renders the em
 *  dash `derived()` uses for "this record does not know". "This Week" and
 *  "Avg Duration" are cross-record aggregates no endpoint computes; averaging
 *  the page the browser happens to hold would be reporting one page as the
 *  week, so they show the em dash and the note names what would supply them.
 *
 *  **The filter is real.** The empty state used to promise "another status
 *  filter, or add a booking" while the screen had neither: no filter, and no
 *  way to reach a booking form. Both exist now — the status filter is the
 *  server's own `filter[status]`, so it searches every appointment rather
 *  than the page the browser holds, and the booking link goes to the booking
 *  screen the signed-in role may actually open.
 *
 *  **The list is paged.** It was one page of the API's default size with the
 *  server's total in the tile beside it, so a register of 300 bookings showed
 *  25 of them and nothing to reach the rest. The pager is the same one every
 *  other register in the product uses.
 */
type Appointment = RowOf<'appointments'> & {
  _id?: string
  /** ISO date the API stores; the design fixtures carry only the time label. */
  scheduledDate?: string | null
  /** Not projected by any build today — see the note above. */
  ref?: string | null
}

const STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  confirmed: { bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  awaiting: { bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
  'no-show': { bg: 'var(--tint-orange)', fg: 'var(--salis-orange-ink)' },
}

const FALLBACK_STYLE = { bg: 'var(--tint-neutral)', fg: 'var(--text-muted)' }

/** Every status the appointment contract carries. The filter offers them all,
 *  so "another status filter" names a control that exists. */
const STATUS_FILTERS = ['confirmed', 'awaiting', 'no-show', 'cancelled', 'completed'] as const

type StatusFilter = 'all' | (typeof STATUS_FILTERS)[number]

/** The API's default page size — the same one the contract's envelope uses. */
const PAGE_SIZE = 25

function statusLabel(status: string): string {
  return status === 'no-show' ? 'No-show' : status[0].toUpperCase() + status.slice(1)
}

function StatusPill({ value }: { value: string }) {
  const { t } = usePreferences()
  const style = STATUS_STYLES[value] ?? FALLBACK_STYLE
  return (
    <Badge background={style.bg} color={style.fg}>
      {t(statusLabel(value))}
    </Badge>
  )
}

export function PortalAppointments() {
  const { t } = usePreferences()
  const { canScreen } = useSession()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<StatusFilter>('all')

  const { data, isLoading, isError, error, refetch } = usePagedCollection('appointments', {
    page,
    pageSize: PAGE_SIZE,
    ...(status === 'all' ? {} : { filter: { status } }),
  })
  /* The server's own count of the bookings still awaiting an answer, read for
   * one row: a figure the page the browser holds cannot give. */
  const awaiting = usePagedCollection('appointments', { filter: { status: 'awaiting' }, pageSize: 1 })

  const rows = (data?.rows ?? []) as readonly Appointment[]
  const total = data?.page.total
  const pageSize = data?.page.pageSize ?? PAGE_SIZE

  /* Where a booking is made, for the signed-in role. A staff role opens the
   * workshop's own booking form; a customer (a `self`-scoped principal, who
   * may not open a staff screen) opens the customer portal's booking form.
   * A role that may open neither is offered no booking link at all. */
  const bookingHref = canScreen('BookAppointment')
    ? '/book-appointment'
    : canScreen('CustomerPortal.Booking')
      ? '/customer-portal/booking'
      : null

  const kpis = [
    { label: t('Total'), value: total === undefined ? UNKNOWN : String(total), icon: 'Calendar', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
    {
      label: t('Awaiting'),
      value: awaiting.data?.page.total === undefined ? UNKNOWN : String(awaiting.data.page.total),
      icon: 'Clock',
      bg: 'var(--tint-orange)',
      fg: 'var(--salis-orange-ink)',
    },
    { label: t('This Week'), value: UNKNOWN, icon: 'CalendarDays', bg: 'var(--tint-bright)', fg: 'var(--salis-bright-ink)' },
    { label: t('Avg Duration'), value: UNKNOWN, icon: 'Timer', bg: 'var(--tint-blue)', fg: 'var(--salis-blue)' },
  ]

  const when = (a: Appointment) => (a.scheduledDate ? `${a.scheduledDate} ${t(a.time)}` : a.time)

  const columns: Column<Appointment>[] = [
    { header: t('Ref'), cell: (a) => derived(a.ref), code: true },
    { header: t('Customer'), cell: (a) => derived(a.cust) },
    { header: t('Vehicle'), cell: (a) => derived(a.veh) },
    { header: t('Plate'), cell: (a) => a.plate, code: true },
    { header: t('Service'), cell: (a) => t(a.svc) },
    { header: t('Date & Time'), cell: (a) => when(a) },
    { header: t('Bay'), cell: (a) => derived(a.bay) },
    { header: t('Technician'), cell: (a) => derived(a.tech) },
    { header: t('Status'), cell: (a) => <StatusPill value={a.status} /> },
  ]

  /* The status filter is the server's at every width — chips on the wide
   * screen, the pill rail on a phone — so a filtered page is a page of that
   * status, not the matching rows of whatever page was loaded. A pill shows
   * a count only where the server gave one: counting the page in hand would
   * stop at row 25. */
  const pickStatus = (next: StatusFilter) => {
    setStatus(next)
    setPage(1)
  }
  const pills = [
    { id: 'all', label: 'All' },
    ...STATUS_FILTERS.map((key) => ({
      id: key,
      label: statusLabel(key),
      ...(key === 'awaiting' && awaiting.data?.page.total !== undefined ? { count: awaiting.data.page.total } : {}),
    })),
  ]
  const shown = rows

  return (
    <div className={`flex animate-fade-up flex-col motion-reduce:animate-none ${isMobile ? 'gap-4' : 'gap-6'}`}>
      {isMobile ? (
        <MobilePageHeader icon="Calendar" title={t('Appointments')} subtitle={t('View and manage service bookings')} />
      ) : (
        <PageHeader icon="Calendar" title={t('Appointments')} subtitle={t('View and manage service bookings')} />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>
      <p className="flex items-start gap-1.5 text-[11px] text-muted">
        <Icon name="Info" size={12} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        {t('Server aggregate:')}{' '}
        <span dir="ltr" translate="no" className="font-mono text-body">GET /appointments/summary</span>
      </p>

      {isMobile ? (
        <div className="-mx-4">
          <MobileFilterPills pills={pills} active={status} onPick={(id) => pickStatus(id as StatusFilter)} label="Filter by status" />
        </div>
      ) : (
        <ChipGroup label={t('Filter by status')}>
          <Chip label={t('All')} selected={status === 'all'} onToggle={() => pickStatus('all')} />
          {STATUS_FILTERS.map((key) => (
            <Chip key={key} label={t(statusLabel(key))} selected={status === key} onToggle={() => pickStatus(key)} />
          ))}
        </ChipGroup>
      )}

      {isError ? (
        <ErrorState description={error?.message} onRetry={() => void refetch()} />
      ) : (
        <DataTable
          caption="Portal appointments"
          columns={columns}
          rows={shown}
          rowKey={(a, index) => a._id ?? `${a.plate}-${index}`}
          loading={isLoading}
          empty={
            <EmptyState
              icon="CalendarX"
              title={t('No appointments in this view')}
              description={
                bookingHref ? t('Try another status filter, or add a booking.') : t('Try another status filter.')
              }
              action={
                bookingHref ? (
                  <Link
                    to={bookingHref}
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-body no-underline hover:border-salis-blue hover:no-underline"
                  >
                    <Icon name="CalendarPlus" size={15} />
                    {t('Book Appointment')}
                  </Link>
                ) : undefined
              }
            />
          }
          mobileCard={(a) => (
            <>
              <MobileCardHeader title={derived(a.cust)} trailing={<StatusPill value={a.status} />} />
              <MobileCardRow label={t('Service')}>{t(a.svc)}</MobileCardRow>
              <MobileCardRow label={t('Vehicle')}>{derived(a.veh)}</MobileCardRow>
              <MobileCardRow label={t('Date')}>{when(a)}</MobileCardRow>
              <MobileCardRow label={t('Technician')}>{derived(a.tech)}</MobileCardRow>
            </>
          )}
        />
      )}

      {total !== undefined && total > 0 && !isError ? (
        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      ) : null}
    </div>
  )
}
