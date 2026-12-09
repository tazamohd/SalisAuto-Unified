import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { userPreferencesApi, type UserPreferencesView } from '@/data/repository'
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

/** Why a request failed, in this screen's terms: offline, a session that has
 *  expired, a role the route refuses, or whatever the server said. */
function settingsFailureText(error: unknown, t: (s: string) => string): string | undefined {
  const status = (error as { status?: number } | null)?.status
  if (status === 401) return t('Your session has expired. Sign in again to save these settings.')
  if (status === 403) return t('Your role does not include user settings on the server.')
  if (status === 0 || (error as { code?: string } | null)?.code === 'network') {
    return t('You are offline. Your language and theme stay as they are on this device.')
  }
  return (error as { message?: string } | null)?.message
}

/** One selectable preference row: the current value marked, the other offered.
 *  The choice applies through the provider first — the document flips before
 *  the server answers — and the PATCH follows. */
function PreferenceChoice<T extends string>({
  id,
  label,
  options,
  value,
  onPick,
  disabled,
}: {
  id: string
  label: string
  /** `lang` declares an option whose label is a language's own name, so a
   *  picker offering «العربية» beside «English» is bilingual by design
   *  rather than text left untranslated. */
  options: Array<{ value: T; label: string; lang?: string }>
  value: T
  onPick: (next: T) => void
  disabled?: boolean
}) {
  const { t } = usePreferences()
  return (
    <fieldset id={id} className="m-0 border-0 p-0">
      <legend className="mb-1.5 p-0 font-action text-xs font-medium text-body">{label}</legend>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => {
          const selected = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              lang={option.lang}
              disabled={disabled}
              onClick={() => onPick(option.value)}
              className={selected
                ? 'min-h-[40px] cursor-pointer rounded-lg border border-salis-blue bg-blue-tint px-4 text-sm font-semibold text-blue-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'
                : 'min-h-[40px] cursor-pointer rounded-lg border border-border bg-card px-4 text-sm font-medium text-body hover:bg-row-hover focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'}
            >
              {selected ? <span aria-hidden="true" className="me-1.5 inline-block"><Icon name="Check" size={13} /></span> : null}
              {t(option.label)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function UserSettings() {
  const { t, language, theme, setLanguage, setTheme } = usePreferences()
  const { userName, user, live } = useSession()
  const isMobile = useIsMobile()
  const queryClient = useQueryClient()

  /* The account record and the saved choices, one read. Gated on the
   * accessor, like every live-only slice: on a build with no API it is null,
   * the query never fires, and the screen runs on the local values below. */
  /* Keyed by the signed-in account: the QueryClient outlives a sign-out, so
   * an unscoped key would show the previous user's name, email and saved
   * language/theme to whoever signs in next on this workstation. */
  const accountId = user?.id ?? null
  const preferencesKey = ['user-preferences', accountId] as const
  const preferences = useQuery<UserPreferencesView>({
    queryKey: preferencesKey,
    queryFn: () => userPreferencesApi!.read(),
    enabled: userPreferencesApi !== null,
  })
  const save = useMutation({
    mutationFn: (patch: { language?: 'ar' | 'en'; theme?: 'light' | 'dark' }) => userPreferencesApi!.update(patch),
    onSuccess: (view) => queryClient.setQueryData(preferencesKey, view),
  })

  /* Apply the server's choices the first time they arrive — the account's
   * language and theme follow the login, on this device too. One-shot: after
   * that, what the user picks here wins until the next sign-in. Refuses to
   * flip while a save is in flight, so a choice made mid-read is not undone. */
  const applied = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (applied.current === accountId || save.isPending) return
    const view = preferences.data
    if (!view) return
    applied.current = accountId
    if (view.language && view.language !== language) setLanguage(view.language)
    if (view.theme && view.theme !== theme) setTheme(view.theme)
  }, [accountId, preferences.data, save.isPending, language, theme, setLanguage, setTheme])

  function pickLanguage(next: 'ar' | 'en') {
    setLanguage(next)
    if (userPreferencesApi !== null) save.mutate({ language: next })
  }
  function pickTheme(next: 'light' | 'dark') {
    setTheme(next)
    if (userPreferencesApi !== null) save.mutate({ theme: next })
  }

  const displayName = preferences.data?.name ?? userName
  const displayEmail = preferences.data?.email ?? user?.email ?? null
  const failure = preferences.isError ? settingsFailureText(preferences.error, t) : null
  const saving = save.isPending
  const saveFailure = save.isError ? settingsFailureText(save.error, t) : null
  /** The server's stored choice, when one exists and differs from what the
   *  provider holds right now — the honest "the account says otherwise" state. */
  const serverState = preferences.data
  const serverMatches =
    !serverState || ((serverState.language === null || serverState.language === language) &&
      (serverState.theme === null || serverState.theme === theme))

  const rows = [
    { label: t('Display Name'), value: displayName },
    { label: t('Email'), value: displayEmail ?? '—' },
  ]

  const choices = (
    <>
      <PreferenceChoice
        id="user-settings-language"
        label={t('Language')}
        options={[
          { value: 'ar', label: 'العربية', lang: 'ar' },
          { value: 'en', label: 'English', lang: 'en' },
        ]}
        value={language}
        onPick={pickLanguage}
        disabled={saving}
      />
      <PreferenceChoice
        id="user-settings-theme"
        label={t('Theme')}
        options={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        value={theme}
        onPick={pickTheme}
        disabled={saving}
      />
    </>
  )

  /** Where the account's saved choice stands, said from the server's answer:
   *  saved and matching, saved and different, or nothing saved yet. */
  const savedState = !serverState ? (
    userPreferencesApi !== null ? t('Nothing saved yet — your choice here follows your account.') : null
  ) : serverMatches ? (
    t('Saved to your account.')
  ) : (
    t('The account holds a different choice; what you pick here replaces it.')
  )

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
