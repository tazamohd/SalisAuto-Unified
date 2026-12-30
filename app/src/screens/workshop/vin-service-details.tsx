import { vinServiceDetailsEmpty, type VinServiceLookup } from '@contract'
import { Badge } from '@/components/ui/Badge'
import { Icon } from '@/components/ui/Icon'
import { usePreferences } from '@/providers/PreferencesProvider'

/** What the deployment's VIN service said about a decoded VIN — the part the
 *  offline decoder cannot read (model, body, engine).
 *
 *  It is shown as the service's answer, with its source named, never merged
 *  into the offline facts above it. A value the service does not hold has no
 *  row at all. When the service flagged the decode — which is the usual case
 *  for a Gulf-spec VIN on NHTSA vPIC, whose data is U.S.-market filings — the
 *  warning sits above the values, with the service's own wording under it. */

const SOURCE_LABEL: Record<'nhtsa_vpic' | 'mock', string> = {
  nhtsa_vpic: 'NHTSA vPIC',
  mock: 'Mock VIN service',
}

function Notice({ tone, children }: { tone: 'muted' | 'warning'; children: string }) {
  return (
    <p className={`m-0 flex items-start gap-1.5 text-[12px] ${tone === 'warning' ? 'text-salis-orange' : 'text-muted'}`}>
      <Icon name={tone === 'warning' ? 'AlertTriangle' : 'Info'} size={14} className="mt-0.5 flex-shrink-0" />
      <span>{children}</span>
    </p>
  )
}

export function VinServiceSection({ service }: { service: VinServiceLookup | undefined }) {
  const { t } = usePreferences()
  /* An API that predates the service sends no `service` at all; a malformed
   * VIN was never sent, and the problem is already named above. */
  if (!service || service.state === 'not_sent') return null

  if (service.state === 'unconfigured') {
    return (
      <Notice tone="muted">
        {t('No external VIN service is set up for this deployment, so the model, body and engine are not looked up.')}
      </Notice>
    )
  }
  if (service.state === 'unavailable') {
    return (
      <Notice tone="warning">
        {t('The VIN service could not be reached, so the model, body and engine are missing. The decode above does not depend on it.')}
      </Notice>
    )
  }
  if (service.mock) {
    return <Notice tone="muted">{t('Mock VIN service: nothing was looked up, so there are no vehicle details.')}</Notice>
  }

  const details = service.details
  if (details === null || vinServiceDetailsEmpty(details)) {
    return <Notice tone="muted">{t('The VIN service holds no details for this VIN.')}</Notice>
  }

  const rows: [string, string | null][] = [
    ['Make', details.make],
    ['Model', details.model],
    ['Series', details.series],
    ['Trim', details.trim],
    ['Model year', details.modelYear === null ? null : String(details.modelYear)],
    ['Body', details.bodyClass],
    ['Vehicle type', details.vehicleType],
    ['Doors', details.doors === null ? null : String(details.doors)],
    ['Engine', details.engineModel],
    ['Engine size', details.displacementLitres === null ? null : `${details.displacementLitres.toFixed(1)} L`],
    ['Cylinders', details.engineCylinders === null ? null : String(details.engineCylinders)],
    ['Fuel', details.fuelType],
    ['Drivetrain', details.driveType],
    ['Transmission', details.transmission],
    ['Built in', details.plantCountry],
  ]

  return (
    <section className="flex flex-col gap-3 border-t border-border/60 pt-4" aria-label={t('Vehicle details from the VIN service')}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="m-0 text-[13px] font-semibold text-heading">{t('Vehicle details')}</h3>
        <Badge background="var(--tint-neutral)" color="var(--text-muted)">
          <span dir="ltr" translate="no">
            {SOURCE_LABEL[service.source]}
          </span>
        </Badge>
      </div>

      {service.clean ? null : (
        <div className="flex flex-col gap-1">
          <Notice tone="warning">
            {t('The service flagged this decode, so these details may be incomplete or wrong. Its records cover vehicles sold in the United States; check them against the car.')}
          </Notice>
          {service.note ? (
            <p dir="ltr" lang="en" className="m-0 text-start text-[11px] text-muted">
              {service.note}
            </p>
          ) : null}
        </div>
      )}

      <dl className="grid gap-x-6 gap-y-2 text-[13px] sm:grid-cols-2">
        {rows.map(([label, value]) =>
          value === null ? null : (
            <div key={label} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5">
              <dt className="text-muted">{t(label)}</dt>
              <dd className="m-0 text-end font-medium text-heading" dir="auto">
                {value}
              </dd>
            </div>
          ),
        )}
      </dl>
    </section>
  )
}
