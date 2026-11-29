// Design: project/workshop-flow/NotificationSettings.dc.html
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { PhoneAppPage } from '@/components/shell/PhoneAppPage'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { StatusChip } from '@/components/ui/StatusChip'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { Toggle } from '@/components/ui/Toggle'
import { useToast } from '@/components/ui/Toast'
import {
  notificationPreferencesApi,
  type DeviceTokenRow,
  type NotificationCategory,
  type NotificationPreferenceRow,
} from '@/data/repository/apis-notification-preferences'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'

export const PREFERENCES_KEY = ['notification-preferences'] as const
export const DEVICES_KEY = ['push-tokens'] as const

/** What each category covers, in the words of the staff who receive it. The
 *  English is the dictionary key; the Arabic is the design's. */
const CATEGORIES: Record<NotificationCategory, { en: string; ar: string; hint: string; icon: string }> = {
  job: {
    en: 'Job cards',
    ar: 'بطاقات العمل',
    hint: 'A job card moves stage, is assigned to you or is blocked.',
    icon: 'Wrench',
  },
  appointment: {
    en: 'Appointments',
    ar: 'المواعيد',
    hint: 'A booking is made, confirmed, moved or missed.',
    icon: 'CalendarDays',
  },
  invoice: {
    en: 'Invoices',
    ar: 'الفواتير',
    hint: 'An invoice is issued, paid or becomes overdue.',
    icon: 'Receipt',
  },
  stock: {
    en: 'Stock',
    ar: 'المخزون',
    hint: 'A part runs low or a delivery arrives.',
    icon: 'Package',
  },
  system: {
    en: 'System',
    ar: 'النظام',
    hint: 'Sign-ins, backups and other notices about the account.',
    icon: 'Settings',
  },
}

const PLATFORM_LABEL: Record<DeviceTokenRow['platform'], string> = { ios: 'iPhone / iPad', android: 'Android' }

/** Notification settings (`/notification-settings`).
 *
 *  The caller's own choices, over `GET|PUT /notification-preferences`: one
 *  switch per category for the one channel that exists, push. The server
 *  returns every category with its default filled in, so the list is complete
 *  without this screen knowing the default. Email and SMS are not channels of
 *  this system and are said to be unavailable — no switch is drawn for them,
 *  because a switch that saved nothing would be a promise nobody keeps.
 *
 *  Laid out as the workshop-flow board `NotificationSettings{,.Mobile}`: a
 *  table of what reaches the caller and where, a quiet-hours card, and the
 *  caller's devices. The board's six events (approval request, late vehicle,
 *  ZATCA failure, low review, low stock, daily summary) and its WhatsApp and
 *  mail columns have no server model — the server stores push per category
 *  (job, appointment, invoice, stock, system) — so the rows are the real
 *  categories, and the WhatsApp/mail columns and quiet hours are drawn as
 *  "not available yet" notes rather than as switches that save nothing.
 *
 *  The devices list is `GET /devices/push-tokens`: the caller's registered
 *  phones. The token itself never reaches the browser.
 *
 *  Below 860px the table becomes one row per category with its switch at the
 *  end, and the regions stack in one column. */
