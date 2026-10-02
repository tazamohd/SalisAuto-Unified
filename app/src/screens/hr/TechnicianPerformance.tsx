import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/ui/DataTable'
import { Icon } from '@/components/ui/Icon'
import { PageHeader } from '@/components/ui/PageHeader'
import { Search } from '@/components/ui/Search'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { MobileCardHeader, MobileCardRow, MobilePageHeader } from '@/components/shell/MobileShell'
import { useIsMobile } from '@/lib/useMediaQuery'
import { isLive } from '@/data/repository'
import { usePagedCollection, type RowOf } from '@/data/useCollection'
import { usePreferences } from '@/providers/PreferencesProvider'

type Row = RowOf<'technicianPerformance'>

function RatingBadge({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted">—</span>
  const [bg, fg] = value >= 4
    ? ['var(--tint-blue)', 'var(--salis-blue)']
    : value >= 3
      ? ['var(--tint-neutral)', 'var(--text-muted)']
      : ['rgba(249,115,22,.13)', 'var(--salis-orange)']
  return <Badge background={bg} color={fg}>{value.toFixed(1)}</Badge>
}

export function TechnicianPerformance() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Activity" title={t('Technician Performance')} subtitle={t('Productivity and quality metrics')} />
        <Card className="p-4">
          <EmptyState icon="Activity" title={t('No records')} description={t('Performance records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">technicianPerformance</span>
          </p>
        </Card>
      </div>
    )
  }

  return <PerformanceLive />
}

function PerformanceLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('technicianPerformance', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Technician'), cell: (r) => r.technicianName },
    { header: t('Period'), cell: (r) => r.period },
    { header: t('Jobs'), cell: (r) => <span className="font-mono tabular-nums">{r.jobsCompleted}</span> },
    { header: t('Avg Min'), cell: (r) => <span className="font-mono tabular-nums">{r.avgCompletionMinutes}</span> },
    { header: t('Rework %'), cell: (r) => <span className="font-mono tabular-nums">{(r.reworkRate * 100).toFixed(1)}%</span> },
    { header: t('Rating'), cell: (r) => <RatingBadge value={r.customerRating} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Activity" title={t('Performance')} subtitle={t('Technician metrics')} />
    : <PageHeader icon="Activity" title={t('Technician Performance')} subtitle={t('Productivity and quality metrics')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load performance')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search technicians…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Activity" title={t('No records')} description={t('No performance records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.technicianName} trailing={<RatingBadge value={r.customerRating} />} />
            <MobileCardRow label={t('Period')} value={r.period} />
            <MobileCardRow label={t('Jobs')} value={String(r.jobsCompleted)} />
            <MobileCardRow label={t('Avg Min')} value={String(r.avgCompletionMinutes)} />
            <MobileCardRow label={t('Rework')} value={`${(r.reworkRate * 100).toFixed(1)}%`} />
          </Card>
        )}
      />
    </div>
  )
}
