import { useState } from 'react'
import { FeatureHeader, Section, TabBar } from '@/components/shell/FeatureScreen'
import { Card } from '@/components/ui/Card'
import { formatSar } from '@/components/ui/Money'
import { EmptyState } from '@/components/ui/States'
import { usePreferences } from '@/providers/PreferencesProvider'
import { biReports, type BranchMonthCell, type HeatCell } from '@/data/repository'
import { fromHalalas } from '@/screens/finance/money'
import {
  NotTrackedNote,
  PeriodNote,
  PeriodPicker,
  ReportState,
  usePeriodChoice,
} from '@/screens/accounting/PeriodControls'
import { ReportGap, ServerTotalsNote } from '@/screens/accounting/ReportControls'
import { DataModeBadge } from '@/components/shell/DataModeBadge'
import { shadeFor } from './BiViews'
import { useBusinessHeatmap } from './useBiReports'

/** Business Heatmaps (BLK-013 wave 2, pack AA), from `GET /bi/reports/heatmap`.
 *
 *  Where activity concentrates, from recorded timestamps only: job cards opened
 *  and invoices raised by weekday × hour, and by branch × month. A cell is a
 *  count of what happened — never a rate, never a forecast. The weekday × hour
 *  grid is read in the organization's reporting time zone (D-016); until one is
 *  configured it is drawn in UTC and the screen says so, because a "Sunday
 *  09:00" in the wrong clock is a different claim. */
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const
const HOURS = Array.from({ length: 24 }, (_, h) => h)

type Metric = 'jobs' | 'invoices'

