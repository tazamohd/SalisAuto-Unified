import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatRow } from '@/components/shell/FeatureScreen'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, EmptyState, type Column } from '@/components/ui/DataTable'
import { ErrorState } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { workshopOps } from '@/data/repository'
import { RepositoryError } from '@/data/useCollection'
import type { ReminderRow } from '@/data/workshop-ops-types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { LiveOnlyNotice, SourceNote } from '@/screens/portals/purchase/insights'
import { DecisionNote, NumberSettingForm } from '../compliance/shared'
import { Code, NotRecorded, OPS_KEY, OpsPage, Pill, When, localDate, localDay, useRefreshOps } from './shared'

/** Appointment Reminders (BLK-013 wave 2, pack AC, feature-map 013). Was the
 *  kit's all-zero tiles.
 *
 *  The upcoming bookings, when each one's reminder falls due, and the
 *  reminders actually sent (`GET /appointments/reminders`). When a reminder
 *  falls due is the organization's decision D-100 (days before the booking);
 *  until it is set no booking is marked due, and whoever holds `settings:e`
 *  can set it here.
 *
 *  Sending is a person's act: "Send SMS" / "Send WhatsApp" asks the messaging
 *  provider to send one reminder to the customer's phone on record
 *  (`POST /appointments/:id/reminders`). A reminder is recorded only when the
 *  provider accepted it. While no provider is configured the server refuses
 *  with 503, the screen says the message was *not* sent, and nothing is
 *  recorded — so this screen can never claim a message went out that did not.
 *  A reminder the development mock accepted is labelled as such. Failed
 *  deliveries and a no-show rate after reminders are not recorded, so they
 *  are not shown. */

