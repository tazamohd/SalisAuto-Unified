import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { MobilePageHeader } from '@/components/shell/MobileShell'
import { Card } from '@/components/ui/Card'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { ErrorState, Loading } from '@/components/ui/States'
import { orgSettingsApi, type EffectiveOrgSettings } from '@/data/repository'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { ORG_SETTINGS_EFFECTIVE_KEY } from '@/screens/admin/org-settings-shared'
import { exampleDate, FALLBACK_TIMEZONE } from './locale-format'
import { measureDictionaries, measureScreens, share, type DictionaryCoverage, type ScreenCoverage } from './translation-coverage'

/** Globalization Layer (BLK-013). Was an honest gap naming a
 *  `globalizationLayer` collection that did not exist.
 *
 *  **Locale settings** are shown, not edited, here. They live on the org row
 *  of `org_settings` (drizzle/0035) — default language, time zone and
 *  calendar — and Advanced Settings is the one screen that writes them
 *  (`PATCH /org-settings/org`). This page reads the same row through
 *  `GET /org-settings/effective` and links there, so an org never has two
 *  answers to "what is our time zone". A value nobody has set is shown as not
 *  set, never as a default dressed up as a choice. Currency is shown as the
 *  fixed fact it is — every amount is stored in halalas.
 *
 *  **What reads these settings, said plainly.** The time zone dates invoices
 *  for the franchise royalty and decides which tool calibrations are due
 *  (Asia/Riyadh when unset). Language and calendar are recorded defaults;
 *  each user's screen still follows their own language toggle.
 *
 *  **Translation coverage** is measured, not quoted: counted from the Arabic
 *  dictionaries the app ships and from the registry's per-screen Arabic
 *  certification flags (`translation-coverage.ts`). */

const LANGUAGE_LABEL = { ar: 'Arabic', en: 'English' } as const
const CALENDAR_LABEL = { gregory: 'Gregorian', 'islamic-umalqura': 'Hijri (Umm al-Qura)' } as const

function LocaleSettingsCard() {
  const { t } = usePreferences()
  const { can } = useSession()
  const locale = useQuery<EffectiveOrgSettings>({
    queryKey: ORG_SETTINGS_EFFECTIVE_KEY,
    queryFn: () => orgSettingsApi!.effective(),
    enabled: orgSettingsApi !== null,
  })

  if (!orgSettingsApi) {
    return (
      <Card className="flex items-start gap-3 p-4">
        <span className="flex flex-shrink-0 rounded-lg bg-tint-blue p-2 text-salis-blue">
          <Icon name="Info" size={16} />
        </span>
        <p className="m-0 text-[13px] text-body">
          {t('The organization’s locale settings live on its own record, so they need the API:')}{' '}
          <span dir="ltr" translate="no" className="font-mono text-[11px]">org-settings/effective</span>
        </p>
      </Card>
    )
  }
  if (locale.isError) {
    return (
      <Card className="p-6">
        <ErrorState description={(locale.error as Error | null)?.message} onRetry={() => void locale.refetch()} />
      </Card>
    )
  }
  if (locale.isLoading || !locale.data) {
    return (
      <Card className="p-6">
        <Loading />
      </Card>
    )
  }

  const { defaultLanguage, timezone, calendar } = locale.data.settings
  const rows = [
    { label: t('Default language'), value: defaultLanguage ? t(LANGUAGE_LABEL[defaultLanguage]) : null, note: null },
    {
      label: t('Time zone'),
      value: timezone,
      note: timezone ? null : `${t('Dates use')} ${FALLBACK_TIMEZONE}`,
    },
    { label: t('Calendar display'), value: calendar ? t(CALENDAR_LABEL[calendar]) : null, note: null },
  ]

  return (
    <Card className="flex flex-col gap-4 p-4">
      <p className="m-0 text-[14px] font-semibold text-heading">{t('Organization locale')}</p>
      <dl className="m-0 grid gap-3 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label} className="rounded-lg bg-inset px-3 py-2">
            <dt className="text-[11px] font-medium text-muted">{row.label}</dt>
            <dd className="m-0 text-[13px] font-semibold text-heading" dir={row.label === t('Time zone') && row.value ? 'ltr' : undefined}>
              {row.value ?? t('Not set')}
            </dd>
            {row.note ? (
              <dd className="m-0 text-[11px] text-muted">
                {row.note}
              </dd>
            ) : null}
          </div>
        ))}
      </dl>

      <div className="rounded-lg bg-inset px-3 py-2 text-[13px]">
        <p className="m-0 text-[11px] font-medium text-muted">{t('Today, with these settings')}</p>
        <p className="m-0 font-semibold text-heading">{exampleDate(locale.data.settings)}</p>
      </div>

      <div className="flex items-start gap-2 text-[12.5px] text-body">
        <Icon name="Info" size={14} className="mt-0.5 flex-shrink-0 text-salis-blue" />
        <p className="m-0">
          {t('Currency: SAR, fixed. Every amount is stored in halalas, so the currency is not a setting.')}
        </p>
      </div>
      <p className="m-0 text-[12px] text-muted">
        {t('In use today: the time zone dates invoices for franchise royalty and decides which tool calibrations are due. Language and calendar are recorded as the organization’s defaults; each user’s screen still follows their own language toggle.')}
      </p>

      {can('settings', 'e') ? (
        <Link to="/advanced-settings" className="text-[13px] font-medium text-salis-blue hover:underline">
          {t('Change these in Advanced Settings')}
        </Link>
      ) : null}
    </Card>
  )
}

function useTranslationCoverage() {
  return useQuery<{ dictionary: DictionaryCoverage; screens: ScreenCoverage }>({
    queryKey: ['globalization', 'translation-coverage'],
    staleTime: Infinity,
    queryFn: async () => {
      const [{ AR }, { AR_SUPPLEMENT }, overrides, { REGISTRY }] = await Promise.all([
        import('@/data/generated/ar'),
        import('@/data/ar-supplement'),
        import('@/data/ar-overrides').then((m) => m.loadArOverrides()),
        import('@/data/generated/master-registry'),
      ])
      return {
        dictionary: measureDictionaries(AR, AR_SUPPLEMENT, overrides),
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

  if (isMobile) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        <MobilePageHeader icon="Globe" title={t('Globalization Layer')} subtitle={t('Language, currency and regional settings')} />
        <LocaleSettingsCard />
        <CoverageCard />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      <PageHeader icon="Globe" title={t('Globalization Layer')} subtitle={t('Language, currency and regional settings')} />
      <LocaleSettingsCard />
      <CoverageCard />
    </div>
  )
}
