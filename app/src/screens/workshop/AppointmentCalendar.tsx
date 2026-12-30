// Design: project/workshop-flow/AppointmentsCalendar.dc.html
import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { cn } from '@/lib/cn'
import { formatDate, formatDualDate } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { MobileFilterPills } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { DatePill } from '@/components/ui/DatePill'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { PlateTag } from '@/components/ui/PlateTag'
import { StatusChip, statusTone } from '@/components/ui/StatusChip'
import { Tabs, TabList, Tab } from '@/components/ui/Tabs'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MAX_PAGE_SIZE, useCollection, useUpdate } from '@/data/useCollection'
import { isLive, repository, RepositoryError, type Paged, type ServiceBayRow } from '@/data/repository'
import { rowId } from '../registry/writes'
import {
  CalendarGrid,
  apptDate,
  apptKey,
  bayOf,
  rangeLabel,
  sameDay,
  statusText,
  weekDays,
  type CalendarLane,
} from './CalendarGrid'
import { AppointmentForm } from './AppointmentForm'
import { isoDay } from './BookingSlots'
import { durationOf, labelOfMinute, minuteOf, type Appointment } from './schedule'

/** Statuses that need nothing more: the board does not open on one. */
const CLOSED = new Set(['completed', 'cancelled', 'no-show'])

/** The booking the board opens on for `day` (product owner, 2026-12-22): the
 *  next one still to happen. Today that is the first open booking that has not
 *  yet ended, so the one in the bay now counts; a later day opens on its first
 *  open booking; a past day, or a day with nothing left, opens on none.
 *  `rows` are the day's bookings in start order. */
function nextBookingKey(rows: readonly Appointment[], day: Date, now: Date): string | null {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (day < midnight) return null
  const nowMinute = sameDay(day, now) ? now.getHours() * 60 + now.getMinutes() : -1
  const next = rows.find(
    (appt) => !CLOSED.has(appt.status ?? '') && (minuteOf(appt) as number) + durationOf(appt) > nowMinute,
  )
  return next ? apptKey(next) : null
}

/** The appointment schedule — the Workshop Flow "Appointments calendar"
 *  board, over the real `appointments` collection.
 *
 *  Desktop is the board's day: a column per service bay (or per technician,
 *  the board's second grouping), time running down, the orange now-line, and
 *  a panel beside the grid for the booking picked on it. The week view the
 *  calendar always had stays as a second view, because a garage plans its
 *  week on it and the board does not replace that.
 *
 *  The board's "Book" is a link to the booking page (`/book-appointment`,
 *  BookAppointment.dc.html), not a modal: the board draws booking as a page of
 *  its own. Editing stays a modal over the schedule, because the booking you
 *  picked is the context you came from — and the edit form is where a kept
 *  booking opens its job card.
 *
 *  The panel's primary action follows the booking's state, as the board's
 *  does: a booking still waiting for the customer is confirmed in one click
 *  (a status write the server checks like any edit); any other is opened.
 *  "Remind" goes to the reminders screen, which schedules them.
 *
 *  Left out because nothing supplies them, so a value would be invented: the
 *  "N open slots" count (no working-hours or bay-capacity setting exists), the
 *  customer's phone (the booking carries no phone), and the "Suggestion only"
 *  earlier-slot card (no suggestion source). See WAVE-0's appointments gap list.
 *  A blocked bay (`service_bays.status`) is drawn across the whole window with
 *  its reason: the record has no end time, so the day is all it can cover.
 *
 *  Phone, under the shell's app bar: `PhoneBoard`'s `h1` with the arrivals
 *  link beside it, a strip of the seven days from today with a week's step
 *  either way, the bay filter, the day's bookings as
 *  cards that open in place, and "Book appointment" in a `BottomActionBar`. */
const NAV_BUTTON =
  'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-body ' +
  'transition-colors duration-200 hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 ' +
  'focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** The board's orange "Book" — a link, drawn as the primary button. */