export function AppointmentReminders() {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const refresh = useRefreshOps()
  const today = localDate()
  const day = localDay()
  const [sending, setSending] = useState<string | null>(null)
  const reminders = useQuery({
    queryKey: [OPS_KEY, 'reminders', today],
    queryFn: () => workshopOps!.reminders(today, day),
    enabled: workshopOps !== null,
  })
  const maySend = can('appointments', 'c')
  const maySetLead = can('settings', 'e')

  const send = async (row: ReminderRow, channel: 'sms' | 'whatsapp') => {
    setSending(`${row.appointmentId}:${channel}`)
    try {
      const sent = await workshopOps!.sendReminder(row.appointmentId, channel)
      await refresh()
      toast.show({
        title: sent.mock ? t('Accepted by the mock transport — not delivered') : t('Reminder sent'),
        description: `${row.customer} · ${sent.recipientMasked}`,
      })
    } catch (cause) {
      const unavailable = cause instanceof RepositoryError && cause.status === 503
      toast.show({
        title: unavailable ? t('Not sent: no messaging provider is configured') : t('Could not send the reminder'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setSending(null)
    }
  }

  const columns: Column<ReminderRow>[] = [
    {
      header: 'Customer',
      cell: (r) => (
        <span className="flex flex-col">
          <span>{r.customer}</span>
          <span className="text-[12px] text-muted">
            {r.vehicle} · <Code>{r.plate}</Code>
          </span>
        </span>
      ),
    },
    {
      header: 'Appointment',
      cell: (r) => (
        <span className="flex flex-col">
          <span dir="ltr">
            {r.date} {r.timeLabel}
          </span>
          <span className="text-[12px] text-muted">{r.service}</span>
        </span>
      ),
    },
    {
      header: 'Due',
      cell: (r) =>
        r.dueOn === null ? (
          <span className="text-muted">—</span>
        ) : r.due && r.reminders === 0 ? (
          <Pill tone="orange">{t('Due now')}</Pill>
        ) : (
          <span dir="ltr">{r.dueOn}</span>
        ),
    },
    {
      header: 'Last Reminder',
      cell: (r) =>
        r.lastReminder ? (
          <span className="flex flex-col">
            <span>
              {r.lastReminder.channel === 'whatsapp' ? t('WhatsApp') : t('SMS')} · <When value={r.lastReminder.dispatchedAt} />
            </span>
            {r.lastReminder.mock ? <span className="text-[11.5px] text-salis-orange">{t('Mock transport — not delivered')}</span> : null}
          </span>
        ) : (
          <span className="text-muted">{t('None sent')}</span>
        ),
    },
    ...(maySend
      ? [
          {
            header: 'Send',
            cell: (r: ReminderRow) =>
              r.hasPhone ? (
                <div className="flex flex-wrap gap-2">
                  {(['sms', 'whatsapp'] as const).map((channel) => {
                    const label = channel === 'sms' ? t('Send SMS') : t('Send WhatsApp')
                    return (
                      <Button
                        key={channel}
                        size="sm"
                        variant="subtle"
                        disabled={sending !== null}
                        onClick={() => void send(r, channel)}
                        aria-label={`${label}: ${r.customer}`}
                      >
                        {sending === `${r.appointmentId}:${channel}` ? t('Sending...') : label}
                      </Button>
                    )
                  })}
                </div>
              ) : (
                <span className="text-[12px] text-muted">{t('No phone on record')}</span>
              ),
          },
        ]
      : []),
  ]

  if (workshopOps === null) {
    return (
      <OpsPage icon="BellRing" title="Appointment Reminders" subtitle="Reminders to customers before a booking">
        <LiveOnlyNotice endpoint="appointments/reminders" />
      </OpsPage>
    )
  }
  const data = reminders.data
  return (
    <OpsPage icon="BellRing" title="Appointment Reminders" subtitle="Reminders to customers before a booking">
      {reminders.isError ? (
        <Card className="p-6">
          <ErrorState description={reminders.error?.message} onRetry={() => void reminders.refetch()} />
        </Card>
      ) : (
        <>
          {data ? (
            <StatRow
              stats={[
                { label: 'Upcoming', value: data.totals.upcoming, caption: 'Bookings from today', highlight: true },
                {
                  label: 'Due, Not Sent',
                  value: data.totals.dueUnsent ?? '—',
                  caption: data.totals.dueUnsent === null ? 'Lead time not configured' : 'Reminder due',
                  tone: 'warning',
                },
                {
                  label: 'Sent Today',
                  value: data.totals.sentInPeriod,
                  caption: data.totals.mockInPeriod > 0 ? `${data.totals.mockInPeriod} ${t('by the mock transport')}` : 'Accepted by the provider',
                  tone: 'info',
                },
                { label: 'Reminded', value: data.totals.reminded, caption: 'Upcoming bookings reminded' },
              ]}
            />
          ) : null}
          {data && !data.leadDays.configured ? (
            <DecisionNote decision={data.leadDays.decision}>
              {t('How many days before a booking its reminder falls due has not been decided, so no booking is marked due.')}
            </DecisionNote>
          ) : null}
          {data && maySetLead ? (
            <NumberSettingForm
              settingKey="appointments.reminderLeadDays"
              label="Reminder lead time (days before)"
              current={typeof data.leadDays.value === 'number' ? data.leadDays.value : null}
              min={0}
              max={30}
              refresh={[[OPS_KEY]]}
            />
          ) : null}
          {data && !data.messaging.configured ? (
            <SourceNote>
              {t('No messaging provider is configured, so sending is refused and nothing is recorded as sent.')}{' '}
              <span dir="ltr" className="font-mono text-[11.5px]">
                {data.messaging.requires.join(', ')}
              </span>
            </SourceNote>
          ) : null}
          <DataTable
            caption="Reminder queue"
            columns={columns}
            rows={data?.rows ?? []}
            loading={reminders.isLoading}
            rowKey={(r) => r.appointmentId}
            mobileCard={(r) => (
              <>
                <MobileCardHeader title={r.customer} trailing={r.due && r.reminders === 0 ? <Pill tone="orange">{t('Due now')}</Pill> : undefined} />
                <MobileCardRow label={t('Appointment')}>
                  <span dir="ltr">
                    {r.date} {r.timeLabel}
                  </span>
                </MobileCardRow>
                <MobileCardRow label={t('Last Reminder')} value={r.lastReminder ? t('Sent') : t('None sent')} />
              </>
            )}
            empty={<EmptyState icon="BellRing" title={t('No upcoming appointments')} />}
          />
          <NotRecorded>{t('A refused send is not recorded, so there is no failure count; whether a reminded customer then kept the booking is not linked, so no no-show rate is shown.')}</NotRecorded>
        </>
      )}
    </OpsPage>
  )
}
