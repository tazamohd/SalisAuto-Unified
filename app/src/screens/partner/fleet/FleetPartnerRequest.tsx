import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Chip, ChipGroup } from '@/components/ui/Chip'
import { formatHalalas } from '@/components/ui/Money'
import { PageHeader } from '@/components/ui/PageHeader'
import type { FltRequestDraft, FltRequestOptions } from '@/data/repository/rows-fleet-partner'
import { cn } from '@/lib/cn'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, useUndoToast } from '@/screens/control-room/parts'
import { useFltActions, useFltRequestOptions } from './data'
import { FltBoundary } from './parts'
import { fill, useFltText } from './text-fleet'

const FOCUS =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue dark:focus-visible:outline-salis-bright'

/** «طلب خدمة» — one service request for one or more vehicles at any workshop
 *  on SALIS (FLTRequest.Web): pick the vehicles, the service and how the
 *  vehicle gets there, then the workshop, contracted ones first at their
 *  contract prices. */
export function FleetPartnerRequest() {
  const { t } = usePreferences()
  const options = useFltRequestOptions()
  return (
    <FltBoundary query={options} header={<PageHeader title={t('Request a service')} titleEn="Request a service" />}>
      {(data) => <RequestBody data={data} />}
    </FltBoundary>
  )
}

function RequestBody({ data }: { data: FltRequestOptions }) {
  const { t } = usePreferences()
  const text = useFltText()
  const say = useUndoToast()
  const { sendRequest } = useFltActions()
  const [vehicleIds, setVehicleIds] = useState<string[]>(() => data.vehicles.slice(0, 2).map((v) => v.id))
  const [service, setService] = useState<FltRequestDraft['service']>('pm')
  const [delivery, setDelivery] = useState<FltRequestDraft['delivery']>('driver')
  const [workshopId, setWorkshopId] = useState(data.workshops[0]?.id ?? '')
  const [note, setNote] = useState(() => t("The driver reports a noise from the Camry's front brakes"))

  const toggle = (id: string) => setVehicleIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))

  const send = async () => {
    const workshop = data.workshops.find((w) => w.id === workshopId)
    try {
      const done = await sendRequest.mutateAsync({ vehicleIds, service, delivery, workshopId, note })
      const name = workshop ? text.workshopShort(workshop) : ''
      const message = workshop?.slot
        ? fill(t('Request sent to {workshop} · {count} vehicles · {slot} · drivers notified'), {
            workshop: name,
            count: done.vehicles,
            slot: text.slot(workshop.slot),
          })
        : fill(t('Request sent to {workshop} · {count} vehicles · drivers notified'), { workshop: name, count: done.vehicles })
      say(message, done.undo)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  const services: { id: FltRequestDraft['service']; label: string }[] = [
    { id: 'pm', label: t('Periodic maintenance') },
    { id: 'inspection', label: t('Periodic inspection') },
    { id: 'repair', label: t('Repair') },
    { id: 'tyres', label: t('Tyres') },
  ]
  const deliveries: { id: FltRequestDraft['delivery']; label: string }[] = [
    { id: 'driver', label: t('The driver brings it') },
    { id: 'tow', label: t('Tow from the location') },
    { id: 'pickup', label: t('Pick-up from the workshop') },
  ]

  return (
    <>
      <PageHeader
        title={t('Request a service')}
        titleEn="Request a service"
        subtitle={t('For one or more vehicles · at any workshop on SALIS')}
        primaryAction={
          <Button variant="primary" loading={sendRequest.isPending} disabled={!vehicleIds.length} onClick={() => void send()}>
            {fill(t('Send request · {count} vehicles'), { count: vehicleIds.length })}
          </Button>
        }
      />

      <div className="flex flex-wrap items-start gap-4 desktop:gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Vehicles')}>
            {data.vehicles.map((v) => {
              const on = vehicleIds.includes(v.id)
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(v.id)}
                  className={cn(
                    'flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-start',
                    on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border border-border bg-card text-body',
                    FOCUS,
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md text-sm font-bold',
                      on ? 'border border-salis-blue bg-salis-blue text-white' : 'border-2 border-muted bg-card',
                    )}
                  >
                    {on ? '✓' : ''}
                  </span>
                  <span className="flex flex-col items-start">
                    <span className="text-sm font-semibold">{`${text.model(v.model)} ${v.plate}`}</span>
                    <span className="text-xs text-muted">{text.requestVehicleCaption(v.caption)}</span>
                  </span>
                </button>
              )
            })}
          </CrPanel>

          <CrPanel title={t('Service and delivery')}>
            <ChipGroup label={t('Service')} className="overflow-x-auto">
              {services.map((s) => (
                <Chip key={s.id} label={s.label} selected={service === s.id} onToggle={() => setService(s.id)} />
              ))}
            </ChipGroup>
            <ChipGroup label={t('Delivery')} className="overflow-x-auto">
              {deliveries.map((d) => (
                <Chip key={d.id} label={d.label} selected={delivery === d.id} onToggle={() => setDelivery(d.id)} />
              ))}
            </ChipGroup>
            <label className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-heading">{t('Note for the workshop')}</span>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={cn('rounded-md border border-border bg-inset p-3 font-action text-sm text-heading focus:border-salis-blue focus:bg-card', FOCUS)}
              />
            </label>
          </CrPanel>
        </div>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3 desktop:gap-4">
          <CrPanel title={t('Workshop')}>
            <div role="radiogroup" aria-label={t('Workshop')} className="flex flex-col gap-2">
              {data.workshops.map((w) => {
                const on = w.id === workshopId
                return (
                  <button
                    key={w.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setWorkshopId(w.id)}
                    className={cn(
                      'flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-start',
                      on ? 'border-2 border-salis-blue bg-blue-tint text-blue-ink' : 'border border-border bg-card text-body',
                      FOCUS,
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'h-5 w-5 flex-shrink-0 rounded-full',
                        on ? 'border-[6px] border-salis-blue bg-card' : 'border-2 border-muted',
                      )}
                    />
                    <span className="flex min-w-0 flex-1 flex-col items-start">
                      <span className="text-sm font-semibold">{text.workshopName(w)}</span>
                      <span className="text-xs text-muted">{text.workshopLine(w)}</span>
                    </span>
                    <span dir="ltr" className="font-mono text-[13px]">
                      {formatHalalas(w.pmPriceHalalas, { bare: true })}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="m-0 text-xs text-muted">{t('Price for periodic maintenance per vehicle · contracted workshops keep to the contract prices')}</p>
          </CrPanel>
        </div>
      </div>
    </>
  )
}