const BOOK_LINK =
  'inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-salis-orange px-5 font-action text-[14px] font-semibold ' +
  'text-on-orange no-underline hover:no-underline hover:brightness-[.96] focus-visible:outline focus-visible:outline-[3px] ' +
  'focus-visible:outline-offset-2 focus-visible:outline-salis-blue'

type Group = 'bay' | 'tech'

const techOf = (appt: Appointment): string => (appt.tech ?? '').trim()

/** A bay's column head, as the board draws it: the name in the session's
 *  language over the other one, then the code. A bay with no Arabic name
 *  keeps its name and code. */
function bayLane(bay: ServiceBayRow, rtl: boolean): CalendarLane {
  const arabic = bay.nameAr?.trim() || null
  const label = rtl && arabic ? arabic : bay.name
  const other = arabic ? (rtl ? bay.name : arabic) : null
  return {
    key: bay.name.trim(),
    label,
    sub: [other, bay.code].filter(Boolean).join(' · '),
    ...(bay.status === 'blocked' ? { blocked: { reason: bay.blockedReason?.trim() || null } } : {}),
  }
}

/** The day's columns: the garage's bays (or its technicians) in their own
 *  order — a blocked bay stays, drawn blocked, rather than vanishing — plus
 *  any lane a booking names that the list does not: a bay typed before the
 *  bays were set up stays visible too. */
function lanesFor(
  group: Group,
  dayRows: readonly Appointment[],
  bays: readonly ServiceBayRow[],
  techNames: readonly string[],
  t: (key: string) => string,
  rtl: boolean,
): CalendarLane[] {
  const lanes: CalendarLane[] =
    group === 'bay'
      ? bays.map((bay) => bayLane(bay, rtl))
      : techNames.map((name) => ({ key: name.trim(), label: name }))
  const known = new Set(lanes.map((lane) => lane.key))
  const laneOf = group === 'bay' ? bayOf : techOf
  for (const key of [...new Set(dayRows.map(laneOf))].sort((a, b) => a.localeCompare(b))) {
    if (known.has(key)) continue
    known.add(key)
    lanes.push({ key, label: key || t(group === 'bay' ? 'No bay' : 'Unassigned') })
  }
  return lanes
}

/** The day a link asks the calendar to open on (`?date=2026-12-28`), as the
 *  confirmation of a new booking does. Anything that is not a real day is
 *  ignored, and the calendar opens on today. */
function dayFromLink(value: string | null): Date | null {
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  if (!ymd) return null
  const day = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]))
  return isoDay(day) === value ? day : null
}

/** The seven days the phone's strip shows: the week counted from today that
 *  holds `cursor`, so a step of a week either way leaves out no day. */
function stripDays(cursor: Date, today: Date): Date[] {
  const midday = (day: Date) => Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())
  const apart = Math.round((midday(cursor) - midday(today)) / 86_400_000)
  const first = Math.floor(apart / 7) * 7
  return Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + first + i))
}

/** The bookings of the days on screen, every one of them.
 *
 *  The list API caps a page at 200 rows and filters by exact value only, so
 *  reading "the first 200 bookings" — as this screen once did — dropped whole
 *  days once a garage had more than 200 on its books. Each day on screen is
 *  read with `filter[scheduledDate]` instead, paged to its end (bounded as
 *  `useWholeCollection` is). Fixture rows carry no date, so in fixture mode
 *  the whole collection is read and the grid places them as before.
 *
 *  The key sits under `appointments`, so a confirm or an edit refreshes it.
 *  The result is cached in the list envelope (`{ rows, page }`), the shape
 *  `useUpdate` looks in for a row's `_version`: cached any other way, an edit
 *  from the calendar would go out with no version and could silently overwrite
 *  a newer change instead of meeting a 409. */
