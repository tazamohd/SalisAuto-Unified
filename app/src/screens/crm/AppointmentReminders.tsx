import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { KpiCard } from '@/components/ui/KpiCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { formatDate, DATE_TIME } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import {
  remindersApi,
  RepositoryError,
  type AutomationChannel,
  type ReminderOverview,
  type ReminderRow,
} from '@/data/repository'
import { ApiRequiredNotice, MessagingNotice, Note, StatusPill } from '@/screens/marketing/crm-loyalty-ui'

const REMINDERS_KEY = ['appointment-reminders'] as const

/** Offsets a reminder can be scheduled at, in minutes before the appointment. */
const OFFSETS: readonly { minutes: number; label: string }[] = [
  { minutes: 2880, label: '2 days before' },
  { minutes: 1440, label: '1 day before' },
  { minutes: 120, label: '2 hours before' },
  { minutes: 60, label: '1 hour before' },
]

/** Appointment Reminders (BLK-013 wave 2). Was a declarative feature page with
 *  literal-zero tiles, including "Sent Today · Delivered" and a "No-Show Rate"
 *  nothing here could ever measure.
 *
 *  It now reads `GET /appointment-reminders`
 *  (`server/src/routes/appointment-reminders.ts`): reminders scheduled against
 *  real rows in `appointments` — the table the booking and schedule screens
 *  use — with counts by status over every reminder (§A10).
 *
 *  **A reminder is sent when staff send it.** No scheduler runs in this
 *  deployment; "due" marks a queued reminder whose send time has passed, and
 *  it waits for someone to press Send. The status is what A1 messaging
 *  answered — `sent_mock`, `refused_unconfigured`, `failed` — and never
 *  "delivered": delivery and no-shows are not observable here and are named
 *  as absent rather than shown as zero.
 *
 *  RBAC: `appointments` — view `v`, schedule `c`, send `e`. The customer role
 *  holds `appointments: v` for its own bookings; the server refuses it here. */
export function AppointmentReminders() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const { can } = useSession()
  const toast = useToast()
  const client = useQueryClient()
  const canCreate = can('appointments', 'c')
  const canSend = can('appointments', 'e')
  const [busy, setBusy] = useState(false)

  const overview = useQuery<ReminderOverview>({
    queryKey: REMINDERS_KEY,
    queryFn: () => remindersApi!.list(),
    enabled: remindersApi !== null,
  })

  const header = isMobile ? (
    <MobilePageHeader icon="BellRing" title={t('Appointment Reminders')} subtitle={t('SMS and WhatsApp reminders for booked appointments')} />
  ) : (
    <PageHeader icon="BellRing" title={t('Appointment Reminders')} subtitle={t('SMS and WhatsApp reminders for booked appointments')} />
  )
  const shell = isMobile
    ? 'flex animate-fade-up flex-col gap-4 motion-reduce:animate-none'
    : 'flex animate-fade-up flex-col gap-6 motion-reduce:animate-none'

  const act = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await work()
      toast.show({ title: t(done) })
      return true
    } catch (cause) {
      toast.show({
        title: t('That did not go through'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
      return false
    } finally {
      /* A refused send is still recorded on the reminder, so refresh either way. */
      void client.invalidateQueries({ queryKey: REMINDERS_KEY })
      setBusy(false)
    }
  }

  if (remindersApi === null) {
    return (
      <div className={shell}>
        {header}
        <ApiRequiredNotice
          icon="BellRing"
          title="Appointment reminders need the live API"
          description="Reminders are scheduled against real appointments on the server. This build has no API, so no reminder is shown rather than an invented one."
          endpoint="appointment-reminders"
        />
      </div>
    )
  }

  if (overview.isLoading) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6"><Loading label={t('Reading reminders…')} /></Card>
      </div>
    )
  }
  if (overview.error || !overview.data) {
    return (
      <div className={shell}>
        {header}
        <Card className="p-6">
          <ErrorState title={t('Could not read reminders')} description={overview.error?.message} onRetry={() => void overview.refetch()} />
        </Card>
      </div>
    )
  }

  const { summary, rows, messaging } = overview.data
  const kpis = [
    { label: t('Queued'), value: String(summary.queued), icon: 'Clock' },
    { label: t('Due Now'), value: String(summary.due), icon: 'BellRing' },
    { label: t('Sent (mock)'), value: String(summary.sentMock), icon: 'Send' },
    { label: t('Refused or Failed'), value: String(summary.refusedUnconfigured + summary.failed), icon: 'Info' },
  ]

  const sendButton = (r: ReminderRow) =>
    canSend && (r.status === 'queued' || r.status === 'refused_unconfigured' || r.status === 'failed') ? (
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void act(() => remindersApi!.send(r.id), 'Reminder send recorded')}>
        <Icon name="Send" size={14} /> {t('Send Now')}
      </Button>
    ) : null

  const columns: Column<ReminderRow>[] = [
    { header: 'Customer', cell: (r) => r.customerName ?? '—' },
    {
      header: 'Appointment',
      cell: (r) => (
        <span>
          {r.appointment.service} · <span dir="ltr" className="font-mono text-xs">{r.appointment.plate}</span>
          <br />
          <span className="text-muted">{formatDate(r.appointment.startsAt, language, DATE_TIME)}</span>
        </span>
      ),
    },
    { header: 'Channel', cell: (r) => (r.channel === 'sms' ? 'SMS' : 'WhatsApp') },
    {
      header: 'Send At',
      cell: (r) => (
        <span>
          {formatDate(r.sendAt, language, DATE_TIME)} {r.due ? <span className="font-semibold text-salis-orange">· {t('Due')}</span> : null}
        </span>
      ),
    },
    { header: 'Status', cell: (r) => <StatusPill status={r.status} /> },
    { header: 'Actions', cell: (r) => sendButton(r) ?? '—' },
  ]

  return (
    <div className={shell}>
      {header}
      <div className={isMobile ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4'}>
        {kpis.map((k) => (
          <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg="var(--tint-blue)" fg="var(--salis-blue)" mono />
        ))}
      </div>
      <MessagingNotice messaging={messaging} />
      <Note icon="Clock" title="Reminders are sent by hand">
        {t('No scheduler runs in this deployment. A reminder falls due at its send time and waits for someone to send it. Delivery and no-shows are not observable, so neither is shown.')}
      </Note>

      {canCreate ? <ScheduleReminder busy={busy} onSchedule={(id, input) => act(() => remindersApi!.schedule(id, input), 'Reminder scheduled')} /> : null}

      {rows.length === 0 ? (
        <Card className="p-4">
          <EmptyState icon="BellRing" title={t('No reminders queued')} description={t('Schedule a reminder against an upcoming appointment to see it here.')} />
        </Card>
      ) : (
        <DataTable
          caption="Appointment reminders"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          mobileCard={(r) => (
            <>
              <MobileCardHeader title={r.customerName ?? '—'} trailing={<StatusPill status={r.status} />} />
              <MobileCardRow label={t('Appointment')} value={formatDate(r.appointment.startsAt, language, DATE_TIME)} />
              <MobileCardRow label={t('Send At')} value={formatDate(r.sendAt, language, DATE_TIME)} />
              {sendButton(r)}
            </>
          )}
        />
      )}
    </div>
  )
}

