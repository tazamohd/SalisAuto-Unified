import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Bilingual } from '@/components/ui/Bilingual'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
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
import { usePreferences } from '@/providers/PreferencesProvider'
import { ApiRequiredNotice } from '@/screens/marketing/crm-loyalty-ui'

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
 *  The devices list is `GET /devices/push-tokens`: the caller's registered
 *  phones. The token itself never reaches the browser. */
export function NotificationSettings() {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const [pending, setPending] = useState<NotificationCategory | null>(null)

  const prefs = useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: () => (notificationPreferencesApi as NonNullable<typeof notificationPreferencesApi>).list(),
    enabled: notificationPreferencesApi !== null,
  })
  const devices = useQuery({
    queryKey: DEVICES_KEY,
    queryFn: () => (notificationPreferencesApi as NonNullable<typeof notificationPreferencesApi>).devices(),
    enabled: notificationPreferencesApi !== null,
  })

  const save = useMutation({
    mutationFn: (input: NotificationPreferenceRow) =>
      (notificationPreferencesApi as NonNullable<typeof notificationPreferencesApi>).setPush(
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

  const header = (
    <PageHeader
      title="Notification settings"
      titleEn="Notification settings"
      subtitle="Choose what reaches your phone."
    />
  )

  if (notificationPreferencesApi === null) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {header}
        <ApiRequiredNotice
          icon="Bell"
          title="Notification settings need the live service"
          description="Your choices are saved on the server, so there is nothing to show without it."
          endpoint="GET /notification-preferences"
        />
      </div>
    )
  }

  const rows = prefs.data?.rows ?? []
  const deviceRows = devices.data?.rows ?? []

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {header}

      <Card>
        <div className="flex flex-col gap-1 border-b border-border px-6 py-4">
          <Bilingual as="h2" inline en="Push notifications" ar="إشعارات الدفع" className="m-0 text-[20px] font-bold leading-7 text-heading" />
          <p className="m-0 text-sm text-muted">{t('One switch for each kind of notice. Changes apply at once.')}</p>
        </div>
        {prefs.isLoading ? (
          <Loading label="Loading your preferences" />
        ) : prefs.isError ? (
          <ErrorState onRetry={() => void prefs.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon="BellOff" title="No notification categories" description="The server returned no categories." />
        ) : (
          <ul className="m-0 list-none p-0">
            {rows.map((row) => {
              const meta = CATEGORIES[row.category]
              const label = meta ? meta.en : row.category
              return (
                <li
                  key={row.category}
                  className="flex min-h-[64px] items-center gap-4 border-b border-border px-6 py-3 last:border-b-0"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue-ink">
                    <Icon name={meta?.icon ?? 'Bell'} size={20} aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Bilingual en={label} ar={meta?.ar} />
                    {meta ? <span className="text-xs leading-4 text-muted">{t(meta.hint)}</span> : null}
                  </div>
                  <span className="hidden text-xs text-muted desktop:inline">{t('WhatsApp and email: not available')}</span>
                  <StatusChip tone={row.push ? 'progress' : 'neutral'}>{t(row.push ? 'On' : 'Off')}</StatusChip>
                  <Toggle
                    on={row.push}
                    disabled={pending === row.category}
                    onToggle={() => save.mutate({ category: row.category, push: !row.push })}
                    label={`${t(label)} — ${t('Push notifications')}`}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card dense>
        <div className="flex items-start gap-3">
          <Icon name="Info" size={20} className="mt-0.5 shrink-0 text-blue-ink" aria-hidden />
          <div className="flex min-w-0 flex-col gap-1">
            <Bilingual en="Email and SMS" ar="البريد والرسائل النصية" />
            <p className="m-0 text-sm text-muted">
              {t('Email and SMS notices are not available. Push is the only channel this system sends on.')}
            </p>
          </div>
        </div>
      </Card>

      <Card dense>
        <div className="flex items-start gap-3">
          <Icon name="Moon" size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden />
          <div className="flex min-w-0 flex-col gap-1">
            <Bilingual en="Quiet hours" ar="أوقات الهدوء" />
            <p className="m-0 text-sm text-muted">{t('Quiet hours are not available. Turn a category off to stop its notices.')}</p>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-1 border-b border-border px-6 py-4">
          <Bilingual as="h2" inline en="Your devices" ar="أجهزتك" className="m-0 text-[20px] font-bold leading-7 text-heading" />
          <p className="m-0 text-sm text-muted">
            {t('Phones signed in to this account that can receive push notices.')}
          </p>
        </div>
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
                className="flex min-h-[56px] items-center gap-4 border-b border-border px-6 py-3 last:border-b-0"
              >
                <Icon name="Smartphone" size={20} className="shrink-0 text-muted" aria-hidden />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-semibold text-body">{PLATFORM_LABEL[device.platform]}</span>
                  <span className="text-xs leading-4 text-muted">
                    {t('Last seen')} <span dir="ltr" className="font-mono">{device.lastSeenAt.slice(0, 16).replace('T', ' ')}</span>
                  </span>
                </div>
                <StatusChip tone="neutral">{device.locale === 'ar' ? 'العربية' : 'English'}</StatusChip>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