function useScheduleRows(days: readonly Date[]) {
  const dates = days.map(isoDay)
  return useQuery<Paged<Appointment>, RepositoryError>({
    queryKey: ['appointments', 'schedule', isLive, dates] as const,
    queryFn: async () => {
      const read = async (filter?: Record<string, string>) => {
        const rows: Appointment[] = []
        for (let page = 1; page <= 50; page += 1) {
          const next = (await repository.appointments.list({
            pageSize: MAX_PAGE_SIZE,
            page,
            sort: 'startMinute:asc',
            ...(filter ? { filter } : {}),
          })) as Paged<Appointment>
          rows.push(...next.rows)
          /* Only a short page ends the read: `totalPages` stops at the
           * server's count ceiling (see `useWholeCollection`). */
          if (next.rows.length < MAX_PAGE_SIZE) break
        }
        return rows
      }
      const rows = isLive ? (await Promise.all(dates.map((date) => read({ scheduledDate: date })))).flat() : await read()
      return {
        rows,
        page: { page: 1, pageSize: Math.max(1, rows.length), total: rows.length, totalPages: 1, totalIsLowerBound: false },
      }
    },
  })
}

export function AppointmentCalendar() {
  const { t, rtl } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const toast = useToast()
  const [view, setView] = useState<'day' | 'week'>('day')
  /* The day shown and the moment it was opened: "next" is judged as of then, so
   * time passing does not swap the panel's booking under a hand about to press
   * its action. */
  const [params] = useSearchParams()
  const [{ cursor, openedAt }, setShown] = useState(() => {
    const now = new Date()
    return { cursor: dayFromLink(params.get('date')) ?? now, openedAt: now }
  })
  /* Only the days on screen are read; see `useScheduleRows`. The phone shows
   * one day at a time, as the desktop's day view does. */
  const appointments = useScheduleRows(view === 'week' && !isMobile ? weekDays(cursor) : [cursor])
  /* Whether anything is booked at all, so an empty day is not mistaken for an
   * empty book: one row is enough to tell, and an answer of none means the
   * days on screen hold none either. */
  const anyBooking = useCollection('appointments', { pageSize: 1 })
  const bays = useCollection('serviceBays', { pageSize: MAX_PAGE_SIZE })
  const technicians = useCollection('technicians', { pageSize: MAX_PAGE_SIZE })
  const update = useUpdate('appointments')
  const [group, setGroup] = useState<Group>('bay')
  /* The booking picked on the grid; until one is, the day's next booking. */
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  /* The booking open for editing — and, once the car is here, for opening its
   * job card (the form's "Open Job Card"). Keyed on the id so the form's state
   * starts fresh for each record. */
  const [editing, setEditing] = useState<Appointment | null>(null)
  const canEdit = can('appointments', 'e')
  const canCreate = can('appointments', 'c')

  const rows: readonly Appointment[] = appointments.data?.rows ?? []
  const dayRows = useMemo(
    () =>
      rows
        .filter((appt) => minuteOf(appt) !== null && sameDay(apptDate(appt, cursor), cursor))
        .sort((a, b) => (minuteOf(a) as number) - (minuteOf(b) as number)),
    [rows, cursor],
  )
  const techNames = useMemo(
    () => ((technicians.data ?? []) as readonly { name: string }[]).map((tech) => tech.name),
    [technicians.data],
  )
  const lanes = useMemo(
    () => lanesFor(group, dayRows, (bays.data ?? []) as readonly ServiceBayRow[], techNames, t, rtl),
    [group, dayRows, bays.data, techNames, t, rtl],
  )
  /* A pick wins only while it is on the day shown: one moved to another day or
   * deleted gives way to the next booking. The week view has no default, as the
   * panel would not say which of the seven days it meant. */
  const picked = dayRows.some((appt) => apptKey(appt) === pickedKey)
  const selectedKey = picked ? pickedKey : view === 'day' ? nextBookingKey(dayRows, cursor, openedAt) : null
  const selected = dayRows.find((appt) => apptKey(appt) === selectedKey) ?? null

  /** Every change of day goes through here, so none leaves an old pick behind. */
  function showDay(day: Date) {
    setShown({ cursor: day, openedAt: new Date() })
    setPickedKey(null)
  }

  function shift(direction: -1 | 1) {
    const next = new Date(cursor)
    next.setDate(cursor.getDate() + direction * (view === 'week' ? 7 : 1))
    showDay(next)
  }

  async function confirmBooking(appt: Appointment) {
    const id = rowId(appt)
    if (!id) return
    try {
      await update.mutateAsync({ id, patch: { status: 'confirmed' } as Partial<Appointment> })
      toast.show({ title: t('Booking confirmed'), description: appt.cust })
    } catch (cause) {
      toast.show({
        title: t('Could not confirm the booking'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    }
  }

  /* The count is of what the grid shows: the day, or in the week view the
   * week's placeable bookings. */
  const shownCount = view === 'week' && !isMobile ? rows.filter((appt) => minuteOf(appt) !== null).length : dayRows.length
  const bookedLine = `${t('Bookings')} · ${shownCount}`

  const body = appointments.isError ? (
    <Card>
      {/* The board's load error: the subject in the title and the
       * reassurance line under it, not the server's own wording. */}
      <ErrorState title={t("Couldn't load appointments")} onRetry={() => void appointments.refetch()} />
    </Card>
  ) : appointments.isLoading ? (
    <Card className="p-6">
      <Loading label="Loading appointments..." />
    </Card>
  ) : anyBooking.data?.length === 0 ? (
    /* No booking at all says so in place of the grid: an empty day would look
     * the same as "nothing booked today" and leave the reader paging back and
     * forth for bookings that do not exist. The booking link stays. */
    <Card className="p-6">
      <EmptyState
        icon="CalendarX"
        title={t('No appointments booked yet')}
        description={t('Appointments appear on this calendar as soon as one is booked.')}
        action={
          /* The phone keeps "Book appointment" in its action bar. */
          canCreate && !isMobile ? (
            <Link to="/book-appointment" className={BOOK_LINK}>
              <Icon name="Plus" size={16} />
              {t('Book appointment')}
            </Link>
          ) : undefined
        }
      />
    </Card>
  ) : null

  const panel = (
    <BookingPanel
      appt={selected}
      canEdit={canEdit}
      busy={update.isPending}
      onConfirm={(appt) => void confirmBooking(appt)}
      onOpen={setEditing}
    />
  )

  const editor = editing ? (
    <AppointmentForm
      key={editing._id ?? apptKey(editing)}
      open
      existingRecord={editing}
      onClose={() => setEditing(null)}
    />
  ) : null

  if (isMobile) {
    return (
      <>
        <MobileCalendar
          cursor={cursor}
          openedAt={openedAt}
          onPickDay={showDay}
          rows={rows}
          bays={lanesFor('bay', dayRows, (bays.data ?? []) as readonly ServiceBayRow[], [], t, rtl)}
          state={body}
          canCreate={canCreate}
          canEdit={canEdit}
          busy={update.isPending}
          onConfirm={(appt) => void confirmBooking(appt)}
          onOpen={setEditing}
        />
        {editor}
      </>
    )
  }

  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-5 motion-reduce:animate-none">
      {/* The board's trail, with today's arrivals at its end. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Breadcrumbs separator="slash" items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Appointments' }]} />
        <Link to="/reception-queue" className="ms-auto text-sm font-semibold text-link">
          <Pair en="Today's arrivals" />
        </Link>
      </div>
      <PageHeader
        title="Appointment Schedule"
        titleEn="Appointments"
        subtitle={appointments.isSuccess ? bookedLine : undefined}
        actions={
          <>
        <button
          type="button"
          aria-label={t(view === 'week' ? 'Previous week' : 'Previous day')}
          onClick={() => shift(-1)}
          className={NAV_BUTTON}
        >
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={18} />
        </button>
        <DatePill date={cursor} className="min-w-[190px] items-center" />
        <button
          type="button"
          aria-label={t(view === 'week' ? 'Next week' : 'Next day')}
          onClick={() => shift(1)}
          className={NAV_BUTTON}
        >
          <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={18} />
        </button>
        <Button variant="secondary" className="min-h-11" onClick={() => showDay(new Date())}>
          <Pair en="Today" />
        </Button>
        <Tabs variant="pill" value={view} onChange={(next) => setView(next as 'day' | 'week')}>
          <TabList label="View">
            <Tab id="day">
              <Pair en="Day" />
            </Tab>
            <Tab id="week">
              <Pair en="Week" />
            </Tab>
          </TabList>
        </Tabs>
        {view === 'day' ? (
          <Tabs variant="pill" value={group} onChange={(next) => setGroup(next as Group)}>
            <TabList label="Group by">
              <Tab id="bay">
                <Pair en="Bays" />
              </Tab>
              <Tab id="tech">
                <Pair en="Technicians" />
              </Tab>
            </TabList>
          </Tabs>
        ) : null}
        {/* While the book is empty, its empty state carries the one Book
         * link (the States board); the view keeps one orange action. */}
        {canCreate && anyBooking.data?.length !== 0 ? (
          <Link to="/book-appointment" className={BOOK_LINK}>
            <Icon name="Plus" size={16} />
            <Pair en="Book appointment" />
          </Link>
        ) : null}
          </>
        }
      />

      <Legend />

      {body ?? (
        <div className="flex flex-wrap items-start gap-5">
          <div className="min-w-0 flex-[999_1_640px]">
            <CalendarGrid
              appointments={rows}
              date={cursor}
              view={view}
              lanes={view === 'day' ? lanes : undefined}
              laneOf={group === 'bay' ? bayOf : techOf}
              selectedKey={selectedKey}
              onSelect={(appt) => {
                if (view === 'week') {
                  /* A week block opens its day, where the panel lives. */
                  showDay(apptDate(appt, cursor))
                  setView('day')
                }
                setPickedKey(apptKey(appt))
              }}
            />
          </div>
          <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4" aria-label={t('Selected booking')}>
            {panel}
          </aside>
        </div>
      )}

      {editor}
    </div>
  )
}

/** What each block treatment means, and the now-line. */
function Legend() {
  const { t } = usePreferences()
  const swatch = 'inline-block h-3.5 w-3.5 rounded'
  return (
    <ul className="m-0 flex list-none flex-wrap items-center gap-4 p-0 text-xs text-muted" aria-label={t('Legend')}>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, 'bg-salis-blue')} />
        <Pair en="Completed" />
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, 'border border-salis-blue bg-blue-tint')} />
        <Pair en="Confirmed" />
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, 'border border-dashed border-salis-orange bg-orange-tint')} />
        <Icon name="AlertTriangle" size={12} className="text-orange-ink" />
        <Pair en="Unconfirmed" />
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, 'border border-border bg-chip')} />
        <Pair en="Cancelled" />
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className={cn(swatch, 'border-2 border-dashed border-border')} />
        <Pair en="Bay blocked" />
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="inline-block h-[3px] w-3.5 bg-salis-orange" />
        <Pair en="Now" />
      </li>
    </ul>
  )
}

