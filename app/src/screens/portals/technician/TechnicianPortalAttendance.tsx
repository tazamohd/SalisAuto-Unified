import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard, TONES } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading, TableSkeleton } from '@/components/ui/States'
import { PageHeader } from '@/components/ui/PageHeader'
import { MobileCardRow, MobileFilterPills, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import { useSession } from '@/providers/SessionProvider'
import { useCollection } from '@/data/useCollection'
import { timeClockApi, type TimeClockSummaryDay } from '@/data/repository'
import {
  DemoClockNotice,
  EntriesTable,
  TIME_CLOCK_KEYS,
  formatHm,
  localDate,
  monthRange,
  useClockFormat,
  useServerClock,
} from './time-clock-parts'

/* Technician Portal · Attendance (BLK-013, pack T). Was MOCK_ONLY — "18
 * present days" beside eight visible rows, internally inconsistent — and then
 * an honest gap state. It now reads the attendance the time clock records:
 *
 *  - `GET /time-clock/summary` for the week or the month, which the server
 *    aggregates per technician per LOCAL day (§A10). Present days, lateness,
 *    hours and overtime are the server's; a shift crossing midnight counts on
 *    the day it started. Late and overtime show "Not configured" until the org
 *    sets a shift start / standard day in its attendance policy — never a 0.
 *  - the `timeClockEntries` collection for the punches themselves, own-scoped
 *    by RLS for a technician.
 *
 * Dropped from the mock: Leave Used / Leave Balance. Leave is HR's
 * (`leave_requests`, gated `hr`), and nothing links an employee to a
 * technician, so there is no honest per-technician figure to show here. */
export function TechnicianPortalAttendance() {
  const { t } = usePreferences()
  const { can } = useSession()
  const isMobile = useIsMobile()
  const live = timeClockApi !== null
  const showTechnician = can('timeclock', 'e')
  const [period, setPeriod] = useState<'week' | 'month'>('month')

  const current = useQuery({
    queryKey: TIME_CLOCK_KEYS.current,
    queryFn: () => timeClockApi!.current(),
    enabled: live,
  })
  const today = current.data ? localDate(current.data.serverNow, current.data.policy.timeZone) : undefined
  const range = period === 'month' && today ? monthRange(today) : {}
  const summary = useQuery({
    queryKey: TIME_CLOCK_KEYS.summary(range),
    queryFn: () => timeClockApi!.summary(range),
    enabled: live && (period === 'week' || today !== undefined),
  })
  const entries = useCollection('timeClockEntries', { sort: 'clockInAt:desc', pageSize: 50 })

  const fmt = useClockFormat(current.data?.policy.timeZone)
  const nowMs = useServerClock(current.data?.serverNow)
  const totals = summary.data?.totals

  const kpis = totals
    ? [
        { label: t('Present Days'), value: String(totals.presentDays), icon: 'CalendarCheck', tone: TONES.blue, mono: true },
        {
          label: t('Late Arrivals'),
          value: totals.lateDays === null ? t('Not configured') : String(totals.lateDays),
          icon: 'AlertTriangle',
          tone: TONES.orange,
          mono: totals.lateDays !== null,
        },
        {
          label: period === 'month' ? t('Hours This Month') : t('Hours This Week'),
          value: formatHm(totals.workedMinutes),
          icon: 'Clock',
          tone: TONES.bright,
          mono: true,
        },
        {
          label: t('Overtime'),
          value: totals.overtimeMinutes === null ? t('Not configured') : formatHm(totals.overtimeMinutes),
          icon: 'TrendingUp',
          tone: TONES.navy,
          mono: totals.overtimeMinutes !== null,
        },
      ]
    : []

  /* The day's standing — in progress, late, on time, or simply present when
   * the org has not set a shift start to be late against. Shared by the wide
   * column and the phone card, so the two cannot drift apart. */
  const dayStatus = (d: TimeClockSummaryDay) => (
    <span className="inline-flex flex-wrap gap-1.5 text-[12.5px] font-medium">
      {d.openShift ? <span className="text-salis-blue">{t('In progress')}</span> : null}
      {d.late === true ? <span className="text-salis-orange-ink">{t('Late')}</span> : null}
      {d.late === false ? <span className="text-salis-blue">{t('On time')}</span> : null}
      {d.late === null && !d.openShift ? <span className="text-muted">{t('Present')}</span> : null}
    </span>
  )

  const dayColumns: Column<TimeClockSummaryDay>[] = [
    ...(showTechnician ? [{ header: 'Technician', cell: (d: TimeClockSummaryDay) => d.technicianName }] : []),
    { header: 'Date', cell: (d) => fmt.day(d.date) },
    { header: 'Clock In', cell: (d) => <span dir="ltr" className="font-mono">{fmt.time(d.firstInAt)}</span> },
    { header: 'Clock Out', cell: (d) => <span dir="ltr" className="font-mono">{fmt.time(d.lastOutAt)}</span> },
    { header: 'Hours', cell: (d) => <span dir="ltr" className="font-mono">{formatHm(d.workedMinutes)}</span> },
    { header: 'Status', cell: dayStatus },
  ]

  return (
    <div
      className={
        'flex animate-fade-up flex-col motion-reduce:animate-none ' + (isMobile ? 'gap-4' : 'gap-6')
      }
    >
      {isMobile ? (
        <MobilePageHeader icon="CalendarCheck" title={t('Attendance')} subtitle={t('Monthly attendance records')} />
      ) : (
        <PageHeader icon="CalendarCheck" title={t('Attendance')} subtitle={t('Monthly attendance records')} />
      )}

      {!live ? <DemoClockNotice /> : null}

      {live ? (
        isMobile ? (
          /* 40px pills that scroll rather than wrap — the rail every phone
           * list screen in the design uses to narrow what it shows. */
          <MobileFilterPills
            label="Period"
            active={period}
            onPick={(id) => setPeriod(id as 'week' | 'month')}
            pills={[
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
            ]}
          />
        ) : (
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('Period')}>
            <Button variant={period === 'week' ? 'primary' : 'outline'} size="sm" onClick={() => setPeriod('week')}>
              {t('This Week')}
            </Button>
            <Button variant={period === 'month' ? 'primary' : 'outline'} size="sm" onClick={() => setPeriod('month')}>
              {t('This Month')}
            </Button>
          </div>
        )
      ) : null}

      {live && (current.isLoading || summary.isLoading) ? <Loading /> : null}
      {live && (current.isError || summary.isError) ? (
        <Card className="p-4">
          <ErrorState
            onRetry={() => {
              void current.refetch()
              void summary.refetch()
            }}
          />
        </Card>
      ) : null}

      {kpis.length ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} icon={k.icon} bg={k.tone.bg} fg={k.tone.fg} mono={k.mono} />
          ))}
        </div>
      ) : null}

      {summary.data ? (
        <Card className={isMobile ? 'p-4' : 'p-4 md:p-5'}>
          <h2 className="mb-3 text-sm font-semibold text-heading">{t('Daily attendance')}</h2>
          <DataTable
            caption="Daily attendance"
            columns={dayColumns}
            rows={summary.data.days}
            rowKey={(d) => `${d.technicianId}-${d.date}`}
            empty={<EmptyState icon="CalendarCheck" title="No attendance recorded for this period" />}
            mobileCard={(d) => (
              <>
                <MobileCardRow label={t('Date')} value={fmt.day(d.date)} />
                <MobileCardRow label={t('Clock In')} value={fmt.time(d.firstInAt)} />
                <MobileCardRow label={t('Clock Out')} value={fmt.time(d.lastOutAt)} />
                <MobileCardRow label={t('Hours')} value={formatHm(d.workedMinutes)} />
                <div className="pt-1">{dayStatus(d)}</div>
              </>
            )}
          />
        </Card>
      ) : null}

      <Card className={isMobile ? 'p-4' : 'p-4 md:p-5'}>
        <h2 className="mb-3 text-sm font-semibold text-heading">{t('Time Entries')}</h2>
        {entries.isLoading ? (
          <TableSkeleton rows={4} cols={6} />
        ) : (
          <EntriesTable
            caption="Time Entries"
            rows={entries.data ?? []}
            loading={false}
            error={entries.isError}
            onRetry={() => void entries.refetch()}
            fmt={fmt}
            nowMs={nowMs}
            maxShiftMinutes={current.data?.policy.maxShiftMinutes ?? 960}
            showTechnician={showTechnician}
          />
        )}
      </Card>
    </div>
  )
}
