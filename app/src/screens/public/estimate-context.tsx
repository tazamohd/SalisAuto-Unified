import type { PublicEstimate } from '@/data/repository'
import { formatDate, workshopDay } from '@/lib/formatDate'
import { usePreferences } from '@/providers/PreferencesProvider'

/** How long the link still works. Arabic has its own word for one and for two,
 *  a plural for 3-10 and a singular after that; each is its own key. */
function HoursLeft({ hours }: { hours: number }) {
  const { t, rtl } = usePreferences()
  if (hours < 1) return <>{t('Less than an hour left')}</>
  if (hours === 1) return <>{t('1 hour left')}</>
  if (hours === 2) return <>{t('2 hours left')}</>
  const singular = rtl && new Intl.PluralRules('ar').select(hours) !== 'few'
  return <>{(singular ? t('{n} hours left, in the singular count form') : t('{n} hours left')).replace('{n}', String(hours))}</>
}

/** Who and what the estimate is for, and how long the link holds. */
export function EstimateContext({ estimate }: { estimate: PublicEstimate }) {
  const { t, language } = usePreferences()
  /* The workshop's day, read at noon so no device time zone moves it. */
  const day = (value: string) => formatDate(`${workshopDay(value)}T12:00:00Z`, language)
  return (
    <section
      aria-label={t('Estimate')}
      className="flex flex-col gap-1 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted"
    >
      <p className="m-0 text-[14px] font-semibold text-heading">
        {estimate.vehicle.label}
        {estimate.vehicle.plate ? (
          <>
            {' · '}
            <span dir="ltr" className="font-mono text-xs text-muted">
              {estimate.vehicle.plate}
            </span>
          </>
        ) : null}
      </p>
      <p className="m-0">
        {t('Advisor')} · <span className="text-body">{estimate.advisor.name}</span>
      </p>
      <p className="m-0">
        {t('Version')} {estimate.estimate.version}
        {estimate.estimate.validUntil ? (
          <>
            {' · '}
            {t('Valid until')} <bdi>{day(estimate.estimate.validUntil)}</bdi>
          </>
        ) : null}
      </p>
      {estimate.expiresAt ? (
        <p className="m-0">
          {t('Link expires')} <bdi>{day(estimate.expiresAt)}</bdi>
          {' · '}
          <span className="font-semibold text-orange-ink">
            <HoursLeft hours={estimate.hoursLeft} />
          </span>
        </p>
      ) : null}
    </section>
  )
}