/** The booking picked on the grid: who, what, when, where, and the one action
 *  its state calls for. */
function BookingPanel({
  appt,
  canEdit,
  busy,
  onConfirm,
  onOpen,
}: {
  appt: Appointment | null
  canEdit: boolean
  busy: boolean
  onConfirm: (appt: Appointment) => void
  onOpen: (appt: Appointment) => void
}) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  if (!appt) {
    return (
      <Card className="flex flex-col items-center gap-2 px-6 py-8 text-center">
        <Icon name="MousePointerClick" size={22} className="text-muted" />
        <p className="m-0 text-sm text-muted">{t('Pick a booking on the schedule to see it here.')}</p>
      </Card>
    )
  }
  const status = statusText(appt.status)
  const tone = statusTone(appt.status)
  return (
    <Card className="flex flex-col gap-3 px-6 py-5">
      {status ? (
        <StatusChip tone={tone} className="self-start" icon={tone === 'attention' ? <Icon name="AlertTriangle" size={12} /> : undefined}>
          {t(status)}
        </StatusChip>
      ) : null}
      <div className="flex flex-col gap-0.5">
        <h2 className="m-0 text-lg font-bold text-heading">{appt.cust}</h2>
        <p className="m-0 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span>{appt.veh}</span>
          {appt.plate ? <PlateTag plate={appt.plate} /> : null}
        </p>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-2.5 text-[13px]">
        <PanelFact label="Time">
          <span dir="ltr" lang="en" className="font-mono font-semibold">{rangeLabel(appt)}</span>
        </PanelFact>
        <PanelFact label="Service">{t(appt.svc)}</PanelFact>
        <PanelFact label="Bay">{appt.bay ? t(appt.bay) : '—'}</PanelFact>
        <PanelFact label="Technician">{appt.tech || t('Unassigned')}</PanelFact>
      </dl>
      <StageAction
        appt={appt}
        canEdit={canEdit}
        busy={busy}
        onConfirm={onConfirm}
        onOpen={onOpen}
        size="lg"
        variant="primary"
        openVariant="primary"
        className="w-full"
      />
      {canEdit ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => navigate('/appointment-reminders')}>
            <Icon name="Bell" size={14} />
            <Pair en="Remind" />
          </Button>
          <Button variant="secondary" onClick={() => onOpen(appt)}>
            <Icon name="CalendarClock" size={14} />
            <Pair en="Reschedule" />
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

function PanelFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted">
        <Pair en={label} />
      </dt>
      <dd className="m-0 mt-0.5 font-semibold text-heading">{children}</dd>
    </div>
  )
}

