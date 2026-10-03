import { useState } from 'react'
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

type Row = RowOf<'businessHeatmaps'>

export function BusinessHeatmaps() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Grid3X3" title={t('Business Heatmaps')} subtitle={t('Cross-dimensional business metrics')} />
        <Card className="p-4">
          <EmptyState icon="Grid3X3" title={t('No heatmap data')} description={t('Heatmap data is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">businessHeatmaps</span>
          </p>
        </Card>
      </div>
    )
  }

  return <HeatmapsLive />
}

function HeatmapsLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('businessHeatmaps', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Metric'), cell: (r) => r.metric },
    { header: t('X Dimension'), cell: (r) => r.dimensionX },
    { header: t('Y Dimension'), cell: (r) => r.dimensionY },
    { header: t('Value'), cell: (r) => <span className="font-mono tabular-nums">{r.cellValue}</span> },
    { header: t('Period'), cell: (r) => r.period },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Grid3X3" title={t('Heatmaps')} subtitle={t('Cross-dimensional business metrics')} />
    : <PageHeader icon="Grid3X3" title={t('Business Heatmaps')} subtitle={t('Cross-dimensional business metrics')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load heatmap data')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search heatmaps…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Grid3X3" title={t('No heatmap data')} description={t('No heatmap entries found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.metric} />
            <MobileCardRow label={t('X')} value={r.dimensionX} />
            <MobileCardRow label={t('Y')} value={r.dimensionY} />
            <MobileCardRow label={t('Value')} value={<span className="font-mono tabular-nums">{r.cellValue}</span>} />
          </Card>
        )}
      />
    </div>
  )
}
