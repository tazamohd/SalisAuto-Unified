import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type TechnicianTimesheets } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'
import { ClockPanel } from './tech-portal-views'

/* Technician Portal — Time Clock (BLK-013 wave 2, pack AE).
 *
 * This stayed a gap on purpose: wiring it through the `timesheets` collection
 * would have meant granting technicians `hr`, and with it payroll, leave and
 * every other employee's time (the Productivity-Tracker note in
 * app/src/data/generated/rbac.ts). It now reads and writes through the
 * technician's own endpoints — `GET /portal/technician/timesheets`,
 * `POST /portal/technician/clock-in`, `POST /portal/technician/clock-out` —
 * where `r_own` on `employees`/`timesheets` lets the database return and
 * accept only this technician's own rows. Clocking out submits the shift;
 * approving it stays with HR.
 *
 * The instant is stamped by the server; the work date and `HH:MM` it shows
 * are that instant in the workshop's configured time zone (D-051), and the
 * clock refuses to punch until it is set. Overtime needs a configured standard
 * day (D-052). Billable time is not shown: no time entry references a job. */
export function TechnicianPortalTimeClock() {
  const { t } = usePreferences()
  const client = useQueryClient()
  const sheets = useQuery<TechnicianTimesheets>({
    queryKey: ['portal', 'technician', 'timesheets'],
    queryFn: () => portalApi!.technicianTimesheets(),
    enabled: portalApi !== null,
  })
  const refresh = () => void client.invalidateQueries({ queryKey: ['portal', 'technician', 'timesheets'] })
  const clockIn = useMutation({ mutationFn: () => portalApi!.clockIn(), onSuccess: refresh })
  const clockOut = useMutation({ mutationFn: () => portalApi!.clockOut(), onSuccess: refresh })

  const frame = (body: ReactNode) => (
    <PortalPage icon="Clock" title={t('Time Clock')} subtitle={t('Clock in/out and time tracking')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/timesheets" />)
  if (sheets.isError) return frame(<PortalLoadError error={sheets.error} onRetry={() => void sheets.refetch()} />)
  if (sheets.isLoading || !sheets.data) return frame(<Loading />)

  return frame(
    <ClockPanel
      data={sheets.data}
      onClockIn={() => clockIn.mutate()}
      onClockOut={() => clockOut.mutate()}
      pending={clockIn.isPending || clockOut.isPending}
      error={clockIn.error ?? clockOut.error}
    />,
  )
}
