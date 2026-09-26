import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type TechnicianTimesheets } from '@/data/repository'
import { LiveOnlyNotice, PortalLoadError, PortalPage } from '../portal-live'
import { ClockPanel } from './tech-portal-views'

/* Technician App — Clock In/Out (BLK-013 wave 2, pack AE).
 *
 * The phone-app face of the technician time clock: the same own-scoped
 * endpoints as TechnicianPortalTimeClock (`GET /portal/technician/timesheets`,
 * `POST …/clock-in`, `POST …/clock-out`), narrowed by `r_own` to the
 * technician's own rows, with no `hr` grant. See that screen for what is
 * derived, configured (D-051 time zone, D-052 standard day) and dropped. */
export function TechnicianAppClock() {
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
    <PortalPage icon="Clock" title={t('Clock In/Out')} subtitle={t('Quick time punch and history')}>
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
