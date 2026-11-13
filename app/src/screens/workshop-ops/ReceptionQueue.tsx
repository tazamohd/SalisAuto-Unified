// Design: project/workshop-flow/Arrivals.dc.html
import { useId, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { PlateTag } from '@/components/ui/PlateTag'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobileActionBar, MobileSubHeader } from '@/components/shell/MobileShell'
import { useMobileNav } from '@/components/shell/mobile-chrome'
import { labelOfMinute, parseTimeLabel } from '@/screens/workshop/schedule'
import { useIsMobile } from '@/lib/useMediaQuery'
import { cn } from '@/lib/cn'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import {
  workshopFloorApi,
  type ExpectedArrival,
  type ReceptionQueueEntry,
  type ReceptionQueueStatus,
  type WaitingRoomDisplay,
} from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'
import { JobCardForm } from '@/screens/workshop/JobCardForm'
import { Labeled, useOpsAction, when } from './OpsKit'
import { ageLabel } from './floor-time'

const QUEUE_KEY = ['workshop-floor', 'reception-queue'] as const
const DISPLAYS_KEY = ['workshop-floor', 'waiting-room-displays'] as const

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

/** A titled card: «عنوان · English» section heading over the body. `title` is
 *  an English source string, translated here. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const { t, rtl } = usePreferences()
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border px-6 py-4">
        <h2 className="m-0 font-display text-base font-bold leading-6 text-heading desktop:text-xl desktop:leading-7">
          {t(title)}
          {rtl ? <span lang="en" className="font-ui text-sm font-normal text-muted">{` · ${title}`}</span> : null}
        </h2>
      </div>
      <div className="p-4 desktop:p-6">{children}</div>
    </Card>
  )
}

/** Reception queue (CC-10) — the Workshop Flow "Today's arrivals" board
 *  (Arrivals.dc.html): who is booked in today, who has arrived, and the
 *  waiting order.
 *
 *  A walk-in is taken here; a booked customer is taken from their appointment
 *  ("Mark arrived"), so their name, vehicle and plate are the booking's, not
 *  retyped. Both get a ticket number that counts per branch per day — the
 *  number the counter calls out and the waiting-room board shows, so no name
 *  is ever called across the lobby.
 *
 *  The board's table is one list of the day: every ticket and every booking
 *  still expected, in time order — a booked arrival at its booking time, a
 *  walk-in at the time they came in. Its action column is the move each row
 *  allows: Mark arrived for an expected booking, the queue moves for a
 *  ticket, Start check-in once called, Open job card once served.
 *
 *  Left out because nothing supplies them: the board's "Online requests" tab
 *  with Accept / Suggest time (no booking-request source exists — a booking
 *  made in the customer app is an appointment like any other, and a WhatsApp
 *  request is G-18), "late" and "no-show" as live states (the queue has no
 *  grace rule; a no-show is marked on the booking), and Remind / Reschedule on
 *  a missed booking (done from the schedule). See WAVE-0's appointments gap
 *  list. A ticket's phone is a `tel:` link, which hands the number to the
 *  device's own dialer and calls nothing.
 *
 *  The waiting-room board links are managed at the foot of the page: each one
 *  is shown once, when it is made, and can be revoked at any time.
 *
 *  Phone: `MobileSubHeader` back to the schedule, one scroller of cards, and
 *  "Walk-in check-in" in the action bar, which takes the counter to the
 *  walk-in form. `/reception-queue` is in `OWNS_MOBILE_CHROME`. */
