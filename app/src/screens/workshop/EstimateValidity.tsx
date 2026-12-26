import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { queryKeys } from '@/data/useCollection'
import { formatDualDate } from '@/lib/format'
import { workshopDayOf, workshopToday } from '@/lib/workshopTimeZone'
import { endOfWorkshopDay, type EstimateValidity } from '@/lib/estimate-validity'
import { refusalText } from '@/lib/refusal-text'
import { usePreferences } from '@/providers/PreferencesProvider'
import { setEstimateValidity } from './api'

/** The quote's validity beside its title (FIX-010).
 *
 *  The board draws "Valid until 31 Oct 2026" with its Hijri reading; both come
 *  from `formatDualDate`, read in Riyadh time. A lapsed quote says so in orange
 *  with an icon and words, never colour alone. An estimate with no date says
 *  that rather than assuming a period, and a row that does not carry the field
 *  at all (the fixture build) shows nothing — it is not known to have none. */
export function ValidityLine({ validity }: { validity: EstimateValidity }) {
  const { t } = usePreferences()
  if (validity.kind === 'unknown') return null
  if (validity.kind === 'none') {
    return (
      <p className="m-0 mt-1 flex items-center gap-1.5 text-sm text-muted">
        <Icon name="Info" size={14} className="text-link" />
        {t('No validity date was set on this estimate.')}
      </p>
    )
  }
  const pair = validity.until ? formatDualDate(validity.until) : null
  const dates = pair ? (
    <>
      <span dir="ltr" lang="en">{pair.gregorian}</span>
      <span aria-hidden="true"> · </span>
      <span lang="ar" dir="rtl">{pair.hijri}</span>
    </>
  ) : null
  if (validity.kind === 'lapsed') {
    return (
      <div className="mt-1 flex items-start gap-1.5 text-sm">
        <Icon name="Clock" size={14} className="mt-0.5 flex-shrink-0 text-salis-orange-ink" />
        <p className="m-0">
          <span className="font-bold text-salis-orange-ink">{t('This estimate has expired')}</span>
          {dates ? (
            <span className="block text-body">
              {t('It was valid until')} {dates}
            </span>
          ) : null}
        </p>
      </div>
    )
  }
  return (
    <p className="m-0 mt-1 flex items-start gap-1.5 text-sm text-body">
      <Icon name="CalendarClock" size={14} className="mt-0.5 flex-shrink-0 text-link" />
      <span>
        {t('Valid until')} {dates}
      </span>
    </p>
  )
}

/** Sets the day the price holds until, on a draft or a lapsed quote. A quote
 *  marked expired goes back to draft with it, the only way the lifecycle lets
 *  it be sent again. The day is the advisor's: no period is suggested. */
export function ValidityEditor({
  estimate,
}: {
  estimate: { _id?: string; id: string; status: string; validUntil?: string | null }
}) {
  const { t, rtl } = usePreferences()
  const toast = useToast()
  const client = useQueryClient()
  const stored = estimate.validUntil ? workshopDayOf(new Date(estimate.validUntil)) : ''
  const [typed, setTyped] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const day = typed ?? stored
  const until = endOfWorkshopDay(day)
  const today = workshopToday()

  async function save() {
    if (!until) return
    setSaving(true)
    try {
      await setEstimateValidity(estimate._id ?? estimate.id, until, estimate.status === 'expired')
      await client.invalidateQueries({ queryKey: queryKeys.all('estimates') })
      setTyped(null)
      toast.show({ title: t('Validity date saved') })
    } catch (cause) {
      toast.show({ title: t('Could not save the date'), description: refusalText(cause, t, rtl), error: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-2.5">
      <label className="flex flex-col gap-1 text-xs text-muted">
        {t('Price holds until')}
        <Input
          type="date"
          dir="ltr"
          min={today}
          value={day}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      <Button
        variant="outline"
        onClick={() => void save()}
        loading={saving}
        disabled={!until || day < today || day === stored}
      >
        {t('Save date')}
      </Button>
      {typed && day < today ? <PastDayNote /> : null}
    </div>
  )
}

/** Why a day that has gone is not taken. */
export function PastDayNote() {
  const { t } = usePreferences()
  return (
    <p role="status" className="m-0 flex basis-full items-start gap-1.5 text-sm text-salis-orange-ink">
      <Icon name="AlertTriangle" size={16} className="mt-0.5 flex-shrink-0" />
      {t('Choose today or a later day.')}
    </p>
  )
}
