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

type Row = RowOf<'procurementReports'>

const TYPE_TONE: Record<string, [string, string]> = {
  spend: ['var(--tint-blue)', 'var(--salis-blue)'],
  supplier: ['var(--tint-neutral)', 'var(--text-muted)'],
  compliance: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  performance: ['var(--tint-blue)', 'var(--salis-blue)'],
}

function TypeBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TYPE_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function PurchaseAgentReports() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="BarChart3" title={t('Procurement Reports')} subtitle={t('Spend analysis, supplier performance, and savings')} />
        <Card className="p-4">
          <EmptyState icon="BarChart3" title={t('No reports')} description={t('Procurement reports are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">procurementReports</span>
          </p>
        </Card>
      </div>
    )
  }

  return <ReportsLive />
}

function ReportsLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('procurementReports', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Type'), cell: (r) => <TypeBadge value={r.reportType} /> },
    { header: t('Period'), cell: (r) => r.period },
    { header: t('Metric'), cell: (r) => r.metricName },
    { header: t('Value'), cell: (r) => <span className="font-mono tabular-nums">{r.metricValue}</span> },
    { header: t('Unit'), cell: (r) => r.metricUnit ?? '—' },
    { header: t('Comparison'), cell: (r) => r.comparisonValue != null ? <span className="font-mono tabular-nums">{r.comparisonValue}</span> : '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="BarChart3" title={t('Reports')} subtitle={t('Procurement reports')} />
    : <PageHeader icon="BarChart3" title={t('Procurement Reports')} subtitle={t('Spend analysis, supplier performance, and savings')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load reports')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search reports…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="BarChart3" title={t('No reports')} description={t('No procurement reports found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.metricName} trailing={<TypeBadge value={r.reportType} />} />
            <MobileCardRow label={t('Period')} value={r.period} />
            <MobileCardRow label={t('Value')} value={`${r.metricValue} ${r.metricUnit ?? ''}`} />
            {r.comparisonValue != null && <MobileCardRow label={t('Comparison')} value={String(r.comparisonValue)} />}
          </Card>
        )}
      />
    </div>
  )
}
