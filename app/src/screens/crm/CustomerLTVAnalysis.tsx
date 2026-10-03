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

type Row = RowOf<'customerLtv'>

const SEGMENT_TONE: Record<string, [string, string]> = {
  high: ['var(--tint-blue)', 'var(--salis-blue)'],
  medium: ['var(--tint-neutral)', 'var(--text-muted)'],
  low: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
}

function SegmentBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = SEGMENT_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Money({ halalas }: { halalas: number }) {
  return (
    <span className="font-mono tabular-nums">
      {(halalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })}
    </span>
  )
}

export function CustomerLTVAnalysis() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="TrendingUp" title={t('Customer LTV Analysis')} subtitle={t('Lifetime value and churn risk')} />
        <Card className="p-4">
          <EmptyState icon="TrendingUp" title={t('No data')} description={t('Customer LTV data is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">customerLtv</span>
          </p>
        </Card>
      </div>
    )
  }

  return <LTVLive />
}

function LTVLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('customerLtv', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Customer'), cell: (r) => r.customerName },
    { header: t('Revenue'), cell: (r) => <Money halalas={r.totalRevenueHalalas} /> },
    { header: t('Visits'), cell: (r) => <span className="font-mono tabular-nums">{r.visitCount}</span> },
    { header: t('Avg Ticket'), cell: (r) => <Money halalas={r.avgTicketHalalas} /> },
    { header: t('Segment'), cell: (r) => <SegmentBadge value={r.ltvSegment} /> },
    { header: t('Churn Risk'), cell: (r) => r.churnRisk },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="TrendingUp" title={t('LTV')} subtitle={t('Customer lifetime value')} />
    : <PageHeader icon="TrendingUp" title={t('Customer LTV Analysis')} subtitle={t('Lifetime value and churn risk')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load LTV data')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search customers…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="TrendingUp" title={t('No data')} description={t('No customer LTV data found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.customerName} trailing={<SegmentBadge value={r.ltvSegment} />} />
            <MobileCardRow label={t('Revenue')} value={(r.totalRevenueHalalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })} />
            <MobileCardRow label={t('Visits')} value={String(r.visitCount)} />
            <MobileCardRow label={t('Churn Risk')} value={r.churnRisk} />
          </Card>
        )}
      />
    </div>
  )
}
