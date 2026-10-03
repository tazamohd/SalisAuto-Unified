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
import { formatDate } from '@/lib/format'

type Row = RowOf<'environmentalCompliance'>

const STATUS_TONE: Record<string, [string, string]> = {
  compliant: ['var(--tint-blue)', 'var(--salis-blue)'],
  non_compliant: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  monitoring: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function EnvironmentalCompliance() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Leaf" title={t('Environmental Compliance')} subtitle={t('Environmental regulations and monitoring')} />
        <Card className="p-4">
          <EmptyState icon="Leaf" title={t('No records')} description={t('Environmental records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">environmentalCompliance</span>
          </p>
        </Card>
      </div>
    )
  }

  return <EnvironmentalLive />
}

function EnvironmentalLive() {
  const { t, language } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('environmentalCompliance', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Regulation'), cell: (r) => r.regulation },
    { header: t('Category'), cell: (r) => r.category },
    { header: t('Metric'), cell: (r) => r.metric ?? '—' },
    { header: t('Value'), cell: (r) => r.metricValue != null ? <span className="font-mono tabular-nums">{r.metricValue} {r.metricUnit ?? ''}</span> : '—' },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Leaf" title={t('Environmental')} subtitle={t('Environmental compliance')} />
    : <PageHeader icon="Leaf" title={t('Environmental Compliance')} subtitle={t('Environmental regulations and monitoring')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load records')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search environmental…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Leaf" title={t('No records')} description={t('No environmental records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={r.regulation} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Category')} value={r.category} />
            <MobileCardRow label={t('Metric')} value={r.metric ?? '—'} />
            <MobileCardRow label={t('Next Inspection')} value={r.nextInspection ? formatDate(r.nextInspection, language) : '—'} />
          </Card>
        )}
      />
    </div>
  )
}
