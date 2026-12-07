import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { StatusChip, type StatusTone } from '@/components/ui/StatusChip'
import { Button } from '@/components/ui/Button'
import { Icon } from '@/components/ui/Icon'
import { ErrorState, Skeleton } from '@/components/ui/States'
import { maintenanceApi, type MaintenanceScheduleRow, type MaintenanceStatus } from '@/data/repository'
import { usePreferences } from '@/providers/PreferencesProvider'
import { refusalText } from '@/lib/refusal-text'

/** Next service due, on the vehicle screen (MM-03).
 *
 *  Every figure here comes from `GET /vehicles/:id/maintenance`, where the
 *  server applies the km and date rules to the vehicle's last service and its
 *  odometer. The screen shows the answer and which rule produced it; it does
 *  not recompute a due date, and a schedule the server cannot evaluate (no
 *  last service recorded) is shown as "Not measured", never as on schedule.
 *
 *  Status is carried by an icon and a word as well as a tone, so it does not
 *  depend on colour. Due and overdue are the attention tone, on schedule and
 *  due soon the in-progress blue, not measured neutral — the brand palette has
 *  no other hues. */

const STATUS: Record<MaintenanceStatus, { label: string; icon: string; tone: StatusTone }> = {
  unknown: { label: 'Not measured', icon: 'HelpCircle', tone: 'neutral' },
  ok: { label: 'On schedule', icon: 'CheckCircle', tone: 'progress' },
  due_soon: { label: 'Due soon', icon: 'Clock', tone: 'progress' },
  due: { label: 'Due', icon: 'AlertTriangle', tone: 'attention' },
  overdue: { label: 'Overdue', icon: 'AlertTriangle', tone: 'attention' },
}

const SNOOZE_DAYS = 7

/** `date` plus whole calendar days, `YYYY-MM-DD` (the server's own day, so the
 *  snooze lands the same number of days out whatever the browser's zone). */
function plusDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

function Row({ row, canEdit, today, onChanged }: { row: MaintenanceScheduleRow; canEdit: boolean; today: string; onChanged: () => void }) {
  const { t } = usePreferences()
  const style = STATUS[row.status]
  const snooze = useMutation({
    mutationFn: () => maintenanceApi!.snooze(row._id, plusDays(today, SNOOZE_DAYS)),
    onSuccess: onChanged,
  })
  const unsnooze = useMutation({ mutationFn: () => maintenanceApi!.unsnooze(row._id), onSuccess: onChanged })
  const reminding = row.status === 'due' || row.status === 'overdue'

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 last:border-b-0">
      <div className="min-w-0">
        <div className="text-[14px] font-semibold text-heading">{row.templateName}</div>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {row.dueKm != null ? (
            <span>
              {t('Due at')}{' '}
              <span dir="ltr" className="font-mono">
                {row.dueKm.toLocaleString('en-US')} {t('km')}
              </span>
            </span>
          ) : null}
          {row.dueDate ? (
            <span>
              {t('Due on')}{' '}
              <span dir="ltr" className="font-mono">
                {row.dueDate}
              </span>
            </span>
          ) : null}
          {row.snoozed && row.snoozedUntil ? (
            <span>
              {t('Reminders held until')}{' '}
              <span dir="ltr" className="font-mono">
                {row.snoozedUntil}
              </span>
            </span>
          ) : null}
        </div>
        {row.kmRemaining != null || row.daysRemaining != null ? (
          <div className="mt-1 text-xs text-muted">
            {row.kmRemaining != null ? (
              <span dir="ltr" className="font-mono">
                {row.kmRemaining.toLocaleString('en-US')} {t('km')}
              </span>
            ) : null}
            {row.kmRemaining != null && row.daysRemaining != null ? ' · ' : null}
            {row.daysRemaining != null ? (
              <span dir="ltr" className="font-mono">
                {row.daysRemaining} {t('days')}
              </span>
            ) : null}
            {' '}
            {t('remaining')}
          </div>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <StatusChip tone={style.tone} icon={<Icon name={style.icon} size={12} />}>
          {t(style.label)}
        </StatusChip>
        {canEdit && row.snoozed ? (
          <Button variant="secondary" className="min-h-11" onClick={() => unsnooze.mutate()} disabled={unsnooze.isPending}>
            {t('Resume reminders')}
          </Button>
        ) : null}
        {canEdit && !row.snoozed && reminding ? (
          <Button variant="secondary" className="min-h-11" onClick={() => snooze.mutate()} disabled={snooze.isPending}>
            {t('Snooze 7 days')}
          </Button>
        ) : null}
      </div>
    </li>
  )
}

export function VehicleMaintenance({ vehicleId, canEdit }: { vehicleId: string; canEdit: boolean }) {
  const { t, rtl } = usePreferences()
  const queryClient = useQueryClient()
  const key = ['vehicle-maintenance', vehicleId]
  const query = useQuery({
    queryKey: key,
    queryFn: () => maintenanceApi!.forVehicle(vehicleId),
    enabled: maintenanceApi !== null && Boolean(vehicleId),
  })

  if (query.isLoading) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <span className="sr-only" role="status">{t('Loading...')}</span>
      </div>
    )
  }
  if (query.isError) {
    return <ErrorState description={refusalText(query.error, t, rtl)} onRetry={() => void query.refetch()} />
  }
  const rows = query.data?.rows ?? []
  if (rows.length === 0) {
    return <p className="m-0 text-[13px] text-muted">{t('No service schedule is set for this vehicle.')}</p>
  }
  return (
    <ul className="m-0 list-none p-0">
      {rows.map((row) => (
        <Row
          key={row._id}
          row={row}
          canEdit={canEdit}
          today={query.data?.today ?? ''}
          onChanged={() => void queryClient.invalidateQueries({ queryKey: key })}
        />
      ))}
    </ul>
  )
}
