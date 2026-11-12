import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { Bilingual } from '@/components/ui/Bilingual'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Skeleton } from '@/components/ui/States'
import { useModal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { appointmentsApi, RepositoryError, type SeriesOccurrence, type SeriesOccurrences } from '@/data/repository'

/** One date of a series, as a status chip: a kept date is in progress, a date
 *  that is not booked (a clash) needs attention, a called-off one is inert. */
const OCCURRENCE_TONE: Record<string, StatusTone> = {
  booked: 'progress',
  cancelled: 'neutral',
  skipped: 'neutral',
}

/** The plan a booking belongs to, and what can be done with one date of it.
 *
 *  A recurring booking is an ordinary booking that also belongs to a series,
 *  so the actions here are the three a counter actually needs when a customer
 *  cannot make one visit:
 *
 *  - **Skip this date** — the date is not booked. A booking that was already
 *    made for it is called off, because a booking nobody will honour is worse
 *    than no booking, and the series records the date so the gap has an
 *    explanation.
 *  - **Cancel this date** — the date was booked and is now called off. The
 *    booking stands cancelled with its history intact; the series carries on.
 *  - **Stop repeating after this date** — the series ends here and the
 *    bookings after it are called off, because a customer who turns up for a
 *    date the series promised deserves a booking, not a series.
 *
 *  The server holds the rules; this panel shows what the series holds and
 *  asks the server to act. Nothing here decides a date on its own. */
export function AppointmentSeriesPanel({
  seriesId,
  date,
  onChanged,
}: {
  seriesId: string
  /** The date of the booking being edited. */
  date: string
  /** Called after an action, so the board can refresh. */
  onChanged?: () => void
}) {
  const { t } = usePreferences()
  const { can } = useSession()
  const toast = useToast()
  const { confirm } = useModal()
  const [series, setSeries] = useState<SeriesOccurrences | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!appointmentsApi) return
    setLoading(true)
    try {
      const loaded = await appointmentsApi.seriesOccurrences(seriesId)
      setSeries(loaded)
      setError(null)
    } catch (cause) {
      setError(cause instanceof RepositoryError ? cause.message : String(cause))
    } finally {
      setLoading(false)
    }
  }, [seriesId])

  useEffect(() => {
    void load()
  }, [load])

  if (!appointmentsApi) return null

  const canEdit = can('appointments', 'e')
  const occurrences: readonly SeriesOccurrence[] = series?.occurrences ?? []
  const thisOccurrence = occurrences.find((occurrence) => occurrence.date === date) ?? null
  const booked = occurrences.filter((occurrence) => occurrence.state === 'booked').length

  const run = async (action: () => Promise<void>, failureTitle: string) => {
    setBusy(true)
    try {
      await action()
      await load()
      onChanged?.()
    } catch (cause) {
      toast.show({
        title: t(failureTitle),
        description: cause instanceof RepositoryError ? cause.message : String(cause),
        error: true,
      })
    } finally {
      setBusy(false)
    }
  }

  const skipThisDate = async () => {
    const agreed = await confirm({
      title: t('Skip this date?'),
      description: t('The booking on this date is called off. The rest of the series carries on.'),
      icon: 'CalendarX',
      confirmLabel: t('Skip'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    await run(async () => {
      await appointmentsApi!.skipOccurrence(seriesId, { date })
      toast.show({ title: t('Date skipped'), description: date })
    }, 'Could not skip the date')
  }

  const cancelThisDate = async () => {
    const agreed = await confirm({
      title: t('Cancel this date?'),
      description: t('The booking on this date is called off and stands cancelled. The rest of the series carries on.'),
      icon: 'CalendarX',
      confirmLabel: t('Cancel'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    await run(async () => {
      await appointmentsApi!.cancelOccurrence(seriesId, { date })
      toast.show({ title: t('Date cancelled'), description: date })
    }, 'Could not cancel the date')
  }

  const endSeries = async () => {
    const agreed = await confirm({
      title: t('Stop repeating after this date?'),
      description: t('The series ends here and the bookings after this date are called off.'),
      icon: 'CalendarOff',
      confirmLabel: t('Stop Repeating'),
      destructive: true,
      variant: 'lifecycle',
    })
    if (!agreed) return
    await run(async () => {
      const ended = await appointmentsApi!.endSeries(seriesId, { endDate: date })
      toast.show({
        title: t('Series ended'),
        description: ended.cancelled.length
          ? t(`${ended.cancelled.length} later bookings were called off.`)
          : t('No later bookings were called off.'),
      })
    }, 'Could not end the series')
  }

  return (
    <section
      aria-labelledby="appointment-series-heading"
      className="mt-5 flex flex-col gap-3 rounded-lg border border-border bg-inset p-4"
    >
      <div className="flex items-center gap-2">
        <Icon name="RefreshCw" size={16} className="text-salis-blue" />
        <h3 id="appointment-series-heading" className="m-0 font-display text-sm font-bold text-heading">
          <Bilingual inline en="This booking repeats" />
        </h3>
      </div>

      {loading ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          <Skeleton className="h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <span className="sr-only" role="status">
            {t('Loading the series...')}
          </span>
        </div>
      ) : error ? (
        <p role="alert" className="m-0 flex items-center gap-1.5 rounded-md bg-orange-tint p-3 text-xs font-semibold text-orange-ink">
          <Icon name="AlertTriangle" size={14} />
          {error}
        </p>
      ) : (
        <>
          <p className="text-xs text-muted">
            {series?.frequency === 'monthly' ? t('Repeats every month') : t('Repeats every week')}
            {' · '}
            {t('Until')} {series?.endDate}
            {' · '}
            {t('Booked dates')}: {booked} / {occurrences.length}
          </p>

          <ul className="flex flex-col gap-1">
            {occurrences.map((occurrence) => (
              <li
                key={occurrence.date}
                className="flex min-h-8 items-center justify-between gap-3 text-xs"
              >
                <span className="font-mono" dir="ltr">
                  {occurrence.date}
                </span>
                <StatusChip tone={OCCURRENCE_TONE[occurrence.state] ?? 'attention'}>
                  {t(
                    occurrence.state === 'booked'
                      ? 'Booked'
                      : occurrence.state === 'cancelled'
                        ? 'Cancelled'
                        : occurrence.state === 'skipped'
                          ? 'Skipped'
                          : 'Not booked',
                  )}
                </StatusChip>
              </li>
            ))}
          </ul>
        </>
      )}

      {canEdit && thisOccurrence && thisOccurrence.state === 'booked' ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" size="md" onClick={() => void skipThisDate()} disabled={busy}>
            <Icon name="CalendarX" size={16} />
            {t('Skip This Date')}
          </Button>
          <Button variant="secondary" size="md" onClick={() => void cancelThisDate()} disabled={busy}>
            <Icon name="CalendarOff" size={16} />
            {t('Cancel This Date')}
          </Button>
          <Button variant="secondary" size="md" onClick={() => void endSeries()} disabled={busy}>
            <Icon name="CalendarOff" size={16} />
            {t('Stop Repeating')}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
