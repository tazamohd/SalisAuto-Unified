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
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { Input } from '@/components/ui/Input'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { useRegistryPage } from './registry-shared'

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

function filterLabel(option: string | undefined): string {
  /* `option` can be missing at runtime: a just-created booking is shown
   * optimistically as its create input, which carries no `status` (the server
   * defaults it to `awaiting`). Reading `[0]` of that missing value crashed
   * the whole app right after booking (live audit 22–23 Nov, H1). */
  if (!option) return '—'
  return option === 'all' ? 'All' : (STATUS_LABEL[option] ?? option[0].toUpperCase() + option.slice(1))
}

/** How many bookings each chip stands for, from the server's own totals —
 *  one row asked for per status, the count read off `page.total`. The chips
 *  used to count page 1 of the list in the browser, so "All 25" meant "the
 *  first 25", whatever the real number was. */
function useStatusCounts(): Record<(typeof FILTERS)[number], string | null> {
  const all = usePagedCollection('appointments', { pageSize: 1 })
  const confirmed = usePagedCollection('appointments', { pageSize: 1, filter: { status: 'confirmed' } })
  const awaiting = usePagedCollection('appointments', { pageSize: 1, filter: { status: 'awaiting' } })
  const noShow = usePagedCollection('appointments', { pageSize: 1, filter: { status: 'no-show' } })
  const count = (counted: typeof all) => {
    const page = counted.data?.page
    return page ? `${page.total}${page.totalIsLowerBound ? '+' : ''}` : null
  }
  return { all: count(all), confirmed: count(confirmed), awaiting: count(awaiting), 'no-show': count(noShow) }
}

/** The bookings list — the table form of the calendar. Filter chips narrow by
 *  status, the table becomes a card list under 860 px, and "New Appointment"
 *  opens the same booking form the calendar does.
 *
 *  Searched, filtered and paged **on the server** (DEF-008), as the other
 *  registries are. It used to be page 1 of the collection — 25 bookings —
 *  filtered in the browser, so from the 26th booking on, a booking the
 *  customer had just made could not be seen, found or opened from the front
 *  desk's default view (found walking GP-MVP-01/02 against a live API). */
export function Appointments() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const serverFilter = useMemo(() => (filter === 'all' ? undefined : { status: filter }), [filter])
  const { query, setQuery, rows, pagination, firstPage, isLoading, isError, error, refetch } = useRegistryPage(
    'appointments',
    serverFilter
  )
  const counts = useStatusCounts()
  const [booking, setBooking] = useState(false)
  /* The booking a row opened. The calendar was the only place a kept booking
   * could be opened, and so the only place its job card could be opened from
   * (DF-007): the list — the front desk's default view — showed the booking
   * and offered nothing to do with it. A row now opens the same editor, with
   * the same «Open Job Card» section, gated by the same permissions inside. */
  const [editing, setEditing] = useState<Appointment | null>(null)
  const canEdit = can('appointments', 'e')

  const statusBadge = (value: string | undefined) => {
    /* A partial just-created row has no status yet — a neutral dash, never a
     * crash (see `filterLabel`). The refetch replaces it with the server's. */
    if (!value) return <StatusChip tone="neutral">—</StatusChip>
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

  const columns: Column<Appointment>[] = [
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
    <div className="flex flex-col gap-3">
      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('Customer, vehicle or plate')}
        aria-label={t('Search appointments')}
        className="min-w-0"
      />
      <ChipGroup label={t('Status')}>
        {FILTERS.map((option) => (
          <Chip
            key={option}
            label={`${t(filterLabel(option))} ${counts[option] ?? '…'}`}
            selected={filter === option}
            onToggle={() => {
              setFilter(option)
              firstPage()
            }}
          />
        ))}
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
      rowKey={(a, index) => `${a.plate}-${index}`}
      loading={isLoading}
      pagination={pagination}
      onRowClick={canEdit ? setEditing : undefined}
      minWidth={880}
      mobileCard={(a) => (
        <>
          <MobileCardHeader title={t(a.time)} code trailing={statusBadge(a.status)} />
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

  const editor = editing ? (
    <AppointmentForm
      key={editing._id ?? `${editing.plate}-${editing.time}`}
      open
      existingRecord={editing}
      onClose={() => setEditing(null)}
    />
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
        {editor}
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
      {editor}
    </>
  )
}
