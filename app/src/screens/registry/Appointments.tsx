import { useEffect, useMemo, useState } from 'react'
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
import { Search } from '@/components/ui/Search'
import { Select } from '@/components/ui/Select'
import { StatusChip, toneOf } from '@/components/ui/StatusChip'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { formatDate } from '@/lib/formatDate'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { isLive, type Query } from '@/data/repository'
import { useAppointmentCounts } from '@/data/useAppointmentCounts'
import { MAX_PAGE_SIZE, useCollection, usePagedCollection, useUpdate, type RowOf } from '@/data/useCollection'
import { useDebouncedValue } from '@/lib/useDebouncedValue'
import { useWorkshopTimeZone, workshopToday } from '@/lib/workshopTimeZone'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { minuteOf } from '@/screens/workshop/schedule'
import { BayPicker } from '@/components/appointments/BayPicker'
import { rowId } from './writes'

type Appointment = RowOf<'appointments'>

const FILTERS = ['all', 'confirmed', 'awaiting', 'no-show'] as const

const PAGE_SIZE = 25

/** The two halves of the book, split on the workshop's day. */
const WHEN = [
  { key: 'upcoming', label: 'Today and upcoming' },
  { key: 'past', label: 'Past bookings' },
] as const

type When = (typeof WHEN)[number]['key']

/** What each status says in words. `awaiting` is an unconfirmed booking and
 *  `no-show` one nobody came to: both are the attention tone (`toneOf`), and
 *  both carry an icon, so the meaning never rests on colour alone. */
const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmed',
  awaiting: 'Awaiting',
  'no-show': 'No Show',
}

function filterLabel(option: string | null | undefined): string {
  const key = option ?? ''
  return key === 'all' ? 'All' : (STATUS_LABEL[key] ?? (key ? key[0]!.toUpperCase() + key.slice(1) : '—'))
}

/** The booking's day, read as a local calendar day.
 *
 *  The live API carries `scheduledDate` — a bare `YYYY-MM-DD` — while the
 *  design fixtures carry no day at all. `new Date('2026-10-24')` is UTC
 *  midnight, which is the day before in any timezone west of Greenwich, so
 *  the parts are read into a local date rather than parsed whole (the rule
 *  `CalendarGrid.apptDate` follows). A booking that carries no day shows
 *  "—": the list says what it knows, not what a fixture happened to leave
 *  out. */
