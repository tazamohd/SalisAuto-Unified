import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ListPage } from '@/components/shell/ListPage'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { Bilingual } from '@/components/ui/Bilingual'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { ErrorState } from '@/components/ui/States'
import { formatDate } from '@/lib/formatDate'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { useCollection, type RowOf } from '@/data/useCollection'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'

type Appointment = RowOf<'appointments'>

const FILTERS = ['all', 'confirmed', 'awaiting', 'no-show'] as const

/** What each status says in words. `awaiting` is an unconfirmed booking and
 *  `no-show` one nobody came to: both are the attention tone (`toneOf`), and
 *  both carry an icon, so the meaning never rests on colour alone. */
const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmed',
  awaiting: 'Awaiting',
  'no-show': 'No Show',
}

function filterLabel(option: string): string {
  return option === 'all' ? 'All' : (STATUS_LABEL[option] ?? option[0].toUpperCase() + option.slice(1))
}

/** The bookings list — the table form of the calendar. Filter chips narrow by
 *  status, the table becomes a card list under 860 px, and "New Appointment"
 *  opens the same booking form the calendar does. */
export function Appointments() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const { data: appointments = [], isLoading, isError, error, refetch } = useCollection('appointments')
  const [filter, setFilter] = useState<string>('all')
  const [booking, setBooking] = useState(false)

  const filtered = useMemo(
    () => (filter === 'all' ? appointments : appointments.filter((a) => a.status === filter)),
    [appointments, filter]
  )

  const statusBadge = (value: string) => {
    const tone = toneOf(value)
    return (
      <StatusChip tone={tone} icon={tone === 'attention' ? <Icon name="AlertTriangle" size={12} /> : undefined}>
        {t(STATUS_LABEL[value] ?? filterLabel(value))}
      </StatusChip>
    )
  }

  const time = (a: Appointment) => (
    <span className="font-mono text-[13px] font-semibold" dir="ltr">
      {t(a.time)}
    </span>
  )

  /** The booking's day, read as a local calendar day.
   *
   *  The live API carries `scheduledDate` — a bare `YYYY-MM-DD` — while the
   *  design fixtures carry no day at all. `new Date('2026-10-24')` is UTC
   *  midnight, which is the day before in any timezone west of Greenwich, so
   *  the parts are read into a local date rather than parsed whole (the rule
   *  `CalendarGrid.apptDate` follows). A booking that carries no day shows
   *  "—": the list says what it knows, not what a fixture happened to leave
   *  out. */
  const day = (a: Appointment): Date | null => {
    const raw = a.scheduledDate ?? null
    if (!raw) return null
    const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
    if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
    const parsed = new Date(raw)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }

  const dateCell = (a: Appointment) => {
    const value = day(a)
    if (!value) return <span className="text-muted">—</span>
    return (
      <span dir="ltr" className="whitespace-nowrap font-mono text-[13px]">
        {formatDate(value, language)}
      </span>
    )
  }

  const columns: Column<Appointment>[] = [
    /* The day comes before the time: a booking is a day and an hour, and the
     *  list is read across a fortnight more often than down a single day. */
    { header: 'Date', cell: dateCell },
    { header: 'Time', cell: time },
    { header: 'Customer', cell: (a) => <span className="font-semibold text-heading">{a.cust}</span> },
    { header: 'Vehicle', cell: (a) => a.veh },
    { header: 'Plate', cell: (a) => (a.plate ? <PlateTag plate={a.plate} /> : '—') },
    { header: 'Service', cell: (a) => t(a.svc) },
    { header: 'Bay', cell: (a) => a.bay },
    { header: 'Technician', cell: (a) => a.tech },
    {
      header: 'Duration',
      cell: (a) => (
        <span className="font-mono text-[13px]">
          {a.mins} {t('min')}
        </span>
      ),
    },
    { header: 'Status', cell: (a) => statusBadge(a.status) },
  ]

  const filters = (
    <ChipGroup label={t('Status')}>
      {FILTERS.map((option) => {
        const count = option === 'all' ? appointments.length : appointments.filter((a) => a.status === option).length
        return (
          <Chip
            key={option}
            label={`${t(filterLabel(option))} ${count}`}
            selected={filter === option}
            onToggle={() => setFilter(option)}
          />
        )
      })}
    </ChipGroup>
  )

  const body = isError ? (
    <Card>
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Appointments"
      columns={columns}
      rows={filtered}
      rowKey={(a, index) => `${a.plate}-${index}`}
      loading={isLoading}
      minWidth={980}
      mobileCard={(a) => (
        <>
          <MobileCardHeader title={t(a.time)} code trailing={statusBadge(a.status)} />
          <MobileCardRow label={t('Date')}>{dateCell(a)}</MobileCardRow>
          <MobileCardRow>
            <span className="font-semibold text-heading">{a.cust}</span>
          </MobileCardRow>
          <MobileCardRow>
            {a.veh} {a.plate ? <PlateTag plate={a.plate} /> : null}
          </MobileCardRow>
          <MobileCardRow label={t('Service')}>{t(a.svc)}</MobileCardRow>
          <MobileCardRow label={t('Bay')}>
            {t(a.bay)} · {a.tech}
          </MobileCardRow>
        </>
      )}
      empty={
        <EmptyState
          icon="CalendarX"
          title={t('No appointments in this view')}
          description={t('Try another status filter, or add a booking.')}
        />
      }
    />
  )

  const calendarView = (
    <Button variant="secondary" onClick={() => navigate('/appointment-calendar')}>
      <Icon name="Calendar" size={16} />
      <Bilingual inline en="Calendar View" />
    </Button>
  )
  const newAppointment = can('appointments', 'c') ? (
    <Button onClick={() => setBooking(true)}>
      <Icon name="Plus" size={16} />
      <Bilingual inline en="New Appointment" subClassName="text-current opacity-80" />
    </Button>
  ) : null

  /* The phone board, drawn as `Appointments.Mobile.dc.html` is: the shell's
   *  app bar carries the title, the cards carry time / customer / vehicle ·
   *  service / status, and the one action is the full-width «newAppt» in the
   *  bottom action bar. The board draws no calendar link on the phone — the
   *  calendar is the tab beside this one — so none is squeezed in. */
  if (isMobile) {
    return (
      <>
        <PhoneBoard title="Appointments" actionBar={newAppointment ?? undefined}>
          {filters}
          {body}
        </PhoneBoard>
        <AppointmentForm open={booking} onClose={() => setBooking(false)} />
      </>
    )
  }

  return (
    <>
      <ListPage
        header={{
          title: 'Appointments',
          titleEn: 'Appointments',
          secondaryActions: calendarView,
          primaryAction: newAppointment ?? undefined,
        }}
        filters={filters}
      >
        {body}
      </ListPage>
      <AppointmentForm open={booking} onClose={() => setBooking(false)} />
    </>
  )
}
