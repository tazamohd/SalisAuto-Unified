import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { Loading } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { portalApi, type TechnicianTimesheets } from '@/data/repository'
import { LiveOnlyNotice, NotTrackedNote, PortalLoadError, PortalPage, hoursFrom } from '../portal-live'
import { AttendanceTable, TechnicianNotLinked } from './tech-portal-views'

/* Technician Portal — Attendance (BLK-013 wave 2, pack AE).
 *
 * The technician's own recorded time, read from
 * `GET /portal/technician/timesheets` — `r_own` returns this technician's
 * timesheet rows and nobody else's, without the `hr` grant that would expose
 * payroll, leave and colleagues. Each entry shows whether HR has approved it.
 *
 * Late arrivals and absences are not shown: they need a scheduled shift start
 * and a rota, and neither is recorded anywhere. */
export function TechnicianPortalAttendance() {
  const { t } = usePreferences()
  const sheets = useQuery<TechnicianTimesheets>({
    queryKey: ['portal', 'technician', 'timesheets'],
    queryFn: () => portalApi!.technicianTimesheets(),
    enabled: portalApi !== null,
  })

  const frame = (body: ReactNode) => (
    <PortalPage icon="CalendarCheck" title={t('Attendance')} subtitle={t('Your recorded time and its approval')}>
      {body}
    </PortalPage>
  )

  if (portalApi === null) return frame(<LiveOnlyNotice endpoint="portal/technician/timesheets" />)
  if (sheets.isError) return frame(<PortalLoadError error={sheets.error} onRetry={() => void sheets.refetch()} />)
  if (sheets.isLoading || !sheets.data) return frame(<Loading />)

  const data = sheets.data
  if (!data.employeeLinked) return frame(<TechnicianNotLinked />)

  const counts = { approved: 0, submitted: 0, rejected: 0 }
  for (const row of data.rows) {
    if (row.status === 'approved' || row.status === 'submitted' || row.status === 'rejected') counts[row.status] += 1
  }

  return frame(
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <KpiCard label={t('Entries shown')} value={String(data.rows.length)} icon="ListChecks" bg={TONES.blue.bg} fg={TONES.blue.fg} />
        <KpiCard label={t('Approved')} value={String(counts.approved)} icon="CheckCircle" bg={TONES.bright.bg} fg={TONES.bright.fg} />
        <KpiCard label={t('Awaiting HR')} value={String(counts.submitted)} icon="Hourglass" bg={TONES.orange.bg} fg={TONES.orange.fg} />
        <KpiCard
          label={t('Hours in the last 7 days')}
          value={data.totals ? hoursFrom(data.totals.last7DaysMinutes) : '—'}
          icon="Clock"
          bg={TONES.navy.bg}
          fg={TONES.navy.fg}
          mono
        />
      </div>
      <AttendanceTable rows={data.rows} caption="Your time entries" />
      <NotTrackedNote>
        {t('Late arrivals and absences are not shown: they need a scheduled shift start, and no rota is recorded.')}
      </NotTrackedNote>
    </>,
  )
}
