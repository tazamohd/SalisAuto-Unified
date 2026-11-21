import { useMemo } from 'react'
import { Icon } from '@/components/ui/Icon'
import { useFormContext } from '@/components/ui/Form'
import { vehicleBrandById } from '@/data/vehicle-catalog'
import { usePreferences } from '@/providers/PreferencesProvider'
import {
  CATALOG_FROM_YEAR,
  generationFor,
  manualFor,
  modelsFor,
  twinsFor,
  type VehicleModel,
} from './vehicle-catalog'

/** The catalogue's entry for the model this form names, or undefined. The
 *  series is free text (a combobox), so it is matched without regard to case
 *  or surrounding spaces; anything else is a car the catalogue does not know. */
function catalogueModel(brandId: string, series: string): VehicleModel | undefined {
  const make = vehicleBrandById(brandId)?.name
  const wanted = series.trim().toLowerCase()
  if (!make || !wanted) return undefined
  return modelsFor(make).find((entry) => entry.model.toLowerCase() === wanted)
}

/** What the reference catalogue knows about the car the vehicle fields name.
 *
 *  `VehicleFields` records the car — brand, series, trim, year. Once the three
 *  that identify a generation are set and the catalogue holds that model, this
 *  says which generation it is (the chassis code a parts desk asks for), the
 *  trims sold in the region for it (what the free-text Model field usually
 *  holds), which other badge the same car is sold under, and which factory
 *  owner's manual it shipped with — with the maker's own owner portal where
 *  the catalogue records one, and no link where it does not.
 *
 *  It only reads: nothing here writes to the form. A car the catalogue does
 *  not know, or a model year before the catalogue's first (2000), renders
 *  nothing rather than a guess. Reads the enclosing `Form`'s values, so it sits
 *  inside the same `Form` as `VehicleFields`. */
export function VehicleReference() {
  const { t } = usePreferences()
  const form = useFormContext()
  const text = (name: string) => {
    const value = form.values[name]
    return typeof value === 'string' ? value : ''
  }
  const brandId = text('vehicleBrand')
  const series = text('vehicleSeries')
  const year = Number(text('vehicleYear'))

  const model = useMemo(() => catalogueModel(brandId, series), [brandId, series])
  if (!model || !Number.isInteger(year) || year < CATALOG_FROM_YEAR) return null
  const generation = generationFor(model, year)
  if (!generation) return null
  const twins = twinsFor(model)
  const manual = manualFor(model, year)
  const trims = generation.trims ?? []

  return (
    <section
      aria-label={t('From the catalogue')}
      className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-inset/60 p-3 text-[12px]"
    >
      <h3 className="m-0 font-action text-[11px] font-semibold uppercase tracking-[.06em] text-muted">
        {t('From the catalogue')}
      </h3>
      <dl className="m-0 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <dt className="font-action font-medium text-muted">{t('Generation')}</dt>
          <dd className="m-0 font-mono text-heading" dir="ltr">
            {generation.code ?? '—'} · {generation.from}–{generation.to ?? t('present')}
          </dd>
        </div>

        {trims.length ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <dt className="font-action font-medium text-muted">{t('Trims sold in the region')}</dt>
            <dd className="m-0 font-mono text-heading" dir="ltr">
              {trims.join(' · ')}
            </dd>
          </div>
        ) : null}

        {twins.length ? (
          <div className="flex flex-col gap-1">
            <dt className="font-action font-medium text-muted">{t('Same car under another badge')}</dt>
            {twins.map((twin) => (
              <dd key={`${twin.make}-${twin.model}`} className="m-0 flex items-center gap-1.5">
                <Icon name="GitBranch" size={13} className="flex-shrink-0 text-salis-blue" />
                <span className="font-semibold text-heading" dir="ltr">{`${twin.make} ${twin.model}`}</span>
              </dd>
            ))}
          </div>
        ) : (
          <div className="flex items-start gap-1.5 text-muted">
            <Icon name="GitBranch" size={13} className="mt-0.5 flex-shrink-0" />
            <span>{t('No platform twin in another brand is recorded for this model.')}</span>
          </div>
        )}

        <div className="flex flex-col gap-0.5">
          <dt className="font-action font-medium text-muted">{t('Original owner’s manual')}</dt>
          <dd className="m-0 text-body" dir="ltr">
            {manual.title}
          </dd>
          <dd className="m-0 text-muted">
            {t('Issued by')} <span dir="ltr">{manual.publisher}</span>
            {manual.portal ? (
              <>
                {' · '}
                <a
                  href={manual.portal}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[24px] items-center gap-1 text-salis-blue"
                >
                  {t('Owner portal')}
                  <Icon name="ExternalLink" size={12} />
                </a>
              </>
            ) : null}
          </dd>
        </div>
      </dl>
    </section>
  )
}
