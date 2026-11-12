// Design: project/workshop-flow/BookAppointment.dc.html
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading, SuccessState } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AppointmentForm, type BookedSummary } from './AppointmentForm'

/** Book an appointment — the booking form as a page of its own
 *  (BookAppointment.dc.html), linked from the schedule's "Book" and back to it.
 *
 *  It is the same `AppointmentForm` the schedule's edit modal is, in its
 *  `page` layout: the schema, the customer lookup, the garage's own services,
 *  bays and technicians, the repeat series and the server's bay rule are all
 *  that form's, so a booking made here and one edited there cannot disagree.
 *  The page adds the board's frame — numbered sections, the day strip and
 *  time grid, a summary beside them — and the confirmation it shows once the
 *  server has taken the booking.
 *
 *  Who and which car may arrive pre-filled from the link
 *  (`?customerId=…&customerName=…&plate=…`), as a booking started from the
 *  call centre or a customer's profile does; the form still looks the
 *  customer up rather than trusting the name.
 *
 *  Left out because nothing supplies them: picking several services at once
 *  with their durations and an estimated price (a booking carries one service
 *  label, and the services list has neither a duration nor a price), the
 *  reminder ticks (reminders are scheduled from the reminders screen against
 *  a saved booking), free-text notes (a booking has no notes field), the
 *  "closed" day (no working hours are configured anywhere), the suggested bay
 *  and technician, and the booking number on the confirmation (the
 *  appointment has no human-readable code). See WAVE-0's appointments gap
 *  list.
 *
 *  The page reads the two lists its sections are drawn from — the garage's
 *  services and its bays, under the same query keys the form reads them by,
 *  so the cache is shared and nothing is fetched twice — and owns their
 *  states: a loading line until both answer, an error with a retry if either
 *  fails (the form would otherwise offer a service list that is silently
 *  empty), and, when the garage has set up neither, a notice above the form
 *  that both can be typed. The confirmation is the `SuccessState` the server's
 *  answer earns, never shown before it.
 *
 *  Phone: `MobileSubHeader` back to the schedule, one scroller, and the
 *  summary line with the confirm in the action bar. `/book-appointment` is in
 *  `OWNS_MOBILE_CHROME`. */
export function BookAppointment() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const [params] = useSearchParams()
  const [booked, setBooked] = useState<BookedSummary | null>(null)
  /* A fresh form after "Book another": the key remounts it empty. */
  const [round, setRound] = useState(0)
  const canCreate = can('appointments', 'c')
  const services = useCollection('services', undefined, { enabled: canCreate })
  const bays = useCollection('serviceBays', { pageSize: MAX_PAGE_SIZE }, { enabled: canCreate })
  const listsLoading = services.isLoading || bays.isLoading
  const listsFailed = services.isError || bays.isError
  const nothingSetUp = (services.data ?? []).length === 0 && (bays.data ?? []).length === 0

  const prefill = {
    customerId: params.get('customerId') ?? undefined,
    customerName: params.get('customerName') ?? undefined,
    plate: params.get('plate') ?? undefined,
  }

  const content = !canCreate ? (
    <Card className="flex items-center gap-2 p-5 text-sm text-muted">
      <Icon name="Lock" size={16} className="flex-shrink-0" />
      {t('Your role can view appointments but cannot book them.')}
    </Card>
  ) : listsLoading ? (
    <Card className="p-6">
      <Loading label={t('Loading the garage’s services and bays…')} />
    </Card>
  ) : listsFailed ? (
    <Card>
      <ErrorState
        title={t('Could not load the garage’s services and bays')}
        description={(services.error ?? bays.error)?.message}
        onRetry={() => {
          void services.refetch()
          void bays.refetch()
        }}
      />
    </Card>
  ) : booked ? (
    <SuccessState className="flex flex-col items-start gap-3 rounded-lg border border-blue-tint-border bg-blue-tint p-6 text-blue-ink">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-salis-blue text-white">
        <Icon name="Check" size={24} />
      </span>
      <h2 className="m-0 font-display text-xl font-bold">{t('Booking made')}</h2>
      <p className="m-0 text-sm">
        {booked.customerName} · {booked.bay} ·{' '}
        <span dir="ltr" className="font-mono">
          {booked.scheduledDate} {booked.timeLabel}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          to="/appointment-calendar"
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-salis-blue px-5 text-sm font-semibold text-white no-underline hover:no-underline"
        >
          <Icon name="CalendarDays" size={16} />
          {t('View in calendar')}
        </Link>
        <Button
          variant="secondary"
          onClick={() => {
            setBooked(null)
            setRound((n) => n + 1)
          }}
        >
          <Icon name="Plus" size={16} />
          {t('Book another')}
        </Button>
      </div>
    </SuccessState>
  ) : (
    <AppointmentForm
      key={round}
      open
      layout="page"
      compact={isMobile}
      prefill={round === 0 ? prefill : undefined}
      onClose={() => undefined}
      onBooked={setBooked}
      notice={
        nothingSetUp ? (
          <Card>
            <EmptyState
              icon="Wrench"
              title={t('No services or bays set up yet')}
              description={t('You can still book: type the service and the bay, and set them up later in the workshop settings.')}
            />
          </Card>
        ) : null
      }
    />
  )

  if (isMobile) {
    return (
      <>
        <MobileSubHeader
          backTo="/appointment-calendar"
          title="Book appointment"
          action={
            openNav ? (
              <button
                type="button"
                onClick={openNav}
                /* The phone board draws no overflow control; the tablet gate
                   requires a visible menu button on every app-shell route at
                   a phone width, so it is added here. */
                aria-label={t('Open menu')}
                className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center border-none bg-transparent text-on-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-salis-bright"
              >
                <Icon name="MoreHorizontal" size={20} />
              </button>
            ) : null
          }
        />
        {booked || !canCreate || listsLoading || listsFailed ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
            {content}
          </div>
        ) : (
          content
        )}
      </>
    )
  }

  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      <PageHeader
        breadcrumb={[{ label: 'Appointments', to: '/appointment-calendar' }, { label: 'New booking' }]}
        title="Book an appointment"
        titleEn="Book an appointment"
      />
      {content}
      <Link to="/appointment-calendar" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-link">
        <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={16} />
        {t('Back to the schedule')}
      </Link>
    </div>
  )
}
