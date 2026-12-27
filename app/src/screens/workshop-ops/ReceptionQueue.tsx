// Design: project/workshop-flow/Arrivals.dc.html
import { useId, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { StatusChip } from '@/components/ui/StatusChip'
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/Tabs'
import { cn } from '@/lib/cn'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { PhoneBoard } from '@/components/shell/BoardPage'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDualDate, formatTime, TIME } from '@/lib/format'
import { useWorkshopTimeZone } from '@/lib/workshopTimeZone'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { ErrorState, Loading } from '@/components/ui/States'
import { workshopFloorApi, type ReceptionQueueStatus, type WaitingRoomDisplay } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'
import { ArrivalsList, BookingRequests } from './arrivals-parts'
import { Labeled, useOpsAction, when } from './OpsKit'

const QUEUE_KEY = ['workshop-floor', 'reception-queue'] as const
const DISPLAYS_KEY = ['workshop-floor', 'waiting-room-displays'] as const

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
 *  The figures and the list count the day's bookings as the server reads them
 *  (`arrivalStateOf`): arrived, expected, late, or marked a no-show. The list
 *  is every ticket and every booking without one, in time order — a booked
 *  arrival at its booking time, a walk-in at the time they came in — and its
 *  action column is the move each row allows.
 *
 *  "Online requests" are the bookings customers made in their own account that
 *  nobody has confirmed. Accept confirms one; Change time opens the booking's
 *  form, because no message carries a suggested time to the customer and back.
 *  A phone is a `tel:` link, which hands the number to the device's own dialer
 *  and calls nothing. What the board draws and this leaves out is listed in
 *  WAVE-0, *Screens — Arrivals*.
 *
 *  The waiting-room board links are managed at the foot of the page: each one
 *  is shown once, when it is made, and can be revoked at any time.
 *
 *  Phone: the shell's app bar titled «Today's arrivals», `PhoneBoard`'s `h1`
 *  over the cards, and "Walk-in check-in" in a `BottomActionBar`, which takes
 *  the counter to the walk-in form. */
export function ReceptionQueue() {
  const { t, language, rtl } = usePreferences()
  const { can } = useSession()
  const [params, setParams] = useSearchParams()
  const isMobile = useIsMobile()
  const walkInId = useId()
  const queue = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: () => workshopFloorApi!.queue(),
    enabled: workshopFloorApi !== null,
    refetchInterval: 30_000,
  })
  const mayCreate = can('appointments', 'c')
  const view = params.get('view') === 'requests' ? 'requests' : 'arrivals'
  const show = (next: string) => setParams(next === 'requests' ? { view: next } : {}, { replace: true })
  const timeZone = useWorkshopTimeZone()
  /* The day the server counted and the moment it counted it. */
  const asOf = queue.data ? formatDualDate(queue.data.generatedAt) : null
  const clock = queue.data ? formatTime(queue.data.generatedAt, language, { ...TIME, timeZone }) : ''
  const readAt = asOf ? `${rtl ? asOf.hijri : asOf.gregorian} · ${clock}` : undefined

  const page = (children: ReactNode) =>
    isMobile ? (
      <PhoneBoard
        title="Today's arrivals"
        subtitle={readAt}
        actionBar={
          mayCreate && workshopFloorApi !== null ? (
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
          ) : undefined
        }
      >
        {children}
      </PhoneBoard>
    ) : (
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Today's arrivals"
          titleEn="Today's arrivals"
          subtitle={readAt ?? 'Walk-ins, arrivals and the waiting order'}
          breadcrumb={[{ label: 'Appointments', to: '/appointment-calendar' }, { label: "Today's arrivals" }]}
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
        title="The reception queue needs the live server"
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

  const { entries, expected, settled, figures, requests } = queue.data
  const count = (status: ReceptionQueueStatus) => entries.filter((e) => e.status === status).length
  const tile = isMobile ? { dense: true } : {}
  /* On a phone the two tabs share the width. */
  const wideTab = isMobile ? 'flex-1 justify-center' : undefined
  /* The page's direction, not the tile's fixed left-to-right: "late / no-show"
   * puts its two numbers under their two words in Arabic as well. */
  const figure = (value: number | string, colour = '') => (
    <span dir={rtl ? 'rtl' : 'ltr'} className={cn('whitespace-nowrap', isMobile ? '' : 'text-[26px] leading-8', colour)}>
      {value}
    </span>
  )
  return page(
    <>
      <KpiGrid label="Key figures" className={isMobile ? 'grid-cols-2 gap-2' : 'lg:grid-cols-3 xl:grid-cols-5'}>
        <KpiCard label={t('Booked')} labelEn="Booked" value={figure(figures.booked)} {...tile} />
        <KpiCard label={t('Arrived')} labelEn="Arrived" value={figure(figures.arrived, 'text-blue-ink')} {...tile} />
        <KpiCard label={t('Expected')} labelEn="Expected" value={figure(figures.expected)} {...tile} />
        <KpiCard
          label={t('Late / no-show')}
          labelEn="Late / no-show"
          value={figure(`${figures.late} / ${figures.noShow}`)}
          tone={figures.late + figures.noShow > 0 ? 'attention' : 'default'}
          {...tile}
        />
        {isMobile ? null : (
          <KpiCard
            label={t('Online requests')}
            labelEn="Online requests"
            value={figure(figures.requests, figures.requests > 0 ? 'text-orange-ink' : '')}
            to="/reception-queue?view=requests"
          />
        )}
      </KpiGrid>
      <Tabs value={view} onChange={show} variant="pill" className="flex flex-col gap-4">
        <TabList label="View">
          <Tab id="arrivals" className={wideTab}>{t('Arrivals')}</Tab>
          <Tab id="requests" className={wideTab}>
            {t('Online requests')} <bdi>({figures.requests})</bdi>
          </Tab>
        </TabList>
        <TabPanel id="arrivals" className="flex flex-col gap-3">
          <p className="m-0 text-sm text-muted">
            {t('Waiting')} <bdi className="font-mono font-semibold text-heading">{count('waiting')}</bdi>
            {' · '}
            {t('Called')} <bdi className="font-mono font-semibold text-heading">{count('called')}</bdi>
          </p>
          <ArrivalsList
            entries={entries}
            bookings={[...expected, ...settled]}
            mayMove={can('appointments', 'e')}
            cards={isMobile}
          />
        </TabPanel>
        <TabPanel id="requests">
          <BookingRequests requests={requests} total={figures.requests} />
        </TabPanel>
      </Tabs>
      {mayCreate ? (
        <div id={walkInId} className="scroll-mt-4">
          <WalkInForm />
        </div>
      ) : null}
      <DisplaysPanel mayManage={can('appointments', 'e')} />
    </>,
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
