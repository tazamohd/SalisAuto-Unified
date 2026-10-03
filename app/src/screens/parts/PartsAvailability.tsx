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

type Row = RowOf<'partsAvailability'>

const STATUS_TONE: Record<string, [string, string]> = {
  in_stock: ['var(--tint-blue)', 'var(--salis-blue)'],
  low_stock: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  out_of_stock: ['rgba(249,115,22,.13)', 'var(--salis-orange)'],
  on_order: ['var(--tint-neutral)', 'var(--text-muted)'],
}

function StatusBadge({ value }: { value: string }) {
  const { t } = usePreferences()
  const [bg, fg] = STATUS_TONE[value] ?? ['var(--tint-neutral)', 'var(--text-muted)']
  return <Badge background={bg} color={fg}>{t(value)}</Badge>
}

export function PartsAvailability() {
  const { t } = usePreferences()

  if (!isLive) {
    return (
      <div className="flex animate-fade-up flex-col gap-6 motion-reduce:animate-none">
        <PageHeader icon="Package" title={t('Parts Availability')} subtitle={t('Real-time stock levels and reorder tracking')} />
        <Card className="p-4">
          <EmptyState icon="Package" title={t('No availability data')} description={t('Parts availability records are read from the API.')} />
          <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted">
            <Icon name="Info" size={12} className="flex-shrink-0 text-salis-blue" />
            {t('Connect the API — no data source yet:')}{' '}
            <span dir="ltr" translate="no" className="font-mono text-body">partsAvailability</span>
          </p>
        </Card>
      </div>
    )
  }

  return <Live />
}

function Live() {
  const { t } = usePreferences()
  const isMobile = useIsMobile()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')

  const query: Record<string, string> = { page: String(page) }
  if (search) query['filter[search]'] = search

  const q = usePagedCollection('partsAvailability', query, { keepPrevious: true })
  const rows = (q.data?.rows ?? []) as Row[]
  const total = q.data?.page?.total ?? 0

  const columns: Column<Row>[] = [
    { header: t('Part #'), cell: (r) => <span className="font-mono">{r.partNumber}</span> },
    { header: t('Part Name'), cell: (r) => r.partName },
    { header: t('Stock'), cell: (r) => r.currentStock },
    { header: t('Reorder Level'), cell: (r) => r.reorderLevel },
    { header: t('Lead Time'), cell: (r) => r.leadTimeDays != null ? `${r.leadTimeDays}d` : '—' },
    { header: t('Status'), cell: (r) => <StatusBadge value={r.status} /> },
  ]

  const header = isMobile
    ? <MobilePageHeader icon="Package" title={t('Availability')} subtitle={t('Stock levels')} />
    : <PageHeader icon="Package" title={t('Parts Availability')} subtitle={t('Real-time stock levels and reorder tracking')} />

  if (q.error) {
    return (
      <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
        {header}
        <ErrorState title={t('Failed to load availability')} onRetry={() => q.refetch()} />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-up flex-col gap-4 motion-reduce:animate-none">
      {header}
      <Search value={search} onChange={setSearch} placeholder={t('Search parts…')} className="w-60" />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={q.isLoading}
        empty={<EmptyState icon="Package" title={t('No availability data')} description={t('No parts availability records found.')} />}
        pagination={{ page, total, pageSize: 25, onPageChange: setPage }}
        mobileCard={(r) => (
          <Card key={r.id} className="p-3">
            <MobileCardHeader title={`${r.partNumber} — ${r.partName}`} trailing={<StatusBadge value={r.status} />} />
            <MobileCardRow label={t('Stock')} value={String(r.currentStock)} />
            <MobileCardRow label={t('Reorder Level')} value={String(r.reorderLevel)} />
            <MobileCardRow label={t('Lead Time')} value={r.leadTimeDays != null ? `${r.leadTimeDays}d` : '—'} />
            <MobileCardRow label={t('Supplier')} value={r.supplier ?? '—'} />
          </Card>
        )}
      />
    </div>
  )
}
