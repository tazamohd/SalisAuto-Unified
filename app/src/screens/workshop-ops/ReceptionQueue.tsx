import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { PlateTag } from '@/components/ui/PlateTag'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { useMobileAppBar } from '@/components/shell/MobileAppBar'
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

/** Reception queue (CC-10) — walk-in intake and the waiting order.
 *
 *  A walk-in is taken here; a booked customer is taken from their appointment
 *  ("Mark arrived"), so their name, vehicle and plate are the booking's, not
 *  retyped. Both get a ticket number that counts per branch per day — the
 *  number the counter calls out and the waiting-room board shows, so no name
 *  is ever called across the lobby. The waiting order is arrival order.
 *
 *  The waiting-room board links are managed at the foot of the page: each one
 *  is shown once, when it is made, and can be revoked at any time. */
export function ReceptionQueue() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  useMobileAppBar({ title: t('Reception Queue') })
  const queue = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: () => workshopFloorApi!.queue(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 30_000,
  })

  const page = (children: ReactNode) => (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reception Queue"
        titleEn="Arrivals"
        subtitle="Walk-ins, arrivals and the waiting order"
        compact={isMobile}
        breadcrumb={isMobile ? undefined : [{ label: 'Dashboard', to: '/dashboard' }, { label: 'Reception Queue' }]}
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
      <QueueList entries={entries} mayMove={can('appointments', 'e')} />
      {can('appointments', 'c') ? (
        <>
          <ExpectedList expected={expected} />
          <WalkInForm />
        </>
      ) : null}
      <DisplaysPanel mayManage={can('appointments', 'e')} />
    </>,
  )
}

function QueueList({ entries, mayMove }: { entries: readonly ReceptionQueueEntry[]; mayMove: boolean }) {
  const { t } = usePreferences()
  const live = entries.filter((e) => e.status === 'waiting' || e.status === 'called')
  const done = entries.filter((e) => e.status === 'served' || e.status === 'left')
  if (entries.length === 0) {
    return (
      <Card>
        <EmptyState icon="Users" title={t('Nobody is waiting')} description={t('Walk-ins and arrivals appear here in the order they came in.')} />
      </Card>
    )
  }
  return (
    <Section title="Waiting order">
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {[...live, ...done].map((entry) => (
          <QueueRow key={entry.id} entry={entry} mayMove={mayMove} />
        ))}
      </ul>
    </Section>
  )
}

function QueueRow({ entry, mayMove }: { entry: ReceptionQueueEntry; mayMove: boolean }) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const navigate = useNavigate()
  const client = useQueryClient()
  const { run, busy } = useOpsAction(['workshop-floor'])
  const [checkingIn, setCheckingIn] = useState(false)
  const active = entry.status === 'called'
  /* A called visitor is checked in from here: the card opens with what the
   * ticket already holds, and saving it serves the ticket with the card
   * linked, so the queue and the floor board name the same car. */
  const mayCheckIn = active && mayMove && can('jobcards', 'c')
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <span
          dir="ltr"
          className={cn(
            'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg font-mono text-lg font-semibold',
            active ? 'bg-salis-blue text-white' : 'bg-blue-tint text-blue-ink',
          )}
        >
          {entry.ticketNumber}
        </span>
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-semibold text-heading">
            {entry.customerName}
            {entry.plate ? <PlateTag plate={entry.plate} className="ms-2" /> : null}
          </p>
          <p className="m-0 truncate text-xs text-muted">
            {entry.source === 'appointment' ? `${t('Booked')} ${entry.appointmentTime ?? ''}` : t('Walk-in')}
            {entry.reason ? ` · ${entry.reason}` : ''}
          </p>
          <p className="m-0 text-xs text-muted">
            {t('Arrived')} {when(entry.arrivedAt, language)} · {t('Waited')} {ageLabel(entry.waitedMinutes, t)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip tone={STATUS_TONE[entry.status]}>
          {entry.position ? `${t(STATUS_LABEL[entry.status])} · #${entry.position}` : t(STATUS_LABEL[entry.status])}
        </StatusChip>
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
      </div>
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
    </li>
  )
}

function ExpectedList({ expected }: { expected: readonly ExpectedArrival[] }) {
  const { t } = usePreferences()
  const { run, busy } = useOpsAction(['workshop-floor'])
  return (
    <Section title="Bookings still expected today">
      {expected.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t('Every booking for today has arrived or been closed.')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {expected.map((booking) => (
            <li key={booking.appointmentId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
              <div className="min-w-0">
                <p className="m-0 text-sm font-semibold text-heading">
                  <span dir="ltr" className="font-mono">{booking.timeLabel}</span> · {booking.customerName}
                </p>
                <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{booking.vehicleLabel}</span>
                  {booking.plate ? <PlateTag plate={booking.plate} /> : null}
                  <span>{booking.serviceLabel}</span>
                </p>
              </div>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run(() => workshopFloorApi!.arrive(booking.appointmentId), 'Arrival recorded')}>
                <Icon name="LogIn" size={13} aria-hidden />
                {t('Mark arrived')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Section>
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
