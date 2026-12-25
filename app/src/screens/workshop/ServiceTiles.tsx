// Design: project/workshop-flow/BookAppointment.dc.html
import { useEffect } from 'react'
import { MAX_BOOKING_SERVICES } from '@contract'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { useFormContext } from '@/components/ui/Form'
import { fieldId } from '@/components/ui/form/useZodForm'
import { usePreferences } from '@/providers/PreferencesProvider'
import { DurationText } from './BookingPageLayout'
import { serviceTotals, type BookableService } from './booking-services'

/** The longest visit the form takes: a day. */
const MAX_VISIT_MINS = 24 * 60

/** The booking's service picker (BookAppointment.dc.html, section 2): the
 *  workshop's own services as tiles, one or more of them.
 *
 *  It writes three values: `serviceIds`, what is picked and in which order;
 *  `serviceLabel`, the one line the calendar and the job card read; and, when
 *  every service picked has a time, `durationMins`. The duration stays a field
 *  the desk can change afterwards. */
export function ServiceTiles({ services }: { services: readonly BookableService[] }) {
  const { t, tPair, rtl } = usePreferences()
  const form = useFormContext()
  const { registerField } = form
  useEffect(() => registerField('serviceLabel', 'Service'), [registerField])
  const picked = (form.values.serviceIds ?? []) as readonly string[]
  const line = String(form.values.serviceLabel ?? '')
  const error = form.submitted || form.touched.serviceLabel ? form.errors.serviceLabel : undefined
  const errorId = `${fieldId(form.id, 'serviceLabel')}-error`
  const full = picked.length >= MAX_BOOKING_SERVICES

  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((other) => other !== id) : [...picked, id]
    const totals = serviceTotals(services, next)
    form.setValue('serviceIds', next)
    form.setValue('serviceLabel', totals.label)
    if (totals.durationMins !== null) form.setValue('durationMins', String(Math.min(totals.durationMins, MAX_VISIT_MINS)))
    form.markTouched('serviceLabel')
  }
  const untimed = picked.length > 0 && serviceTotals(services, picked).durationMins === null

  return (
    <div className="flex flex-col gap-2">
      <div
        role="group"
        aria-label={t('Services')}
        aria-describedby={error ? errorId : undefined}
        /* A long list scrolls in place; the padding keeps focus rings whole. */
        className="-m-1 grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto p-1 lg:grid-cols-3"
      >
        {services.map((service, index) => {
          const on = picked.includes(service.id)
          const pair = tPair(service.label)
          const name = service.labelAr
            ? rtl
              ? { primary: service.labelAr, secondary: service.label }
              : { primary: service.label, secondary: service.labelAr }
            : pair
          return (
            <button
              key={service.id}
              id={index === 0 ? fieldId(form.id, 'serviceLabel') : undefined}
              type="button"
              role="checkbox"
              aria-checked={on}
              disabled={!on && full}
              onClick={() => toggle(service.id)}
              className={cn(
                'flex min-h-15 cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-start font-ui disabled:cursor-not-allowed disabled:opacity-60',
                on ? 'border-salis-blue bg-blue-tint text-blue-ink ring-1 ring-inset ring-salis-blue' : 'border-border bg-card text-body hover:border-salis-blue',
              )}
            >
              <Icon name={on ? 'Check' : service.icon} size={18} className={cn('flex-shrink-0', !on && 'text-muted')} />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold">{name.primary}</span>
                {name.secondary || service.durationMins !== null ? (
                  <span className="text-xs">
                    {name.secondary ? <span lang={rtl ? 'en' : 'ar'}>{name.secondary}</span> : null}
                    {name.secondary && service.durationMins !== null ? ' · ' : null}
                    {service.durationMins !== null ? <DurationText minutes={service.durationMins} /> : null}
                  </span>
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
      {picked.length === 0 && line ? (
        <p className="m-0 text-xs text-muted">
          {t('Booked as')}: <bdi className="font-semibold text-body">{line}</bdi>
        </p>
      ) : null}
      {untimed ? (
        <p className="m-0 text-xs text-muted">{t('Not every service here has a set time. Check the duration.')}</p>
      ) : null}
      {error ? (
        <p id={errorId} className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={13} />
          {t(error)}
        </p>
      ) : null}
    </div>
  )
}