export function BusinessHeatmaps() {
  const { t } = usePreferences()
  const { choice, setChoice, query } = usePeriodChoice()
  const report = useBusinessHeatmap(query)
  const data = report.data
  const [metric, setMetric] = useState<Metric>('jobs')

  const header = (
    <FeatureHeader
      icon="Grid3x3"
      title="Business Heatmaps"
      subtitle="When and where activity is recorded"
      badge={<DataModeBadge screen="Business-Heatmaps" apiConfigured={biReports !== null} />}
      actions={
        biReports ? <PeriodPicker value={choice} onChange={setChoice} currentYear={data?.period.currentYear} /> : null
      }
    />
  )

  if (biReports === null) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        {header}
        <ReportGap
          icon="Grid3x3"
          title="Business Heatmaps"
          collection="GET /bi/reports/heatmap"
          detail="The heatmaps are counted by the server from recorded timestamps. This build has no API configured, so nothing is drawn."
        />
      </div>
    )
  }

  const grid: HeatCell[] = data ? (metric === 'jobs' ? data.weekdayHour.jobsOpened : data.weekdayHour.invoicesRaised) : []
  const branchCells: BranchMonthCell[] = data
    ? metric === 'jobs'
      ? data.branchMonth.jobsOpened
      : data.branchMonth.invoicesRaised
    : []

  const cellAt = new Map(grid.map((c) => [`${c.weekday}:${c.hour}`, c.count]))
  const gridMax = Math.max(0, ...grid.map((c) => c.count))
  const months = [...new Set(branchCells.map((c) => c.month))].sort()
  const branches = [...new Map(branchCells.map((c) => [c.branchId ?? 'none', c.branchName])).entries()]
  const branchAt = new Map(branchCells.map((c) => [`${c.branchId ?? 'none'}:${c.month}`, c]))
  const branchMax = Math.max(0, ...branchCells.map((c) => c.count))
  /* Both grids count the same records, so a measure with nothing in the
   * period is empty in both: say so once instead of drawing two blank grids. */
  const metricEmpty = gridMax === 0 && branchMax === 0

  return (
    <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
      {header}
      <ReportState
        isLoading={report.isLoading}
        error={report.error}
        onRetry={() => void report.refetch()}
        label="Loading heatmaps..."
      />
      {data ? (
        <>
          <PeriodNote period={data.period} />
          <ServerTotalsNote endpoint="GET /bi/reports/heatmap" />
          {!data.timeZoneConfigured ? (
            <NotTrackedNote title="Drawn in UTC: no reporting time zone is configured">
              {t('Timestamps are stored in UTC. Until the organization sets the time zone its weekdays and hours are read in, the grid below uses UTC.')}{' '}
              <span dir="ltr" translate="no" className="font-mono">({data.timeZoneDecision})</span>
            </NotTrackedNote>
          ) : null}
          <TabBar
            tabs={[
              { id: 'jobs', label: 'Job cards opened', icon: 'ClipboardList' },
              { id: 'invoices', label: 'Invoices raised', icon: 'Receipt' },
            ]}
            value={metric}
            onChange={(id) => setMetric(id as Metric)}
          />
          {metricEmpty ? (
            <Card className="p-6">
              <EmptyState
                icon="Grid3x3"
                title={metric === 'jobs' ? 'No job cards opened in this period' : 'No invoices raised in this period'}
                description="The heatmaps are drawn from recorded timestamps. Choose another period above, or switch to the other measure."
              />
            </Card>
          ) : (
            <>
              <Section
                title="Weekday by hour"
                subtitle={data.timeZoneConfigured ? data.timeZone : 'UTC'}
              >
                <div className="overflow-x-auto">
                  <table className="w-full border-separate border-spacing-0.5 text-[11px]">
                    <caption className="sr-only">{t('Weekday by hour')}</caption>
                    <thead>
                      <tr>
                        <th scope="col" className="sr-only">{t('Weekday')}</th>
                        {HOURS.map((h) => (
                          <th key={h} scope="col" className="px-0.5 text-center font-mono font-normal text-muted" dir="ltr">
                            {String(h).padStart(2, '0')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {WEEKDAYS.map((day, d) => (
                        <tr key={day}>
                          <th scope="row" className="whitespace-nowrap pe-2 text-start font-medium text-body">{t(day)}</th>
                          {HOURS.map((h) => {
                            const count = cellAt.get(`${d}:${h}`) ?? 0
                            return (
                              <td
                                key={h}
                                className={`h-7 min-w-[1.75rem] rounded text-center font-mono ${shadeFor(count, gridMax)}`}
                                dir="ltr"
                              >
                                {count > 0 ? count : ''}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
              <Section title="Branch by month">
                {branchCells.length === 0 ? (
                  <p className="m-0 text-[13px] text-muted">{t('Nothing recorded in this period.')}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-separate border-spacing-1 text-[12px]">
                      <caption className="sr-only">{t('Branch by month')}</caption>
                      <thead>
                        <tr>
                          <th scope="col" className="text-start font-medium text-muted">{t('Branch')}</th>
                          {months.map((m) => (
                            <th key={m} scope="col" className="text-center font-mono font-normal text-muted" dir="ltr">
                              {m}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {branches.map(([id, name]) => (
                          <tr key={id}>
                            <th scope="row" className="whitespace-nowrap pe-2 text-start font-medium text-body">
                              {name ?? t('No branch')}
                            </th>
                            {months.map((m) => {
                              const cell = branchAt.get(`${id}:${m}`)
                              const count = cell?.count ?? 0
                              return (
                                <td key={m} className={`h-9 min-w-[4rem] rounded px-1 text-center ${shadeFor(count, branchMax)}`}>
                                  <span dir="ltr" className="font-mono">{count > 0 ? count : ''}</span>
                                  {metric === 'invoices' && cell?.invoicedHalalas ? (
                                    <span dir="ltr" className="block font-mono text-[10px] opacity-80">
                                      {formatSar(fromHalalas(cell.invoicedHalalas), { decimals: 0 })}
                                    </span>
                                  ) : null}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Section>
              <p className="m-0 text-[12.5px] text-muted">
                {t('A darker cell had more recorded activity. Counts are of records, not of hours worked or customers served.')}
              </p>
            </>
          )}
        </>
      ) : null}
    </div>
  )
}
