import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { notificationPreferencesApi } from '@/data/repository/apis-notification-preferences'
import type { Language, Theme } from '@/data/types'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { PREFERENCES_KEY } from './NotificationSettings'

/** User settings (`/user-settings`, F-226) — the signed-in person's own
 *  preferences.
 *
 *  Previously one hardcoded person ("Ahmed Al-Rashid") regardless of who was
 *  signed in, plus a phone number, a date format and a time format no column
 *  tracks; then a read-only list that showed language and theme without
 *  letting anyone change them. Now:
 *
 *  - name and email come from the session (`useSession()`);
 *  - language and theme are the live `usePreferences()` settings, and this
 *    screen changes them — `theme` is only ever light/dark, so no "System"
 *    option is offered;
 *  - the notification summary is the caller's own row set from
 *    `GET /notification-preferences` (per-user under the `r_user` restrictive
 *    policy, `drizzle/0071`), shared with `/notification-settings` through
 *    one query key so a change there is reflected here. Without a live API
 *    the screen says so instead of showing a count it could not have read. */
export function UserSettings() {
  const { t, language, theme, setLanguage, setTheme } = usePreferences()
  const { userName, user } = useSession()

  const prefs = useQuery({
    queryKey: PREFERENCES_KEY,
    queryFn: () => (notificationPreferencesApi as NonNullable<typeof notificationPreferencesApi>).list(),
    enabled: notificationPreferencesApi !== null,
  })

  const prefRows = prefs.data?.rows ?? []
  const pushOn = prefRows.filter((r) => r.push).length

  const identity = [
    { label: t('Display Name'), value: userName },
    { label: t('Email'), value: user?.email ?? '—' },
  ]

  const languages: { value: Language; label: string }[] = [
    { value: 'en', label: 'English' },
    { value: 'ar', label: 'العربية' },
  ]
  const themes: { value: Theme; label: string }[] = [
    { value: 'light', label: t('Light') },
    { value: 'dark', label: t('Dark') },
  ]

  return (
    <div className="flex min-w-0 animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="UserCog" title={t('User Settings')} subtitle={t('User preferences')} />

      <Card className="p-6">
        <SectionTitle icon="User" title={t('Account')} />
        <dl className="m-0 grid gap-4">
          {identity.map((s) => (
            <div key={s.label} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3 last:border-0 last:pb-0">
              <dt className="text-sm text-muted">{s.label}</dt>
              <dd dir="ltr" className="m-0 min-w-0 break-all text-sm font-medium text-heading">{s.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="p-6">
        <SectionTitle icon="UserCog" title={t('Preferences')} />
        <div className="grid gap-5">
          <Choice
            label={t('Language')}
            options={languages}
            current={language}
            onChoose={setLanguage}
          />
          <Choice label={t('Theme')} options={themes} current={theme} onChoose={setTheme} />
        </div>
      </Card>

      <Card className="p-6">
        <SectionTitle icon="Bell" title={t('Notifications')} />
        {notificationPreferencesApi === null ? (
          <p className="m-0 text-sm text-muted">
            {t('Your notification choices are saved on the server, so there is nothing to show without the live service.')}
          </p>
        ) : prefs.isLoading ? (
          <Loading label="Loading your preferences" />
        ) : prefs.isError ? (
          <ErrorState onRetry={() => void prefs.refetch()} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 flex items-baseline gap-2 text-sm text-heading">
              <span dir="ltr" className="text-base font-semibold text-salis-blue">
                {pushOn}/{prefRows.length}
              </span>
              {t('Kinds of notice that reach your phone')}
            </p>
            <Link
              to="/notification-settings"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-salis-blue underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-salis-blue"
            >
              {t('Manage notifications')}
              <Icon name="ChevronRight" size={16} className="rtl:rotate-180" aria-hidden />
            </Link>
          </div>
        )}
      </Card>
    </div>
  )
}

function SectionTitle({ icon, title }: { icon: string; title: string }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <span className="flex rounded-lg bg-tint-blue p-1.5 text-salis-blue" aria-hidden><Icon name={icon} size={16} /></span>
      <h2 className="m-0 text-sm font-semibold text-heading">{title}</h2>
    </div>
  )
}

function Choice<V extends string>({
  label,
  options,
  current,
  onChoose,
}: {
  label: string
  options: { value: V; label: string }[]
  current: V
  onChoose: (value: V) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-muted">{label}</span>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={current === o.value}
            onClick={() => onChoose(o.value)}
            className={`min-h-11 rounded-lg border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-salis-blue ${
              current === o.value
                ? 'border-salis-blue bg-tint-blue text-salis-blue'
                : 'border-border bg-surface text-heading hover:border-salis-blue'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
