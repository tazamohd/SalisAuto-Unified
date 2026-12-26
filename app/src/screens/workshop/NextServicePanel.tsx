import { useQuery } from '@tanstack/react-query'
import { DATE, formatDate, formatKm } from '@/lib/format'
import { useIsMobile } from '@/lib/useMediaQuery'
import { ErrorState, Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { isLive } from '@/data/repository'
import { fetchServiceReminders, type ServiceReminderRow } from './delivery-api'
import { StagePanel } from './StageFrame'

/** The reminder that matters at the desk: the first `due` one, else the first
 *  still `pending`. The route orders `due` first. */
function nextReminder(rows: readonly ServiceReminderRow[]): ServiceReminderRow | undefined {
  return rows.find((row) => row.status === 'due') ?? rows.find((row) => row.status === 'pending')
}

/** The board's "Next service" card, from `GET /service-reminders` for this
 *  vehicle: due at a mileage, on a date, or whichever comes first.
 *
 *  Drawn only with a server behind it, for a role that may view vehicles, on a
 *  card linked to a vehicle. The board's "WhatsApp reminder 2 weeks before"
 *  toggle is not drawn: nothing in this deployment sends a message on a timer,
 *  so the toggle would promise what never happens. */
export function NextServicePanel({ vehicleId }: { vehicleId: string | null | undefined }) {
  const { t, language } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const enabled = isLive && can('vehicles', 'v') && Boolean(vehicleId)
  const reminders = useQuery({
    queryKey: ['service-reminders', 'vehicle', vehicleId ?? ''],
    queryFn: () => fetchServiceReminders(vehicleId!),
    enabled,
  })
  if (!enabled) return null

  const next = reminders.data ? nextReminder(reminders.data) : undefined

  return (
    <StagePanel icon="CalendarClock" title="Next service" dual tint={isMobile ? 'blue' : undefined}>
      {reminders.isLoading ? (
        <Loading inline label="Loading service reminders..." />
      ) : reminders.isError ? (
        <ErrorState
          title={t('The service reminders could not be loaded')}
          description={reminders.error?.message}
          onRetry={() => void reminders.refetch()}
        />
      ) : !next ? (
        <p className="m-0 text-sm text-muted">{t('No service reminder for this vehicle')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <span className="text-sm font-semibold text-heading">{next.serviceType}</span>
          <div className="grid grid-cols-2 gap-3">
            {next.dueKm != null ? (
              <div className="rounded-lg bg-blue-tint p-3 text-salis-blue-ink">
                <span className="block text-xs">{t('Due at')}</span>
                <span dir="ltr" className="block w-fit font-mono text-base font-semibold">
                  {formatKm(next.dueKm)}
                </span>
              </div>
            ) : null}
            {next.dueDate ? (
              <div className="rounded-lg bg-blue-tint p-3 text-salis-blue-ink">
                <span className="block text-xs">{next.dueKm != null ? t('Or by') : t('Due date')}</span>
                <span className="block text-sm font-semibold">{formatDate(next.dueDate, language, DATE)}</span>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </StagePanel>
  )
}