/** AppointmentsCalendar.Mobile.dc.html — navy header, the week's strip with a
 *  step either way, bay
 *  filter, the day's bookings as cards that open in place, and the booking
 *  link in the action bar. */
function MobileCalendar({
  cursor,
  openedAt,
  onPickDay,
  rows,
  bays,
  state,
  canCreate,
  canEdit,
  busy,
  onConfirm,
  onOpen,
}: {
  cursor: Date
  openedAt: Date
  onPickDay: (day: Date) => void
  rows: readonly Appointment[]
  bays: readonly CalendarLane[]
  state: ReactNode
  canCreate: boolean
  canEdit: boolean
  busy: boolean
  onConfirm: (appt: Appointment) => void
  onOpen: (appt: Appointment) => void
}) {
  const { t, language, rtl } = usePreferences()
  const [bay, setBay] = useState('all')
  /* The card opened or closed by hand, for the day it was on; until then the
   * day's next booking opens. */
  const [touched, setTouched] = useState<{ day: string; key: string | null } | null>(null)
  const [today] = useState(() => new Date())
  const strip = stripDays(cursor, today)
  const moveWeek = (direction: -1 | 1) =>
    onPickDay(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + direction * 7))
  const items = rows
    .filter((appt) => minuteOf(appt) !== null && sameDay(apptDate(appt, cursor), cursor))
    .filter((appt) => bay === 'all' || bayOf(appt) === bay)
    .sort((a, b) => (minuteOf(a) as number) - (minuteOf(b) as number))
  const dual = formatDualDate(cursor)
  const day = isoDay(cursor)
  const open = touched?.day === day ? touched.key : nextBookingKey(items, cursor, openedAt)

  return (
    <PhoneBoard
      title="Appointments"
      subtitle={dual ? <span lang="ar">{dual.hijri}</span> : undefined}
      titleAction={
        <Link
          to="/reception-queue"
          className="inline-flex h-11 items-center rounded-lg px-2 text-[13px] font-semibold text-link no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
        >
          <Pair en="Arrivals" />
        </Link>
      }
      actionBar={
        canCreate ? (
          <Link to="/book-appointment" className={cn(BOOK_LINK, 'h-13 w-full')}>
            <Icon name="Plus" size={18} />
            <Pair en="Book appointment" />
          </Link>
        ) : undefined
      }
    >
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label={t('Previous week')} onClick={() => moveWeek(-1)} className={NAV_BUTTON}>
          <Icon name={rtl ? 'ChevronRight' : 'ChevronLeft'} size={18} />
        </button>
        <span aria-live="polite" className="text-sm font-semibold text-heading">
          {formatDate(cursor, language, { day: 'numeric', month: 'long', year: 'numeric' })}
        </span>
        <button type="button" aria-label={t('Next week')} onClick={() => moveWeek(1)} className={NAV_BUTTON}>
          <Icon name={rtl ? 'ChevronLeft' : 'ChevronRight'} size={18} />
        </button>
      </div>
      <div role="tablist" aria-label={t('Day')} className="flex gap-1">
        {strip.map((day) => {
          const on = sameDay(day, cursor)
          return (
            <button
              key={day.toISOString()}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onPickDay(day)}
              className={cn(
                'flex min-h-[52px] min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-px rounded-lg border px-0 py-1 font-ui',
                on ? 'border-salis-blue bg-salis-blue text-white' : 'border-border bg-card text-body',
              )}
            >
              <span className="max-w-full truncate text-xs font-semibold">
                {sameDay(day, today) ? t('Today') : formatDate(day, language, { weekday: 'short' })}
              </span>
              <span dir="ltr" lang="en" className="font-mono text-[11px]">
                {formatDate(day, 'en', { day: 'numeric' })}
              </span>
            </button>
          )
        })}
      </div>
      {state ? null : (
        <MobileFilterPills
          label="Filter by bay"
          active={bay}
          onPick={setBay}
          pills={[{ id: 'all', label: 'All' }, ...bays.map((lane) => ({ id: lane.key, label: lane.label || 'No bay' }))]}
        />
      )}
      <div className="flex flex-col gap-2.5">
        {state ??
          (items.length === 0 ? (
            <p className="m-0 py-8 text-center text-sm text-muted">{t(bay === 'all' ? 'No bookings on this day' : 'No bookings on this bay')}</p>
          ) : (
            items.map((appt) => {
              const key = apptKey(appt)
              const expanded = open === key
              const tone = statusTone(appt.status)
              const status = statusText(appt.status)
              return (
                <div key={key} className="flex items-start gap-3">
                  <span dir="ltr" className="w-[60px] flex-shrink-0 pt-2.5 font-mono text-xs font-semibold text-muted">
                    {labelOfMinute(minuteOf(appt) as number)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => setTouched({ day, key: expanded ? null : key })}
                      className={cn(
                        'flex w-full cursor-pointer flex-col gap-0.5 px-3.5 py-2.5 text-start font-ui',
                        expanded ? 'rounded-t-[10px]' : 'rounded-[10px]',
                        tone === 'done'
                          ? 'border border-salis-blue bg-salis-blue text-white'
                          : tone === 'progress'
                            ? 'border border-salis-blue bg-blue-tint text-blue-ink'
                            : tone === 'attention'
                              ? 'border border-dashed border-salis-orange bg-orange-tint text-orange-ink'
                              : 'border border-border bg-chip text-muted',
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{appt.cust}</span>
                        {status ? (
                          <span className="flex flex-shrink-0 items-center gap-1 text-xs font-semibold">
                            {tone === 'attention' ? <Icon name="AlertTriangle" size={12} /> : null}
                            {t(status)}
                          </span>
                        ) : null}
                      </span>
                      <span className="truncate text-[13px]">{t(appt.svc)}</span>
                      <span className="text-xs">
                        {appt.bay ? t(appt.bay) : '—'} · <span dir="ltr" lang="en">{rangeLabel(appt)}</span>
                      </span>
                    </button>
                    {expanded ? (
                      <div className="flex flex-col gap-2.5 rounded-b-[10px] border border-t-0 border-border bg-card px-3.5 py-3">
                        <span className="flex flex-wrap items-center gap-2 text-[13px] text-body">
                          {appt.veh}
                          {appt.plate ? <PlateTag plate={appt.plate} /> : null}
                        </span>
                        {/* The board's card action is solid blue: the orange
                         * is the Book bar's, one per view. */}
                        <StageAction
                          appt={appt}
                          canEdit={canEdit}
                          busy={busy}
                          onConfirm={onConfirm}
                          onOpen={onOpen}
                          size="md"
                          variant="blue"
                          openVariant="secondary"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
              )
            })
          ))}
      </div>
    </PhoneBoard>
  )
}

/** What a booking's stage calls for next, as the panel's and the phone
 *  card's main action:
 *  - unconfirmed: confirm it here;
 *  - confirmed and due today: check it in on the arrivals board, where the
 *    arrival is recorded and the job card is opened;
 *  - completed: open the job card it became, found by `filter[appointmentId]`
 *    (DF-007 records which booking a card was opened from);
 *  - anything else, or a completed booking whose card cannot be read: open
 *    the booking itself.
 *  A row with no id to address it by only ever opens the booking. */
type StageStep = { kind: 'confirm' } | { kind: 'check-in' } | { kind: 'job'; jobId: string } | { kind: 'open' }

function useStageStep(appt: Appointment): StageStep {
  const { can } = useSession()
  const id = rowId(appt)
  const completed = appt.status === 'completed'
  const job = useCollection(
    'jobs',
    { filter: { appointmentId: id ?? '' }, pageSize: 1 },
    { enabled: Boolean(id && completed && can('jobcards', 'v')) },
  )
  if (!id) return { kind: 'open' }
  if (appt.status === 'awaiting') return { kind: 'confirm' }
  /* Due today by its own date: an undated row is not assumed to be today's. */
  const dated = Boolean((appt as { scheduledDate?: string | null }).scheduledDate)
  if (appt.status === 'confirmed' && dated && sameDay(apptDate(appt, new Date()), new Date())) return { kind: 'check-in' }
  const jobId = completed ? job.data?.[0]?.id : undefined
  return jobId ? { kind: 'job', jobId } : { kind: 'open' }
}

function StageAction({
  appt,
  canEdit,
  busy,
  onConfirm,
  onOpen,
  size,
  variant,
  openVariant,
  className,
}: {
  appt: Appointment
  canEdit: boolean
  busy: boolean
  onConfirm: (appt: Appointment) => void
  onOpen: (appt: Appointment) => void
  size: 'md' | 'lg'
  variant: 'primary' | 'blue'
  /** Open booking is the fallback, not the next step: the phone card draws it quieter. */
  openVariant: 'primary' | 'secondary'
  className?: string
}) {
  const navigate = useNavigate()
  const step = useStageStep(appt)
  if (step.kind === 'job') {
    return (
      <Button
        size={size}
        variant={variant}
        className={className}
        onClick={() => navigate(`/job-card-detail?id=${encodeURIComponent(step.jobId)}`)}
      >
        <Icon name="ClipboardList" size={16} />
        <Pair en="Open job card" />
      </Button>
    )
  }
  if (!canEdit) return null
  if (step.kind === 'confirm') {
    return (
      <Button size={size} variant={variant} className={className} loading={busy} onClick={() => onConfirm(appt)}>
        <Icon name="CalendarCheck" size={16} />
        <Pair en="Confirm booking" />
      </Button>
    )
  }
  if (step.kind === 'check-in') {
    return (
      <Button size={size} variant={variant} className={className} onClick={() => navigate('/reception-queue')}>
        <Icon name="LogIn" size={16} />
        <Pair en="Check in" />
      </Button>
    )
  }
  return (
    <Button size={size} variant={openVariant} className={className} onClick={() => onOpen(appt)}>
      <Icon name="Pencil" size={16} />
      <Pair en="Open booking" />
    </Button>
  )
}

/** One of the board's paired chrome labels — "حجز موعد · Book appointment" —
 *  in both languages, the session's reading first. The second reading comes
 *  from `tPair` (the chrome map in English, the dictionary in Arabic); a label
 *  with no second reading shows one line rather than the same word twice. Both
 *  readings keep the full colour: fading one drops link text below AA contrast. */
function Pair({ en }: { en: string }) {
  const { tPair, rtl } = usePreferences()
  const pair = tPair(en)
  return (
    <span>
      <span lang={rtl ? 'ar' : 'en'}>{pair.primary}</span>
      {pair.secondary ? (
        <>
          {' · '}
          <span lang={rtl ? 'en' : 'ar'}>{pair.secondary}</span>
        </>
      ) : null}
    </span>
  )
}
