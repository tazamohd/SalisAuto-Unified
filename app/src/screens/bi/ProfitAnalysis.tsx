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

type Row = RowOf<'profitAnalysis'>

const PERIOD_TONE: Record<string, [string, string]> = {
  monthly: ['var(--tint-blue)', 'var(--salis-blue)'],
  quarterly: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  yearly: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function PeriodBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = PERIOD_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

function Money({ halalas }: { halalas: number }) {
  const sar = (halalas / 100).toLocaleString('en-SA', { minimumFractionDigits: 2 })
  return <span className="font-mono tabular-nums">{sar}</span>
}

export function ProfitAnalysis() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="TrendingUp" title={t('Profit Analysis')} subtitle={t('Revenue, cost, and margin breakdown')} />
        <Card className="p-4">
          <EmptyState icon="TrendingUp" title={t('No data')} description={t('Profit data is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">profitAnalysis</span>
          </p>
        </Card>
      </div>
    )
  }

  return <ProfitLive />
}

function ProfitLive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('profitAnalysis', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Period'), cell: (r) => r.period },
    { header: t('Type'), cell: (r) => <PeriodBadge value={r.periodType} /> },
    { header: t('Revenue'), cell: (r) => <Money halalas={r.revenueHalalas} /> },
    { header: t('COGS'), cell: (r) => <Money halalas={r.cogsHalalas} /> },
    { header: t('Gross Profit'), cell: (r) => <Money halalas={r.grossProfitHalalas} /> },
    { header: t('Net Profit'), cell: (r) => <Money halalas={r.netProfitHalalas} /> },
    { header: t('Margin'), cell: (r) => r.marginPct != null ? `${r.marginPct}%` : '—' },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="TrendingUp" title={t('Profit Analysis')} subtitle={t('Revenue, cost, and margin breakdown')} />
    : <PageHeader icon="TrendingUp" title={t('Profit Analysis')} subtitle={t('Revenue, cost, and margin breakdown')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load profit data')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search periods…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="TrendingUp" title={t('No profit data')} description={t('No profit entries found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.period} trailing={<PeriodBadge value={r.periodType} />} />
            <MobileCardRow label={t('Revenue')} value={<Money halalas={r.revenueHalalas} />} />
            <MobileCardRow label={t('Net Profit')} value={<Money halalas={r.netProfitHalalas} />} />
            <MobileCardRow label={t('Margin')} value={r.marginPct != null ? `${r.marginPct}%` : '—'} />
          </Card>
        )}
      />
    </div>
  )
}
