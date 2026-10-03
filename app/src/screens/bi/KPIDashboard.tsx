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

type Row = RowOf<'kPIDashboard'>

const STATUS_TONE: Record<string, [string, string]> = {
  on_track: ['var(--tint-blue)', 'var(--salis-blue)'],
  exceeded: ['var(--tint-blue)', 'var(--salis-blue)'],
  at_risk: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  behind: ['var(--tint-neutral)', 'var(--text-muted)'],
}

const TREND_TONE: Record<string, [string, string]> = {
  up: ['var(--tint-blue)', 'var(--salis-blue)'],
  down: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  stable: ['var(--tint-neutral)', 'var(--text-muted)'],
  unknown: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value.replace(/_/g, ' '))}</Badge>
}

function TrendBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = TREND_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function KPIDashboard() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Target" title={t('KPI Dashboard')} subtitle={t('Key performance indicators and targets')} />
        <Card className="p-4">
          <EmptyState icon="Target" title={t('No KPIs')} description={t('KPI data is read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">kPIDashboard</span>
          </p>
        </Card>
      </div>
    )
  }

  return <KPILive />
}

function KPILive() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('kPIDashboard', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('KPI'), cell: (r) => r.kpiName },
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Target'), cell: (r) => <span className="font-mono tabular-nums">{r.targetValue} {r.unit}</span> },
    { header: t('Actual'), cell: (r) => <span className="font-mono tabular-nums">{r.actualValue} {r.unit}</span> },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
    { header: t('Trend'), cell: (r) => <TrendBadge value={r.trend} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Target" title={t('KPIs')} subtitle={t('Key performance indicators')} />
    : <PageHeader icon="Target" title={t('KPI Dashboard')} subtitle={t('Key performance indicators and targets')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load KPIs')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search KPIs…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Target" title={t('No KPIs')} description={t('No KPI entries found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.kpiName} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Target')} value={`${r.targetValue} ${r.unit}`} />
            <MobileCardRow label={t('Actual')} value={`${r.actualValue} ${r.unit}`} />
            <MobileCardRow label={t('Trend')} value={<TrendBadge value={r.trend} />} />
          </Card>
        )}
      />
    </div>
  )
}
