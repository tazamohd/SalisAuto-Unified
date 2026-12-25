// Design: project/workshop-flow/BookAppointment.dc.html
import { useEffect, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { Icon } from '@/components/ui/Icon'
import { useFormContext } from '@/components/ui/Form'
import { fieldId } from '@/components/ui/form/useZodForm'
import { usePreferences } from '@/providers/PreferencesProvider'

/** More services than this read better as a list than as a wall of tiles. */
export const MAX_SERVICE_TILES = 12

/** The booking page's service picker (BookAppointment.dc.html, section 2): the
 *  workshop's own services as tiles, writing the form's `serviceLabel`.
 *
 *  One is picked, not several: a booking carries a single service label. */
export function ServiceTiles({ services }: { services: readonly { icon: string; label: string }[] }) {
  const { t, tPair, rtl } = usePreferences()
  const form = useFormContext()
  const { registerField } = form
  useEffect(() => registerField('serviceLabel', 'Service'), [registerField])
  const value = String(form.values.serviceLabel ?? '')
  const error = form.submitted || form.touched.serviceLabel ? form.errors.serviceLabel : undefined
  const errorId = `${fieldId(form.id, 'serviceLabel')}-error`
  const at = services.findIndex((service) => service.label === value)

  const pick = (index: number) => {
    form.setValue('serviceLabel', services[index]!.label)
    form.markTouched('serviceLabel')
  }
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = services.length - 1
    const forward = event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')
    const back = event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')
    const next = forward ? (index === last ? 0 : index + 1) : back ? (index === 0 ? last : index - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? last : null
    if (next === null) return
    event.preventDefault()
    pick(next)
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        role="radiogroup"
        aria-label={t('Service')}
        aria-required="true"
        aria-describedby={error ? errorId : undefined}
        className="grid grid-cols-2 gap-2 lg:grid-cols-3"
      >
        {services.map((service, index) => {
          const on = index === at
          const name = tPair(service.label)
          return (
            <button
              key={service.label}
              id={index === 0 ? fieldId(form.id, 'serviceLabel') : undefined}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={index === (at === -1 ? 0 : at) ? 0 : -1}
              onClick={() => pick(index)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                'flex min-h-15 cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2 text-start font-ui',
                on ? 'border-salis-blue bg-blue-tint text-blue-ink ring-1 ring-inset ring-salis-blue' : 'border-border bg-card text-body hover:border-salis-blue',
              )}
            >
              <Icon name={service.icon} size={18} className={cn('flex-shrink-0', !on && 'text-muted')} />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold">{name.primary}</span>
                {name.secondary ? (
                  <span lang={rtl ? 'en' : 'ar'} className="text-xs">
                    {name.secondary}
                  </span>
                ) : null}
              </span>
            </button>
          )
        })}
      </div>
      {error ? (
        <p id={errorId} className="m-0 flex items-center gap-1.5 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={13} />
          {t(error)}
        </p>
      ) : null}
    </div>
  )
}