function appointmentDay(a: Appointment): Date | null {
  const raw = a.scheduledDate ?? null
  if (!raw) return null
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** Orders the list chronologically: date first, then the start time within
 *  that date, soonest first or newest first as asked. A row with no day is kept
 *  at the end rather than sorted to the top as an epoch date, and a row with
 *  no readable time follows the timed ones on its day. */
function compareAppointments(a: Appointment, b: Appointment, dir: 'asc' | 'desc' = 'asc'): number {
  const sign = dir === 'desc' ? -1 : 1
  const dayA = appointmentDay(a)?.getTime() ?? null
  const dayB = appointmentDay(b)?.getTime() ?? null
  if (dayA !== dayB) {
    if (dayA === null) return 1
    if (dayB === null) return -1
    return (dayA - dayB) * sign
  }
  const minuteA = minuteOf(a)
  const minuteB = minuteOf(b)
  if (minuteA === minuteB) return 0
  if (minuteA === null) return 1
  if (minuteB === null) return -1
  return (minuteA - minuteB) * sign
}

/** One technician the workshop can hand a car to. */
interface TechnicianOption {
  id: string
  name: string
  specialty: string
}

/** The active technicians of this organization.
 *
 *  The roster is the workshop's own list (the technicians collection), and
 *  the active flag on each row says whether the person behind it is still
 *  here: a technician whose staff account was disabled is not offered, so a
 *  booking cannot be given to somebody who has left. A row with no flag - a
 *  fixture build, or a server that predates the field - is offered: the
 *  roster itself is then the list of people working here.
 *
 *  Rows with no id are dropped: a technician the server cannot address is a
 *  technician that cannot be written to a booking. */
function activeRoster(rows: readonly RowOf<'technicians'>[] | undefined): TechnicianOption[] {
  return (rows ?? [])
    .filter((tech) => tech.active !== false)
    .map((tech) => ({ id: rowId(tech) ?? '', name: tech.name, specialty: tech.specialty ?? '' }))
    .filter((tech) => tech.id.length > 0)
}

/** The picker's value for a booking that names its technician in free text.
 *
 *  A booking raised before the roster was linked carries the technician's
 *  *name* and no roster id. The picker's value is that id, so without a
 *  sentinel for the typed name the control would fall back to "Unassigned"
 *  and the name the desk typed would disappear from the board — the list
 *  would show that nobody was assigned to a car that has a technician
 *  named on it. The sentinel is not an id a roster row can carry, so it can
 *  never be mistaken for one. */
const TYPED_NAME = '__typed_name__'

/** The technician on a booking, picked from the workshop's roster.
 *
 *  The column used to print whatever name the row carried, so a booking could
 *  name somebody who had left and nobody could change it from here. The
 *  choice is written to the booking: the technician id, so the assignment
 *  survives a rename, and the name, so the board reads it without a join -
 *  the same two fields the booking form writes.
 *
 *  **A build with no server has nothing to write to**, so the column keeps
 *  printing the name the row carries there; and a role that may not edit
 *  bookings reads the name rather than a control it could not use. */
function TechnicianPicker({
  appointment,
  roster,
}: {
  appointment: Appointment
  roster: readonly TechnicianOption[]
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const update = useUpdate('appointments')
  const id = rowId(appointment)
  const mayAssign = isLive && can('appointments', 'e') && Boolean(id)

  if (!mayAssign || !id) return <span className="font-medium text-heading">{appointment.tech}</span>

  const current = appointment.technicianId ?? ''
  /* The name typed onto the booking, for a booking that names its
   *  technician in free text. It is what the board must show: the picker
   *  reads the roster id, and a booking that carries only a name has none. */
  const typed = appointment.tech?.trim() ?? ''
  /* The technician already on the booking stays choosable even when the
   *  roster no longer carries them, so opening the list cannot lose the
   *  assignment the booking already has. */
  const options =
    roster.some((tech) => tech.id === current) || !current
      ? roster
      : [...roster, { id: current, name: appointment.tech, specialty: '' }]

  return (
    <Select
      size="sm"
      aria-label={t('Technician')}
      value={current || (typed ? TYPED_NAME : '')}
      onChange={(event) => {
        /* The typed name is what the booking already says, so choosing it
         *  again changes nothing — there is no roster row to write. */
        if (event.target.value === TYPED_NAME) return
        const chosen = options.find((tech) => tech.id === event.target.value)
        /* "Unassigned" takes the technician off the booking. It has no
         *  roster row to find, so it is not a value to ignore: the contract
         *  reads `null` as "no technician any more", and both fields are
         *  cleared together - the body the booking form sends. */
        const cleared = event.target.value === ''
        if (!chosen && !cleared) return
        /* The write body names the technician; the row presents that name as
         *  `tech`, so the body is one field wider than the row type says -
         *  the same widening the booking form does. */
        const patch = {
          technicianId: chosen ? chosen.id : null,
          technicianName: chosen ? chosen.name : null,
        } as unknown as Partial<RowOf<'appointments'>>
        void update
          .mutateAsync({ id, patch })
          .catch(() => toast.show({ title: t('The technician could not be assigned.') }))
      }}
    >
      <option value="">{t('Unassigned')}</option>
      {!current && typed ? <option value={TYPED_NAME}>{typed}</option> : null}
      {options.map((tech) => (
        <option key={tech.id} value={tech.id}>
          {tech.specialty ? `${tech.name} \u00b7 ${t(tech.specialty)}` : tech.name}
        </option>
      ))}
    </Select>
  )
}

/** The bookings list — the table form of the calendar. It opens on today and
 *  what comes next, soonest first, with past bookings one choice away. The
 *  server orders, searches, filters and pages the list and counts the status
 *  chips, so they hold for every page. The table becomes a card list under
 *  860 px, and "New Appointment" opens the same booking form the calendar
 *  does. */
export function Appointments() {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  /* The workshop's roster, for the technician picker. */
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  const roster = useMemo(() => activeRoster(technicians.data), [technicians.data])
  const [filter, setFilter] = useState<string>('all')
  const [when, setWhen] = useState<When>('upcoming')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [booking, setBooking] = useState(false)

  const today = workshopToday(useWorkshopTimeZone())
  const q = useDebouncedValue(search.trim())
  /* The demo's bookings carry no day, so there is no past to split them by. */
  const dates: Record<string, string> = !isLive ? {} : when === 'past' ? { before: today } : { from: today }
  const narrowing: Query = { ...(q ? { q } : {}), filter: dates }
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = usePagedCollection(
    'appointments',
    {
      ...narrowing,
      filter: { ...dates, ...(filter === 'all' ? {} : { status: filter }) },
      sort: when === 'past' ? 'scheduledDate:desc' : 'scheduledDate:asc',
      page,
      pageSize: PAGE_SIZE,
    },
    { keepPrevious: true },
  )
  /* The server orders each page by day and time; the screen keeps that order
   * for whatever rows it is handed (fixtures and offline data included):
   * soonest first for today and upcoming, newest first for past bookings,
   * with an undated booking last. */
  const rows = useMemo(
    () => [...(data?.rows ?? [])].sort((a, b) => compareAppointments(a, b, when === 'past' ? 'desc' : 'asc')),
    [data?.rows, when],
  )
  const counts = useAppointmentCounts(narrowing)

  /* A page that no longer exists (its last booking was moved or removed)
   * steps back to the last one that does. */
  const lastPage = data && !isPlaceholderData ? Math.max(1, data.page.totalPages) : null
  useEffect(() => {
    if (lastPage !== null && page > lastPage) setPage(lastPage)
  }, [page, lastPage])

  /* A new search, filter or half starts at its first page. */
  const narrow = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setPage(1)
  }

  const statusBadge = (value: string | null | undefined) => {
    const status = value ?? ''
    const tone = toneOf(status)
    return (
      <StatusChip tone={tone} icon={tone === 'attention' ? <Icon name="AlertTriangle" size={12} /> : undefined}>
        {t(STATUS_LABEL[status] ?? filterLabel(status))}
      </StatusChip>
    )
  }

  const time = (a: Appointment) => (
    <span className="font-mono text-[13px] font-semibold" dir="ltr">
      {t(a.time)}
    </span>
  )

  const dateCell = (a: Appointment) => {
    const value = appointmentDay(a)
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
    { header: 'Technician', cell: (a) => <TechnicianPicker appointment={a} roster={roster} /> },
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
    <div className="flex flex-col gap-3">
      <Search
        value={search}
        onChange={narrow(setSearch)}
        label="Search bookings"
        placeholder={t('Search bookings')}
        className="w-full sm:w-[320px]"
      />
      {isLive ? (
        <ChipGroup label={t('When')}>
          {WHEN.map((option) => (
            <Chip
              key={option.key}
              label={t(option.label)}
              selected={when === option.key}
              onToggle={() => narrow(setWhen)(option.key)}
            />
          ))}
        </ChipGroup>
      ) : null}
      <ChipGroup label={t('Status')}>
        {FILTERS.map((option) => {
          const count = counts && (option === 'all' ? counts.total : (counts.byStatus[option] ?? 0))
          return (
            <Chip
              key={option}
              label={count === undefined ? t(filterLabel(option)) : `${t(filterLabel(option))} ${count}`}
              selected={filter === option}
              onToggle={() => narrow(setFilter)(option)}
            />
          )
        })}
      </ChipGroup>
    </div>
  )

  const body = isError ? (
    <Card>
      <ErrorState description={error?.message} onRetry={() => void refetch()} />
    </Card>
  ) : (
    <DataTable
      caption="Appointments"
      columns={columns}
      rows={rows}
      pagination={
        data && (data.page.total > PAGE_SIZE || page > 1)
          ? {
              page,
              pageSize: PAGE_SIZE,
              total: data.page.total,
              totalIsLowerBound: data.page.totalIsLowerBound,
              onPageChange: setPage,
            }
          : undefined
      }
      rowKey={(a, index) => `${a.plate}-${index}`}
      /* The rows of the last question are not shown under the next one. */
      loading={isLoading || isPlaceholderData}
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
          <MobileCardRow label={t('Bay')}>{t(a.bay)}</MobileCardRow>
          <MobileCardRow label={t('Technician')}>
            <TechnicianPicker appointment={a} roster={roster} />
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
        <AppointmentForm open={booking} onClose={() => setBooking(false)} bayPicker={<BayPicker />} />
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
      <AppointmentForm open={booking} onClose={() => setBooking(false)} bayPicker={<BayPicker />} />
    </>
  )
}