export function NotificationSettings() {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const isMobile = useIsMobile()
  const [pending, setPending] = useState<NotificationCategory | null>(null)

  const prefs = useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: () => notificationPreferencesApi!.list(),
    enabled: notificationPreferencesApi !== null,
  })
  const devices = useQuery({
    queryKey: DEVICES_KEY,
    queryFn: () => notificationPreferencesApi!.devices(),
    enabled: notificationPreferencesApi !== null,
  })

  const save = useMutation({
    mutationFn: (input: NotificationPreferenceRow) =>
      notificationPreferencesApi!.setPush(
        input.category,
        input.push,
      ),
    onMutate: (input) => setPending(input.category),
    onSuccess: async (_data, input) => {
      await client.invalidateQueries({ queryKey: PREFERENCES_KEY })
      toast.show({ title: t(input.push ? 'Push notifications turned on' : 'Push notifications turned off') })
    },
    onError: () => toast.show({ title: t('Could not save the preference'), description: t('Try again.'), error: true }),
    onSettled: () => setPending(null),
  })

  const frame = (children: ReactNode) =>
    isMobile ? (
      <PhoneAppPage icon="Bell" title="Notification settings" subtitle="Choose what reaches your phone.">
        {children}
      </PhoneAppPage>
    ) : (
      <BoardPage
        crumbs={[{ label: 'Approvals', to: '/approval-inbox' }]}
        title="Notification settings"
        subtitle="Choose what reaches your phone."
        backTo="/approval-inbox"
      >
        {children}
      </BoardPage>
    )

  /* The choices live on the server; without it the board's first region
   * («ماذا يصلني وأين · What reaches me, where») says so in plain words
   * rather than printing the endpoint. */
  if (notificationPreferencesApi === null) {
    return frame(
      <NotAvailable
        title="What reaches me, where"
        reason="Your notification choices are kept on the workshop's server, which this build is not connected to."
      />
    )
  }

  const rows = prefs.data?.rows ?? []
  const deviceRows = devices.data?.rows ?? []

  /** A category's name and hint, and its one switch — a table row's two cells
   *  on a wide screen, one stacked row on a phone. */
  const category = (row: NotificationPreferenceRow) => {
    const meta = CATEGORIES[row.category]
    const label = meta ? meta.en : row.category
    return {
      name: (
        <span className="flex min-w-0 flex-col">
          <Bilingual en={label} ar={meta?.ar} />
          {meta ? <span className="text-xs leading-4 text-muted">{t(meta.hint)}</span> : null}
        </span>
      ),
      toggle: (
        <Toggle
          on={row.push}
          disabled={pending === row.category}
          onToggle={() => save.mutate({ category: row.category, push: !row.push })}
          label={`${t(label)} — ${t('Push notifications')}`}
        />
      ),
    }
  }

  return frame(
    <>
      {save.isSuccess ? (
        <div
          role="status"
          className="rounded-xl border border-border bg-blue-tint p-3.5 text-sm font-semibold text-blue-ink"
        >
          {t('Your preferences are saved. They apply to you only.')}
        </div>
      ) : null}
      <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex flex-wrap items-start gap-6'}>
        <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-[999_1_520px] flex-col gap-4'}>
          <section className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4">
            <h2 className="m-0 text-base font-bold text-heading">{t('What reaches me, where')}</h2>
            {prefs.isLoading ? (
              <Loading label="Loading your preferences" />
            ) : prefs.isError ? (
              <ErrorState onRetry={() => void prefs.refetch()} />
            ) : rows.length === 0 ? (
              <EmptyState icon="BellOff" title="No notification categories" description="The server returned no categories." />
            ) : isMobile ? (
              <ul className="m-0 list-none p-0" aria-label={t('Push notifications')}>
                {rows.map((row) => {
                  const { name, toggle } = category(row)
                  return (
                    <li
                      key={row.category}
                      className="flex min-h-[56px] items-center justify-between gap-3 border-0 border-t border-solid border-border py-2"
                    >
                      {name}
                      <span className="flex-shrink-0">{toggle}</span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[300px] border-collapse text-[13px]">
                  <thead>
                    <tr>
                      <th scope="col" className="py-2 text-start font-semibold text-body">
                        {t('Event')}
                      </th>
                      <th scope="col" className="px-1 py-2 text-center font-semibold text-body">
                        {t('App')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const { name, toggle } = category(row)
                      return (
                        <tr key={row.category}>
                          <td className="border-0 border-t border-solid border-border py-1.5">{name}</td>
                          <td className="border-0 border-t border-solid border-border p-1 text-center">{toggle}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <NotAvailable
              level={3}
              title="WhatsApp and email"
              reason="Email and SMS notices are not available. Push is the only channel this system sends on."
            />
          </section>
        </div>

        <div className={isMobile ? 'flex min-w-0 flex-col gap-4' : 'flex min-w-0 flex-[1_1_320px] flex-col gap-4'}>
          <section className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4">
            <h2 className="m-0 text-base font-bold text-heading">{t('Quiet hours')}</h2>
            <NotAvailable
              level={3}
              title="Quiet hours"
              reason="Quiet hours are not stored yet. Turn a category off to stop its notices."
            />
          </section>

          <section className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-card px-5 py-4">
            <h2 className="m-0 text-base font-bold text-heading">{t('Your devices')}</h2>
            <p className="m-0 text-sm text-muted">
              {t('Phones signed in to this account that can receive push notices.')}
            </p>
            {devices.isLoading ? (
              <Loading label="Loading your devices" />
            ) : devices.isError ? (
              <ErrorState onRetry={() => void devices.refetch()} />
            ) : deviceRows.length === 0 ? (
              <EmptyState
                icon="Smartphone"
                title="No devices registered"
                description="Sign in on the mobile app and allow notifications to register a phone."
              />
            ) : (
              <ul className="m-0 list-none p-0">
                {deviceRows.map((device) => (
                  <li
                    key={device.id}
                    className="flex min-h-[56px] items-center gap-3 border-0 border-t border-solid border-border py-2"
                  >
                    <Icon name="Smartphone" size={20} className="shrink-0 text-muted" aria-hidden />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-semibold text-body">{PLATFORM_LABEL[device.platform]}</span>
                      <span className="text-xs leading-4 text-muted">
                        {t('Last seen')}{' '}
                        <span dir="ltr" className="font-mono">
                          {device.lastSeenAt.slice(0, 16).replace('T', ' ')}
                        </span>
                      </span>
                    </div>
                    <StatusChip tone="neutral">{device.locale === 'ar' ? 'العربية' : 'English'}</StatusChip>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