interface AppointmentOption {
  _id?: string
  cust?: string
  svc?: string
  plate?: string
  time?: string
  scheduledDate?: string
  status?: string
}

function ScheduleReminder({
  busy,
  onSchedule,
}: {
  busy: boolean
  onSchedule: (appointmentId: string, input: { channel: AutomationChannel; offsetMinutes: number }) => Promise<boolean>
}) {
  const { t } = usePreferences()
  const [appointmentId, setAppointmentId] = useState('')
  const [channel, setChannel] = useState<AutomationChannel>('sms')
  const [offset, setOffset] = useState(1440)
  const { data = [], isLoading } = useCollection('appointments', { sort: 'scheduledDate:desc', pageSize: 200 })
  /* Upcoming, still-live bookings only; the server re-checks both. */
  const upcoming = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    return (data as readonly AppointmentOption[]).filter(
      (row) =>
        row._id &&
        (row.scheduledDate ?? '') >= today &&
        row.status !== 'cancelled' &&
        row.status !== 'completed' &&
        row.status !== 'no-show',
    )
  }, [data])

  return (
    <Card className="grid gap-3 rounded-2xl p-5 shadow-sm">
      <p className="text-[13px] font-semibold text-heading">{t('Schedule a Reminder')}</p>
      <Select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)} aria-label={t('Appointment')}>
        <option value="">{isLoading ? t('Loading…') : upcoming.length ? t('Choose an upcoming appointment') : t('No upcoming appointments')}</option>
        {upcoming.map((row) => (
          <option key={row._id} value={row._id}>
            {row.scheduledDate} {row.time} · {row.cust} · {row.svc} · {row.plate}
          </option>
        ))}
      </Select>
      <div className="flex flex-wrap gap-2">
        <Select value={channel} onChange={(e) => setChannel(e.target.value as AutomationChannel)} aria-label={t('Channel')}>
          <option value="sms">SMS</option>
          <option value="whatsapp">WhatsApp</option>
        </Select>
        <Select value={String(offset)} onChange={(e) => setOffset(Number(e.target.value))} aria-label={t('When to remind')}>
          {OFFSETS.map((option) => (
            <option key={option.minutes} value={option.minutes}>
              {t(option.label)}
            </option>
          ))}
        </Select>
        <Button
          size="sm"
          disabled={busy || !appointmentId}
          onClick={() => void onSchedule(appointmentId, { channel, offsetMinutes: offset }).then((ok) => ok && setAppointmentId(''))}
        >
          <Icon name="Plus" size={14} /> {t('Schedule')}
        </Button>
      </div>
    </Card>
  )
}
