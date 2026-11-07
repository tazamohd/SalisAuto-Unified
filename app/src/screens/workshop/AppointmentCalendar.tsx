import { useState } from 'react'
import { dateLocale } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { BottomActionBar } from '@/components/shell/BottomActionBar'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Bilingual } from '@/components/ui/Bilingual'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { Tabs, TabList, Tab } from '@/components/ui/Tabs'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { CalendarGrid } from './CalendarGrid'
import { AppointmentForm } from './AppointmentForm'
import type { Appointment } from './schedule'

/** The appointment calendar — a day / week time grid over `appointments`.
 *
 *  The grid is `CalendarGrid`, kept in this boundary and reusable. "New
 *  Appointment" opens a real create that the server double-book rule guards;
 *  it is gated on `appointments:c` so a role that may only view the board does
 *  not see a button that would 403.
 *
 *  Month view is deliberately absent: the design implements only day and week,
 *  and a Month tab with nothing behind it would be a placeholder.
 *
 *  A read that returns no appointments at all says so in place of the grid:
 *  an empty week would look the same as "nothing booked this week" and leave
 *  the reader paging back and forth looking for bookings that do not exist.
 *  The navigation and the create button stay, so booking the first one is
 *  one click away.
 *
 *  Chips are toned by booking status; an unconfirmed booking is the attention
 *  tone, and the legend under the toolbar says what each tone means. On a
 *  phone the range is a card list and "New Appointment" is the bottom bar's
 *  one orange action. */
const NAV_BUTTON =
  'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-body ' +
  'transition-colors duration-200 hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 ' +
  'focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

export function AppointmentCalendar() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const appointments = useCollection('appointments')
  const [view, setView] = useState<'day' | 'week'>('week')
  const [cursor, setCursor] = useState(() => new Date())
  const [booking, setBooking] = useState(false)
  /* A booking on the grid opens for editing — and, once the car is here, for
   * opening its job card (the form's "Open Job Card"). Keyed on the id so the
   * form's state starts fresh for each record. */
  const [editing, setEditing] = useState<Appointment | null>(null)
  const canEdit = can('appointments', 'e')
  const canCreate = can('appointments', 'c')
  const select = canEdit ? (appt: Appointment) => setEditing(appt) : undefined

  const rows = (appointments.data ?? []) as readonly Appointment[]

  function shift(direction: -1 | 1) {
    setCursor((current) => {
      const next = new Date(current)
      next.setDate(current.getDate() + direction * (view === 'week' ? 7 : 1))
      return next
    })
  }

  const dateLabel = new Intl.DateTimeFormat(dateLocale(rtl ? 'ar' : 'en'), {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(cursor)

  const noneBooked = (
    <EmptyState
      icon="CalendarX"
      title={t('No appointments booked yet')}
      description={t('Appointments appear on this calendar as soon as one is booked.')}
    />
  )

  const newAppointment = canCreate ? (
    <Button onClick={() => setBooking(true)}>
      <Icon name="Plus" size={16} />
      <Bilingual inline en="New Appointment" ar="حجز موعد" subClassName="text-current opacity-80" />
    </Button>
  ) : undefined

  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader
        title="Calendar"
        titleEn="Calendar"
        subtitle={t('Appointments')}
        primaryAction={isMobile ? undefined : newAppointment}
      >
        <DatePill date={cursor} />
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs variant="pill" value={view} onChange={(next) => setView(next as 'day' | 'week')}>
          <TabList label="View">
            <Tab id="day">
              <Bilingual inline en="Day" subClassName="text-current opacity-80" />
            </Tab>
            <Tab id="week">
              <Bilingual inline en="Week" subClassName="text-current opacity-80" />
            </Tab>
          </TabList>
        </Tabs>

        <span className="flex-1" />

        <div className="flex items-center gap-2">
          <button type="button" aria-label={t('Previous')} onClick={() => shift(-1)} className={NAV_BUTTON}>
            <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={18} />
          </button>
          <span className="min-w-[150px] text-center font-display text-[15px] font-bold text-heading">
            {dateLabel}
          </span>
          <button type="button" aria-label={t('Next')} onClick={() => shift(1)} className={NAV_BUTTON}>
            <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={18} />
          </button>
          <Button variant="secondary" className="min-h-11" onClick={() => setCursor(new Date())}>
            <Bilingual inline en="Today" />
          </Button>
        </div>
      </div>

      <ul className="m-0 flex list-none flex-wrap items-center gap-2 p-0" aria-label={t('Legend')}>
        <li><StatusChip tone="progress">{t('Confirmed')}</StatusChip></li>
        <li>
          <StatusChip tone="attention" icon={<Icon name="AlertTriangle" size={12} />}>
            {t('Unconfirmed')}
          </StatusChip>
        </li>
        <li><StatusChip tone="done">{t('Completed')}</StatusChip></li>
      </ul>

      {appointments.isError ? (
        <Card>
          <ErrorState
            title={t("Couldn't load this")}
            description={appointments.error?.message}
            onRetry={() => void appointments.refetch()}
          />
        </Card>
      ) : appointments.isLoading ? (
        <Card className="p-6">
          <Loading label="Loading appointments..." />
        </Card>
      ) : rows.length === 0 ? (
        <Card className="p-6">{noneBooked}</Card>
      ) : (
        <CalendarGrid appointments={rows} date={cursor} view={view} onSelect={select} agenda={isMobile} />
      )}

      {isMobile && canCreate ? (
        <BottomActionBar>
          <Button size="lg" className="flex-1" onClick={() => setBooking(true)}>
            <Icon name="Plus" size={18} />
            <Bilingual inline en="New Appointment" ar="حجز موعد" subClassName="text-current opacity-80" />
          </Button>
        </BottomActionBar>
      ) : null}

      <AppointmentForm open={booking} onClose={() => setBooking(false)} />
      {editing ? (
        <AppointmentForm
          key={editing._id ?? `${editing.cust}-${editing.time}`}
          open
          existingRecord={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  )
}
