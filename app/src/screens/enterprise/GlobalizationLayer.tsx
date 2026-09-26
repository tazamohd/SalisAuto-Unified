import { useEffect, useId, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { isValidTimeZone } from '@contract'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { Select } from '@/components/ui/Select'
import { ErrorState, Loading } from '@/components/ui/States'
import { useToast } from '@/components/ui/Toast'
import { adminRemainderApi, RepositoryError, type OrgLocaleSettings } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { exampleDate, type EditableLocale as Editable } from './locale-format'
import { measureDictionaries, measureScreens, share, type DictionaryCoverage, type ScreenCoverage } from './translation-coverage'

/** Globalization Layer (BLK-013). Was an honest gap naming a
 *  `globalizationLayer` collection that did not exist.
 *
 *  **Locale settings** are the organization's own row: `organizations` carried
 *  no locale columns at all, so `drizzle/0033` added default language, time
 *  zone, calendar display and digit style, read and written through
 *  `GET/PATCH /organization/locale` (`settings:v` / `settings:e`). Currency is
 *  shown as the fixed fact it is — every amount is stored in halalas — and is
 *  not editable.
 *
 *  **What reads these settings, said plainly.** The time zone dates invoices
 *  for the franchise royalty and decides which tool calibrations are due. The
 *  language, calendar and digit settings are recorded as the organization's
 *  defaults; each user's screen still follows their own language toggle, and
 *  this build's formatters do not yet default from them. The example below
 *  formats today with them so the choice is visible.
 *
 *  **Translation coverage** is measured, not quoted: counted from the Arabic
 *  dictionaries the app ships and from the registry's per-screen Arabic
 *  certification flags (`translation-coverage.ts`). */

const LANGUAGE_OPTIONS = [
  { value: 'ar', label: 'Arabic' },
  { value: 'en', label: 'English' },
] as const
const CALENDAR_OPTIONS = [
  { value: 'gregorian', label: 'Gregorian' },
  { value: 'hijri', label: 'Hijri (Umm al-Qura)' },
  { value: 'both', label: 'Gregorian and Hijri' },
] as const
const DIGIT_OPTIONS = [
  { value: 'latn', label: 'Western digits (0-9)' },
  { value: 'arab', label: 'Arabic-Indic digits' },
] as const

function LocaleSettingsCard({ locale }: { locale: UseQueryResult<OrgLocaleSettings> }) {
  const { t } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const { can } = useSession()
  const mayEdit = can('settings', 'e')
  const ids = { language: useId(), zone: useId(), calendar: useId(), digits: useId(), zones: useId() }
  const [draft, setDraft] = useState<Editable | null>(null)

  useEffect(() => {
    if (locale.data) setDraft({
      defaultLanguage: locale.data.defaultLanguage,
      timezone: locale.data.timezone,
      calendar: locale.data.calendar,
      numberFormat: locale.data.numberFormat,
    })
  }, [locale.data])

  const zones = useMemo(() => {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf
    return supported ? supported('timeZone') : []
  }, [])

  const save = useMutation({
    mutationFn: (patch: Editable) => adminRemainderApi!.updateOrgLocale(patch),
    onSuccess: (next) => {
      client.setQueryData(['organization', 'locale'], next)
      toast.show({ title: t('Locale settings saved') })
    },
    onError: (cause) => {
      toast.show({
        title: t('Could not save the locale settings'),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    },
  })

  if (!adminRemainderApi) {
    return (
      <Card className="flex items-start gap-3 p-4">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="Info" size={16} />
        </span>
        <p className="m-0 text-[13px] text-body">
          {t('The organization’s locale settings live on its own record, so they need the API:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-[11px]">organization/locale</span>
        </p>
      </Card>
    )
  }
  if (locale.isLoading || !draft) {
    return locale.isError ? (
      <Card className="p-6">
        <ErrorState description={(locale.error as Error | null)?.message} onRetry={() => void locale.refetch()} />
      </Card>
    ) : (
      <Card className="p-6">
        <Loading />
      </Card>
    )
  }

  const zoneValid = isValidTimeZone(draft.timezone)
  const set = <K extends keyof Editable>(key: K, value: Editable[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d))

  return (
    <Card className="flex flex-col gap-4 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">{t('Organization locale')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label htmlFor={ids.language} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Default language')}
          <Select id={ids.language} value={draft.defaultLanguage} disabled={!mayEdit} onChange={(e) => set('defaultLanguage', e.target.value as Editable['defaultLanguage'])} className="w-full">
            {LANGUAGE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
          </Select>
        </label>
        <label htmlFor={ids.zone} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Time zone')}
          <Input id={ids.zone} dir="ltr" list={ids.zones} value={draft.timezone} disabled={!mayEdit} invalid={!zoneValid} onChange={(e) => set('timezone', e.target.value)} inputSize="sm" />
          <datalist id={ids.zones}>
            {zones.map((zone) => <option key={zone} value={zone} />)}
          </datalist>
        </label>
        <label htmlFor={ids.calendar} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Calendar display')}
          <Select id={ids.calendar} value={draft.calendar} disabled={!mayEdit} onChange={(e) => set('calendar', e.target.value as Editable['calendar'])} className="w-full">
            {CALENDAR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
          </Select>
        </label>
        <label htmlFor={ids.digits} className="flex flex-col gap-1 text-[12px] font-medium text-muted">
          {t('Number format')}
          <Select id={ids.digits} value={draft.numberFormat} disabled={!mayEdit} onChange={(e) => set('numberFormat', e.target.value as Editable['numberFormat'])} className="w-full">
            {DIGIT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}
          </Select>
        </label>
      </div>
      {!zoneValid ? <p role="alert" className="m-0 text-[12.5px] text-salis-orange">{t('Not a recognised IANA time zone.')}</p> : null}

      <div className="rounded-lg bg-inset px-3 py-2 text-[13px]">
        <p className="m-0 text-[11px] font-medium text-muted">{t('Today, with these settings')}</p>
        {zoneValid ? exampleDate(draft).map((line) => <p key={line} className="m-0 font-semibold text-heading">{line}</p>) : <p className="m-0 text-muted">—</p>}
      </div>

      <div className="flex items-start gap-2 text-[12.5px] text-body">
        <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <p className="m-0">
          {t('Currency: SAR, fixed. Every amount is stored in halalas, so the currency is not a setting.')}
        </p>
      </div>
      <p className="m-0 text-[12px] text-muted">
        {t('In use today: the time zone dates invoices for franchise royalty and decides which tool calibrations are due. Language, calendar and digits are recorded as the organization’s defaults; each user’s screen still follows their own language toggle.')}
      </p>

      {mayEdit ? (
        <div>
          <Button size="md" onClick={() => draft && save.mutate(draft)} disabled={save.isPending || !zoneValid}>
            {save.isPending ? t('Saving...') : t('Save locale settings')}
          </Button>
        </div>
      ) : null}
    </Card>
  )
}

function useTranslationCoverage() {
  return useQuery<{ dictionary: DictionaryCoverage; screens: ScreenCoverage }>({
    queryKey: ['globalization', 'translation-coverage'],
    staleTime: Infinity,
    queryFn: async () => {
      const [{ AR }, { AR_SUPPLEMENT }, { AR_OVERRIDES }, { REGISTRY }] = await Promise.all([
        import('@/data/generated/ar'),
        import('@/data/ar-supplement'),
        import('@/data/ar-overrides'),
        import('@/data/generated/master-registry'),
      ])
      return {
        dictionary: measureDictionaries(AR, AR_SUPPLEMENT, AR_OVERRIDES),
        screens: measureScreens(REGISTRY.filter((entry) => entry.surface !== 'public')),
      }
    },
  })
}

function CoverageCard() {
  const { t } = usePreferences()
  const coverage = useTranslationCoverage()
  if (coverage.isLoading) return <Card className="p-6"><Loading /></Card>
  if (coverage.isError || !coverage.data) {
    return (
      <Card className="p-6">
        <ErrorState description={(coverage.error as Error | null)?.message} onRetry={() => void coverage.refetch()} />
      </Card>
    )
  }
  const { dictionary, screens } = coverage.data
  const certified = share(screens.certified, screens.screens)
  const tiles = [
    { label: t('Strings with Arabic'), value: String(dictionary.translated) },
    { label: t('Added or corrected by hand'), value: String(dictionary.addedByHand + dictionary.corrected) },
    { label: t('Kept in Latin script'), value: String(dictionary.keptLatin) },
    {
      label: t('Screens certified in Arabic'),
      value: certified === null ? '—' : `${screens.certified} / ${screens.screens} (${certified}%)`,
    },
  ]
  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">{t('Translation coverage')}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-lg bg-tint-blue px-3 py-2">
            <p className="m-0 text-[11px] text-muted">{tile.label}</p>
            <p className="m-0 font-mono text-[15px] font-semibold text-heading" dir="ltr">{tile.value}</p>
          </div>
        ))}
      </div>
      <p className="m-0 text-[12px] text-muted">
        {t('Counted from the Arabic dictionaries this build ships and from the registry’s per-screen Arabic audit. A string that only reaches the screen at runtime, such as a status read from a record, has no static entry to count.')}
      </p>
    </Card>
  )
}

export function GlobalizationLayer() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  /* Read here and handed down, so the page owns the one request its settings
   * card renders from. Null on a build with no API: the card says so. */
  const locale = useQuery<OrgLocaleSettings>({
    queryKey: ['organization', 'locale'],
    queryFn: () => adminRemainderApi!.orgLocale(),
    enabled: adminRemainderApi !== null,
  })

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Globe" title={t('Globalization Layer')} subtitle={t('Language, currency and regional settings')} />
        <LocaleSettingsCard locale={locale} />
        <CoverageCard />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Globe" title={t('Globalization Layer')} subtitle={t('Language, currency and regional settings')} />
      <LocaleSettingsCard locale={locale} />
      <CoverageCard />
    </div>
  )
}
