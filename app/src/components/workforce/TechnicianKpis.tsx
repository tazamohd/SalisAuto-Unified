import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { CountBars } from '@/components/ui/Charts'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { KpiCard, KpiGrid } from '@/components/ui/KpiCard'
import { EmptyState, ErrorState, Loading } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow } from '@/components/shell/MobileShell'
import { formatDate } from '@/lib/formatDate'
import { useIsMobile } from '@/lib/useMediaQuery'
import { usePreferences } from '@/providers/PreferencesProvider'
import type { KpiBucket, KpiBucketSize, TechnicianKpiSeries } from '@/data/repository/apis-technician-kpis'

const DAYS_SHOWN = 14

const hours = (minutes: number | null) =>
  minutes === null ? '—' : `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`

const percent = (bps: number | null) => (bps === null ? '—' : `${Math.round(bps / 100)}%`)

/** A technician's clocked, billed and scheduled hours: the latest week as
 *  tiles, the recent weeks as a table and the last fortnight as daily bars.
 *  `load` resolves to null when the account has no technician record. No pay
 *  figure is read or shown. */
export function TechnicianKpis({
  queryKey,
  load,
}: {
  queryKey: readonly unknown[]
  load: (bucket: KpiBucketSize) => Promise<TechnicianKpiSeries | null>
}) {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const weekly = useQuery({ queryKey: [...queryKey, 'week'], queryFn: () => load('week') })
  const daily = useQuery({ queryKey: [...queryKey, 'day'], queryFn: () => load('day') })

  if (weekly.isLoading || daily.isLoading) {
    return (
      <Card>
        <Loading label="Loading hours..." />
      </Card>
    )
  }
  if (weekly.isError || daily.isError) {
    return (
      <Card>
        <ErrorState
          title={t('Hours could not be loaded')}
          onRetry={() => {
            void weekly.refetch()
            void daily.refetch()
          }}
        />
      </Card>
    )
  }
  const series = weekly.data
  const week = series?.buckets[series.buckets.length - 1]
  if (!series || !week) {
    return (
      <Card>
        <EmptyState
          icon="Clock"
          title={t('No technician record')}
          description={t('Hours appear once the account is linked to a technician record.')}
        />
      </Card>
    )
  }
  const { totals } = series
  if (!totals.clockedMinutes && !totals.billedMinutes && !totals.scheduledMinutes) {
    return (
      <Card>
        <EmptyState
          icon="Clock"
          title={t('No hours recorded')}
          description={t('Nothing was clocked, billed or published on the rota in the last four weeks.')}
        />
      </Card>
    )
  }

  const day = (value: string) => formatDate(value, language)
  const columns: Column<KpiBucket>[] = [
    { header: 'Week from', cell: (row) => day(row.start) },
    { header: 'Clocked', align: 'end', className: 'font-mono', cell: (row) => hours(row.clockedMinutes) },
    { header: 'Billed', align: 'end', className: 'font-mono', cell: (row) => hours(row.billedMinutes) },
    { header: 'Scheduled', align: 'end', className: 'font-mono', cell: (row) => hours(row.scheduledMinutes) },
    { header: 'Utilisation', align: 'end', className: 'font-mono', cell: (row) => percent(row.utilisationBps) },
  ]
  const days = (daily.data?.buckets ?? []).slice(-DAYS_SHOWN)

  return (
    <section className="flex min-w-0 flex-col gap-3" aria-label={t('Hours and utilisation')}>
      <h2 className="m-0 text-base font-bold text-heading">{t('This week')}</h2>
      <KpiGrid label="This week" className={isMobile ? 'grid-cols-2 gap-3' : undefined}>
        <KpiCard label={t('Clocked hours')} labelEn="Clocked hours" value={hours(week.clockedMinutes)} />
        <KpiCard label={t('Billed hours')} labelEn="Billed hours" value={hours(week.billedMinutes)} />
        <KpiCard
          label={t('Scheduled hours')}
          labelEn="Scheduled hours"
          value={hours(week.scheduledMinutes)}
          context={week.scheduledMinutes === null ? t('Not available') : undefined}
        />
        <KpiCard
          label={t('Utilisation')}
          labelEn="Utilisation"
          value={percent(week.utilisationBps)}
          context={week.utilisationBps === null ? t('Not available') : undefined}
        />
      </KpiGrid>
      <p className="m-0 text-sm text-muted">
        {t(
          'Utilisation is billed hours divided by available hours: the published shift, or the standard working day on a day worked without one. Billed hours count on the day the invoice was issued.',
        )}
      </p>
      <DataTable
        caption="Hours by week"
        columns={columns}
        rows={series.buckets}
        rowKey={(row) => row.start}
        mobileCard={(row) => (
          <>
            <MobileCardHeader title={day(row.start)} />
            <MobileCardRow label={t('Clocked')}>{hours(row.clockedMinutes)}</MobileCardRow>
            <MobileCardRow label={t('Billed')}>{hours(row.billedMinutes)}</MobileCardRow>
            <MobileCardRow label={t('Scheduled')}>{hours(row.scheduledMinutes)}</MobileCardRow>
            <MobileCardRow label={t('Utilisation')}>{percent(row.utilisationBps)}</MobileCardRow>
          </>
        )}
      />
      <Card padded className="flex flex-col gap-3">
        <h3 className="m-0 text-sm font-bold text-heading">{t('Hours clocked per day')}</h3>
        <CountBars
          rows={days.map((row) => ({ label: day(row.start), value: Math.round(row.clockedMinutes / 6) / 10 }))}
        />
      </Card>
    </section>
  )
}
