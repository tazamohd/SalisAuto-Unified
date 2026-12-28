// Design: project/workshop-flow/BookAppointment.dc.html
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { MonoId } from '@/components/ui/MonoId'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, ErrorState, Loading, SuccessState } from '@/components/ui/States'
import { MAX_PAGE_SIZE, useCollection } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { AppointmentForm, seriesOutcome, type BookedSummary } from './AppointmentForm'
import { BookingWhen } from './BookingPageLayout'
import { callInHand } from '@/screens/call-center/call-in-hand'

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
 *  A customer on record brings their saved vehicles; the days and times
 *  follow the workshop's opening hours and bookings; a free bay and technician
 *  are suggested; and the reminder ticks put reminders on the workshop's list
 *  once the booking is made.
 *
 *  One or more services are picked from the workshop's list; their times add
 *  up to the visit and their prices to an estimate before VAT. Both are set on
 *  `/booking-services`, and one nobody has set is said to be missing rather
 *  than counted as nothing. The confirmation gives the booking's number.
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
 *  Phone: the shell's app bar titled «Book appointment», `PhoneBoard`'s `h1`
 *  over the form, and the summary line with the confirm in a
 *  `BottomActionBar` the form draws. */
export function BookAppointment() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const [params] = useSearchParams()
  /* The call an agent is still on, when they came here from the console. */
  const call = callInHand(useLocation().state)
  const navigate = useNavigate()
  const [booked, setBooked] = useState<BookedSummary | null>(null)
  /* A fresh form after "Book another": the key remounts it empty. */
  const [round, setRound] = useState(0)
  /* The form leaves when the booking is made and comes back for another, so
   * focus is handed to what replaced it. */
  const place = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (booked) place.current?.querySelector<HTMLElement>('h2')?.focus()
    else if (round > 0) place.current?.querySelector<HTMLElement>('input')?.focus()
  }, [booked, round])
  const canCreate = can('appointments', 'c')
  const services = useCollection('serviceCatalog', { pageSize: MAX_PAGE_SIZE }, { enabled: canCreate })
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
    <SuccessState className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-10 text-center text-body">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-salis-blue text-white">
        <Icon name="Check" size={30} />
      </span>
      <h2 tabIndex={-1} className="m-0 font-display text-[22px] font-bold text-heading outline-none">{t('Booking made')}</h2>
      <p className="m-0 text-sm text-muted">
        {booked.customerName} · {booked.bay} ·{' '}
        {booked.series?.clashed.includes(booked.scheduledDate) ? (
          <span dir="ltr" className="whitespace-nowrap font-mono text-body">{booked.timeLabel}</span>
        ) : (
          <span className="text-body">
            <BookingWhen date={booked.scheduledDate} time={booked.timeLabel} />
          </span>
        )}
        {booked.number ? (
          <>
            {' · '}
            <MonoId id={booked.number} />
          </>
        ) : null}
      </p>
      {booked.series ? (
        <p className="m-0 text-sm text-muted">
          {seriesOutcome(booked.series, t)}{' '}
          {booked.series.clashed.length > 0 ? (
            <span dir="ltr" className="font-mono">{booked.series.clashed.join(', ')}</span>
          ) : null}
        </p>
      ) : null}
      {booked.reminders.added > 0 ? (
        <p className="m-0 text-sm text-muted">
          {t('Reminders added to the list. Staff send them when they fall due.')}
        </p>
      ) : null}
      {booked.reminders.failed > 0 ? (
        <p className="m-0 flex items-center gap-1.5 text-sm font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={15} className="flex-shrink-0" />
          {t('The booking is made, but not every reminder was saved. Add it from the reminders screen.')}
        </p>
      ) : null}
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {call ? (
          <Button
            variant="primary"
            onClick={() =>
              navigate('/call-center', {
                state: {
                  call: {
                    ...call,
                    /* A booking for someone else is not this caller's. */
                    appointment:
                      booked.id && (!call.customer || call.customer.label === booked.customerName)
                        ? { id: booked.id, label: `${booked.scheduledDate} ${booked.timeLabel}` }
                        : null,
                  },
                },
              })
            }
          >
            <Icon name="PhoneCall" size={16} />
            {t('Back to the call')}
          </Button>
        ) : null}
        <Link
          to={`/appointment-calendar?date=${booked.scheduledDate}`}
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-salis-blue bg-card px-5 text-sm font-semibold text-link no-underline hover:no-underline"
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
        nothingSetUp || call?.phone ? (
          <>
            {call?.phone ? (
              <p className="m-0 flex items-center gap-2 rounded-lg border border-blue-tint-border bg-blue-tint px-4 py-3 text-sm text-blue-ink">
                <Icon name="PhoneCall" size={15} className="flex-shrink-0" />
                {t('Caller')}
                <span dir="ltr" className="font-mono font-semibold">{call.phone}</span>
              </p>
            ) : null}
            {nothingSetUp ? (
              <Card>
                <EmptyState
                  icon="Wrench"
                  title={t('No services or bays set up yet')}
                  description={t('You can still book: type the service and the bay, and set them up later in the workshop settings.')}
                />
              </Card>
            ) : null}
          </>
        ) : null
      }
    />
  )

  if (isMobile) {
    return (
      <PhoneBoard title="Book appointment">
        <div ref={place}>{content}</div>
      </PhoneBoard>
    )
  }

  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      <PageHeader
        breadcrumb={[{ label: 'Appointments', to: '/appointment-calendar' }, { label: 'New booking' }]}
        title="Book appointment"
        titleEn="Book appointment"
      />
      <div ref={place}>{content}</div>
      <Link to="/appointment-calendar" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-link">
        <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={16} />
        {t('Back to the schedule')}
      </Link>
    </div>
  )
}