export function ReceptionQueue() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const openNav = useMobileNav()
  const walkInId = useId()
  const queue = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: () => workshopFloorApi!.queue(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 30_000,
  })
  const mayCreate = can('appointments', 'c')

  const page = (children: ReactNode) =>
    isMobile ? (
      <>
        <MobileSubHeader
          backTo="/appointment-calendar"
          title="Today's arrivals"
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
        {/* The only scrolling region; `min-h-0` keeps the action bar on screen. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 ps-[calc(1rem+var(--safe-start))] pe-[calc(1rem+var(--safe-end))]">
          {children}
        </div>
        {mayCreate && workshopFloorApi !== null ? (
          <MobileActionBar
            primary={
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  const target = document.getElementById(walkInId)
                  target?.scrollIntoView({ block: 'start' })
                  target?.querySelector('input')?.focus()
                }}
              >
                <Icon name="UserPlus" size={18} aria-hidden />
                {t('Walk-in check-in')}
              </Button>
            }
          />
        ) : null}
      </>
    ) : (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Today's arrivals"
          titleEn="Today's arrivals"
          subtitle="Walk-ins, arrivals and the waiting order"
          breadcrumb={[{ label: 'Appointments', to: '/appointment-calendar' }, { label: 'Arrivals' }]}
          primaryAction={
            mayCreate ? (
              <Link
                to="/book-appointment"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-salis-orange px-5 font-action text-[14px] font-semibold text-on-orange no-underline hover:no-underline hover:brightness-[.96]"
              >
                <Icon name="Plus" size={16} aria-hidden />
                {t('Book appointment')}
              </Link>
            ) : undefined
          }
        />
        {children}
      </div>
    )

  if (workshopFloorApi === null) {
    return page(
      <ApiRequiredNotice
        icon="Users"
        title="The reception queue needs the live API"
        description="Ticket numbers are handed out by the database so that two counters never call the same one; they cannot be numbered from fixtures."
        endpoint="reception/queue"
      />,
    )
  }
  if (queue.isLoading) return page(<Card><Loading label={t('Reading the queue…')} /></Card>)
  if (queue.isError || !queue.data) {
    return page(
      <Card>
        <ErrorState title={t('Could not read the queue')} description={queue.error?.message} onRetry={() => void queue.refetch()} />
      </Card>,
    )
  }

  const { entries, expected } = queue.data
  const count = (status: ReceptionQueueStatus) => entries.filter((e) => e.status === status).length
  return page(
    <>
      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        <KpiCard label={t('Waiting')} labelEn="Waiting" value={String(count('waiting'))} tone={count('waiting') > 0 ? 'attention' : 'default'} />
        <KpiCard label={t('Called')} labelEn="Called" value={String(count('called'))} />
        <KpiCard label={t('Served today')} labelEn="Served today" value={String(count('served'))} />
        <KpiCard label={t('Bookings still expected')} labelEn="Bookings still expected" value={String(expected.length)} />
      </KpiGrid>
      <ArrivalsList
        entries={entries}
        expected={mayCreate ? expected : []}
        mayMove={can('appointments', 'e')}
        cards={isMobile}
      />
      {mayCreate ? (
        <div id={walkInId} className="scroll-mt-4">
          <WalkInForm />
        </div>
      ) : null}
      <DisplaysPanel mayManage={can('appointments', 'e')} />
    </>,
  )
}

/** One line of the day: a ticket, or a booking that has not arrived yet. */
type ArrivalLine =
  | { kind: 'ticket'; key: string; minute: number; entry: ReceptionQueueEntry }
  | { kind: 'expected'; key: string; minute: number; booking: ExpectedArrival }

/** Minutes past midnight for an ISO instant, in the counter's own clock. */
function minuteOfInstant(iso: string): number {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? 0 : date.getHours() * 60 + date.getMinutes()
}

/** The board's time order: a booked arrival at its booking time, a walk-in
 *  when they came in, an expected booking at its time. */
export function arrivalLines(
  entries: readonly ReceptionQueueEntry[],
  expected: readonly ExpectedArrival[],
): ArrivalLine[] {
  const lines: ArrivalLine[] = [
    ...entries.map((entry) => ({
      kind: 'ticket' as const,
      key: entry.id,
      minute:
        (entry.source === 'appointment' ? parseTimeLabel(entry.appointmentTime ?? undefined) : null) ??
        minuteOfInstant(entry.arrivedAt),
      entry,
    })),
    ...expected.map((booking) => ({
      kind: 'expected' as const,
      key: booking.appointmentId,
      minute: parseTimeLabel(booking.timeLabel) ?? 24 * 60,
      booking,
    })),
  ]
  return lines.sort((a, b) => a.minute - b.minute)
}

/** The day's list — the board's table on a desktop, its cards on a phone. */
function ArrivalsList({
  entries,
  expected,
  mayMove,
  cards,
}: {
  entries: readonly ReceptionQueueEntry[]
  expected: readonly ExpectedArrival[]
  mayMove: boolean
  cards: boolean
}) {
  const { t } = usePreferences()
  if (entries.length === 0 && expected.length === 0) {
    return (
      <Card>
        <EmptyState icon="Users" title={t('Nobody is waiting')} description={t('Walk-ins and arrivals appear here in the order they came in.')} />
      </Card>
    )
  }
  const lines = arrivalLines(entries, expected)
  if (cards) {
    return (
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label={t('Arrivals')}>
        {lines.map((line) => (
          <li key={line.key} className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3.5">
            <div className="flex items-start justify-between gap-3">
              <ArrivalWho line={line} />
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
              <td dir="ltr" className="whitespace-nowrap px-4 py-3 text-start font-mono font-semibold text-heading">
                {lineTime(line)}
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
  const { tPair } = usePreferences()
  const pair = tPair(label)
  return (
    <th scope="col" className="px-4 py-2.5 text-start font-semibold">
      <span className="block text-heading">{pair.primary}</span>
      {pair.secondary ? <span className="block font-normal">{pair.secondary}</span> : null}
    </th>
  )
}

function lineTime(line: ArrivalLine): string {
  if (line.kind === 'expected') return line.booking.timeLabel
  const { entry } = line
  return entry.source === 'appointment' && entry.appointmentTime ? entry.appointmentTime : labelOfMinute(line.minute)
}

/** Who: the name, and the ticket number or the phone under it. */
function ArrivalWho({ line }: { line: ArrivalLine }) {
  const { t } = usePreferences()
  if (line.kind === 'expected') {
    return (
      <div className="min-w-0">
        <p className="m-0 truncate font-semibold text-heading">{line.booking.customerName}</p>
        <p className="m-0 text-xs text-muted">{t('Booked')}</p>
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
  const vehicle = line.kind === 'expected' ? line.booking.vehicleLabel : line.entry.vehicleLabel
  const plate = line.kind === 'expected' ? line.booking.plate : line.entry.plate
  const what = line.kind === 'expected' ? line.booking.serviceLabel : line.entry.reason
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

function ArrivalStatus({ line }: { line: ArrivalLine }) {
  const { t, language } = usePreferences()
  if (line.kind === 'expected') return <StatusChip tone="neutral">{t('Expected')}</StatusChip>
  const { entry } = line
  return (
    <span className="flex flex-col items-start gap-0.5">
      <StatusChip tone={STATUS_TONE[entry.status]}>
        {entry.position ? `${t(STATUS_LABEL[entry.status])} · #${entry.position}` : t(STATUS_LABEL[entry.status])}
      </StatusChip>
      <span className="text-xs text-muted">
        {t('Arrived')} {when(entry.arrivedAt, language)} · {t('Waited')} {ageLabel(entry.waitedMinutes, t)}
      </span>
    </span>
  )
}

function ArrivalActions({ line, mayMove }: { line: ArrivalLine; mayMove: boolean }) {
  if (line.kind === 'expected') return <ExpectedAction booking={line.booking} />
  return <TicketActions entry={line.entry} mayMove={mayMove} />
}

function TicketActions({ entry, mayMove }: { entry: ReceptionQueueEntry; mayMove: boolean }) {
  const { t } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const client = useQueryClient()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const [checkingIn, setCheckingIn] = useState(false)
  /* A called visitor is checked in from here: the card opens with what the
   * ticket already holds, and saving it serves the ticket with the card
   * linked, so the queue and the floor board name the same car. */
  const mayCheckIn = entry.status === 'called' && mayMove && can('jobcards', 'c')
  return (
    <div className="flex flex-wrap items-center gap-2">
      {mayMove
        ? NEXT[entry.status].map((move) => (
            <Button
              key={move.to}
              size="sm"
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
        <Button size="sm" variant="secondary" onClick={() => setCheckingIn(true)}>
          <Icon name="ClipboardList" size={13} aria-hidden />
          {t('Start check-in')}
        </Button>
      ) : null}
      {entry.status === 'served' && entry.jobCardId ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => navigate(`/job-card-detail?id=${encodeURIComponent(entry.jobCardId ?? '')}`)}
        >
          <Icon name="ClipboardList" size={13} aria-hidden />
          {t('Open job card')}
        </Button>
      ) : null}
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

/** The board's "Check in" for a booking that is due: it takes the arrival
 *  from the appointment and hands out the ticket. */
function ExpectedAction({ booking }: { booking: ExpectedArrival }) {
  const { t } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={busy}
      onClick={() => void run(() => workshopFloorApi!.arrive(booking.appointmentId), 'Arrival recorded')}
    >
      <Icon name="LogIn" size={13} aria-hidden />
      {t('Mark arrived')}
    </Button>
  )
}

function WalkInForm() {
  const { t } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const blank = { customerName: '', phone: '', plate: '', vehicleLabel: '', reason: '' }
  const [form, setForm] = useState(blank)
  const set = (key: keyof typeof blank) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  async function submit() {
    const optional = Object.fromEntries(
      (['phone', 'plate', 'vehicleLabel', 'reason'] as const).filter((k) => form[k].trim()).map((k) => [k, form[k].trim()]),
    )
    const entry = await run(() => workshopFloorApi!.addWalkIn({ customerName: form.customerName.trim(), ...optional }), 'Walk-in added')
    if (entry) setForm(blank)
  }

  return (
    <Section title="Add a walk-in">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Labeled label={t('Customer name')}>
          <Input value={form.customerName} maxLength={160} onChange={set('customerName')} aria-label={t('Customer name')} />
        </Labeled>
        <Labeled label={t('Phone')}>
          <Input value={form.phone} maxLength={32} dir="ltr" onChange={set('phone')} aria-label={t('Phone')} />
        </Labeled>
        <Labeled label={t('Plate')}>
          <Input value={form.plate} maxLength={16} dir="ltr" onChange={set('plate')} aria-label={t('Plate')} />
        </Labeled>
        <Labeled label={t('Vehicle')}>
          <Input value={form.vehicleLabel} maxLength={160} onChange={set('vehicleLabel')} aria-label={t('Vehicle')} />
        </Labeled>
        <Labeled label={t('Reason for visit')}>
          <Input value={form.reason} maxLength={500} onChange={set('reason')} aria-label={t('Reason for visit')} />
        </Labeled>
      </div>
      <div className="mt-3 flex justify-end">
        <Button disabled={busy || !form.customerName.trim()} onClick={() => void submit()}>
          <Icon name="UserPlus" size={14} aria-hidden />
          {t('Add to queue')}
        </Button>
      </div>
    </Section>
  )
}

/** The waiting-room board links. A new link's URL is shown once — the server
 *  keeps only its hash — and every link can be revoked, which the board
 *  notices on its next refresh. */
function DisplaysPanel({ mayManage }: { mayManage: boolean }) {
  const { t } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const [label, setLabel] = useState('')
  const [fresh, setFresh] = useState<string | null>(null)
  const displays = useQuery({ queryKey: DISPLAYS_KEY, queryFn: () => workshopFloorApi!.displays() })

  async function create() {
    const made = await run(() => workshopFloorApi!.createDisplay(label.trim()), 'Display link created')
    if (made) {
      setFresh(`${window.location.origin}/waiting-room?token=${encodeURIComponent(made.token)}`)
      setLabel('')
    }
  }

  return (
    <Section title="Waiting-room displays">
      <p className="m-0 mb-3 text-sm text-muted">
        {t('A display shows job codes, stages and ticket numbers only — never a name or a plate.')}
      </p>
      {fresh ? (
        <div className="mb-3 flex flex-col gap-2 rounded-lg border border-blue-tint-border bg-blue-tint p-3">
          <p className="m-0 text-sm font-semibold text-blue-ink">{t('Open this link on the lobby screen. It is shown only once.')}</p>
          <code dir="ltr" className="break-all text-[12px] text-body">{fresh}</code>
          <div>
            <Button size="sm" variant="secondary" onClick={() => void navigator.clipboard?.writeText(fresh)}>
              <Icon name="Copy" size={13} aria-hidden />
              {t('Copy link')}
            </Button>
          </div>
        </div>
      ) : null}
      {displays.isLoading ? <Loading label={t('Reading the displays…')} /> : null}
      {displays.isError ? <ErrorState title={t('Could not read the displays')} description={displays.error?.message} onRetry={() => void displays.refetch()} /> : null}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {(displays.data?.rows ?? []).map((display) => (
          <DisplayRow key={display.id} display={display} mayManage={mayManage} />
        ))}
      </ul>
      {mayManage ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <Labeled label={t('Display name')}>
            <Input value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} aria-label={t('Display name')} />
          </Labeled>
          <Button variant="secondary" disabled={busy || !label.trim()} onClick={() => void create()}>
            <Icon name="Monitor" size={14} aria-hidden />
            {t('Create display link')}
          </Button>
        </div>
      ) : null}
    </Section>
  )
}

function DisplayRow({ display, mayManage }: { display: WaitingRoomDisplay; mayManage: boolean }) {
  const { t, language } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const [reason, setReason] = useState('')
  const revoked = display.revokedAt !== null
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
      <div className="min-w-0">
        <p className="m-0 text-sm font-semibold text-heading">{display.label}</p>
        <p className="m-0 text-xs text-muted">
          {revoked
            ? `${t('Revoked')} ${when(display.revokedAt, language)} · ${display.revokeReason ?? ''}`
            : `${t('Active since')} ${when(display.createdAt, language)}`}
        </p>
      </div>
      {mayManage && !revoked ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder={t('Why revoke it?')} aria-label={t('Why revoke it?')} />
          <Button
            size="sm"
            variant="secondary"
            disabled={busy || !reason.trim()}
            onClick={() => void run(() => workshopFloorApi!.revokeDisplay(display.id, reason.trim()), 'Display link revoked')}
          >
            <Icon name="XCircle" size={13} aria-hidden />
            {t('Revoke')}
          </Button>
        </div>
      ) : (
        <StatusChip tone={revoked ? 'attention' : 'progress'}>{revoked ? t('Revoked') : t('Active')}</StatusChip>
      )}
    </li>
  )
}
