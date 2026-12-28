/** The day's list on Today's arrivals (Arrivals.dc.html): the tickets and the
 *  bookings as one time-ordered table (cards on a phone), the customers'
 *  unconfirmed booking requests, and the actions each line allows. */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { PlateTag } from '@/components/ui/PlateTag'
import { guessJobService, labelOfMinute, parseTimeLabel, type Appointment } from '@/screens/workshop/schedule'
import { AppointmentForm } from '@/screens/workshop/AppointmentForm'
import { cn } from '@/lib/cn'
import { formatDate, formatTime, TIME } from '@/lib/format'
import { useWorkshopTimeZone, workshopMinute } from '@/lib/workshopTimeZone'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useModal } from '@/components/ui/Modal'
import { EmptyState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { useRecord, useUpdate } from '@/data/useCollection'
import {
  appointmentsApi,
  workshopFloorApi,
  type BookingRequest,
  type ExpectedArrival,
  type ReceptionQueueEntry,
  type ReceptionQueueStatus,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { useOpsAction } from './OpsKit'
import { ageLabel } from './floor-time'

const STATUS_LABEL: Record<ReceptionQueueStatus, string> = {
  waiting: 'Waiting',
  called: 'Called',
  served: 'Served',
  left: 'Left',
}

/** The moves the counter offers from each status — the contract's
 *  `RECEPTION_QUEUE_TRANSITIONS`, which the server enforces. */
const NEXT: Record<ReceptionQueueStatus, readonly { to: ReceptionQueueStatus; label: string; icon: string }[]> = {
  waiting: [
    { to: 'called', label: 'Call to counter', icon: 'Megaphone' },
    { to: 'left', label: 'Left', icon: 'LogOut' },
  ],
  called: [
    { to: 'served', label: 'Served', icon: 'CheckCircle' },
    { to: 'waiting', label: 'Back to waiting', icon: 'Undo2' },
    { to: 'left', label: 'Left', icon: 'LogOut' },
  ],
  served: [],
  left: [],
}

/** Ticket status → the design's four chip meanings: a visitor still waiting
 *  wants attention, one at the counter is in progress, served is done. */
const STATUS_TONE: Record<ReceptionQueueStatus, StatusTone> = {
  waiting: 'attention',
  called: 'progress',
  served: 'done',
  left: 'neutral',
}

/** The board's row controls: 44px under a thumb, 40px under a pointer. */
const ROW_BUTTON = 'h-11 desktop:h-10'

/** One line of the day: a ticket, or a booking that has none. */
type ArrivalLine =
  | { kind: 'ticket'; key: string; minute: number; entry: ReceptionQueueEntry }
  | { kind: 'booking'; key: string; minute: number; booking: ExpectedArrival }

/** The board's time order: a booked arrival at its booking time, a walk-in
 *  when they came in on the workshop's clock, a booking with no ticket at its
 *  time. */
export function arrivalLines(
  entries: readonly ReceptionQueueEntry[],
  bookings: readonly ExpectedArrival[],
  timeZone?: string,
): ArrivalLine[] {
  const lines: ArrivalLine[] = [
    ...entries.map((entry) => ({
      kind: 'ticket' as const,
      key: entry.id,
      minute:
        (entry.source === 'appointment' ? parseTimeLabel(entry.appointmentTime ?? undefined) : null) ??
        workshopMinute(timeZone, new Date(entry.arrivedAt)),
      entry,
    })),
    ...bookings.map((booking) => ({
      kind: 'booking' as const,
      key: booking.appointmentId,
      minute: parseTimeLabel(booking.timeLabel) ?? 24 * 60,
      booking,
    })),
  ]
  return lines.sort((a, b) => a.minute - b.minute)
}

/** The phone board's order: what still needs the desk first, then what is
 *  settled, each in time order. */
export function openFirst(lines: readonly ArrivalLine[]): ArrivalLine[] {
  const settled = (line: ArrivalLine) =>
    line.kind === 'ticket'
      ? line.entry.status === 'served' || line.entry.status === 'left'
      : line.booking.state === 'no_show' || line.booking.state === 'arrived'
  return [...lines.filter((line) => !settled(line)), ...lines.filter(settled)]
}

/** The day's list — the board's table on a desktop, its cards on a phone. */
export function ArrivalsList({
  entries,
  bookings,
  mayMove,
  cards,
}: {
  entries: readonly ReceptionQueueEntry[]
  bookings: readonly ExpectedArrival[]
  mayMove: boolean
  cards: boolean
}) {
  const { t } = usePreferences()
  const timeZone = useWorkshopTimeZone()
  if (entries.length === 0 && bookings.length === 0) {
    return (
      <Card>
        <EmptyState icon="Users" title={t('No arrivals today')} description={t("Today's bookings and walk-ins appear here in time order.")} />
      </Card>
    )
  }
  const lines = arrivalLines(entries, bookings, timeZone)
  if (cards) {
    return (
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label={t('Arrivals')}>
        {openFirst(lines).map((line) => (
          <li key={line.key} className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <ArrivalWho line={line} />
                <ArrivalWhat line={line} />
              </div>
              <span dir="ltr" className="flex-shrink-0 font-mono text-sm font-semibold text-heading">
                {lineTime(line)}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ArrivalStatus line={line} />
              <span className="flex-1" />
              <ArrivalActions line={line} mayMove={mayMove} />
            </div>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <Card className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-sm">
        <caption className="sr-only">{t("Today's arrivals")}</caption>
        <thead>
          <tr className="border-0 border-b border-solid border-border bg-page text-xs text-muted dark:bg-chip">
            <ArrivalHead label="Time" />
            <ArrivalHead label="Customer" />
            <ArrivalHead label="Vehicle · Service" />
            <ArrivalHead label="Status" />
            <ArrivalHead label="Action" />
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.key} className="border-0 border-b border-solid border-border last:border-b-0">
              <td className="whitespace-nowrap px-4 py-3 text-start font-mono font-semibold text-heading">
                <bdi dir="ltr">{lineTime(line)}</bdi>
              </td>
              <td className="px-4 py-3">
                <ArrivalWho line={line} />
              </td>
              <td className="px-4 py-3">
                <ArrivalWhat line={line} />
              </td>
              <td className="px-4 py-3">
                <ArrivalStatus line={line} />
              </td>
              <td className="px-4 py-3">
                <ArrivalActions line={line} mayMove={mayMove} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function ArrivalHead({ label }: { label: string }) {
  const { tPair, rtl } = usePreferences()
  const pair = tPair(label)
  return (
    <th scope="col" className="px-4 py-2.5 text-start font-semibold">
      <span className="block text-heading">{pair.primary}</span>
      {pair.secondary ? (
        <span lang={rtl ? 'en' : 'ar'} className="block font-normal">
          {pair.secondary}
        </span>
      ) : null}
    </th>
  )
}

function lineTime(line: ArrivalLine): string {
  if (line.kind === 'booking') return line.booking.timeLabel
  const { entry } = line
  return entry.source === 'appointment' && entry.appointmentTime ? entry.appointmentTime : labelOfMinute(line.minute)
}

/** Who: the name, and the ticket number or the phone under it. */
function ArrivalWho({ line }: { line: ArrivalLine }) {
  const { t } = usePreferences()
  if (line.kind === 'booking') {
    return (
      <div className="min-w-0">
        <p className="m-0 truncate font-semibold text-heading">{line.booking.customerName}</p>
        <p className="m-0 text-xs text-muted">
          {line.booking.phone ? (
            <span dir="ltr" className="font-mono">
              {line.booking.phone}
            </span>
          ) : (
            t('Booked')
          )}
        </p>
      </div>
    )
  }
  const { entry } = line
  const active = entry.status === 'called'
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        dir="ltr"
        className={cn(
          'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg font-mono text-sm font-semibold',
          active ? 'bg-salis-blue text-white' : 'bg-blue-tint text-blue-ink',
        )}
        aria-label={`${t('Ticket')} ${entry.ticketNumber}`}
      >
        {entry.ticketNumber}
      </span>
      <div className="min-w-0">
        <p className="m-0 truncate font-semibold text-heading">{entry.customerName}</p>
        <p className="m-0 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span>{entry.source === 'appointment' ? t('Booked') : t('Walk-in')}</span>
          {entry.phone ? (
            <a dir="ltr" href={`tel:${entry.phone.replace(/\s+/g, '')}`} className="font-mono text-link" aria-label={`${t('Call')} ${entry.customerName}`}>
              {entry.phone}
            </a>
          ) : null}
        </p>
      </div>
    </div>
  )
}

/** What: the vehicle, its plate, and the service or reason. */
function ArrivalWhat({ line }: { line: ArrivalLine }) {
  const { t } = usePreferences()
  const vehicle = line.kind === 'booking' ? line.booking.vehicleLabel : line.entry.vehicleLabel
  const plate = line.kind === 'booking' ? line.booking.plate : line.entry.plate
  const what = line.kind === 'booking' ? t(line.booking.serviceLabel) : line.entry.reason
  return (
    <div className="min-w-0">
      <p className="m-0 flex flex-wrap items-center gap-2 text-heading">
        {vehicle ? <span>{vehicle}</span> : null}
        {plate ? <PlateTag plate={plate} /> : null}
      </p>
      {what ? <p className="m-0 truncate text-xs text-muted">{what}</p> : null}
    </div>
  )
}

/** A booking with no ticket: when it is due, or what became of it. */
function BookingStatus({ booking }: { booking: ExpectedArrival }) {
  const { t } = usePreferences()
  if (booking.state === 'no_show') return <StatusChip tone="hot">{t('No-show')}</StatusChip>
  if (booking.state === 'arrived') return <StatusChip tone="progress">{t('Arrived')}</StatusChip>
  if (booking.state === 'late') {
    return (
      <StatusChip tone="attention">
        {`${t('Late')} · ${ageLabel(booking.lateMinutes ?? 0, t)}`}
      </StatusChip>
    )
  }
  return booking.status === 'awaiting' ? (
    <StatusChip tone="attention">{t('Unconfirmed')}</StatusChip>
  ) : (
    <StatusChip tone="neutral">{t('Expected')}</StatusChip>
  )
}

function ArrivalStatus({ line }: { line: ArrivalLine }) {
  const { t, language } = usePreferences()
  const timeZone = useWorkshopTimeZone()
  if (line.kind === 'booking') return <BookingStatus booking={line.booking} />
  const { entry } = line
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusChip tone={STATUS_TONE[entry.status]}>
        {entry.position ? `${t(STATUS_LABEL[entry.status])} · #${entry.position}` : t(STATUS_LABEL[entry.status])}
      </StatusChip>
      <span className="text-xs text-muted">
        {t('Arrived')} {formatTime(entry.arrivedAt, language, { ...TIME, timeZone })} · {t('Waited')} {ageLabel(entry.waitedMinutes, t)}
      </span>
    </span>
  )
}

function ArrivalActions({ line, mayMove }: { line: ArrivalLine; mayMove: boolean }) {
  if (line.kind === 'booking') return <BookingActions booking={line.booking} />
  return <TicketActions entry={line.entry} mayMove={mayMove} />
}

function TicketActions({ entry, mayMove }: { entry: ReceptionQueueEntry; mayMove: boolean }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const client = useQueryClient()
  const navigate = useNavigate()
  const { run, busy } = useOpsAction(['workshop-floor', 'appointments', 'jobs'])
  const [checkingIn, setCheckingIn] = useState(false)
  /* A called visitor is checked in from here: the card opens with what the
   * ticket already holds, and saving it serves the ticket with the card
   * linked, so the queue and the floor board name the same car. */
  const mayCheckIn = entry.status === 'called' && mayMove && can('jobcards', 'c')
  /* A booking already carries the customer, vehicle, year, plate and assigned
   * technician. Opening the card from the appointment lets the server copy
   * all of them, instead of the counter retyping what the booking knows. */
  const fromAppointment = Boolean(entry.appointmentId && appointmentsApi && can('appointments', 'e'))
  const checkInFromAppointment = async () => {
    const appointmentId = entry.appointmentId
    const api = appointmentsApi
    const floor = workshopFloorApi
    if (!appointmentId || !api || !floor) return
    const job = await run(async () => {
      const saved = await api.openJobCard(appointmentId, {
        service: guessJobService(entry.reason ?? ''),
        ...(entry.reason ? { complaint: entry.reason } : {}),
      })
      await floor.moveTicket(entry.id, 'served', saved._id ?? saved.id)
      return saved
    }, 'Checked in')
    if (!job) return
    await client.invalidateQueries({ queryKey: ['workshop-floor'] })
    navigate(`/job-card-detail?id=${encodeURIComponent(job.id)}`)
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {mayMove
        ? NEXT[entry.status].map((move) => (
            <Button
              key={move.to}
              size="sm"
              className={ROW_BUTTON}
              variant={move.to === 'called' || move.to === 'served' ? 'secondary' : 'ghost'}
              disabled={busy}
              onClick={() => void run(() => workshopFloorApi!.moveTicket(entry.id, move.to), 'Queue updated')}
            >
              <Icon name={move.icon} size={13} aria-hidden />
              {t(move.label)}
            </Button>
          ))
        : null}
      {mayCheckIn ? (
        <Button
          size="sm"
          className={ROW_BUTTON}
          variant="secondary"
          disabled={busy}
          onClick={() => (fromAppointment ? void checkInFromAppointment() : setCheckingIn(true))}
        >
          <Icon name="ClipboardList" size={13} aria-hidden />
          {t('Start check-in')}
        </Button>
      ) : null}
      {entry.status === 'served' && entry.jobCardId ? <OpenJobCard jobCardId={entry.jobCardId} /> : null}
      {checkingIn ? (
        <JobCardForm
          open
          onClose={() => setCheckingIn(false)}
          prefill={{
            customerName: entry.customerName,
            vehicleId: entry.vehicleId ?? undefined,
            complaint: entry.reason ?? undefined,
          }}
          onCreated={async (saved) => {
            await workshopFloorApi!.moveTicket(entry.id, 'served', saved._id ?? saved.id)
            await client.invalidateQueries({ queryKey: ['workshop-floor'] })
          }}
        />
      ) : null}
    </div>
  )
}

/** What a booking with no ticket calls for: take the arrival while it is
 *  open, chase it once it is late, and book it again after a no-show. */
function BookingActions({ booking }: { booking: ExpectedArrival }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const noShow = useNoShow()
  const [moving, setMoving] = useState(false)
  const open = booking.state === 'expected' || booking.state === 'late'
  const mayEdit = can('appointments', 'e')

  if (booking.state === 'arrived') {
    return booking.jobCardId ? <OpenJobCard jobCardId={booking.jobCardId} /> : null
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {open && can('appointments', 'c') ? (
        <Button
          size="sm"
          className={ROW_BUTTON}
          variant="blue"
          disabled={busy}
          onClick={() => void run(() => workshopFloorApi!.arrive(booking.appointmentId), 'Arrival recorded')}
        >
          <Icon name="LogIn" size={13} aria-hidden />
          {t('Mark arrived')}
        </Button>
      ) : null}
      {booking.state === 'expected' && booking.status === 'awaiting' && mayEdit ? (
        <Button size="sm" className={ROW_BUTTON} variant="secondary" onClick={() => navigate('/appointment-reminders')}>
          <Icon name="Bell" size={13} aria-hidden />
          {t('Remind')}
        </Button>
      ) : null}
      {booking.state === 'late' && mayEdit ? (
        <>
          <Button size="sm" className={ROW_BUTTON} variant="secondary" onClick={() => setMoving(true)}>
            <Icon name="CalendarClock" size={13} aria-hidden />
            {t('Reschedule')}
          </Button>
          <Button size="sm" className={ROW_BUTTON} variant="ghost" disabled={noShow.busy} onClick={() => void noShow.mark(booking)}>
            <Icon name="UserX" size={13} aria-hidden />
            {t('No-show')}
          </Button>
        </>
      ) : null}
      {booking.state === 'no_show' && can('appointments', 'c') ? (
        <Button size="sm" className={ROW_BUTTON} variant="secondary" onClick={() => navigate(rebookPath(booking))}>
          <Icon name="CalendarPlus" size={13} aria-hidden />
          {t('Book again')}
        </Button>
      ) : null}
      {booking.phone ? <CallLink name={booking.customerName} phone={booking.phone} /> : null}
      {moving ? <MoveBooking appointmentId={booking.appointmentId} onClose={() => setMoving(false)} /> : null}
    </div>
  )
}

/** A no-show is final, so the customer gets a new booking, with the page
 *  already naming them. */
function rebookPath(booking: ExpectedArrival): string {
  const query = new URLSearchParams({ customerName: booking.customerName, plate: booking.plate })
  if (booking.customerId) query.set('customerId', booking.customerId)
  return `/book-appointment?${query.toString()}`
}

/** Hands the number to the device's own dialer; the app calls nobody. */
function CallLink({ name, phone }: { name: string; phone: string }) {
  const { t } = usePreferences()
  return (
    <a
      href={`tel:${phone.replace(/\s+/g, '')}`}
      aria-label={`${t('Call')} ${name}`}
      className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg border border-solid border-border bg-card text-body hover:bg-row-hover desktop:h-10 desktop:w-10"
    >
      <Icon name="Phone" size={16} aria-hidden />
    </a>
  )
}

function OpenJobCard({ jobCardId }: { jobCardId: string }) {
  const { t } = usePreferences()
  const navigate = useNavigate()
  return (
    <Button
      size="sm"
      className={ROW_BUTTON}
      variant="secondary"
      onClick={() => navigate(`/job-card-detail?id=${encodeURIComponent(jobCardId)}`)}
    >
      <Icon name="ClipboardList" size={13} aria-hidden />
      {t('Open job card')}
    </Button>
  )
}

/** Marks a booking the customer did not keep. Nothing leaves that state
 *  (`APPOINTMENT_STATUS_TRANSITIONS`), so it is asked first. */
function useNoShow() {
  const { t } = usePreferences()
  const { confirm } = useModal()
  const update = useUpdate('appointments')
  const { run, busy } = useOpsAction(['workshop-floor'])
  async function mark(booking: ExpectedArrival) {
    const agreed = await confirm({
      title: t('Mark as a no-show?'),
      description: `${booking.customerName} — ${t('This cannot be undone. To see them another day, make a new booking.')}`,
      icon: 'UserX',
      confirmLabel: t('Mark no-show'),
      variant: 'lifecycle',
    })
    if (!agreed) return
    await run(
      () => update.mutateAsync({ id: booking.appointmentId, patch: { status: 'no-show' } as Partial<Appointment> }),
      'Marked as a no-show',
    )
  }
  return { mark, busy }
}

/** The booking's own form, opened on the record the line names. */
function MoveBooking({ appointmentId, onClose }: { appointmentId: string; onClose: () => void }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const booking = useRecord('appointments', appointmentId)
  const missing = !booking.isLoading && !booking.data
  useEffect(() => {
    if (!missing) return
    toast.show({ title: t('Could not open the booking'), error: true })
    onClose()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the read ends with no booking
  }, [missing])
  if (!booking.data) return null
  return (
    <AppointmentForm
      open
      existingRecord={booking.data as Appointment}
      onClose={() => {
        void client.invalidateQueries({ queryKey: ['workshop-floor'] })
        onClose()
      }}
    />
  )
}

/** Bookings customers made in their own account that nobody has confirmed. */
export function BookingRequests({ requests, total }: { requests: readonly BookingRequest[]; total: number }) {
  const { t } = usePreferences()
  if (requests.length === 0) {
    return (
      <Card>
        <EmptyState
          icon="CalendarCheck"
          title={t('No online requests')}
          description={t('A booking a customer makes in the customer app waits here until you accept it.')}
        />
      </Card>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t('Online requests')}>
        {requests.map((request) => (
          <RequestCard key={request.appointmentId} request={request} />
        ))}
      </ul>
      {total > requests.length ? (
        <p className="m-0 text-sm text-muted">
          {t('Showing the {n} soonest of {total}.').replace('{n}', String(requests.length)).replace('{total}', String(total))}
        </p>
      ) : null}
    </div>
  )
}

function RequestCard({ request }: { request: BookingRequest }) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const update = useUpdate('appointments')
  const { run, busy } = useOpsAction(['workshop-floor'])
  const [moving, setMoving] = useState(false)
  const day = formatDate(`${request.scheduledDate}T12:00:00+03:00`, language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-solid border-border bg-card p-3.5 desktop:flex-row desktop:flex-wrap desktop:items-center desktop:gap-4 desktop:px-6 desktop:py-5">
      <div className="flex min-w-0 flex-col gap-0.5 desktop:flex-[1_1_260px]">
        <p className="m-0 text-base font-semibold text-heading">
          {request.customerName}
          <span className="text-xs font-normal text-muted">{` · ${t('Customer app')}`}</span>
        </p>
        <p className="m-0 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span>{request.vehicleLabel}</span>
          <PlateTag plate={request.plate} />
        </p>
        <p className="m-0 text-[13px] text-body">{t(request.serviceLabel)}</p>
        {request.note ? <p className="m-0 text-[13px] text-body [overflow-wrap:anywhere]">“{request.note}”</p> : null}
      </div>
      <div className="flex flex-col gap-0.5 desktop:items-end">
        <span className="text-xs text-muted">{t('Requested time')}</span>
        <span className="text-sm font-semibold text-heading">
          {day} · <bdi dir="ltr">{request.timeLabel}</bdi>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {can('appointments', 'e') ? (
          <>
            <Button
              variant="blue"
              className="flex-1 desktop:flex-none"
              disabled={busy}
              onClick={() =>
                void run(
                  () =>
                    update.mutateAsync({
                      id: request.appointmentId,
                      patch: { status: 'confirmed' } as Partial<Appointment>,
                    }),
                  'Booking confirmed',
                )
              }
            >
              {t('Accept')}
            </Button>
            <Button variant="secondary" className="flex-1 desktop:flex-none" onClick={() => setMoving(true)}>
              {t('Change time')}
            </Button>
          </>
        ) : null}
        {request.phone ? <CallLink name={request.customerName} phone={request.phone} /> : null}
      </div>
      {moving ? <MoveBooking appointmentId={request.appointmentId} onClose={() => setMoving(false)} /> : null}
    </li>
  )
}
