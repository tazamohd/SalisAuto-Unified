import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { StatusChip } from '@/components/ui/StatusChip'
import type { SupDelivery, SupDeliveryStop } from '@/data/repository/rows-supplier-partner'
import { cn } from '@/lib/cn'
import { formatTime } from '@/lib/format'
import { usePreferences } from '@/providers/PreferencesProvider'
import { CrPanel, useUndoToast } from '@/screens/control-room/parts'
import { fill } from '@/screens/control-room/text'
import { useSupActions, useSupDelivery } from './data-supplier'
import { SupColumns, SupPage } from './parts-supplier'
import { useSupText } from './text-supplier'

/** «تطبيق السائق» — the driver's round and proof of delivery (SUPDelivery).
 *
 *  Phone-first: one column on a phone, the stops beside the proof on a wide
 *  screen. A stop is delivered only with the photo, the receiver's name and
 *  the 4-digit code the workshop gives; delivering raises the toast with Undo
 *  and moves on to the next stop. */
export function SupplierPartnerDelivery() {
  const { t } = usePreferences()
  const text = useSupText()
  const query = useSupDelivery()
  return (
    <SupPage
      query={query}
      labels={{
        title: t('Driver app'),
        titleEn: 'Driver app',
        subtitle: t('Delivery round and proof of delivery'),
      }}
      subtitleOf={(data) => fill(t('Delivery round and proof of delivery · driver {driver}'), { driver: text.name(data.driver) })}
    >
      {(data) => <DeliveryBody data={data} />}
    </SupPage>
  )
}

function DeliveryBody({ data }: { data: SupDelivery }) {
  const { t, language } = usePreferences()
  const text = useSupText()
  const say = useUndoToast()
  const { deliverStop } = useSupActions()
  const [picked, setPicked] = useState<string | null>(null)
  const [photoAt, setPhotoAt] = useState<string | null>(null)
  const [receiver, setReceiver] = useState(t('Majed · technician'))
  const [code, setCode] = useState('5 2 8 1')

  const left = data.stops.filter((s) => !s.delivered)
  const current: SupDeliveryStop = data.stops.find((s) => s.id === picked) ?? left[0] ?? data.stops[0]
  const place = text.name(current.place)

  const pick = (id: string) => {
    setPicked(id)
    setPhotoAt(null)
  }

  const deliver = async () => {
    if (!photoAt) {
      say(t('Take the delivery photo first'), undefined, { error: true })
      return
    }
    try {
      const done = await deliverStop.mutateAsync({ stopId: current.id, proof: { photo: true, receiver, code } })
      say(fill(t('Delivered {code} · the workshop was notified'), { code: current.code }), done.undo)
      setPicked(null)
      setPhotoAt(null)
    } catch {
      say(t('That did not go through. Nothing was changed.'), undefined, { error: true })
    }
  }

  return (
    <SupColumns
      main={
        <CrPanel title={t('Proof of delivery')}>
          <span className="flex flex-col gap-0.5">
            <span className="text-[15px] font-bold text-heading">{place}</span>
            <span className="text-[13px] text-muted">{text.stopDetail(current.code, current.detail)}</span>
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => say(fill(t('Maps opened to {place}'), { place }))}>
              <Icon name="MapPin" size={16} />
              {t('Map')}
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => say(t('Calling the workshop'))}>
              <Icon name="Phone" size={16} />
              {t('Call')}
            </Button>
          </div>
          {current.delivered ? (
            <span role="status" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-ink">
              <Icon name="Check" size={16} />
              {t('Delivered · the invoice entered the workshop account')}
            </span>
          ) : (
            <div className="flex flex-col gap-3">
              {photoAt ? (
                <span
                  role="img"
                  aria-label={t('Delivery photo')}
                  className="flex h-24 items-end rounded-md bg-chip p-2 text-xs text-muted"
                >
                  {fill(t('Delivery photo · {time}'), { time: photoAt })}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPhotoAt(formatTime(new Date(), language))}
                  className={cn(
                    'flex h-24 cursor-pointer items-center justify-center rounded-md border border-dashed border-salis-orange bg-orange-tint text-sm font-semibold text-heading',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                  )}
                >
                  {t('Take a photo of the part at delivery')}
                </button>
              )}
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
                {t('Receiver name')}
                <Input value={receiver} onChange={(e) => setReceiver(e.target.value)} size="lg" />
              </label>
              <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-heading">
                {t('Receiving code from the workshop')}
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  size="lg"
                  className="text-center font-mono text-xl tracking-[.3em]"
                />
              </label>
              <Button variant="primary" size="lg" onClick={() => void deliver()} loading={deliverStop.isPending}>
                {t('Delivered')}
              </Button>
            </div>
          )}
        </CrPanel>
      }
      aside={
        <CrPanel title={t('Today’s round')}>
          <span role="status" className="text-[13px] font-semibold text-blue-ink">
            {left.length ? fill(t('{count} deliveries left'), { count: left.length }) : t('Today’s round is finished')}
          </span>
          <div className="flex flex-col gap-2">
            {data.stops.map((stop, index) => {
              const on = stop.id === current.id && !stop.delivered
              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => pick(stop.id)}
                  className={cn(
                    'flex min-h-16 cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-start text-body',
                    'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-salis-blue',
                    on ? 'border-2 border-salis-blue bg-page' : 'border border-border bg-card',
                  )}
                >
                  <span dir="ltr" className="flex h-7 w-7 items-center justify-center rounded-full bg-salis-navy text-[13px] font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-sm font-semibold">{text.name(stop.place)}</span>
                    <span className="text-xs text-muted">
                      {text.stopDetail(stop.code, stop.detail)} · {stop.distanceKm} {t('km')}
                    </span>
                  </span>
                  <StatusChip tone={stop.delivered ? 'progress' : on ? 'done' : 'neutral'}>
                    {stop.delivered ? t('Stop delivered') : on ? t('Current') : t('Next')}
                  </StatusChip>
                </button>
              )
            })}
          </div>
        </CrPanel>
      }
    />
  )
}
