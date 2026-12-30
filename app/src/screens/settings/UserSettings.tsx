import { Link } from 'react-router'
import { useAccountPreferences } from './AccountPreferences'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { MobileCard, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState, Loading } from '@/components/ui/States'

/** User settings (F-226).
 *
 *  What this screen owns is the pair of interface preferences that follow the
 *  account across devices: **language and theme, saved server-side per user**
 *  (`GET/PATCH /user-preferences`, `user_prefs`, drizzle/0168, narrowed to the
 *  caller's own row by RLS). A choice applies immediately through
 *  `PreferencesProvider` — the screen never waits on the server to look right —
 *  and persists in the same breath; an anonymous, demo or offline session keeps
 *  the local value and says so, rather than pretending a server agreed.
 *
 *  What it shows and does not own: the display name and email come from the
 *  signed-in user's own account record (`users` row, read by the same endpoint)
 *  but are **edited on D-Profile** (`PATCH /auth/me`), and notifications are
 *  D-Notification-Settings' business. The links go there; nothing here
 *  duplicates those screens.
 *
 *  Previously one hardcoded person ("Ahmed Al-Rashid") regardless of who was
 *  signed in, plus a phone number, a notification preference, a date format
 *  and a time format no column or column group tracks — dropped rather than
 *  re-invented. `theme` is only ever `'light'`/`'dark'`
 *  (`PreferencesProvider.tsx`); there is no "System", on the server either.
 */

export function UserSettings() {
  const { t, language, theme } = usePreferences()
  const { userName, user, live } = useSession()
  const isMobile = useIsMobile()
  const { preferences, choices, savedState, saving, failure, saveFailure } = useAccountPreferences()

  const displayName = preferences.data?.name ?? userName
  const displayEmail = preferences.data?.email ?? user?.email ?? null
  const rows = [
    { label: t('Display Name'), value: displayName },
    { label: t('Email'), value: displayEmail ?? '—' },
  ]

  const accountBody = (
    <div className="grid gap-4">
      {rows.map((s) => (
        <div key={s.label} className="flex items-center justify-between border-b border-border/50 pb-3 last:border-0 last:pb-0">
          <span className="text-sm text-muted">{s.label}</span>
          <span dir="auto" className="text-sm font-medium text-heading">{s.value}</span>
        </div>
      ))}
    </div>
  )

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="UserCog" title={t('User Settings')} subtitle={t('User preferences')} />
        {preferences.isLoading ? (
          <Loading label="Loading..." />
        ) : (
          <>
            {/* A failed read is a note, never a wall: the choices stay on the
             * screen and keep working on the local values, because the one
             * thing worse than "we could not read the server" is losing the
             * controls to it. The empty state is for a caller that is neither
             * signed in nor carrying a session name. */}
            {preferences.isError ? (
              <p role="alert" className="m-0 text-xs text-orange-ink">
                {failure ?? t('Your language and theme stay as they are on this device.')}
              </p>
            ) : null}
            {rows[0].value || user ? (
              <>
                <MobileCard>
                  {rows.map((s) => (
                    <MobileCardRow key={s.label} label={s.label} value={<span dir="auto">{s.value}</span>} />
                  ))}
                </MobileCard>
                <MobileCard>
                  <MobileCardRow label={t('Language')} value={language === 'ar' ? 'العربية' : 'English'} />
                  <MobileCardRow label={t('Theme')} value={theme === 'dark' ? t('Dark') : t('Light')} />
                  {savedState ? <p className="m-0 text-[11px] text-muted">{savedState}</p> : null}
                  {choices}
                </MobileCard>
              </>
            ) : (
              <EmptyState
                icon="UserCog"
                title={t('Your account could not be read')}
                description={failure ?? t('Your language and theme stay as they are on this device.')}
              />
            )}
          </>
        )}
        {!live ? (
          <p className="m-0 text-xs text-muted">
            {t('Not signed in to a server: your language and theme stay as they are on this device.')}
          </p>
        ) : null}
        {saveFailure ? (
          <p role="alert" className="m-0 text-xs text-orange-ink">
            {saveFailure}
          </p>
        ) : null}
        <nav aria-label={t('Related settings')} className="flex flex-col gap-2">
          <Link
            to="/profile"
            className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            <Icon name="KeyRound" size={16} className="text-salis-blue" />
            {t('Edit name and password')}
          </Link>
          <Link
            to="/notification-settings"
            className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
          >
            <Icon name="Bell" size={16} className="text-salis-blue" />
            {t('Notification settings')}
          </Link>
        </nav>
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="UserCog" title={t('User Settings')} subtitle={t('User preferences')} />

      {preferences.isLoading ? (
        <Loading label="Loading..." />
      ) : (
        <>
          {/* A failed read is a note, never a wall: the account falls back to
           * the session's copy of the name and email, and the choices stay on
           * the screen and keep working on the local values. The empty state
           * is for a caller that is neither signed in nor carrying a session
           * name — nothing to read and nothing to fall back to. */}
          {preferences.isError ? (
            <p role="alert" className="m-0 text-xs text-orange-ink">
              {failure ?? t('Your language and theme stay as they are on this device.')}
            </p>
          ) : null}
          {rows[0].value || user ? (
            <>
              <Card className="p-6">
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="UserCog" size={16} /></span>
                  <h2 className="text-sm font-semibold text-heading">{t('Account')}</h2>
                </div>
                {accountBody}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    to="/profile"
                    className="flex min-h-[40px] items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
                  >
                    <Icon name="KeyRound" size={15} className="text-salis-blue" />
                    {t('Edit name and password')}
                  </Link>
                  <Link
                    to="/notification-settings"
                    className="flex min-h-[40px] items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-heading no-underline hover:no-underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright"
                  >
                    <Icon name="Bell" size={15} className="text-salis-blue" />
                    {t('Notification settings')}
                  </Link>
                </div>
              </Card>

              <Card className="p-6">
                <div className="mb-4 flex items-center gap-2">
                  <span className="flex rounded-lg p-1.5 bg-tint-blue text-salis-blue" aria-hidden><Icon name="Globe" size={16} /></span>
                  <h2 className="text-sm font-semibold text-heading">{t('Preferences')}</h2>
                </div>
                <div className="flex flex-col gap-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-medium text-heading">{t('Language')}</p>
                      <p className="m-0 text-xs text-muted">{language === 'ar' ? 'العربية' : 'English'}{savedState ? ` · ${savedState}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-medium text-heading">{t('Theme')}</p>
                      <p className="m-0 text-xs text-muted">{theme === 'dark' ? t('Dark') : t('Light')}</p>
                    </div>
                  </div>
                  {choices}
                  {saving ? (
                    <p role="status" className="m-0 text-xs text-muted">{t('Saving…')}</p>
                  ) : null}
                  {saveFailure ? (
                    <p role="alert" className="m-0 text-xs text-orange-ink">{saveFailure}</p>
                  ) : null}
                  {!live ? (
                    <p className="m-0 text-xs text-muted">
                      {t('Not signed in to a server: your language and theme stay as they are on this device.')}
                    </p>
                  ) : null}
                </div>
              </Card>
            </>
          ) : (
            <EmptyState
              icon="UserCog"
              title={t('Your account could not be read')}
              description={failure ?? t('Your language and theme stay as they are on this device.')}
            />
          )}
        </>
      )}
    </div>
  )
}
