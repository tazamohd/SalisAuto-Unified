import { useEffect, useRef } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { userPreferencesApi, type UserPreferencesView } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'

/** Language and theme, saved to the signed-in account
 *  (`GET/PATCH /user-preferences`, F-226).
 *
 *  One implementation for the two screens that offer it: Profile, where
 *  `/user-settings` now lands, and the User Settings screen it came from. */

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

/** The read, the save and what to say about them. */
export function useAccountPreferences() {
  const { t, language, theme, setLanguage, setTheme } = usePreferences()
  const { user } = useSession()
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

  const failure = preferences.isError ? settingsFailureText(preferences.error, t) : null
  const saving = save.isPending
  const saveFailure = save.isError ? settingsFailureText(save.error, t) : null
  /** The server's stored choice, when one exists and differs from what the
   *  provider holds right now — the honest "the account says otherwise" state. */
  const serverState = preferences.data
  const serverMatches =
    !serverState || ((serverState.language === null || serverState.language === language) &&
      (serverState.theme === null || serverState.theme === theme))

  /** Where the account's saved choice stands, said from the server's answer:
   *  saved and matching, saved and different, or nothing saved yet. */
  const savedState = !serverState ? (
    userPreferencesApi !== null ? t('Nothing saved yet — your choice here follows your account.') : null
  ) : serverMatches ? (
    t('Saved to your account.')
  ) : (
    t('The account holds a different choice; what you pick here replaces it.')
  )

  const choices = (
    <>
      <PreferenceChoice
        id="account-language"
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
        id="account-theme"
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

  return { preferences, choices, savedState, saving, failure, saveFailure }
}

/** The choices as a card of their own, for a screen that is not only about
 *  them. A failed read is a note: the choices keep working on local values. */
export function AccountPreferencesCard({ compact = false }: { compact?: boolean }) {
  const { t } = usePreferences()
  const { live } = useSession()
  const { preferences, choices, savedState, saving, failure, saveFailure } = useAccountPreferences()
  const note = !live
    ? t('Not signed in to a server: your language and theme stay as they are on this device.')
    : preferences.isLoading || preferences.isError
      ? null
      : savedState
  return (
    <Card className={compact ? 'rounded-2xl p-4' : 'rounded-2xl p-6'}>
      <h2 className="mb-4 text-base font-bold text-heading">{t('Preferences')}</h2>
      <div className="flex flex-col gap-4">
        {choices}
        {saving ? <p role="status" className="m-0 text-xs text-muted">{t('Saving…')}</p> : null}
        {!saving && note ? <p className="m-0 text-xs text-muted">{note}</p> : null}
        {preferences.isError ? (
          <p role="alert" className="m-0 text-xs text-salis-orange-ink">
            {failure ?? t('Your language and theme stay as they are on this device.')}
          </p>
        ) : null}
        {saveFailure ? <p role="alert" className="m-0 text-xs text-salis-orange-ink">{saveFailure}</p> : null}
      </div>
    </Card>
  )
}
