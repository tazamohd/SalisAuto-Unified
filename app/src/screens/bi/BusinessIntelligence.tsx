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

type Row = RowOf<'businessIntelligence'>

const TREND_TONE: Record<string, [string, string]> = {
  up: ['var(--tint-blue)', 'var(--salis-blue)'],
  down: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  stable: ['var(--tint-neutral)', 'var(--text-muted)'],
  unknown: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function TrendBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TREND_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function BusinessIntelligence() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Brain" title={t('Business Intelligence')} subtitle={t('Key metrics and trend analysis')} />
        <Card className="p-4">
          <EmptyState icon="Brain" title={t('No insights')} description={t('BI data is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">businessIntelligence</span>
          </p>
        </Card>
      </div>
    )
  }

  return <BILive />
}

function BILive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('businessIntelligence', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Title'), cell: (r) => r.title },
    { header: t('Value'), cell: (r) => r.metricValue != null ? <span className="font-mono tabular-nums">{r.metricValue}</span> : '—' },
    { header: t('Unit'), cell: (r) => r.metricUnit ?? '—' },
    { header: t('Trend'), cell: (r) => <TrendBadge value={r.trend} /> },
    { header: t('Period'), cell: (r) => r.period },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Brain" title={t('BI')} subtitle={t('Key metrics and trend analysis')} />
    : <PageHeader icon="Brain" title={t('Business Intelligence')} subtitle={t('Key metrics and trend analysis')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load insights')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search insights…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Brain" title={t('No insights')} description={t('No BI entries found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.title} trailing={<TrendBadge value={r.trend} />} />
            <MobileCardRow label={t('Category')} value={r.category} />
            <MobileCardRow label={t('Value')} value={r.metricValue != null ? `${r.metricValue} ${r.metricUnit ?? ''}` : '—'} />
          </Card>
        )}
      />
    </div>
  )
}
